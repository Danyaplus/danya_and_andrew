import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

export const frontendDir = fileURLToPath(new URL('../', import.meta.url));
export const projectDir = fileURLToPath(new URL('../../', import.meta.url));

export function deployment(mode = 'production') {
  const env = { ...loadEnv(mode, frontendDir, 'VITE_'), ...process.env };
  const rawBase = (env.VITE_BASE_PATH || '/').trim();
  const segment = rawBase.replace(/^\/+|\/+$/g, '');
  if (segment && (!/^[a-zA-Z0-9._~/-]+$/.test(segment) || segment.split('/').some(part => !part || part === '.' || part === '..'))) {
    throw new Error('VITE_BASE_PATH must be a pathname, e.g. / or /project/');
  }
  const base = segment ? `/${segment}/` : '/';
  const siteUrl = env.VITE_SITE_URL?.trim() || '';
  return { base, siteUrl, serverUrl: env.VITE_SERVER_URL?.trim() || '' };
}
