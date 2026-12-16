import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { build } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { blogPlugin } from '../../vite-plugin-blog.ts';

const tempDirs: string[] = [];

function createTempViteApp(): { root: string; blogRoot: string; outDir: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'irs-vite-blog-'));
  tempDirs.push(root);

  const blogRoot = path.join(root, 'content', 'blog');
  const publicDir = path.join(root, 'public');
  const outDir = path.join(root, 'dist');
  fs.mkdirSync(blogRoot, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  fs.writeFileSync(
    path.join(root, 'index.html'),
    `<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>IRS Lab — Intelligent Radio Sensing Lab @ DGIST</title>
    <meta name="description" content="Default desc" />
    <link rel="canonical" href="https://dgist-irslab.github.io/" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="Default title" />
    <meta property="og:description" content="Default desc" />
    <meta property="og:url" content="https://dgist-irslab.github.io/" />
    <meta name="twitter:title" content="Default title" />
    <meta name="twitter:description" content="Default desc" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/entry.js"></script>
  </body>
</html>`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(root, 'entry.js'),
    `import manifest from 'virtual:blog-manifest';
import loaders from 'virtual:blog-posts';
window.__BLOG_MANIFEST__ = manifest;
window.__BLOG_LOADERS__ = loaders;
`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(publicDir, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://dgist-irslab.github.io/</loc>
  </url>
</urlset>`,
    'utf8'
  );

  return { root, blogRoot, outDir };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('blogPlugin integration', () => {
  it('succeeds when only _template and draft: true posts exist and leaks zero drafts into dist/', async () => {
    const { root, blogRoot, outDir } = createTempViteApp();

    fs.mkdirSync(path.join(blogRoot, '_template'), { recursive: true });
    fs.writeFileSync(
      path.join(blogRoot, '_template', 'index.md'),
      `---\ntitle: "Template"\ndate: "2026.12.15"\n---\nTemplate body`,
      'utf8'
    );

    fs.mkdirSync(path.join(blogRoot, '2026-12-15-draft-only'), { recursive: true });
    fs.writeFileSync(
      path.join(blogRoot, '2026-12-15-draft-only', 'index.md'),
      `---\ntitle: "Secret Draft"\ndate: "2026.12.15"\ndraft: true\n---\nSecret draft text`,
      'utf8'
    );

    await build({
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [blogPlugin({ blogRoot })],
    });

    expect(fs.existsSync(path.join(outDir, 'notes', 'index.html'))).toBe(true);
    const blogIndexHtml = fs.readFileSync(
      path.join(outDir, 'notes', 'index.html'),
      'utf8'
    );
    expect(blogIndexHtml).toContain('<title>Research Notes — IRS Lab @ DGIST</title>');

    expect(
      fs.existsSync(path.join(outDir, 'notes', 'draft-only', 'index.html'))
    ).toBe(false);

    const sitemap = fs.readFileSync(path.join(outDir, 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain('<loc>https://dgist-irslab.github.io/notes</loc>');
    expect(sitemap).not.toContain('draft-only');

    const assetFiles = fs.readdirSync(path.join(outDir, 'assets'));
    const allJs = assetFiles
      .filter((f) => f.endsWith('.js'))
      .map((f) => fs.readFileSync(path.join(outDir, 'assets', f), 'utf8'))
      .join('\n');
    expect(allJs).not.toContain('Secret draft text');
  });

  it('copies co-located assets, splits post HTML into an async chunk, and generates static OG HTML & sitemap entries for published posts', async () => {
    const { root, blogRoot, outDir } = createTempViteApp();

    const postDir = path.join(blogRoot, '2026-12-15-rf-penetration');
    fs.mkdirSync(postDir, { recursive: true });
    fs.writeFileSync(
      path.join(postDir, 'index.md'),
      `---
title: "mmWave 투과 실험 노트"
date: "2026.12.15"
authors:
  - "Seungeun Kim"
summary: "복층유리 정반사 해결 기록"
thumbnail: "./setup.svg"
---
UNIQUE_POST_BODY_MARKER_9812

![실험 셋업](./setup.svg)
`,
      'utf8'
    );
    fs.writeFileSync(
      path.join(postDir, 'setup.svg'),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>`,
      'utf8'
    );

    await build({
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [blogPlugin({ blogRoot })],
    });

    expect(
      fs.existsSync(
        path.join(outDir, 'blog-assets', 'rf-penetration', 'setup.svg')
      )
    ).toBe(true);

    const postOgPath = path.join(outDir, 'notes', 'rf-penetration', 'index.html');
    expect(fs.existsSync(postOgPath)).toBe(true);
    const postOgHtml = fs.readFileSync(postOgPath, 'utf8');
    expect(postOgHtml).toContain(
      '<title>mmWave 투과 실험 노트 — Research Notes | IRS Lab @ DGIST</title>'
    );
    expect(postOgHtml).toContain(
      'property="og:image" content="https://dgist-irslab.github.io/blog-assets/rf-penetration/setup.svg"'
    );

    const sitemap = fs.readFileSync(path.join(outDir, 'sitemap.xml'), 'utf8');
    expect(sitemap).toContain(
      '<loc>https://dgist-irslab.github.io/notes/rf-penetration</loc>'
    );

    // Code-splitting check: main entry JS has manifest summary, while separate async chunk holds UNIQUE_POST_BODY_MARKER_9812
    const jsFiles = fs
      .readdirSync(path.join(outDir, 'assets'))
      .filter((f) => f.endsWith('.js'));
    expect(jsFiles.length).toBeGreaterThanOrEqual(2);

    const filesWithBody = jsFiles.filter((f) =>
      fs
        .readFileSync(path.join(outDir, 'assets', f), 'utf8')
        .includes('UNIQUE_POST_BODY_MARKER_9812')
    );
    const filesWithManifest = jsFiles.filter((f) =>
      fs
        .readFileSync(path.join(outDir, 'assets', f), 'utf8')
        .includes('복층유리 정반사 해결 기록')
    );
    expect(filesWithBody).toHaveLength(1);
    expect(filesWithManifest.length).toBeGreaterThanOrEqual(1);
    expect(filesWithBody[0]).not.toBe(
      filesWithManifest.find((f) => f.startsWith('index-'))
    );
  });

  it('routes /blog/pipeline-calibration and /blog/people-radar to #blog/<slug> in public/404.html', () => {
    const html = fs.readFileSync(
      path.resolve(process.cwd(), 'public/404.html'),
      'utf8'
    );
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/i);
    expect(scriptMatch).toBeTruthy();

    const run404 = (pathname: string): string => {
      let replaced = '';
      const sandbox = {
        window: {
          location: {
            pathname,
            search: '',
            hash: '',
            replace: (target: string) => {
              replaced = target;
            },
          },
        },
      };
      vm.runInNewContext(scriptMatch![1], sandbox);
      return replaced;
    };

    expect(run404('/notes/pipeline-calibration')).toBe(
      '/#notes/pipeline-calibration'
    );
    expect(run404('/blog/people-counting-radar')).toBe(
      '/#notes/people-counting-radar'
    );
  });
});
