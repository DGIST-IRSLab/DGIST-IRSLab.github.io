import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import blogManifest from 'virtual:blog-manifest';
import type { BlogManifestItem, ResolvedBlogAuthor } from '../types';
import { assetUrl } from '../utils/asset';
import { resolveBlogAuthors } from '../utils/blogAuthors';

interface BlogPageProps {
  onNavigate: (page: string, anchorId?: string) => void;
  postsOverride?: BlogManifestItem[];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const InlineAuthorChip: React.FC<{
  author: ResolvedBlogAuthor;
  showRole: boolean;
}> = ({ author, showRole }) => {
  const [imgErr, setImgErr] = useState(false);
  const hasPhoto = Boolean(author.photo && !imgErr);

  return (
    <span className="blog-author-chip">
      {hasPhoto && author.photo ? (
        <img
          src={assetUrl(author.photo)}
          alt={author.displayName}
          loading="lazy"
          decoding="async"
          onError={() => setImgErr(true)}
          className="blog-author-portrait"
        />
      ) : (
        <span className="blog-author-portrait blog-author-monogram" aria-hidden="true">
          {getInitials(author.displayName)}
        </span>
      )}
      <span className={author.isLabMember ? 'blog-author-lab' : 'blog-author-co'}>
        {author.displayName}
      </span>
      {showRole && author.roleTitle && (
        <span className="blog-author-inline-role">
          &middot; {author.roleTitle}
        </span>
      )}
    </span>
  );
};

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
      {/* Left Technical Metadata Rail */}
      <div className="blog-meta-rail">
        <span className="blog-date-mono">{post.date}</span>
        {post.category && (
          <span className="blog-category-mono">{post.category}</span>
        )}
        {post.draft && <span className="blog-draft-mono">DRAFT</span>}
      </div>

      {/* Center Editorial Content */}
      <div className="blog-content-col">
        <div className="blog-mobile-meta">
          <span className="blog-date-mono">{post.date}</span>
          {post.category && (
            <>
              <span aria-hidden="true">&middot;</span>
              <span className="blog-category-mono">{post.category}</span>
            </>
          )}
          {post.draft && (
            <>
              <span aria-hidden="true">&middot;</span>
              <span className="blog-draft-mono">DRAFT</span>
            </>
          )}
        </div>

        <h2 className="blog-title-heading">{post.title}</h2>

        {post.summary && (
          <p className="blog-summary-text">{post.summary}</p>
        )}

