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
    title: 'What Breaks When Collecting Through-Wall mmWave Datasets',
    date: '2026.12.15',
    category: 'Dataset Engineering',
    authors: ['Seungeun Kang', 'External Guest'],
    summary: 'Measuring specular saturation and multipath ghosts across drywall, plywood, and double-pane glass.',
    thumbnail: '/blog-assets/rf-penetration/after.svg',
    draft: true,
  },
  {
    slug: 'sync-drift',
    title: 'Eliminating Timestamp Drift in Long-Horizon Radar-Camera Captures',
    date: '2026.11.28',
    category: 'Multimodal Systems',
    authors: ['Jae-Ho Choi'],
    summary: 'Software clock-skew compensation for continuous ROS 2 recordings without hardware triggers.',
    draft: false,
  },
];

describe('BlogPage', () => {
  it('renders a quiet English empty state when 0 posts exist without filter bars, search inputs, or pill badges', () => {
    const onNavigate = vi.fn();
    const { container } = render(
      <BlogPage onNavigate={onNavigate} postsOverride={[]} />
    );

    expect(
      screen.getByRole('heading', { name: 'Research Notes' })
    ).toBeTruthy();
    expect(screen.getByText('New research notes coming soon.')).toBeTruthy();
    expect(
      screen.getByText(
        /Technical notes, experimental findings, and dataset insights from IRS Lab/
      )
    ).toBeTruthy();
    expect(container.querySelector('input[type="search"]')).toBeNull();
    expect(container.querySelector('.pub-badge')).toBeNull();
  });

  it('renders figure and no-figure rows and author portraits from people.ts without category or draft micro-labels', () => {
    const onNavigate = vi.fn();
    const { container } = render(
      <BlogPage onNavigate={onNavigate} postsOverride={samplePosts} />
    );

    const entries = container.querySelectorAll('.blog-entry');
    expect(entries).toHaveLength(2);
    expect(entries[0].classList.contains('has-figure')).toBe(true);
    expect(entries[1].classList.contains('no-figure')).toBe(true);
    expect(entries[1].querySelector('.blog-figure-slot')).toBeNull();

    const authorPortraits = container.querySelectorAll('.blog-author-portrait');
    expect(authorPortraits.length).toBeGreaterThanOrEqual(2);

    const boldAuthors = Array.from(
      container.querySelectorAll('.blog-author-lab')
    ).map((el) => el.textContent);
    expect(boldAuthors).toContain('Seungeun Kang');
    expect(boldAuthors).toContain('Jae-Ho Choi');
    expect(boldAuthors).not.toContain('External Guest');

    expect(container.textContent).not.toContain('DRAFT');
    expect(container.textContent).not.toContain('Dataset Engineering');

    fireEvent.click(entries[0]);
    expect(onNavigate).toHaveBeenCalledWith('notes/rf-penetration');
  });
});

describe('BlogPostPage', () => {
  it('renders English article header with clickable lab author cards, post HTML, adjacent links, and figure zoom modal', async () => {
    const onNavigate = vi.fn();
    const payload: BlogPostPayload = {
      ...samplePosts[0],
      html: `<h2 id="1-measured-attenuation">1. Measured Attenuation</h2>
<p>Body paragraph.</p>
<table><thead><tr><th>Material</th><th>Loss</th></tr></thead><tbody><tr><td>Double Glass</td><td>-11.8 dB</td></tr></tbody></table>
<figure><img src="/blog-assets/rf-penetration/after.svg" alt="15 deg tilt spectrum" /><figcaption>Fig 1</figcaption></figure>
<div class="blog-code-block"><div class="blog-code-topbar"><span class="blog-code-lang">python</span><button type="button" class="blog-code-copy" aria-label="Copy code">Copy</button></div><pre class="shiki" data-language="python"><code>clean = raw - clutter</code></pre></div>`,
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
          name: /What Breaks When Collecting Through-Wall mmWave Datasets/,
        })
      ).toBeTruthy();
    });

    expect(screen.getByText('-11.8 dB')).toBeTruthy();
    expect(screen.getByText('Integrated M.S./Ph.D. Student')).toBeTruthy();
    expect(screen.getByText('python')).toBeTruthy();
    expect(screen.queryByText('PUBLISHED')).toBeNull();
    expect(screen.queryByText('DRAFT')).toBeNull();
    expect(screen.queryByText('Dataset Engineering')).toBeNull();
    expect(
      screen.queryByText(/Measuring specular saturation and multipath ghosts/)
    ).toBeNull();

    // Clicking lab author card navigates to Members anchor
    fireEvent.click(screen.getByRole('button', { name: /Seungeun Kang/i }));
    expect(onNavigate).toHaveBeenCalledWith('members', 'seungeun-kang');

    // Click prose image -> opens fullscreen lightbox portal
    const proseImg = screen.getByAltText('15 deg tilt spectrum');
    fireEvent.click(proseImg);
    expect(screen.getByRole('dialog')).toBeTruthy();

    // Escape closes lightbox
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    // Adjacent post navigation
    fireEvent.click(
      screen.getByRole('button', {
        name: /Eliminating Timestamp Drift in Long-Horizon Radar-Camera Captures/,
      })
    );
    expect(onNavigate).toHaveBeenCalledWith('notes/sync-drift');

    // Back to Research Notes list
    fireEvent.click(screen.getByRole('button', { name: /Research Notes/i }));
    expect(onNavigate).toHaveBeenCalledWith('notes');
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
