import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import 'katex/dist/katex.min.css';
import blogManifest from 'virtual:blog-manifest';
import blogPostLoaders from 'virtual:blog-posts';
import type {
  BlogManifestItem,
  BlogPostPayload,
  ResolvedBlogAuthor,
} from '../types';
import { assetUrl } from '../utils/asset';
import { resolveBlogAuthors } from '../utils/blogAuthors';

interface BlogPostPageProps {
  slug: string;
  onNavigate: (page: string, anchorId?: string) => void;
  postsOverride?: BlogManifestItem[];
  loaderOverride?: () => Promise<{ default: BlogPostPayload | null }>;
}

interface OutlineHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const BylineAuthorCard: React.FC<{
  author: ResolvedBlogAuthor;
  onNavigate: (page: string, anchorId?: string) => void;
}> = ({ author, onNavigate }) => {
  const [imgErr, setImgErr] = useState(false);
  const hasPhoto = Boolean(author.photo && !imgErr);

  const portrait =
    hasPhoto && author.photo ? (
      <img
        src={assetUrl(author.photo)}
        alt={author.displayName}
        loading="lazy"
        decoding="async"
        onError={() => setImgErr(true)}
        className="blog-byline-portrait"
      />
    ) : (
      <span
        className="blog-byline-portrait blog-byline-monogram"
        aria-hidden="true"
      >
        {getInitials(author.displayName)}
      </span>
    );

  const info = (
    <span className="blog-byline-text">
      <span
        className={
          author.isLabMember ? 'blog-byline-name is-lab' : 'blog-byline-name'
        }
      >
        {author.displayName}
      </span>
      {author.roleTitle && (
        <span className="blog-byline-role">{author.roleTitle}</span>
      )}
    </span>
  );

  if (author.isLabMember && author.personId) {
    const handleClick = () => {
      if (author.isPI) {
        onNavigate('pi');
      } else {
        onNavigate('members', author.personId);
      }
    };
    return (
      <button
        type="button"
        className="blog-byline-author is-interactive"
        onClick={handleClick}
        title={`View ${author.displayName}'s profile`}
      >
        {portrait}
        {info}
      </button>
    );
  }

  return (
    <div className="blog-byline-author">
      {portrait}
      {info}
    </div>
  );
};