        <div className="blog-entry-footer">
          {authors.length > 0 && (
            <div className="blog-authors-strip">
              {authors.map((author, idx) => (
                <React.Fragment key={`${author.raw}-${idx}`}>
                  <InlineAuthorChip
                    author={author}
                    showRole={authors.length === 1}
                  />
                  {idx < authors.length - 1 && (
                    <span className="blog-author-sep" aria-hidden="true">
                      &middot;
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          )}

          <span className="blog-read-cue" aria-hidden="true">
            <span>Read</span>
            <ArrowRight size={13} className="blog-read-arrow" />
          </span>
        </div>
      </div>

      {/* Optional Right Figure Slot */}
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
      <section className="blog-page-header-section">
        <div className="container">
          <div className="blog-page-header-inner">
            <h1 className="h1-title">Tech Blog</h1>
            <p className="blog-page-lead">
              Engineering notes, experimental insights, and behind-the-scenes
              lessons from building RF and multimodal sensing systems.
            </p>
          </div>
        </div>
      </section>

      <section style={{ paddingTop: 'var(--space-md)' }}>
        <div className="container">
          {posts.length === 0 ? (
            <p className="blog-empty-text">No posts published yet.</p>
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
        .blog-page-header-section {
          padding-top: var(--space-2xl);
        }

        .blog-page-header-inner {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding-bottom: 20px;
          border-bottom: 1px solid var(--color-border);
        }

        .blog-page-lead {
          font-family: var(--font-sans);
          font-size: var(--text-body);
          line-height: 1.6;
          color: #475569;
          max-width: 720px;
          margin: 0;
        }

        [data-theme='dark'] .blog-page-lead {
          color: #94a3b8;
        }

        .blog-empty-text {
          font-family: var(--font-sans);
          font-size: var(--text-body);
          color: #64748b;
          padding-top: var(--space-md);
        }

        [data-theme='dark'] .blog-empty-text {
          color: #94a3b8;
        }

        .blog-stream-container {
          display: flex;
          flex-direction: column;
        }

        .blog-entry {
          position: relative;
          display: grid;
          grid-template-columns: 156px minmax(0, 1fr) clamp(192px, 20vw, 232px);
          gap: clamp(18px, 2.4vw, 30px);
          align-items: start;
          padding: 1.45rem 1rem;
          margin: 0 -1rem;
          background-color: var(--color-bg);
          border-bottom: 1px solid var(--color-border);
          border-radius: 6px;
          cursor: pointer;
          transition: box-shadow 0.28s ease, transform 0.28s ease, border-color 0.28s ease;
        }

        .blog-entry.no-figure {
          grid-template-columns: 156px minmax(0, 1fr);
        }

        .blog-entry:last-child {
          border-bottom: none;
        }

        .blog-entry:hover,
        .blog-entry:focus-visible {
          box-shadow: var(--card-hover-shadow);
          transform: translateY(-2.5px);
          border-bottom-color: transparent;
          z-index: 1;
        }

        .blog-entry:has(+ .blog-entry:hover),
        .blog-entry:has(+ .blog-entry:focus-visible) {
          border-bottom-color: transparent;
        }

        .blog-meta-rail {
          display: flex;
          flex-direction: column;
          gap: 5px;
          padding-top: 3px;
        }

        .blog-date-mono {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.82rem;
          font-weight: 500;
          font-variant-numeric: tabular-nums;
          color: var(--color-text-primary);
          letter-spacing: -0.01em;
        }

        .blog-category-mono {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.72rem;
          font-weight: 500;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: #64748b;
          line-height: 1.35;
        }

        [data-theme='dark'] .blog-category-mono {
          color: #94a3b8;
        }

        .blog-draft-mono {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.7rem;
          font-weight: 600;
          letter-spacing: 0.05em;
          color: var(--color-accent);
        }

        .blog-mobile-meta {
          display: none;
          align-items: center;
          gap: 7px;
          flex-wrap: wrap;
          color: #64748b;
        }

        .blog-content-col {
          display: flex;
          flex-direction: column;
          gap: 7px;
          min-width: 0;
        }

        .blog-title-heading {
          font-family: var(--font-heading);
          font-size: 1.16rem;
          font-weight: 650;
          line-height: 1.38;
          letter-spacing: -0.018em;
          color: var(--color-text-primary);
          margin: 0;
          transition: color var(--transition-fast);
        }

        .blog-entry:hover .blog-title-heading {
          color: var(--color-accent);
        }

        .blog-summary-text {
          font-family: var(--font-sans);
          font-size: 0.94rem;
          line-height: 1.62;
          color: #475569;
          margin: 0;
        }

        [data-theme='dark'] .blog-summary-text {
          color: #cbd5e1;
        }

        .blog-entry-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          margin-top: 4px;
        }

        .blog-authors-strip {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }

        .blog-author-chip {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          font-family: var(--font-sans);
          font-size: 0.87rem;
          line-height: 1.3;
        }

        .blog-author-portrait {
          width: 22px;
          height: 22px;
          border-radius: 4px;
          object-fit: cover;
          object-position: center 20%;
          border: 1px solid var(--color-border);
          background-color: var(--color-bg-tertiary);
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .blog-author-monogram {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.64rem;
          font-weight: 600;
          color: #64748b;
        }

        [data-theme='dark'] .blog-author-monogram {
          color: #94a3b8;
        }

        .blog-author-lab {
          font-weight: 600;
          color: var(--color-text-primary);
        }

        .blog-author-co {
          font-weight: 400;
          color: #475569;
        }

        [data-theme='dark'] .blog-author-co {
          color: #cbd5e1;
        }

        .blog-author-inline-role {
          font-size: 0.82rem;
          color: #64748b;
        }

        [data-theme='dark'] .blog-author-inline-role {
          color: #94a3b8;
        }

        .blog-author-sep {
          color: #94a3b8;
          font-size: 0.85rem;
        }

        .blog-read-cue {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 0.76rem;
          font-weight: 500;
          color: #64748b;
          opacity: 0;
          transform: translateX(-4px);
          transition: opacity 0.2s ease, transform 0.2s ease, color 0.2s ease;
        }

        .blog-entry:hover .blog-read-cue,
        .blog-entry:focus-visible .blog-read-cue {
          opacity: 1;
          transform: translateX(0);
          color: var(--color-accent);
        }

        .blog-figure-slot {
          width: 100%;
          aspect-ratio: 16 / 10;
          border-radius: 4px;
          overflow: hidden;
          flex-shrink: 0;
          background-color: var(--color-surface);
          border: 1px solid var(--color-border);
          display: flex;
          align-items: center;
          justify-content: center;
          align-self: center;
        }

        .blog-figure-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .blog-entry:hover .blog-figure-img {
          transform: scale(1.03);
        }

        @media (max-width: 860px) {
          .blog-entry {
            grid-template-columns: 132px minmax(0, 1fr);
          }
          .blog-figure-slot {
            grid-column: 2;
            max-width: 280px;
            margin-top: 6px;
          }
        }

        @media (max-width: 640px) {
          .blog-entry,
          .blog-entry.no-figure {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: 10px;
            padding: 1.15rem 10px;
          }
          .blog-meta-rail {
            display: none;
          }
          .blog-mobile-meta {
            display: flex;
          }
          .blog-figure-slot {
            max-width: 100%;
          }
          .blog-read-cue {
            display: none;
          }
        }
      `}</style>
    </div>
  );
};
