import fs from 'node:fs';
import path from 'node:path';
import rehypeShiki from '@shikijs/rehype';
import matter from 'gray-matter';
import type { Element, Root } from 'hast';
import { toText } from 'hast-util-to-text';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, {
  defaultSchema,
  type Options as SanitizeSchema,
} from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import type {
  BlogAssetFile,
  CompileBlogOptions,
  CompiledBlogMeta,
  CompiledBlogPost,
} from './types.ts';

const DEFAULT_SITE_ORIGIN = 'https://dgist-irslab.github.io';

export function normalizeBasePath(basePath: string): string {
  if (!basePath || basePath === '/') return '/';
  const withLeading = basePath.startsWith('/') ? basePath : `/${basePath}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

function normalizeDate(
  rawDate: unknown,
  folderName: string
): { date: string; sortKey: string } {
  let isoCandidate = '';

  if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
    const yyyy = rawDate.getUTCFullYear();
    const mm = String(rawDate.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(rawDate.getUTCDate()).padStart(2, '0');
    isoCandidate = `${yyyy}-${mm}-${dd}`;
  } else if (typeof rawDate === 'string' && rawDate.trim()) {
    const match = rawDate.trim().match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
    if (match) {
      const [, y, m, d] = match;
      isoCandidate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
  }

  if (!isoCandidate) {
    const folderMatch = folderName.match(/^(\d{4})[-.](\d{2})[-.](\d{2})/);
    if (folderMatch) {
      const [, y, m, d] = folderMatch;
      isoCandidate = `${y}-${m}-${d}`;
    } else {
      isoCandidate = '1970-01-01';
    }
  }

  return {
    date: isoCandidate.replace(/-/g, '.'),
    sortKey: isoCandidate,
  };
}

function sanitizeSlugSegment(raw: string): string {
  return raw
    .replace(/\.\.+/g, '')
    .replace(/[\\/]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.\s]+|[-.\s]+$/g, '');
}

function deriveSlug(
  rawSlug: unknown,
  folderName: string,
  usedSlugs: Set<string>
): string {
  let candidate = '';
  if (typeof rawSlug === 'string' && rawSlug.trim()) {
    candidate = sanitizeSlugSegment(rawSlug.trim());
  }
  if (!candidate) {
    candidate = sanitizeSlugSegment(
      folderName.replace(/^\d{4}[-.]\d{2}[-.]\d{2}-/, '').trim()
    );
  }
  if (!candidate) {
    candidate = sanitizeSlugSegment(folderName) || 'post';
  }
  if (usedSlugs.has(candidate)) {
    const fallback = sanitizeSlugSegment(folderName) || `${candidate}-2`;
    candidate = usedSlugs.has(fallback) ? `${fallback}-${usedSlugs.size + 1}` : fallback;
  }
  usedSlugs.add(candidate);
  return candidate;
}

function normalizeAuthors(rawAuthors: unknown): string[] {
  if (Array.isArray(rawAuthors)) {
    return rawAuthors
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
  }
  if (typeof rawAuthors === 'string' && rawAuthors.trim()) {
    return rawAuthors
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function isRelativeAssetUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('mailto:')
  ) {
    return false;
  }
  return true;
}

function resolveCoLocatedAsset(
  rawUrl: string,
  folderPath: string,
  folderName: string,
  slug: string,
  options: CompileBlogOptions,
  assetMap: Map<string, BlogAssetFile>
): string {
  if (!isRelativeAssetUrl(rawUrl)) return rawUrl;

  const cleanRef = rawUrl.trim().split(/[?#]/)[0].replace(/^\.\//, '');
  if (!cleanRef) return rawUrl;

  const folderRoot = path.resolve(folderPath);
  const candidateSet = new Set<string>();
  try {
    const decoded = decodeURIComponent(cleanRef);
    candidateSet.add(decoded);
    candidateSet.add(decoded.normalize('NFC'));
    candidateSet.add(decoded.normalize('NFD'));
  } catch {
    // keep raw candidate
  }
  candidateSet.add(cleanRef);
  candidateSet.add(cleanRef.normalize('NFC'));
  candidateSet.add(cleanRef.normalize('NFD'));

  let resolvedAbs: string | null = null;
  for (const candidate of candidateSet) {
    const attempt = path.resolve(folderRoot, candidate);
    if (
      (attempt === folderRoot || attempt.startsWith(folderRoot + path.sep)) &&
      fs.existsSync(attempt) &&
      fs.statSync(attempt).isFile()
    ) {
      resolvedAbs = attempt;
      break;
    }
  }

  if (!resolvedAbs) {
    return rawUrl;
  }

  const relativePath = path
    .relative(folderRoot, resolvedAbs)
    .split(path.sep)
    .join('/');
  const encodedRel = relativePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const base = normalizeBasePath(options.basePath);

  const publicUrl =
    options.mode === 'dev'
      ? `${base}@blog-assets/${encodeURIComponent(folderName)}/${encodedRel}`
      : `${base}blog-assets/${encodeURIComponent(slug)}/${encodedRel}`;

  if (!assetMap.has(relativePath)) {
    assetMap.set(relativePath, {
      slug,
      relativePath,
      absolutePath: resolvedAbs,
      publicUrl,
    });
  }

  return publicUrl;
}

interface AssetRewriteContext {
  folderPath: string;
  folderName: string;
  slug: string;
  options: CompileBlogOptions;
  assetMap: Map<string, BlogAssetFile>;
  firstParagraphSummary?: string;
  codeLanguages: string[];
}

const sanitizeSchema: SanitizeSchema = {
  ...defaultSchema,
  clobberPrefix: '',
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    'figure',
    'figcaption',
    'video',
    'source',
  ],
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-/, 'math-inline', 'math-display']],
    div: [...(defaultSchema.attributes?.div ?? []), 'className'],
    span: [...(defaultSchema.attributes?.span ?? []), 'className'],
    figure: ['className'],
    figcaption: ['className'],
    img: [
      'src',
      'alt',
      'title',
      'width',
      'height',
      'loading',
      'decoding',
      'className',
    ],
    video: [
      'src',
      'poster',
      'controls',
      'autoplay',
      'loop',
      'muted',
      'playsInline',
      'playsinline',
      'width',
      'height',
      'className',
    ],
    source: ['src', 'type'],
  },
};

function slugifyHeading(text: string, usedIds: Set<string>): string {
  const base =
    text
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section';

  let candidate = base;
  let counter = 2;
  while (usedIds.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

function rehypeExtractSummaryAndRewriteAssets() {
  return (tree: Root, file: { data: Record<string, unknown> }) => {
    const ctx = file.data.blogCtx as AssetRewriteContext | undefined;
    if (!ctx) return;

    const usedHeadingIds = new Set<string>();

    visit(tree, 'element', (node: Element) => {
      if (!ctx.firstParagraphSummary && node.tagName === 'p') {
        const text = toText(node).replace(/\s+/g, ' ').trim();
        if (text) {
          ctx.firstParagraphSummary =
            text.length > 160 ? `${text.slice(0, 159).trimEnd()}…` : text;
        }
      }

      if (node.tagName === 'h2' || node.tagName === 'h3') {
        const props = node.properties ?? {};
        const existingId =
          typeof props.id === 'string' && props.id.trim() ? props.id.trim() : '';
        if (existingId) {
          usedHeadingIds.add(existingId);
        } else {
          const headingText = toText(node);
          props.id = slugifyHeading(headingText, usedHeadingIds);
          node.properties = props;
        }
      }

      if (node.tagName === 'pre') {
        const codeChild = node.children.find(
          (child): child is Element =>
            child.type === 'element' && child.tagName === 'code'
        );
        const classList = Array.isArray(codeChild?.properties?.className)
          ? (codeChild.properties.className as unknown[])
          : [];
        const isMath = classList.some(
          (cls) => cls === 'math-display' || cls === 'language-math'
        );
        if (!isMath) {
          const langClass = classList.find(
            (cls): cls is string =>
              typeof cls === 'string' && cls.startsWith('language-')
          );
          ctx.codeLanguages.push(
            langClass ? langClass.slice('language-'.length) : ''
          );
        }
      }

      const props = node.properties ?? {};
      if (node.tagName === 'img') {
        if (typeof props.src === 'string') {
          props.src = resolveCoLocatedAsset(
            props.src,
            ctx.folderPath,
            ctx.folderName,
            ctx.slug,
            ctx.options,
            ctx.assetMap
          );
        }
        if (!props.loading) props.loading = 'lazy';
        if (!props.decoding) props.decoding = 'async';
        node.properties = props;
      } else if (node.tagName === 'video') {
        if (typeof props.src === 'string') {
          props.src = resolveCoLocatedAsset(
            props.src,
            ctx.folderPath,
            ctx.folderName,
            ctx.slug,
            ctx.options,
            ctx.assetMap
          );
        }
        if (typeof props.poster === 'string') {
          props.poster = resolveCoLocatedAsset(
            props.poster,
            ctx.folderPath,
            ctx.folderName,
            ctx.slug,
            ctx.options,
            ctx.assetMap
          );
        }
        node.properties = props;
      } else if (node.tagName === 'source') {
        if (typeof props.src === 'string') {
          props.src = resolveCoLocatedAsset(
            props.src,
            ctx.folderPath,
            ctx.folderName,
            ctx.slug,
            ctx.options,
            ctx.assetMap
          );
          node.properties = props;
        }
      }
    });
  };
}

interface MdastLikeNode {
  type: string;
  value?: string;
  children?: MdastLikeNode[];
  data?: Record<string, unknown>;
  position?: {
    start?: { offset?: number };
    end?: { offset?: number };
  };
}

function remarkPromoteSingleLineDisplayMath() {
  return (rawTree: unknown, file: { value?: unknown }) => {
    const tree = rawTree as MdastLikeNode;
    const source = typeof file.value === 'string' ? file.value : '';
    if (!Array.isArray(tree.children)) return;

    for (let i = 0; i < tree.children.length; i++) {
      const node = tree.children[i];
      if (
        node.type === 'paragraph' &&
        Array.isArray(node.children) &&
        node.children.length === 1 &&
        node.children[0].type === 'inlineMath'
      ) {
        const inlineNode = node.children[0];
        const startOffset = inlineNode.position?.start?.offset;
        const endOffset = inlineNode.position?.end?.offset;
        const rawSlice =
          typeof startOffset === 'number' && typeof endOffset === 'number'
            ? source.slice(startOffset, endOffset)
            : '';

        if (rawSlice.startsWith('$$') && rawSlice.endsWith('$$') && rawSlice.length >= 5) {
          tree.children[i] = {
            type: 'math',
            value: inlineNode.value ?? '',
            data: {
              hName: 'pre',
              hChildren: [
                {
                  type: 'element',
                  tagName: 'code',
                  properties: {
                    className: ['language-math', 'math-display'],
                  },
                  children: [{ type: 'text', value: inlineNode.value ?? '' }],
                },
              ],
            },
          };
        }
      }
    }
  };
}

function rehypeAttachCodeLanguage() {
  return (tree: Root, file: { data: Record<string, unknown> }) => {
    const ctx = file.data.blogCtx as AssetRewriteContext | undefined;
    if (!ctx) return;

    let idx = 0;
    visit(tree, 'element', (node: Element, index, parent) => {
      if (node.tagName !== 'pre' || !parent || typeof index !== 'number') {
        return;
      }
      if (
        parent.type === 'element' &&
        Array.isArray(parent.properties?.className) &&
        (parent.properties.className as unknown[]).includes('blog-code-block')
      ) {
        return;
      }

      const lang = ctx.codeLanguages[idx] ?? '';
      idx += 1;
      if (lang) {
        node.properties = {
          ...(node.properties ?? {}),
          'data-language': lang,
        };
      }

      const wrapper: Element = {
        type: 'element',
        tagName: 'div',
        properties: { className: ['blog-code-block'] },
        children: [
          {
            type: 'element',
            tagName: 'div',
            properties: { className: ['blog-code-topbar'] },
            children: [
              {
                type: 'element',
                tagName: 'span',
                properties: { className: ['blog-code-lang'] },
                children: [{ type: 'text', value: lang || 'code' }],
              },
              {
                type: 'element',
                tagName: 'button',
                properties: {
                  type: 'button',
                  className: ['blog-code-copy'],
                  'aria-label': 'Copy code',
                },
                children: [{ type: 'text', value: 'Copy' }],
              },
            ],
          },
          node,
        ],
      };

      parent.children[index] = wrapper;
    });
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let processorPromise: Promise<any> | null = null;

function getMarkdownProcessor() {
  if (!processorPromise) {
    processorPromise = Promise.resolve(
      unified()
        .use(remarkParse)
        .use(remarkGfm)
        .use(remarkMath)
        .use(remarkPromoteSingleLineDisplayMath)
        .use(remarkRehype, { allowDangerousHtml: true })
        .use(rehypeRaw)
        .use(rehypeSanitize, sanitizeSchema)
        .use(rehypeExtractSummaryAndRewriteAssets)
        .use(rehypeKatex, { strict: false })
        .use(rehypeShiki, {
          themes: {
            light: 'github-light',
            dark: 'github-dark',
          },
          defaultColor: false,
        })
        .use(rehypeAttachCodeLanguage)
        .use(rehypeStringify)
    );
  }
  return processorPromise;
}

export async function compileSinglePost(
  folderPath: string,
  folderName: string,
  options: CompileBlogOptions,
  usedSlugs: Set<string> = new Set()
): Promise<CompiledBlogPost> {
  const indexMdPath = path.join(folderPath, 'index.md');
  const rawContent = fs.readFileSync(indexMdPath, 'utf8');
  const { data: frontmatter, content } = matter(rawContent);

  const slug = deriveSlug(frontmatter.slug, folderName, usedSlugs);
  const { date, sortKey } = normalizeDate(frontmatter.date, folderName);
  const title =
    typeof frontmatter.title === 'string' && frontmatter.title.trim()
      ? frontmatter.title.trim()
      : slug;
  const category =
    typeof frontmatter.category === 'string' && frontmatter.category.trim()
      ? frontmatter.category.trim()
      : undefined;
  const authors = normalizeAuthors(frontmatter.authors ?? frontmatter.author);
  const draft = Boolean(frontmatter.draft);

  const assetMap = new Map<string, BlogAssetFile>();
  let thumbnail: string | undefined;
  if (typeof frontmatter.thumbnail === 'string' && frontmatter.thumbnail.trim()) {
    thumbnail = resolveCoLocatedAsset(
      frontmatter.thumbnail.trim(),
      folderPath,
      folderName,
      slug,
      options,
      assetMap
    );
  }

  const ctx: AssetRewriteContext = {
    folderPath,
    folderName,
    slug,
    options,
    assetMap,
    codeLanguages: [],
  };

  const processor = await getMarkdownProcessor();
  const rendered = await processor.process({
    value: content,
    data: { blogCtx: ctx },
  });

  const summary =
    typeof frontmatter.summary === 'string' && frontmatter.summary.trim()
      ? frontmatter.summary.trim()
      : ctx.firstParagraphSummary ?? '';

  return {
    slug,
    folderName,
    title,
    date,
    sortKey,
    category,
    authors,
    summary,
    thumbnail,
    draft,
    html: String(rendered),
    assets: Array.from(assetMap.values()),
  };
}

export async function compileAllPosts(
  options: CompileBlogOptions
): Promise<CompiledBlogPost[]> {
  if (!fs.existsSync(options.blogRoot)) {
    return [];
  }

  const entries = fs
    .readdirSync(options.blogRoot, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !entry.name.startsWith('_') &&
        !entry.name.startsWith('.') &&
        fs.existsSync(path.join(options.blogRoot, entry.name, 'index.md'))
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  const usedSlugs = new Set<string>();
  const compiled: CompiledBlogPost[] = [];

  for (const entry of entries) {
    const folderPath = path.join(options.blogRoot, entry.name);
    if (options.mode === 'build') {
      const raw = fs.readFileSync(path.join(folderPath, 'index.md'), 'utf8');
      if (matter(raw).data?.draft) {
        continue;
      }
    }
    const post = await compileSinglePost(
      folderPath,
      entry.name,
      options,
      usedSlugs
    );
    compiled.push(post);
  }

  compiled.sort((a, b) => {
    const byDate = b.sortKey.localeCompare(a.sortKey);
    if (byDate !== 0) return byDate;
    return a.slug.localeCompare(b.slug);
  });

  return compiled;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function toAbsoluteSiteUrl(
  siteOrigin: string,
  pathOrUrl: string
): string {
  if (
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://')
  ) {
    return pathOrUrl;
  }
  const cleanOrigin = (siteOrigin || DEFAULT_SITE_ORIGIN).replace(/\/+$/, '');
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${cleanOrigin}${cleanPath}`;
}

