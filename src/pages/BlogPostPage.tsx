import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import 'katex/dist/katex.min.css';
import blogManifest from 'virtual:blog-manifest';
import blogPostLoaders from 'virtual:blog-posts';
import type { BlogManifestItem, BlogPostPayload } from '../types';
import { resolveBlogAuthors } from '../utils/blogAuthors';

interface BlogPostPageProps {
  slug: string;
  onNavigate: (page: string) => void;
  postsOverride?: BlogManifestItem[];
  loaderOverride?: () => Promise<{ default: BlogPostPayload | null }>;
}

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

  // Attach unobtrusive Copy buttons onto compiled <pre> blocks
  useEffect(() => {
    const container = proseRef.current;
    if (!container || !post) return;

    const preElements = Array.from(container.querySelectorAll('pre'));
    const cleanups: (() => void)[] = [];

    for (const pre of preElements) {
      if (pre.parentElement?.classList.contains('blog-code-wrap')) continue;

      const wrapper = document.createElement('div');
      wrapper.className = 'blog-code-wrap';
      pre.parentNode?.insertBefore(wrapper, pre);
      wrapper.appendChild(pre);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'blog-code-copy';
      copyBtn.textContent = 'Copy';
      copyBtn.setAttribute('aria-label', 'Copy code');

      let timerId: number | null = null;
      const handleCopy = () => {
        const codeText =
          pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
        navigator.clipboard?.writeText(codeText).catch(() => {});
        copyBtn.textContent = 'Copied';
        if (timerId !== null) window.clearTimeout(timerId);
        timerId = window.setTimeout(() => {
          copyBtn.textContent = 'Copy';
        }, 1600);
      };

      copyBtn.addEventListener('click', handleCopy);
      wrapper.appendChild(copyBtn);

      cleanups.push(() => {
        copyBtn.removeEventListener('click', handleCopy);
        if (timerId !== null) window.clearTimeout(timerId);
      });
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [post]);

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
          <div className="blog-article-column">
            <button
              type="button"
              className="blog-back-btn"
              onClick={() => onNavigate('blog')}
            >
              &larr; Blog
            </button>

            {status === 'missing' && (
              <div style={{ paddingTop: 'var(--space-md)' }}>
                <p className="blog-missing-text">
                  요청하신 글을 찾을 수 없습니다.
                </p>
              </div>
            )}

            {status === 'ready' && post && (
              <article>
                <header className="blog-article-header">
                  <h1 className="h1-title blog-article-title">
                    {post.title}
                    {post.draft && (
                      <span className="blog-draft-inline"> [Draft]</span>
                    )}
                  </h1>

                  <div className="blog-article-byline">
                    <span className="blog-article-date">{post.date}</span>
                    {authors.length > 0 && (
                      <>
                        <span aria-hidden="true"> &middot; </span>
                        <span>
                          {authors.map((author, idx) => (
                            <React.Fragment key={`${author.raw}-${idx}`}>
                              <span
                                className={
                                  author.isLabMember
                                    ? 'blog-author-lab'
                                    : 'blog-author-co'
                                }
                              >
                                {author.displayName}
                              </span>
                              {idx < authors.length - 1 ? ', ' : ''}
                            </React.Fragment>
                          ))}
                        </span>
                      </>
                    )}
                  </div>
                </header>

                <div
                  ref={proseRef}
                  className="blog-prose"
                  onClick={handleProseClick}
                  dangerouslySetInnerHTML={{ __html: post.html }}
                />

                {(olderPost || newerPost) && (
                  <nav
                    className="blog-adjacent-nav"
                    aria-label="Adjacent blog posts"
                  >
                    <div>
                      {olderPost && (
                        <button
                          type="button"
                          className="blog-adjacent-link"
                          onClick={() => onNavigate(`blog/${olderPost.slug}`)}
                        >
                          &larr; {olderPost.title}
                        </button>
                      )}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      {newerPost && (
                        <button
                          type="button"
                          className="blog-adjacent-link"
                          onClick={() => onNavigate(`blog/${newerPost.slug}`)}
                        >
                          {newerPost.title} &rarr;
                        </button>
                      )}
                    </div>
                  </nav>
                )}
              </article>
            )}
          </div>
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
        .blog-article-column {
          max-width: 760px;
        }

        .blog-back-btn {
          display: inline-flex;
          align-items: center;
          background: none;
          border: none;
          padding: 0;
          margin-bottom: 20px;
          font-family: var(--font-sans);
          font-size: var(--text-body);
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

        .blog-missing-text {
          font-family: var(--font-sans);
          font-size: var(--text-body);
          color: var(--color-text-primary);
          opacity: 0.7;
        }

        .blog-article-header {
          padding-bottom: 20px;
          border-bottom: 1px solid var(--color-border);
          margin-bottom: 28px;
        }

        .blog-article-title {
          line-height: 1.3;
          margin-bottom: 10px;
          word-break: keep-all;
        }

        .blog-draft-inline {
          font-size: 0.95rem;
          font-weight: 500;
          color: #64748b;
        }

        .blog-article-byline {
          font-family: var(--font-sans);
          font-size: var(--text-body);
          color: #64748b;
          line-height: 1.5;
        }

        [data-theme='dark'] .blog-article-byline {
          color: #94a3b8;
        }

        .blog-article-date {
          font-variant-numeric: tabular-nums;
        }

        .blog-article-byline .blog-author-lab {
          font-weight: 600;
          color: var(--color-text-primary);
        }

        .blog-article-byline .blog-author-co {
          font-weight: 400;
        }

        /* Editorial Prose Typography */
        .blog-prose {
          font-family: var(--font-sans);
          font-size: var(--text-body);
          line-height: 1.75;
          color: var(--color-text-primary);
          word-break: keep-all;
          overflow-wrap: break-word;
        }

        .blog-prose > *:first-child {
          margin-top: 0;
        }

        .blog-prose p {
          margin: 0 0 16px 0;
        }

        .blog-prose h2 {
          font-family: var(--font-heading);
          font-size: var(--text-h2);
          font-weight: 600;
          line-height: 1.3;
          letter-spacing: -0.02em;
          color: var(--color-text-primary);
          margin: 34px 0 12px 0;
        }

        .blog-prose h3 {
          font-family: var(--font-heading);
          font-size: var(--text-h3);
          font-weight: 600;
          line-height: 1.38;
          letter-spacing: -0.01em;
          color: var(--color-text-primary);
          margin: 24px 0 8px 0;
        }

        .blog-prose ul,
        .blog-prose ol {
          padding-left: 22px;
          margin: 0 0 16px 0;
        }

        .blog-prose li {
          margin-bottom: 5px;
        }

        .blog-prose a {
          color: var(--color-accent);
          text-decoration: none;
        }

        .blog-prose a:hover {
          text-decoration: underline;
        }

        .blog-prose blockquote {
          margin: 18px 0;
          padding-left: 14px;
          border-left: 2px solid var(--color-border-strong);
          color: #475569;
        }

        [data-theme='dark'] .blog-prose blockquote {
          color: #cbd5e1;
        }

        .blog-prose hr {
          border: none;
          border-top: 1px solid var(--color-border);
          margin: 28px 0;
        }

        /* Booktabs Academic Tables (No vertical rules or zebra striping) */
        .blog-prose table {
          width: 100%;
          border-collapse: collapse;
          margin: 20px 0 24px;
          font-size: 0.92rem;
          line-height: 1.5;
          border-top: 1.25px solid var(--color-text-primary);
          border-bottom: 1.25px solid var(--color-text-primary);
        }

        .blog-prose th {
          text-align: left;
          font-weight: 600;
          padding: 8px 10px;
          border-bottom: 1px solid var(--color-border-strong);
          color: var(--color-text-primary);
        }

        .blog-prose td {
          padding: 8px 10px;
          border-bottom: 1px solid var(--color-border);
          color: var(--color-text-primary);
        }

        .blog-prose tbody tr:last-child td {
          border-bottom: none;
        }

        /* Figures, Images, Videos & 2-Column Side-by-Side Comparison Grid */
        .blog-prose figure {
          margin: 20px 0 22px;
        }

        .blog-prose img,
        .blog-prose video {
          max-width: 100%;
          height: auto;
          display: block;
          border: 1px solid var(--color-border);
          border-radius: 6px;
          background-color: var(--color-surface);
        }

        .blog-prose img {
          cursor: zoom-in;
        }

        .blog-prose figcaption {
          font-size: 12.5px;
          line-height: 1.5;
          color: #64748b;
          margin-top: 7px;
        }

        [data-theme='dark'] .blog-prose figcaption {
          color: #94a3b8;
        }

        .blog-prose .blog-grid-2 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          margin: 20px 0 22px;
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

        /* Inline Code & Shiki Dual-Theme Code Blocks */
        .blog-prose :not(pre) > code {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.87em;
          padding: 0.15em 0.38em;
          border-radius: 3px;
          background-color: var(--color-code-bg);
          color: var(--color-code-text);
        }

        .blog-code-wrap {
          position: relative;
          margin: 18px 0 22px;
        }

        .blog-prose pre {
          margin: 0;
          padding: 14px 16px;
          border-radius: 4px;
          border: 1px solid var(--color-border);
          background-color: var(--color-code-bg) !important;
          overflow-x: auto;
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.86rem;
          line-height: 1.6;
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

        .blog-code-copy {
          position: absolute;
          top: 8px;
          right: 10px;
          background: transparent;
          border: none;
          padding: 2px 6px;
          font-family: var(--font-sans);
          font-size: 0.76rem;
          color: #64748b;
          cursor: pointer;
          opacity: 0.75;
          transition: opacity var(--transition-fast), color var(--transition-fast);
        }

        .blog-code-copy:hover {
          opacity: 1;
          color: var(--color-text-primary);
        }

        /* KaTeX Math Overflow Safety */
        .blog-prose .katex-display {
          overflow-x: auto;
          overflow-y: hidden;
          padding: 4px 0;
          margin: 18px 0;
        }

        /* Bottom Adjacent Post Links */
        .blog-adjacent-nav {
          margin-top: 44px;
          padding-top: 18px;
          border-top: 1px solid var(--color-border);
          display: flex;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }

        .blog-adjacent-link {
          background: none;
          border: none;
          padding: 0;
          font-family: var(--font-sans);
          font-size: 0.92rem;
          color: #64748b;
          cursor: pointer;
          text-align: inherit;
          transition: color var(--transition-fast);
        }

        [data-theme='dark'] .blog-adjacent-link {
          color: #94a3b8;
        }

        .blog-adjacent-link:hover {
          color: var(--color-accent);
        }

        /* Fullscreen Figure Preview Modal (Matched to PublicationItem.tsx) */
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
