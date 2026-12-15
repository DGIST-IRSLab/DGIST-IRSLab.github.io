import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { blogPlugin } from './scripts/vite-plugin-blog.ts';

const GALLERY_VIRTUAL_ID = 'virtual:gallery-manifest';
const RESOLVED_GALLERY_VIRTUAL_ID = `\0${GALLERY_VIRTUAL_ID}`;
const GALLERY_MEDIA_EXT = /\.(jpg|jpeg|png|webp|gif|mp4|webm)$/i;

function galleryManifestPlugin(): Plugin {
  const galleryRoot = fileURLToPath(new URL('./public/images/gallery', import.meta.url));

  const collectGalleryPaths = (): string[] => {
    if (!fs.existsSync(galleryRoot)) return [];
    const results: string[] = [];
    for (const entry of fs.readdirSync(galleryRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const folderPath = path.join(galleryRoot, entry.name);
      for (const file of fs.readdirSync(folderPath, { withFileTypes: true })) {
        if (file.isFile() && GALLERY_MEDIA_EXT.test(file.name)) {
          results.push(`/public/images/gallery/${entry.name}/${file.name}`);
        }
      }
    }
    return results;
  };

  return {
    name: 'gallery-manifest',
    resolveId(id) {
      if (id === GALLERY_VIRTUAL_ID) return RESOLVED_GALLERY_VIRTUAL_ID;
    },
    load(id) {
      if (id === RESOLVED_GALLERY_VIRTUAL_ID) {
        return `export default ${JSON.stringify(collectGalleryPaths())};`;
      }
    },
    configureServer(server) {
      const invalidate = (filePath: string) => {
        if (!filePath.startsWith(galleryRoot)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_GALLERY_VIRTUAL_ID);
        if (mod) {
          server.moduleGraph.invalidateModule(mod);
          server.ws.send({ type: 'full-reload' });
        }
      };
      server.watcher.on('add', invalidate);
      server.watcher.on('unlink', invalidate);
    },
  };
}

function getBasePath(): string {
  // If explicitly overridden via environment variable
  if (process.env.VITE_BASE_PATH) {
    return process.env.VITE_BASE_PATH;
  }
  // In GitHub Actions environment:
  // GITHUB_REPOSITORY format: "owner/repo"
  // e.g. "irslabdgist/irslabdgist.github.io" -> "/"
  // e.g. "user/lab-homepage" -> "/lab-homepage/"
  if (process.env.GITHUB_REPOSITORY) {
    const parts = process.env.GITHUB_REPOSITORY.split('/');
    if (parts.length === 2) {
      const [owner, repo] = parts;
      if (repo.toLowerCase() === `${owner.toLowerCase()}.github.io`) {
        return '/';
      }
      return `/${repo}/`;
    }
  }
  return '/';
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), galleryManifestPlugin(), blogPlugin()],
  base: getBasePath(),
});