function replaceMetaTags(
  templateHtml: string,
  params: {
    pageTitle: string;
    description: string;
    canonicalUrl: string;
    ogImageUrl: string;
    ogType: 'website' | 'article';
  }
): string {
  let html = templateHtml;
  const safeTitleText = escapeHtmlText(params.pageTitle);
  const safeTitleAttr = escapeHtmlAttr(params.pageTitle);
  const safeDescAttr = escapeHtmlAttr(params.description);
  const safeUrlAttr = escapeHtmlAttr(params.canonicalUrl);
  const safeImgAttr = escapeHtmlAttr(params.ogImageUrl);

  html = html.replace(
    /<title>[\s\S]*?<\/title>/i,
    () => `<title>${safeTitleText}</title>`
  );
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="description" content="${safeDescAttr}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    () => `<link rel="canonical" href="${safeUrlAttr}" />`
  );
  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:type" content="${params.ogType}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:title" content="${safeTitleAttr}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:description" content="${safeDescAttr}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta property="og:url" content="${safeUrlAttr}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="twitter:title" content="${safeTitleAttr}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    () => `<meta name="twitter:description" content="${safeDescAttr}" />`
  );

  const imageMetaBlock = `\n    <meta property="og:image" content="${safeImgAttr}" />\n    <meta name="twitter:image" content="${safeImgAttr}" />`;
  if (/<meta\s+property="og:image"/i.test(html)) {
    html = html.replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:image" content="${safeImgAttr}" />`
    );
  } else {
    html = html.replace(/<\/head>/i, () => `${imageMetaBlock}\n  </head>`);
  }

  return html;
}

