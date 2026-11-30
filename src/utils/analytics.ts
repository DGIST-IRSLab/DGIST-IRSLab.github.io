export const GA_MEASUREMENT_ID = 'G-P29M4YY9Z0';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const DEFAULT_TITLE = 'IRS Lab — Intelligent Radio Sensing Lab @ DGIST';

const PAGE_METADATA: Record<string, { path: string; title: string }> = {
  home: {
    path: '/',
    title: DEFAULT_TITLE,
  },
  research: {
    path: '/research',
    title: 'Research — IRS Lab @ DGIST',
  },
  pi: {
    path: '/pi',
    title: 'P.I — IRS Lab @ DGIST',
  },
  professor: {
    path: '/pi',
    title: 'P.I — IRS Lab @ DGIST',
  },
  members: {
    path: '/members',
    title: 'Members — IRS Lab @ DGIST',
  },
  people: {
    path: '/members',
    title: 'Members — IRS Lab @ DGIST',
  },
  publications: {
    path: '/publications',
    title: 'Publications — IRS Lab @ DGIST',
  },
  gallery: {
    path: '/gallery',
    title: 'Gallery — IRS Lab @ DGIST',
  },
  join: {
    path: '/join',
    title: 'Join Us — IRS Lab @ DGIST',
  },
};

let lastTrackedPath: string | null = null;

function isLocalhost(): boolean {
  if (typeof window === 'undefined') return true;
  const { hostname } = window.location;
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

/**
 * Updates the document title and sends a virtual SPA page_view event to GA4.
 */
export function trackPageView(rawPage: string): void {
  if (typeof window === 'undefined') return;

  const normalizedKey = rawPage.split('#')[0].split('?')[0].trim().toLowerCase() || 'home';
  const meta = PAGE_METADATA[normalizedKey] ?? PAGE_METADATA.home;

  document.title = meta.title;

  if (isLocalhost() || typeof window.gtag !== 'function') {
    return;
  }

  if (lastTrackedPath === meta.path) {
    return;
  }
  lastTrackedPath = meta.path;

  const search = window.location.search || '';
  window.gtag('event', 'page_view', {
    page_title: meta.title,
    page_path: meta.path,
    page_location: `${window.location.origin}${meta.path}${search}`,
  });
}