export const BlogPostPage: React.FC<BlogPostPageProps> = ({
  slug,
  onNavigate,
  postsOverride,
  loaderOverride,
}) => {
  const posts = postsOverride ?? blogManifest;
  const loader = useMemo(
    () => loaderOverride ?? blogPostLoaders[slug],
    [loaderOverride, slug]
  );

  const [loadedResult, setLoadedResult] = useState<{
    slug: string;
    post: BlogPostPayload | null;
  } | null>(null);
  const [scrolledHeadingId, setScrolledHeadingId] = useState<string>('');
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);

  const proseRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!loader) return;
    let cancelled = false;

    loader()
      .then((mod) => {
        if (cancelled) return;
        setLoadedResult({
          slug,
          post: mod && mod.default ? mod.default : null,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedResult({ slug, post: null });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loader, slug]);

  const post =
    loader && loadedResult?.slug === slug ? loadedResult.post : null;
  const status: 'loading' | 'ready' | 'missing' = !loader
    ? 'missing'
    : loadedResult?.slug !== slug
      ? 'loading'
      : post
        ? 'ready'
        : 'missing';

  const proseMarkup = useMemo(
    () => (post ? { __html: post.html } : undefined),
    [post]
  );

  const headings = useMemo<OutlineHeading[]>(() => {
    if (!post || typeof DOMParser === 'undefined') return [];
    const doc = new DOMParser().parseFromString(post.html, 'text/html');
    const extracted: OutlineHeading[] = [];
    for (const el of Array.from(doc.querySelectorAll('h2[id], h3[id]'))) {
      const text = (el.textContent ?? '').trim();
      if (el.id && text) {
        extracted.push({
          id: el.id,
          text,
          level: el.tagName === 'H3' ? 3 : 2,
        });
      }
    }
    return extracted;
  }, [post]);

  const activeHeadingId =
    scrolledHeadingId && headings.some((h) => h.id === scrolledHeadingId)
      ? scrolledHeadingId
      : headings[0]?.id ?? '';

  // Track active section heading on scroll
  useEffect(() => {
    if (!post || headings.length < 2) return;

    const handleScroll = () => {
      const container = proseRef.current;
      if (!container) return;
      const headingEls = Array.from(
        container.querySelectorAll<HTMLElement>('h2[id], h3[id]')
      );
      if (headingEls.length === 0) return;
      let current = headingEls[0].id;
      for (const el of headingEls) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= 110) {
          current = el.id;
        } else {
          break;
        }
      }
      setScrolledHeadingId(current);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [post, headings.length]);

  // Lightbox Escape key & scroll lock
  useEffect(() => {
    if (!lightboxImage) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxImage(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxImage]);

  const handleProseClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const copyBtn = target.closest('.blog-code-copy') as HTMLButtonElement | null;
    if (copyBtn) {
      const codeBlock = copyBtn.closest('.blog-code-block');
      const codeText =
        codeBlock?.querySelector('pre code')?.textContent ??
        codeBlock?.querySelector('pre')?.textContent ??
        '';
      navigator.clipboard?.writeText(codeText).catch(() => {});
      copyBtn.textContent = 'Copied';
      window.setTimeout(() => {
        copyBtn.textContent = 'Copy';
      }, 1600);
      return;
    }

    const anchor = target.closest('a');
    if (anchor) {
      const href = anchor.getAttribute('href') || '';
      if (href.startsWith('#') && href.length > 1) {
        e.preventDefault();
        let targetId = href.slice(1);
        try {
          targetId = decodeURIComponent(targetId);
        } catch {
          // keep raw id
        }
        const el = document.getElementById(targetId);
        el?.scrollIntoView?.({ behavior: 'smooth' });
      }
      return;
    }

    if (target.tagName === 'IMG') {
      const img = target as HTMLImageElement;
      if (img.src) {
        setLightboxImage({
          src: img.src,
          alt: img.alt || post?.title || 'Blog figure',
        });
      }
    }
  };

  const scrollToHeading = (id: string) => {
    setScrolledHeadingId(id);
    const el = document.getElementById(id);
    el?.scrollIntoView?.({ behavior: 'smooth' });
  };

  const currentIndex = posts.findIndex((item) => item.slug === slug);
  const newerPost = currentIndex > 0 ? posts[currentIndex - 1] : null;
  const olderPost =
    currentIndex >= 0 && currentIndex < posts.length - 1
      ? posts[currentIndex + 1]
      : null;

  const authors = useMemo(
    () => (post ? resolveBlogAuthors(post.authors) : []),
    [post]
  );

  return (
    <div
      className="blog-post-page-root"
      style={{ paddingBottom: 'var(--space-section)' }}
    >
      <section style={{ paddingTop: 'var(--space-2xl)' }}>
        <div className="container">
          <div className="blog-topbar-row">
            <button
              type="button"
              className="blog-back-btn"
              onClick={() => onNavigate('blog')}
            >
              &larr; All Posts
            </button>
            {post?.category && (
              <>
                <span className="blog-topbar-sep" aria-hidden="true">
                  /
                </span>
                <span className="blog-topbar-cat">{post.category}</span>
              </>
            )}
            {post?.draft && <span className="blog-topbar-draft">DRAFT</span>}
          </div>

          {status === 'missing' && (
            <div style={{ paddingTop: 'var(--space-md)' }}>
              <p className="blog-missing-text">Post not found.</p>
            </div>
          )}

          {status === 'ready' && post && (
            <article>
              <header className="blog-article-header">
                <h1 className="blog-article-title">{post.title}</h1>

                {post.summary && (
                  <p className="blog-article-dek">{post.summary}</p>
                )}

                <div className="blog-byline-bar">
                  <div className="blog-byline-authors">
                    {authors.map((author, idx) => (
                      <BylineAuthorCard
                        key={`${author.raw}-${idx}`}
                        author={author}
                        onNavigate={onNavigate}
                      />
                    ))}
                  </div>

                  <div className="blog-byline-date-block">
                    <span className="blog-byline-date-label">PUBLISHED</span>
                    <span className="blog-byline-date-val">{post.date}</span>
                  </div>
                </div>
              </header>

              <div
                className={`blog-body-layout ${
                  headings.length >= 2 ? 'has-outline' : 'single-col'
                }`}
              >
                <div className="blog-main-column">
                  <div
                    ref={proseRef}
                    className="blog-prose"
                    onClick={handleProseClick}
                    dangerouslySetInnerHTML={proseMarkup}
                  />

                  {(olderPost || newerPost) && (
                    <nav
                      className="blog-adjacent-nav"
                      aria-label="Adjacent blog posts"
                    >
                      <div className="blog-adjacent-cell">
                        {olderPost && (
                          <button
                            type="button"
                            className="blog-adjacent-link"
                            onClick={() => onNavigate(`blog/${olderPost.slug}`)}
                          >
                            <span className="blog-adjacent-eyebrow">
                              &larr; PREVIOUS
                            </span>
                            <span className="blog-adjacent-title">
                              {olderPost.title}
                            </span>
                          </button>
                        )}
                      </div>
                      <div className="blog-adjacent-cell is-next">
                        {newerPost && (
                          <button
                            type="button"
                            className="blog-adjacent-link is-right"
                            onClick={() => onNavigate(`blog/${newerPost.slug}`)}
                          >
                            <span className="blog-adjacent-eyebrow">
                              NEXT &rarr;
                            </span>
                            <span className="blog-adjacent-title">
                              {newerPost.title}
                            </span>
                          </button>
                        )}
                      </div>
                    </nav>
                  )}
                </div>

                {headings.length >= 2 && (
                  <aside
                    className="blog-outline-rail"
                    aria-label="Table of contents"
                  >
                    <div className="blog-outline-sticky">
                      <div className="blog-outline-heading">CONTENTS</div>
                      <ul className="blog-outline-list">
                        {headings.map((h) => (
                          <li
                            key={h.id}
                            className={`blog-outline-item level-${h.level}`}
                          >
                            <button
                              type="button"
                              onClick={() => scrollToHeading(h.id)}
                              className={`blog-outline-btn ${
                                activeHeadingId === h.id ? 'is-active' : ''
                              }`}
                            >
                              {h.text}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </aside>
                )}
              </div>
            </article>
          )}
        </div>
      </section>

      {lightboxImage &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="blog-fig-modal-backdrop"
            onClick={() => setLightboxImage(null)}
            role="dialog"
            aria-modal="true"
            aria-label={lightboxImage.alt}
          >
            <div
              className="blog-fig-modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="blog-fig-modal-header">
                <h4 className="blog-fig-modal-title">{lightboxImage.alt}</h4>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  className="blog-fig-modal-close"
                  aria-label="Close figure preview"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="blog-fig-modal-stage">
                <img
                  src={lightboxImage.src}
                  alt={lightboxImage.alt}
                  className="blog-fig-modal-img"
                />
              </div>
            </div>
          </div>,
          document.body
        )}

      <style>{`
        .blog-topbar-row {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 22px;
          flex-wrap: wrap;
        }

        .blog-back-btn {
          display: inline-flex;
          align-items: center;
          background: none;
          border: none;
          padding: 0;
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.8rem;
          font-weight: 500;
          color: #64748b;
          cursor: pointer;
          transition: color var(--transition-fast);
        }

        [data-theme='dark'] .blog-back-btn {
          color: #94a3b8;
        }

        .blog-back-btn:hover {
          color: var(--color-accent);
        }

        .blog-topbar-sep {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.78rem;
          color: var(--color-border-strong);
        }

        .blog-topbar-cat {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.76rem;
          font-weight: 500;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #64748b;
        }

        [data-theme='dark'] .blog-topbar-cat {
          color: #94a3b8;
        }

        .blog-topbar-draft {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.74rem;
          font-weight: 600;
          letter-spacing: 0.05em;
          color: var(--color-accent);
        }

        .blog-missing-text {
          font-family: var(--font-sans);
          font-size: var(--text-body);
          color: #64748b;
        }

        .blog-article-header {
          max-width: 820px;
          margin-bottom: 34px;
        }

        .blog-article-title {
          font-family: var(--font-heading);
          font-size: clamp(1.65rem, 2.7vw, 2.15rem);
          font-weight: 700;
          line-height: 1.23;
          letter-spacing: -0.028em;
          color: var(--color-text-primary);
          margin: 0 0 14px 0;
        }

        .blog-article-dek {
          font-family: var(--font-sans);
          font-size: 1.03rem;
          line-height: 1.62;
          color: #475569;
          margin: 0 0 24px 0;
          max-width: 740px;
        }

        [data-theme='dark'] .blog-article-dek {
          color: #cbd5e1;
        }

        /* Author & Publication Byline Bar (Distill / BAIR style) */
        .blog-byline-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          flex-wrap: wrap;
          padding: 15px 0;
          border-top: 1px solid var(--color-border);
          border-bottom: 1px solid var(--color-border);
        }

        .blog-byline-authors {
          display: flex;
          align-items: center;
          gap: 22px;
          flex-wrap: wrap;
        }

        .blog-byline-author {
          display: inline-flex;
          align-items: center;
          gap: 11px;
          background: none;
          border: none;
          padding: 0;
          text-align: left;
        }

        .blog-byline-author.is-interactive {
          cursor: pointer;
        }

        .blog-byline-portrait {
          width: 38px;
          height: 38px;
          border-radius: 4px;
          object-fit: cover;
          object-position: center 20%;
          border: 1px solid var(--color-border);
          background-color: var(--color-bg-tertiary);
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: border-color var(--transition-fast);
        }

        .blog-byline-author.is-interactive:hover .blog-byline-portrait {
          border-color: var(--color-accent);
        }

        .blog-byline-monogram {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.76rem;
          font-weight: 600;
          color: #64748b;
        }

        .blog-byline-text {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .blog-byline-name {
          font-family: var(--font-sans);
          font-size: 0.9rem;
          font-weight: 600;
          line-height: 1.25;
          color: var(--color-text-primary);
          transition: color var(--transition-fast);
        }

        .blog-byline-author.is-interactive:hover .blog-byline-name {
          color: var(--color-accent);
        }

        .blog-byline-role {
          font-family: var(--font-sans);
          font-size: 0.78rem;
          line-height: 1.25;
          color: #64748b;
        }

        [data-theme='dark'] .blog-byline-role {
          color: #94a3b8;
        }

        .blog-byline-date-block {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 2px;
        }

        .blog-byline-date-label {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.68rem;
          letter-spacing: 0.06em;
          color: #64748b;
        }

        [data-theme='dark'] .blog-byline-date-label {
          color: #94a3b8;
        }

        .blog-byline-date-val {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.84rem;
          font-weight: 500;
          font-variant-numeric: tabular-nums;
          color: var(--color-text-primary);
        }

        @media (max-width: 640px) {
          .blog-byline-date-block {
            align-items: flex-start;
          }
        }

        /* 2-Column Body Layout (Prose + Unboxed Right Outline on Wide Screens) */
        .blog-body-layout {
          display: grid;
          grid-template-columns: minmax(0, 740px);
          gap: 56px;
          align-items: start;
        }

        @media (min-width: 1080px) {
          .blog-body-layout.has-outline {
            grid-template-columns: minmax(0, 740px) 210px;
          }
        }

        .blog-outline-rail {
          display: none;
        }

        @media (min-width: 1080px) {
          .blog-outline-rail {
            display: block;
            position: sticky;
            top: calc(var(--header-height) + 28px);
          }
        }

        .blog-outline-sticky {
          border-left: 1px solid var(--color-border);
          padding-left: 14px;
        }

        .blog-outline-heading {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.7rem;
          font-weight: 600;
          letter-spacing: 0.07em;
          color: #64748b;
          margin-bottom: 10px;
        }

        [data-theme='dark'] .blog-outline-heading {
          color: #94a3b8;
        }

        .blog-outline-list {
          list-style: none;
          padding: 0;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 7px;
        }

        .blog-outline-item.level-3 {
          padding-left: 10px;
        }

        .blog-outline-btn {
          background: none;
          border: none;
          padding: 0;
          text-align: left;
          font-family: var(--font-sans);
          font-size: 0.81rem;
          line-height: 1.38;
          color: #64748b;
          cursor: pointer;
          transition: color var(--transition-fast);
        }

        [data-theme='dark'] .blog-outline-btn {
          color: #94a3b8;
        }

        .blog-outline-btn:hover {
          color: var(--color-text-primary);
        }

        .blog-outline-btn.is-active {
          color: var(--color-accent);
          font-weight: 600;
        }

        /* Editorial Prose Typography */
        .blog-prose {
          font-family: var(--font-sans);
          font-size: 0.97rem;
          line-height: 1.78;
          color: var(--color-text-primary);
          overflow-wrap: break-word;
        }

        .blog-prose > *:first-child {
          margin-top: 0;
        }

        .blog-prose p {
          margin: 0 0 18px 0;
        }

        .blog-prose h2 {
          font-family: var(--font-heading);
          font-size: 1.32rem;
          font-weight: 650;
          line-height: 1.3;
          letter-spacing: -0.02em;
          color: var(--color-text-primary);
          margin: 38px 0 13px 0;
          scroll-margin-top: calc(var(--header-height) + 20px);
        }

        .blog-prose h3 {
          font-family: var(--font-heading);
          font-size: 1.08rem;
          font-weight: 600;
          line-height: 1.38;
          letter-spacing: -0.01em;
          color: var(--color-text-primary);
          margin: 26px 0 9px 0;
          scroll-margin-top: calc(var(--header-height) + 20px);
        }

        .blog-prose ul,
        .blog-prose ol {
          padding-left: 22px;
          margin: 0 0 18px 0;
        }

        .blog-prose li {
          margin-bottom: 6px;
        }

        .blog-prose a {
          color: var(--color-accent);
          text-decoration: none;
        }

        .blog-prose a:hover {
          text-decoration: underline;
        }

        .blog-prose blockquote {
          margin: 20px 0;
          padding: 2px 0 2px 15px;
          border-left: 2px solid var(--color-accent);
          color: #475569;
        }

        [data-theme='dark'] .blog-prose blockquote {
          color: #cbd5e1;
        }

        .blog-prose blockquote p:last-child {
          margin-bottom: 0;
        }

        .blog-prose hr {
          border: none;
          border-top: 1px solid var(--color-border);
          margin: 32px 0;
        }

        /* Booktabs Academic Tables */
        .blog-prose table {
          width: 100%;
          border-collapse: collapse;
          margin: 22px 0 26px;
          font-size: 0.91rem;
          line-height: 1.5;
          border-top: 1.5px solid var(--color-text-primary);
          border-bottom: 1.5px solid var(--color-text-primary);
        }

        .blog-prose th {
          text-align: left;
          font-weight: 600;
          padding: 9px 11px;
          border-bottom: 1px solid var(--color-border-strong);
          color: var(--color-text-primary);
        }

        .blog-prose td {
          padding: 8px 11px;
          border-bottom: 1px solid var(--color-border);
          color: var(--color-text-primary);
        }

        .blog-prose tbody tr:last-child td {
          border-bottom: none;
        }

        /* Figures, Images, Videos & 2-Column Side-by-Side Comparison Grid */
        .blog-prose figure {
          margin: 22px 0 24px;
        }

        .blog-prose img,
        .blog-prose video {
          max-width: 100%;
          height: auto;
          display: block;
          border: 1px solid var(--color-border);
          border-radius: 4px;
          background-color: var(--color-surface);
        }

        .blog-prose img {
          cursor: zoom-in;
        }

        .blog-prose figcaption {
          font-size: 0.82rem;
          line-height: 1.55;
          color: #64748b;
          margin-top: 8px;
        }

        [data-theme='dark'] .blog-prose figcaption {
          color: #94a3b8;
        }

        .blog-prose .blog-grid-2 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          margin: 22px 0 24px;
          align-items: start;
        }

        .blog-prose .blog-grid-2 figure {
          margin: 0;
        }

        @media (max-width: 640px) {
          .blog-prose .blog-grid-2 {
            grid-template-columns: 1fr;
          }
          .blog-prose table {
            display: block;
            overflow-x: auto;
          }
        }

        /* Inline Code & Engineering Code Blocks with Language Topbar */
        .blog-prose :not(pre) > code {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.86em;
          padding: 0.14em 0.38em;
          border-radius: 3px;
          background-color: var(--color-code-bg);
          color: var(--color-code-text);
        }

        .blog-code-block {
          margin: 20px 0 24px;
          border: 1px solid var(--color-border);
          border-radius: 5px;
          overflow: hidden;
          background-color: var(--color-code-bg);
        }

        .blog-code-topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 6px 14px;
          border-bottom: 1px solid var(--color-border);
          background-color: color-mix(in srgb, var(--color-code-bg) 70%, var(--color-bg));
        }

        .blog-code-lang {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.73rem;
          font-weight: 500;
          text-transform: lowercase;
          color: #64748b;
        }

        [data-theme='dark'] .blog-code-lang {
          color: #94a3b8;
        }

        .blog-code-copy {
          background: transparent;
          border: none;
          padding: 2px 4px;
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.73rem;
          color: #64748b;
          cursor: pointer;
          transition: color var(--transition-fast);
        }

        [data-theme='dark'] .blog-code-copy {
          color: #94a3b8;
        }

        .blog-code-copy:hover {
          color: var(--color-text-primary);
        }

        .blog-prose pre {
          margin: 0;
          padding: 14px 16px;
          border: none;
          background-color: transparent !important;
          overflow-x: auto;
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.85rem;
          line-height: 1.62;
        }

        .blog-prose pre code {
          font-family: inherit;
          background: transparent;
          padding: 0;
        }

        .blog-prose .shiki,
        .blog-prose .shiki span {
          color: var(--shiki-light, var(--color-code-text));
          background-color: transparent !important;
        }

        [data-theme='dark'] .blog-prose .shiki,
        [data-theme='dark'] .blog-prose .shiki span {
          color: var(--shiki-dark, var(--color-code-text)) !important;
          background-color: transparent !important;
        }

        /* KaTeX Math Overflow Safety */
        .blog-prose .katex-display {
          overflow-x: auto;
          overflow-y: hidden;
          padding: 6px 0;
          margin: 20px 0;
        }

        /* Bottom Previous / Next Post Navigation */
        .blog-adjacent-nav {
          margin-top: 48px;
          padding-top: 22px;
          border-top: 1px solid var(--color-border);
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }

        @media (max-width: 640px) {
          .blog-adjacent-nav {
            grid-template-columns: 1fr;
          }
        }

        .blog-adjacent-cell.is-next {
          display: flex;
          justify-content: flex-end;
        }

        @media (max-width: 640px) {
          .blog-adjacent-cell.is-next {
            justify-content: flex-start;
          }
        }

        .blog-adjacent-link {
          display: flex;
          flex-direction: column;
          gap: 4px;
          background: none;
          border: none;
          padding: 0;
          cursor: pointer;
          text-align: left;
        }

        .blog-adjacent-link.is-right {
          align-items: flex-end;
          text-align: right;
        }

        @media (max-width: 640px) {
          .blog-adjacent-link.is-right {
            align-items: flex-start;
            text-align: left;
          }
        }

        .blog-adjacent-eyebrow {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.72rem;
          letter-spacing: 0.05em;
          color: #64748b;
        }

        [data-theme='dark'] .blog-adjacent-eyebrow {
          color: #94a3b8;
        }

        .blog-adjacent-title {
          font-family: var(--font-sans);
          font-size: 0.94rem;
          font-weight: 600;
          line-height: 1.38;
          color: var(--color-text-primary);
          transition: color var(--transition-fast);
        }

        .blog-adjacent-link:hover .blog-adjacent-title {
          color: var(--color-accent);
        }

        /* Fullscreen Figure Preview Modal */
        .blog-fig-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 10000;
          background-color: rgba(15, 23, 42, 0.6);
          backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(16px, 3vw, 32px);
        }

        .blog-fig-modal-card {
          width: 100%;
          max-width: 880px;
          max-height: 88vh;
          background-color: var(--color-surface-elevated);
          border: 1px solid var(--color-border);
          border-radius: 6px;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .blog-fig-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 16px;
          border-bottom: 1px solid var(--color-border);
        }

        .blog-fig-modal-title {
          margin: 0;
          font-family: var(--font-sans);
          font-size: 0.92rem;
          font-weight: 600;
          color: var(--color-text-primary);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .blog-fig-modal-close {
          background: none;
          border: none;
          padding: 4px;
          color: var(--color-text-primary);
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          opacity: 0.7;
        }

        .blog-fig-modal-close:hover {
          opacity: 1;
        }

        .blog-fig-modal-stage {
          padding: 16px;
          overflow: auto;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: var(--color-bg);
        }

        .blog-fig-modal-img {
          max-width: 100%;
          max-height: calc(88vh - 84px);
          width: auto;
          height: auto;
          object-fit: contain;
          display: block;
        }
      `}</style>
    </div>
  );
};
