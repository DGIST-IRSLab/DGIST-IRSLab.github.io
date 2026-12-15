// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BlogManifestItem, BlogPostPayload } from '../../types';
import { BlogPage } from '../BlogPage';
import { BlogPostPage } from '../BlogPostPage';

afterEach(() => {
  cleanup();
});

const samplePosts: BlogManifestItem[] = [
  {
    slug: 'rf-penetration',
    title: 'mmWave 재질별 투과 특성과 실험 셋업 개선',
    date: '2026.12.15',
    authors: ['Seungeun Kang', 'External Guest'],
    summary: '유리·합판 투과 신호 감쇠 비교 기록',
    thumbnail: '/blog-assets/rf-penetration/after.svg',
    draft: true,
  },
  {
    slug: 'sync-drift',
    title: '레이더-카메라 타임스탬프 드리프트 보정',
    date: '2026.11.28',
    authors: ['Jae-Ho Choi'],
    summary: '장시간 수집 프레임 밀림 보정 노트',
    draft: false,
  },
];

describe('BlogPage', () => {
  it('renders a quiet empty state when 0 posts exist without filter bars, search inputs, or badges', () => {
    const onNavigate = vi.fn();
    const { container } = render(
      <BlogPage onNavigate={onNavigate} postsOverride={[]} />
    );

    expect(screen.getByRole('heading', { name: 'Blog' })).toBeTruthy();
    expect(screen.getByText('아직 게시된 글이 없습니다.')).toBeTruthy();
    expect(container.querySelector('input[type="search"]')).toBeNull();
    expect(container.querySelector('.pub-badge')).toBeNull();
  });

  it('renders figure and no-figure rows, bolds IRS Lab authors, marks drafts, and omits AI-blog cliches', () => {
    const onNavigate = vi.fn();
    const { container } = render(
      <BlogPage onNavigate={onNavigate} postsOverride={samplePosts} />
    );

    const entries = container.querySelectorAll('.blog-entry');
    expect(entries).toHaveLength(2);
    expect(entries[0].classList.contains('has-figure')).toBe(true);
    expect(entries[1].classList.contains('no-figure')).toBe(true);
    expect(entries[1].querySelector('img')).toBeNull();

    const boldAuthors = Array.from(
      container.querySelectorAll('.blog-author-lab')
    ).map((el) => el.textContent);
    expect(boldAuthors).toContain('Seungeun Kang');
    expect(boldAuthors).toContain('Jae-Ho Choi');
    expect(boldAuthors).not.toContain('External Guest');

    expect(screen.getByText('[Draft]')).toBeTruthy();
    expect(container.textContent).not.toContain('min read');

    fireEvent.click(entries[0]);
    expect(onNavigate).toHaveBeenCalledWith('blog/rf-penetration');
  });
});

describe('BlogPostPage', () => {
  it('loads post HTML, navigates back and to adjacent posts, and opens/closes the figure zoom modal on image click', async () => {
    const onNavigate = vi.fn();
    const payload: BlogPostPayload = {
      ...samplePosts[0],
      html: `<p>본문 단락입니다.</p>
<table><thead><tr><th>재질</th><th>감쇠</th></tr></thead><tbody><tr><td>유리</td><td>-11.8 dB</td></tr></tbody></table>
<figure><img src="/blog-assets/rf-penetration/after.svg" alt="15도 틸팅 스펙트럼" /><figcaption>Fig 1</figcaption></figure>
<pre class="shiki"><code>clean = raw - clutter</code></pre>`,
    };

    render(
      <BlogPostPage
        slug="rf-penetration"
        onNavigate={onNavigate}
        postsOverride={samplePosts}
        loaderOverride={() => Promise.resolve({ default: payload })}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /mmWave 재질별 투과 특성과 실험 셋업 개선/,
        })
      ).toBeTruthy();
    });

    expect(screen.getByText('-11.8 dB')).toBeTruthy();

    // Click prose image -> opens fullscreen lightbox portal
    const proseImg = screen.getByAltText('15도 틸팅 스펙트럼');
    fireEvent.click(proseImg);
    expect(screen.getByRole('dialog')).toBeTruthy();

    // Escape closes lightbox
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    // Adjacent post navigation
    fireEvent.click(
      screen.getByRole('button', {
        name: /레이더-카메라 타임스탬프 드리프트 보정/,
      })
    );
    expect(onNavigate).toHaveBeenCalledWith('blog/sync-drift');

    // Back to Blog list
    fireEvent.click(screen.getByRole('button', { name: /Blog/ }));
    expect(onNavigate).toHaveBeenCalledWith('blog');
  });

  it('prevents top-level hash navigation on in-post #anchor links and skips lightbox on linked images', async () => {
    const onNavigate = vi.fn();
    const payload: BlogPostPayload = {
      ...samplePosts[0],
      html: `<p><a href="#fn-1" id="fnref-1">[1]</a></p>
<p><a href="https://example.com"><img src="/blog-assets/rf-penetration/after.svg" alt="외부 링크 이미지" /></a></p>
<div id="fn-1">각주 본문</div>`,
    };

    render(
      <BlogPostPage
        slug="rf-penetration"
        onNavigate={onNavigate}
        postsOverride={samplePosts}
        loaderOverride={() => Promise.resolve({ default: payload })}
      />
    );

    const footnoteLink = await screen.findByText('[1]');
    const clickEvent = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    });
    footnoteLink.dispatchEvent(clickEvent);
    expect(clickEvent.defaultPrevented).toBe(true);

    // Linked image should NOT open the zoom modal
    const linkedImg = screen.getByAltText('외부 링크 이미지');
    linkedImg.closest('a')?.addEventListener('click', (ev) => ev.preventDefault());
    fireEvent.click(linkedImg);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
