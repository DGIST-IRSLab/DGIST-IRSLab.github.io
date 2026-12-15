declare module 'virtual:gallery-manifest' {
  const paths: string[];
  export default paths;
}

declare module 'virtual:blog-manifest' {
  const posts: import('./types').BlogManifestItem[];
  export default posts;
}

declare module 'virtual:blog-posts' {
  const loaders: Record<
    string,
    (() => Promise<{ default: import('./types').BlogPostPayload | null }>) | undefined
  >;
  export default loaders;
}
