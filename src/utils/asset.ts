/**
 * Resolves an asset path against Vite's configured base URL.
 * Supports absolute paths (e.g., '/images/...'), relative paths, and full external URLs.
 */
export function assetUrl(
  path: string | undefined | null,
  baseOverride?: string
): string {
  if (!path) return '';
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('data:') ||
    path.startsWith('blob:')
  ) {
    return path;
  }
  const base = baseOverride ?? import.meta.env.BASE_URL ?? '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  if (
    cleanBase !== '/' &&
    (path.startsWith(cleanBase) || path === cleanBase.slice(0, -1))
  ) {
    return path;
  }
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${cleanBase}${cleanPath}`;
}
