import React, { useState } from 'react';
import blogManifest from 'virtual:blog-manifest';
import type { BlogManifestItem } from '../types';
import { assetUrl } from '../utils/asset';
import { resolveBlogAuthors } from '../utils/blogAuthors';

interface BlogPageProps {
  onNavigate: (page: string) => void;
  postsOverride?: BlogManifestItem[];
}

const BlogEntryRow: React.FC<{
  post: BlogManifestItem;
  onOpen: (slug: string) => void;
}> = ({ post, onOpen }) => {
  const [thumbError, setThumbError] = useState(false);
  const hasFigure = Boolean(post.thumbnail && !thumbError);
  const authors = resolveBlogAuthors(post.authors);

  return (
    <article
      className={`blog-entry ${hasFigure ? 'has-figure' : 'no-figure'}`}
      role="link"
      tabIndex={0}
      onClick={() => onOpen(post.slug)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(post.slug);
        }
      }}
      aria-label={post.title}
    >
      <div className="blog-date-col">
        <span>{post.date}</span>
      </div>

      <div className="blog-content-col">
        <div className="blog-mobile-date">{post.date}</div>
        <h2 className="blog-title-heading">
          <span>{post.title}</span>
          {post.draft && <span className="blog-draft-label">[Draft]</span>}
        </h2>

        {post.summary && (
          <p className="blog-summary-text">{post.summary}</p>
        )}

        {authors.length > 0 && (
          <div className="blog-authors-row">
            {authors.map((author, idx) => (
              <React.Fragment key={`${author.raw}-${idx}`}>
                <span
                  className={
                    author.isLabMember ? 'blog-author-lab' : 'blog-author-co'
                  }
                >
                  {author.displayName}
                </span>
                {idx < authors.length - 1 ? ', ' : ''}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      {hasFigure && post.thumbnail && (
        <div className="blog-figure-slot">
          <img
            src={assetUrl(post.thumbnail)}
            alt={post.title}
            loading="lazy"
            decoding="async"
            onError={() => setThumbError(true)}
            className="blog-figure-img"
          />
        </div>
      )}
    </article>
  );
};

export const BlogPage: React.FC<BlogPageProps> = ({
  onNavigate,
  postsOverride,
}) => {
  const posts = postsOverride ?? blogManifest;

  const handleOpenPost = (slug: string) => {
    onNavigate(`blog/${slug}`);
  };

  return (
    <div
      className="blog-page-root"
      style={{ paddingBottom: 'var(--space-section)' }}
    >
      <section
        style={{
          paddingTop: 'var(--space-2xl)',
          paddingBottom: 'var(--space-sm)',
        }}
      >
        <div className="container">
          <h1 className="h1-title">Blog</h1>
        </div>
      </section>

      <section style={{ paddingTop: 'var(--space-sm)' }}>
        <div className="container">
          {posts.length === 0 ? (
            <p className="blog-empty-text">아직 게시된 글이 없습니다.</p>
          ) : (
            <div className="blog-stream-container">
              {posts.map((post) => (
                <BlogEntryRow
                  key={post.slug}
                  post={post}
                  onOpen={handleOpenPost}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <style>{`
        .blog-empty-text {
          font-family: var(--font-sans);
          font-size: var(--text-body);
          color: var(--color-text-primary);
          opacity: 0.65;
          padding-top: var(--space-md);
        }

        .blog-stream-container {
          display: flex;
          flex-direction: column;
        }

        .blog-entry {
          position: relative;
          display: grid;
          grid-template-columns: 104px minmax(0, 1fr) clamp(168px, 18vw, 204px);
          gap: clamp(14px, 2vw, 24px);
          align-items: center;
          padding: 1.15rem 1rem;
          margin: 0 -1rem;
          background-color: var(--color-bg);
          border-bottom: 1px solid var(--color-border);
          border-radius: 8px;
          cursor: pointer;
          transition: box-shadow 0.3s ease, transform 0.3s ease, border-color 0.3s ease;
        }

        .blog-entry.no-figure {
          grid-template-columns: 104px minmax(0, 1fr);
        }

        .blog-entry:last-child {
          border-bottom: none;
        }

        .blog-entry:hover,
        .blog-entry:focus-visible {
          box-shadow: var(--card-hover-shadow);
          transform: translateY(-3px);
          border-bottom-color: transparent;
          z-index: 1;
        }

        .blog-entry:has(+ .blog-entry:hover),
        .blog-entry:has(+ .blog-entry:focus-visible) {
          border-bottom-color: transparent;
        }

        .blog-date-col {
          align-self: start;
          padding-top: 2px;
          font-family: var(--font-sans);
          font-size: var(--text-body);
          font-variant-numeric: tabular-nums;
          color: var(--color-text-primary);
          line-height: 1.55;
        }

        .blog-mobile-date {
          display: none;
          font-family: var(--font-sans);
          font-size: 0.86rem;
          font-variant-numeric: tabular-nums;
          color: #64748b;
        }

        [data-theme='dark'] .blog-mobile-date {
          color: #94a3b8;
        }

        .blog-content-col {
          display: flex;
          flex-direction: column;
          gap: 5px;
          min-width: 0;
        }

        .blog-title-heading {
          font-family: var(--font-sans);
          font-size: var(--text-h3);
          font-weight: 600;
          line-height: 1.4;
          letter-spacing: -0.01em;
          color: var(--color-text-primary);
          margin: 0;
          display: flex;
          align-items: baseline;
          gap: 8px;
          flex-wrap: wrap;
        }

        .blog-draft-label {
          font-size: 0.84rem;
          font-weight: 500;
          color: #64748b;
        }

        [data-theme='dark'] .blog-draft-label {
          color: #94a3b8;
        }

        .blog-summary-text {
          font-family: var(--font-sans);
          font-size: var(--text-body);
          line-height: 1.6;
          color: #475569;
          margin: 0;
        }

        [data-theme='dark'] .blog-summary-text {
          color: #cbd5e1;
        }

        .blog-authors-row {
          font-family: var(--font-sans);
          font-size: var(--text-body);
          line-height: 1.5;
          color: #475569;
          margin-top: 1px;
        }

        [data-theme='dark'] .blog-authors-row {
          color: #cbd5e1;
        }

        .blog-author-lab {
          font-weight: 700;
          color: var(--color-text-primary);
        }

        .blog-author-co {
          font-weight: 400;
          color: inherit;
        }

        .blog-figure-slot {
          width: 100%;
          aspect-ratio: 16 / 10;
          border-radius: 6px;
          overflow: hidden;
          flex-shrink: 0;
          background-color: var(--color-surface);
          border: 1px solid var(--color-border);
          padding: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .blog-figure-img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          display: block;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .blog-entry:hover .blog-figure-img {
          transform: scale(1.035);
        }

        @media (max-width: 760px) {
          .blog-entry {
            grid-template-columns: 92px minmax(0, 1fr);
          }
          .blog-figure-slot {
            grid-column: 2;
            max-width: 240px;
            margin-top: 4px;
          }
        }

        @media (max-width: 640px) {
          .blog-entry,
          .blog-entry.no-figure {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: 10px;
            padding: 1rem 10px;
          }
          .blog-date-col {
            display: none;
          }
          .blog-mobile-date {
            display: block;
          }
          .blog-figure-slot {
            max-width: 100%;
          }
        }
      `}</style>
    </div>
  );
};