export function buildPostOgHtml(
  templateHtml: string,
  post: CompiledBlogMeta,
  siteOrigin: string = DEFAULT_SITE_ORIGIN,
  basePath: string = '/'
): string {
  const base = normalizeBasePath(basePath);
  const canonicalUrl = toAbsoluteSiteUrl(
    siteOrigin,
    `${base}notes/${encodeURIComponent(post.slug)}`
  );
  const fallbackLogo = `${base}images/logopic/lab_logo_light.png`;
  const ogImageUrl = toAbsoluteSiteUrl(
    siteOrigin,
    post.thumbnail || fallbackLogo
  );

  return replaceMetaTags(templateHtml, {
    pageTitle: `${post.title} — Research Notes | IRS Lab @ DGIST`,
    description:
      post.summary ||
      `${post.title} — Research Notes from Intelligent Radio Sensing Lab @ DGIST.`,
    canonicalUrl,
    ogImageUrl,
    ogType: 'article',
  });
}

export function buildBlogIndexOgHtml(
  templateHtml: string,
  siteOrigin: string = DEFAULT_SITE_ORIGIN,
  basePath: string = '/'
): string {
  const base = normalizeBasePath(basePath);
  const canonicalUrl = toAbsoluteSiteUrl(siteOrigin, `${base}notes`);
  const fallbackLogo = toAbsoluteSiteUrl(
    siteOrigin,
    `${base}images/logopic/lab_logo_light.png`
  );

  return replaceMetaTags(templateHtml, {
    pageTitle: 'Research Notes — IRS Lab @ DGIST',
    description:
      'Research Notes: technical archive, RF sensing experiments, and dataset insights from Intelligent Radio Sensing Lab at DGIST.',
    canonicalUrl,
    ogImageUrl: fallbackLogo,
    ogType: 'website',
  });
}

export function appendPostsToSitemap(
  sitemapXml: string,
  posts: CompiledBlogMeta[],
  siteOrigin: string = DEFAULT_SITE_ORIGIN,
  basePath: string = '/'
): string {
  const base = normalizeBasePath(basePath);
  const blogIndexUrl = toAbsoluteSiteUrl(siteOrigin, `${base}notes`);

  const urlsToAdd: { loc: string; lastmod?: string }[] = [{ loc: blogIndexUrl }];
  for (const post of posts) {
    if (post.draft) continue;
    urlsToAdd.push({
      loc: toAbsoluteSiteUrl(
        siteOrigin,
        `${base}notes/${encodeURIComponent(post.slug)}`
      ),
      lastmod: post.sortKey !== '1970-01-01' ? post.sortKey : undefined,
    });
  }

  const entriesXml = urlsToAdd
    .filter(({ loc }) => !sitemapXml.includes(`<loc>${loc}</loc>`))
    .map(({ loc, lastmod }) => {
      const lastmodLine = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeHtmlText(loc)}</loc>${lastmodLine}\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>`;
    })
    .join('\n');

  if (!entriesXml) return sitemapXml;
  return sitemapXml.replace(/<\/urlset>/i, () => `${entriesXml}\n</urlset>`);
}
