import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  appendPostsToSitemap,
  buildBlogIndexOgHtml,
  buildPostOgHtml,
  compileAllPosts,
} from '../compiler.ts';

const tempDirs: string[] = [];

function makeTempBlogRoot(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'irs-blog-test-'));
  tempDirs.push(dir);
  return dir;
}

function writePost(
  root: string,
  folder: string,
  markdown: string,
  extraFiles: Record<string, string | Buffer> = {}
): void {
  const postDir = path.join(root, folder);
  fs.mkdirSync(postDir, { recursive: true });
  fs.writeFileSync(path.join(postDir, 'index.md'), markdown, 'utf8');
  for (const [rel, content] of Object.entries(extraFiles)) {
    const target = path.join(postDir, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('blog compiler', () => {
  it('normalizes dates to YYYY.MM.DD, strips YYYY-MM-DD- from slug, extracts summary, ignores _template, and filters drafts by mode', async () => {
    const root = makeTempBlogRoot();

    writePost(
      root,
      '_template',
      `---
title: "Template Post"
date: "2026.12.31"
---
Should never appear.`
    );

    writePost(
      root,
      '2026-11-02-sync-drift',
      `---
title: "레이더-카메라 타임스탬프 드리프트 보정"
date: "2026-11-02"
authors:
  - "Seungeun Kim"
  - "Jae-Ho Choi"
---
장시간 멀티모달 레코딩에서 하드웨어 트리거 없이 프레임 동기가 밀리던 원인과 ROS2 보정 파이프라인을 정리합니다.

## 두 번째 섹션
추가 설명입니다.`
    );

    writePost(
      root,
      '2026-12-15-rf-penetration',
      `---
title: "mmWave 재질별 투과 실험"
date: "2026.12.15"
authors: "Seungeun Kim"
summary: "복층유리 다중 반사 원인 분석"
---
본문 내용입니다.`
    );

    writePost(
      root,
      '2026-12-20-draft-note',
      `---
title: "작성 중인 실험 노트"
date: "2026.12.20"
draft: true
---
로컬에서만 보여야 합니다.`
    );

    const buildPosts = await compileAllPosts({
      blogRoot: root,
      basePath: '/',
      mode: 'build',
    });

    expect(buildPosts.map((p) => p.slug)).toEqual(['rf-penetration', 'sync-drift']);
    expect(buildPosts[0].date).toBe('2026.12.15');
    expect(buildPosts[0].authors).toEqual(['Seungeun Kim']);
    expect(buildPosts[0].summary).toBe('복층유리 다중 반사 원인 분석');

    expect(buildPosts[1].date).toBe('2026.11.02');
    expect(buildPosts[1].authors).toEqual(['Seungeun Kim', 'Jae-Ho Choi']);
    expect(buildPosts[1].summary).toContain('장시간 멀티모달 레코딩에서 하드웨어 트리거 없이');

    const devPosts = await compileAllPosts({
      blogRoot: root,
      basePath: '/',
      mode: 'dev',
    });
    expect(devPosts.map((p) => p.slug)).toEqual([
      'draft-note',
      'rf-penetration',
      'sync-drift',
    ]);
    expect(devPosts[0].draft).toBe(true);
  });

  it('resolves co-located relative images with spaces and Korean characters in markdown and raw HTML under non-root basePath', async () => {
    const root = makeTempBlogRoot();
    writePost(
      root,
      '2026-12-15-rf-test',
      `---
title: "한글 파일명 이미지 테스트"
date: "2026.12.15"
thumbnail: "./실험 셋업 (1).png"
---
![셋업 사진](./%EC%8B%A4%ED%97%98%20%EC%85%8B%EC%97%85%20(1).png)

<div class="blog-grid-2">
  <img src="./실험 셋업 (1).png" alt="직접 태그" />
</div>`,
      {
        '실험 셋업 (1).png': Buffer.from('fake-png-bytes'),
      }
    );

    const [post] = await compileAllPosts({
      blogRoot: root,
      basePath: '/lab/',
      mode: 'build',
    });

    const expectedUrl =
      '/lab/blog-assets/rf-test/' + encodeURIComponent('실험 셋업 (1).png');
    expect(post.thumbnail).toBe(expectedUrl);
    expect(post.html).toContain(`src="${expectedUrl}"`);
    expect(post.assets).toHaveLength(1);
    expect(fs.existsSync(post.assets[0].absolutePath)).toBe(true);
  });

  it('renders GFM tables, KaTeX math with pipes/underscores, and Shiki dual-theme code blocks without mangling', async () => {
    const root = makeTempBlogRoot();
    writePost(
      root,
      '2026-12-15-math-code',
      `---
title: "수식과 코드 검증"
date: "2026.12.15"
---
인라인 수식 $|\\mathbf{H}(f)|_2^2 + x_i * y_i$ 확인.

$$
\\theta_{\\text{opt}} = 15^\\circ
$$

| 재질 | 감쇠 |
| --- | --- |
| 유리 | -11.8 dB |

\`\`\`python
import numpy as np
x = np.fft.fft([1, 2, 3])
\`\`\`
`
    );

    const [post] = await compileAllPosts({
      blogRoot: root,
      basePath: '/',
      mode: 'build',
    });

    expect(post.html).toContain('<table>');
    expect(post.html).toContain('-11.8 dB');
    expect(post.html).toContain('class="katex"');
    expect(post.html).toContain('--shiki-dark');
    expect(post.html).toContain('data-language="python"');
  });

  it('assigns deterministic heading ids to h2 and h3 elements and preserves optional category frontmatter', async () => {
    const root = makeTempBlogRoot();
    writePost(
      root,
      '2026-12-15-headings',
      `---
title: "Heading Anchor Test"
date: "2026.12.15"
category: "Dataset Engineering"
---
## 1. Specular Reflection Analysis

### 1.1 Grazing Angle Setup
`
    );

    const [post] = await compileAllPosts({
      blogRoot: root,
      basePath: '/',
      mode: 'build',
    });

    expect(post.category).toBe('Dataset Engineering');
    expect(post.html).toContain('id="1-specular-reflection-analysis"');
    expect(post.html).toContain('id="11-grazing-angle-setup"');
  });

  it('strips <script> and inline event handlers while keeping <div class="blog-grid-2">, <figure>, and <video>', async () => {
    const root = makeTempBlogRoot();
    writePost(
      root,
      '2026-12-15-sanitize',
      `---
title: "보안 필터 검증"
date: "2026.12.15"
---
<div class="blog-grid-2">
  <figure>
    <img src="./a.png" alt="fig" onerror="alert(1)" />
    <figcaption>Figure 1. 캡션</figcaption>
  </figure>
  <video src="./clip.mp4" controls muted playsinline></video>
</div>
<script>window.hacked = true;</script>
`,
      {
        'a.png': Buffer.from('png'),
        'clip.mp4': Buffer.from('mp4'),
      }
    );

    const [post] = await compileAllPosts({
      blogRoot: root,
      basePath: '/',
      mode: 'build',
    });

    expect(post.html).not.toContain('<script');
    expect(post.html).not.toContain('onerror');
    expect(post.html).toContain('class="blog-grid-2"');
    expect(post.html).toContain('<figcaption>Figure 1. 캡션</figcaption>');
    expect(post.html).toContain('<video');
  });

  it('injects post-specific OG metadata into index.html template and appends blog URLs to sitemap.xml', () => {
    const template = `<!doctype html><html><head>
      <title>IRS Lab — Intelligent Radio Sensing Lab @ DGIST</title>
      <meta name="description" content="Default desc" />
      <link rel="canonical" href="https://dgist-irslab.github.io/" />
      <meta property="og:title" content="Default title" />
      <meta property="og:description" content="Default desc" />
      <meta property="og:url" content="https://dgist-irslab.github.io/" />
      <meta name="twitter:title" content="Default title" />
      <meta name="twitter:description" content="Default desc" />
    </head><body><div id="root"></div></body></html>`;

    const meta = {
      slug: 'rf-penetration',
      folderName: '2026-12-15-rf-penetration',
      title: 'mmWave 데이터셋 수집기',
      date: '2026.12.15',
      sortKey: '2026-12-15',
      authors: ['Seungeun Kim'],
      summary: '복층유리 투과 실험 기록',
      thumbnail: '/blog-assets/rf-penetration/setup.png',
      draft: false,
    };

    const html = buildPostOgHtml(
      template,
      meta,
      'https://dgist-irslab.github.io',
      '/'
    );
    expect(html).toContain('<title>mmWave 데이터셋 수집기 — Research Notes | IRS Lab @ DGIST</title>');
    expect(html).toContain(
      'content="https://dgist-irslab.github.io/notes/rf-penetration"'
    );
    expect(html).toContain(
      'property="og:image" content="https://dgist-irslab.github.io/blog-assets/rf-penetration/setup.png"'
    );

    const indexHtml = buildBlogIndexOgHtml(
      template,
      'https://dgist-irslab.github.io',
      '/'
    );
    expect(indexHtml).toContain('<title>Research Notes — IRS Lab @ DGIST</title>');

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://dgist-irslab.github.io/</loc>\n  </url>\n</urlset>`;
    const updatedSitemap = appendPostsToSitemap(
      sitemap,
      [meta],
      'https://dgist-irslab.github.io',
      '/'
    );
    expect(updatedSitemap).toContain('<loc>https://dgist-irslab.github.io/notes</loc>');
    expect(updatedSitemap).toContain(
      '<loc>https://dgist-irslab.github.io/notes/rf-penetration</loc>'
    );
  });

  it('renders single-line $$...$$ paragraphs as katex-display block math', async () => {
    const root = makeTempBlogRoot();
    writePost(
      root,
      '2026-12-15-single-line-math',
      `---
title: "Single line display math"
date: "2026.12.15"
---
$$\\theta = 15^\\circ$$
`
    );

    const [post] = await compileAllPosts({
      blogRoot: root,
      basePath: '/',
      mode: 'build',
    });

    expect(post.html).toContain('katex-display');
  });

  it('preserves literal $& and $$ in OG meta tags and sanitizes slashes/.. in frontmatter.slug', async () => {
    const root = makeTempBlogRoot();
    writePost(
      root,
      '2026-12-15-slug-check',
      `---
title: "수식 $$P_r$$ 및 $& 패턴 검증"
date: "2026.12.15"
slug: "../nested/bad-slug"
summary: "요약에 $$x$$ 와 $& 가 포함됨"
---
본문입니다.
`
    );

    const [post] = await compileAllPosts({
      blogRoot: root,
      basePath: '/',
      mode: 'build',
    });

    expect(post.slug).not.toContain('/');
    expect(post.slug).not.toContain('..');

    const template = `<!doctype html><html><head>
      <title>Default</title>
      <meta name="description" content="Default" />
      <link rel="canonical" href="https://dgist-irslab.github.io/" />
      <meta property="og:type" content="website" />
      <meta property="og:title" content="Default" />
      <meta property="og:description" content="Default" />
      <meta property="og:url" content="https://dgist-irslab.github.io/" />
      <meta name="twitter:title" content="Default" />
      <meta name="twitter:description" content="Default" />
    </head><body></body></html>`;

    const ogHtml = buildPostOgHtml(
      template,
      post,
      'https://dgist-irslab.github.io',
      '/'
    );
    expect(ogHtml).toContain('수식 $$P_r$$ 및 $&amp; 패턴 검증 — Research Notes | IRS Lab @ DGIST');
    expect(ogHtml).toContain('content="요약에 $$x$$ 와 $&amp; 가 포함됨"');
  });

  it('resolves NFC markdown references against NFD Korean filenames on disk', async () => {
    const root = makeTempBlogRoot();
    const nfdFilename = '스크린샷.png'.normalize('NFD');
    const nfcReference = './' + '스크린샷.png'.normalize('NFC');
    // Spy on fs.existsSync / readdirSync so the test proves NFC<->NFD matching even on case/norm-insensitive macOS APFS
    writePost(
      root,
      '2026-12-15-nfd-test',
      `---
title: "NFD 테스트"
date: "2026.12.15"
thumbnail: "${nfcReference}"
---
![캡처](${nfcReference})
`,
      {
        [nfdFilename]: Buffer.from('png'),
      }
    );

    const postDir = path.join(root, '2026-12-15-nfd-test');
    const realExistsSync = fs.existsSync;
    const existsSpy = (p: fs.PathLike): boolean => {
      const str = String(p);
      if (str.startsWith(postDir + path.sep) && str.endsWith('.png')) {
        const base = path.basename(str);
        return base === nfdFilename && realExistsSync(p);
      }
      return realExistsSync(p);
    };
    fs.existsSync = existsSpy as typeof fs.existsSync;
    try {
      const [post] = await compileAllPosts({
        blogRoot: root,
        basePath: '/',
        mode: 'build',
      });
      expect(post.assets).toHaveLength(1);
      expect(post.thumbnail).toContain('/blog-assets/nfd-test/');
    } finally {
      fs.existsSync = realExistsSync;
    }
  });

  it('does not let excluded draft: true posts steal slugs from published posts in build mode', async () => {
    const root = makeTempBlogRoot();
    writePost(
      root,
      '2026-12-01-rf-dataset',
      `---
title: "Old Draft"
date: "2026.12.01"
draft: true
---
Draft`
    );
    writePost(
      root,
      '2026-12-15-rf-dataset',
      `---
title: "Published Post"
date: "2026.12.15"
draft: false
---
Published`
    );

    const posts = await compileAllPosts({
      blogRoot: root,
      basePath: '/',
      mode: 'build',
    });
    expect(posts).toHaveLength(1);
    expect(posts[0].slug).toBe('rf-dataset');
  });
});
