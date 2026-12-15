import React, { useState, useEffect } from 'react';
import { Header } from './Header';
import { Footer } from './Footer';
import { BibtexModal } from '../common/BibtexModal';
import { trackPageView } from '../../utils/analytics';
import {
  formatNavigationTarget,
  parseAppRoute,
  type ParsedAppRoute,
} from '../../utils/blogRouting';
import type { Publication } from '../../types';

interface AppShellProps {
  children: (props: {
    currentPage: string;
    blogSlug: string | null;
    onNavigate: (page: string, anchorId?: string) => void;
    onOpenBibtex: (pub: Publication) => void;
  }) => React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const [route, setRoute] = useState<ParsedAppRoute>(() =>
    parseAppRoute(
      window.location.pathname,
      window.location.hash,
      import.meta.env.BASE_URL
    )
  );

  const [activeBibtexPub, setActiveBibtexPub] = useState<Publication | null>(null);

  // Sync with browser back/forward buttons & URL hash/pathname
  useEffect(() => {
    const syncRouteFromLocation = () => {
      const next = parseAppRoute(
        window.location.pathname,
        window.location.hash,
        import.meta.env.BASE_URL
      );
      setRoute((prev) =>
        prev.page === next.page && prev.blogSlug === next.blogSlug ? prev : next
      );
    };
    window.addEventListener('hashchange', syncRouteFromLocation);
    window.addEventListener('popstate', syncRouteFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncRouteFromLocation);
      window.removeEventListener('popstate', syncRouteFromLocation);
    };
  }, []);

  const routeKey = route.blogSlug
    ? `${route.page}/${route.blogSlug}`
    : route.page;

  // Track SPA virtual pageviews in Google Analytics 4
  useEffect(() => {
    trackPageView(routeKey);
  }, [routeKey]);

  const handleNavigate = (target: string, anchorId?: string) => {
    const next = formatNavigationTarget(
      target,
      import.meta.env.BASE_URL,
      anchorId,
      window.location.pathname
    );
    setRoute({ page: next.page, blogSlug: next.blogSlug });

    if (next.shouldReplacePathname) {
      window.history.pushState(null, '', next.url);
    } else {
      window.location.hash = next.url.split('#').slice(1).join('#');
    }

    if (anchorId) {
      setTimeout(() => {
        const el = document.getElementById(anchorId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg)',
      }}
    >
      <Header
        currentPage={route.page}
        onNavigate={handleNavigate}
      />

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div key={routeKey} className="page-transition-wrap">
          {children({
            currentPage: route.page,
            blogSlug: route.blogSlug,
            onNavigate: handleNavigate,
            onOpenBibtex: (pub) => setActiveBibtexPub(pub),
          })}
        </div>
      </main>

      <Footer onNavigate={handleNavigate} />

      {/* Global Modals */}
      <BibtexModal
        publication={activeBibtexPub}
        onClose={() => setActiveBibtexPub(null)}
      />
    </div>
  );
};
