import { defineConfig } from 'vite';
import { rendererCsp } from './electron/shared/csp.ts';

/**
 * Development CSP: the production policy from electron/shared/csp.ts, plus
 * Vite's HMR WebSocket origin. The renderer only reaches the main process over
 * IPC, so no other connect-src host is needed.
 */
const DEV_CONTENT_SECURITY_POLICY = rendererCsp("'self' ws://127.0.0.1:5173");

export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    headers: {
      'Content-Security-Policy': DEV_CONTENT_SECURITY_POLICY
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome130',
    sourcemap: false
  }
});
