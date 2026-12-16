export interface ParsedAppRoute {
  page: string;
  blogSlug: string | null;
}

function normalizeBase(baseUrl: string = '/'): string {
  if (!baseUrl || baseUrl === '/') return '/';
  const withLeading = baseUrl.startsWith('/') ? baseUrl : `/${baseUrl}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

function parseRouteToken(token: string): ParsedAppRoute {
  const cleaned = token.replace(/^#+/, '').split('?')[0].split('#')[0].trim();
  if (!cleaned) {
    return { page: 'home', blogSlug: null };
  }
  if (
    cleaned === 'notes' ||
    cleaned === 'notes/' ||
    cleaned === 'blog' ||
    cleaned === 'blog/'
  ) {
    return { page: 'notes', blogSlug: null };
  }
  if (cleaned.startsWith('notes/') || cleaned.startsWith('blog/')) {
    const prefixLen = cleaned.startsWith('notes/')
      ? 'notes/'.length
      : 'blog/'.length;
    const rawSlug = cleaned.slice(prefixLen).replace(/\/+$/, '').trim();
    if (rawSlug) {
      try {
        return { page: 'notes', blogSlug: decodeURIComponent(rawSlug) };
      } catch {
        return { page: 'notes', blogSlug: rawSlug };
      }
    }
    return { page: 'notes', blogSlug: null };
  }
  return { page: cleaned.replace(/\/+$/, '') || 'home', blogSlug: null };
}

export function parseAppRoute(
  pathname: string,
  hash: string,
  baseUrl: string = '/'
): ParsedAppRoute {
  const rawHash = (hash || '').replace(/^#/, '').trim();
  if (rawHash) {
    return parseRouteToken(rawHash);
  }

  const base = normalizeBase(baseUrl);
  let relativePath = pathname || '/';
  if (base !== '/' && relativePath.startsWith(base)) {
    relativePath = relativePath.slice(base.length);
  } else if (base !== '/' && relativePath === base.slice(0, -1)) {
    relativePath = '';
  } else if (relativePath.startsWith('/')) {
    relativePath = relativePath.slice(1);
  }

  const trimmed = relativePath.replace(/\/+$/, '').replace(/\/index\.html$/i, '');
  if (
    trimmed === 'notes' ||
    trimmed.startsWith('notes/') ||
    trimmed === 'blog' ||
    trimmed.startsWith('blog/')
  ) {
    return parseRouteToken(trimmed);
  }

  return { page: 'home', blogSlug: null };
}

export function formatNavigationTarget(
  target: string,
  baseUrl: string = '/',
  anchorId?: string,
  currentPathname: string = '/'
): {
  page: string;
  blogSlug: string | null;
  url: string;
  shouldReplacePathname: boolean;
} {
  const base = normalizeBase(baseUrl);
  const parsed = parseRouteToken(target);
  const canonicalRoute =
    parsed.page === 'notes' && parsed.blogSlug
      ? `notes/${encodeURIComponent(parsed.blogSlug)}`
      : parsed.page;
  const hashValue = anchorId ? `${canonicalRoute}#${anchorId}` : canonicalRoute;
  const url = `${base}#${hashValue}`;

  const normalizedCurrent =
    !currentPathname || currentPathname === `${base}index.html`
      ? base
      : currentPathname;
  const shouldReplacePathname = normalizedCurrent !== base;

  return {
    page: parsed.page,
    blogSlug: parsed.blogSlug,
    url,
    shouldReplacePathname,
  };
}
