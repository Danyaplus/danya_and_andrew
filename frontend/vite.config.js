import { defineConfig, searchForWorkspaceRoot } from 'vite';
import { resolve } from 'node:path';
import { deployment, frontendDir, projectDir } from './scripts/deployment.mjs';

export default defineConfig(({ mode }) => {
  const { base, serverUrl } = deployment(mode);
  return {
    root: projectDir,
    envDir: frontendDir,
    publicDir: resolve(frontendDir, 'public'),
    base,
    build: {
      outDir: resolve(frontendDir, 'dist'),
      emptyOutDir: true,
    },
    server: {
      fs: {
        allow: [searchForWorkspaceRoot(projectDir)],
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/backend/**'],
      },
    },
    plugins: [{
      name: 'kodumi-backend-connection-hints',
      transformIndexHtml() {
        if (!serverUrl) return [];
        let url;
        try { url = new URL(serverUrl); } catch { return []; }
        if (!['http:', 'https:'].includes(url.protocol)) return [];
        return [
          { tag: 'link', attrs: { rel: 'preconnect', href: url.origin, crossorigin: true }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'dns-prefetch', href: `//${url.host}` }, injectTo: 'head' },
        ];
      },
    }],
  };
});
