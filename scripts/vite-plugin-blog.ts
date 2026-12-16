import fs from 'node:fs';
import path from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import {
  appendPostsToSitemap,
  buildBlogIndexOgHtml,
  buildPostOgHtml,
  compileAllPosts,
  normalizeBasePath,
} from './blog/compiler.ts';
import type { CompiledBlogPost } from './blog/types.ts';

const BLOG_MANIFEST_ID = 'virtual:blog-manifest';
const RESOLVED_BLOG_MANIFEST_ID = `\0${BLOG_MANIFEST_ID}`;

const BLOG_POSTS_ID = 'virtual:blog-posts';
const RESOLVED_BLOG_POSTS_ID = `\0${BLOG_POSTS_ID}`;

const BLOG_POST_PREFIX = 'virtual:blog-post/';
const RESOLVED_BLOG_POST_PREFIX = `\0${BLOG_POST_PREFIX}`;

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
};

export interface BlogPluginOptions {
  blogRoot?: string;
  siteOrigin?: string;
}

export function blogPlugin(options?: BlogPluginOptions): Plugin {
  let resolvedConfig: ResolvedConfig | null = null;
  let blogRoot = options?.blogRoot ?? '';
  let basePath = '/';
  let outDir = '';
  let mode: 'dev' | 'build' = 'build';
  const siteOrigin = options?.siteOrigin ?? 'https://dgist-irslab.github.io';

  let cachedPostsPromise: Promise<CompiledBlogPost[]> | null = null;

  const getCompiledPosts = (): Promise<CompiledBlogPost[]> => {
    if (!cachedPostsPromise) {
      cachedPostsPromise = compileAllPosts({
        blogRoot,
        basePath,
        mode,
        siteOrigin,
      });
    }
    return cachedPostsPromise;
  };

  return {
    name: 'irs-blog-manifest',

    configResolved(config) {
      resolvedConfig = config;
      basePath = config.base || '/';
      mode = config.command === 'serve' ? 'dev' : 'build';
      outDir = path.resolve(config.root, config.build.outDir || 'dist');
      blogRoot = path.resolve(
        options?.blogRoot ?? path.join(config.root, 'content', 'blog')
      );
      cachedPostsPromise = null;
    },

    buildStart() {
      cachedPostsPromise = null;
    },

    resolveId(id) {
      if (id === BLOG_MANIFEST_ID) return RESOLVED_BLOG_MANIFEST_ID;
      if (id === BLOG_POSTS_ID) return RESOLVED_BLOG_POSTS_ID;
      if (id.startsWith(BLOG_POST_PREFIX)) return `\0${id}`;
    },

    async load(id) {
      if (id === RESOLVED_BLOG_MANIFEST_ID) {
        const posts = await getCompiledPosts();
        const manifest = posts.map((post) => ({
          slug: post.slug,
          title: post.title,
          date: post.date,
          category: post.category,
          authors: post.authors,
          summary: post.summary,
          thumbnail: post.thumbnail,
          draft: post.draft,
        }));
        return `export default ${JSON.stringify(manifest)};`;
      }

      if (id === RESOLVED_BLOG_POSTS_ID) {
        const posts = await getCompiledPosts();
        const loaderEntries = posts.map(
          (post) =>
            `  ${JSON.stringify(post.slug)}: () => import(${JSON.stringify(
              `${BLOG_POST_PREFIX}${post.slug}`
            )})`
        );
        return `export default {\n${loaderEntries.join(',\n')}\n};`;
      }

      if (id.startsWith(RESOLVED_BLOG_POST_PREFIX)) {
        const slug = id.slice(RESOLVED_BLOG_POST_PREFIX.length);
        const posts = await getCompiledPosts();
        const found = posts.find((post) => post.slug === slug);
        if (!found) {
          return `export default null;`;
        }
        const payload = {
          slug: found.slug,
          title: found.title,
          date: found.date,
          category: found.category,
          authors: found.authors,
          summary: found.summary,
          thumbnail: found.thumbnail,
          draft: found.draft,
          html: found.html,
        };
        return `export default ${JSON.stringify(payload)};`;
      }
    },

    configureServer(server) {
      if (fs.existsSync(blogRoot)) {
        server.watcher.add(blogRoot);
      }

      const invalidateBlogModules = (changedPath: string) => {
        const normalizedRoot = path.resolve(blogRoot);
        const normalizedChanged = path.resolve(changedPath);
        if (
          normalizedChanged !== normalizedRoot &&
          !normalizedChanged.startsWith(normalizedRoot + path.sep)
        ) {
          return;
        }
        cachedPostsPromise = null;

        for (const [modId, mod] of server.moduleGraph.idToModuleMap.entries()) {
          if (
            modId === RESOLVED_BLOG_MANIFEST_ID ||
            modId === RESOLVED_BLOG_POSTS_ID ||
            modId.startsWith(RESOLVED_BLOG_POST_PREFIX)
          ) {
            server.moduleGraph.invalidateModule(mod);
          }
        }
        server.ws.send({ type: 'full-reload' });
      };

      server.watcher.on('add', invalidateBlogModules);
      server.watcher.on('addDir', invalidateBlogModules);
      server.watcher.on('change', invalidateBlogModules);
      server.watcher.on('unlink', invalidateBlogModules);
      server.watcher.on('unlinkDir', invalidateBlogModules);

      const assetPrefix = `${normalizeBasePath(basePath)}@blog-assets/`;
      server.middlewares.use((req, res, next) => {
        const reqUrl = req.url?.split(/[?#]/)[0] ?? '';
        if (!reqUrl.startsWith(assetPrefix)) {
          next();
          return;
        }

        const remainder = reqUrl.slice(assetPrefix.length);
        const slashIdx = remainder.indexOf('/');
        if (slashIdx <= 0) {
          next();
          return;
        }

        try {
          const folderName = decodeURIComponent(remainder.slice(0, slashIdx));
          const relFile = remainder
            .slice(slashIdx + 1)
            .split('/')
            .map((seg) => decodeURIComponent(seg))
            .join(path.sep);

          const rootResolved = path.resolve(blogRoot);
          const candidate = path.resolve(rootResolved, folderName, relFile);
          if (
            !candidate.startsWith(rootResolved + path.sep) ||
            !fs.existsSync(candidate) ||
            !fs.statSync(candidate).isFile()
          ) {
            res.statusCode = 404;
            res.end('Not found');
            return;
          }

          const ext = path.extname(candidate).toLowerCase();
          res.setHeader(
            'Content-Type',
            MIME_BY_EXT[ext] ?? 'application/octet-stream'
          );
          res.setHeader('Cache-Control', 'no-cache');
          fs.createReadStream(candidate).pipe(res);
        } catch {
          res.statusCode = 400;
          res.end('Bad asset path');
        }
      });
    },

    async closeBundle() {
      if (!resolvedConfig || mode !== 'build') return;

      const posts = await getCompiledPosts();

      // 1. Copy co-located assets for published posts
      for (const post of posts) {
        if (post.draft) continue;
        for (const asset of post.assets) {
          const destPath = path.join(
            outDir,
            'blog-assets',
            post.slug,
            ...asset.relativePath.split('/')
          );
          fs.mkdirSync(path.dirname(destPath), { recursive: true });
          fs.copyFileSync(asset.absolutePath, destPath);
        }
      }

      // 2. Generate static Open Graph entry HTMLs (/notes/index.html & /notes/<slug>/index.html)
      const rootIndexPath = path.join(outDir, 'index.html');
      if (fs.existsSync(rootIndexPath)) {
        const templateHtml = fs.readFileSync(rootIndexPath, 'utf8');

        const notesIndexDir = path.join(outDir, 'notes');
        fs.mkdirSync(notesIndexDir, { recursive: true });
        fs.writeFileSync(
          path.join(notesIndexDir, 'index.html'),
          buildBlogIndexOgHtml(templateHtml, siteOrigin, basePath),
          'utf8'
        );

        for (const post of posts) {
          if (post.draft) continue;
          const postDir = path.join(outDir, 'notes', post.slug);
          fs.mkdirSync(postDir, { recursive: true });
          fs.writeFileSync(
            path.join(postDir, 'index.html'),
            buildPostOgHtml(templateHtml, post, siteOrigin, basePath),
            'utf8'
          );
        }
      }

      // 3. Append published blog URLs to sitemap.xml if present
      const sitemapPath = path.join(outDir, 'sitemap.xml');
      if (fs.existsSync(sitemapPath)) {
        const rawSitemap = fs.readFileSync(sitemapPath, 'utf8');
        const updatedSitemap = appendPostsToSitemap(
          rawSitemap,
          posts,
          siteOrigin,
          basePath
        );
        fs.writeFileSync(sitemapPath, updatedSitemap, 'utf8');
      }
    },
  };
}
