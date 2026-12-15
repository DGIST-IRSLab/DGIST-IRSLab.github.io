export interface BlogAssetFile {
  slug: string;
  relativePath: string;
  absolutePath: string;
  publicUrl: string;
}

export interface CompiledBlogMeta {
  slug: string;
  folderName: string;
  title: string;
  date: string;
  sortKey: string;
  category?: string;
  authors: string[];
  summary: string;
  thumbnail?: string;
  draft: boolean;
}

export interface CompiledBlogPost extends CompiledBlogMeta {
  html: string;
  assets: BlogAssetFile[];
}

export interface CompileBlogOptions {
  blogRoot: string;
  basePath: string;
  mode: 'dev' | 'build';
  siteOrigin?: string;
}
