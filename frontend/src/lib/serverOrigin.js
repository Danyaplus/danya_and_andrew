// A separately hosted API can be selected at build time. A production build
// served by the Node backend uses its own origin without additional settings.
export const serverOrigin = (import.meta.env.VITE_SERVER_URL?.trim() || (import.meta.env.DEV
  ? 'http://localhost:3001'
  : window.location.origin)).replace(/\/$/u, '');
