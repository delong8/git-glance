import { defineConfig } from 'vite';

/**
 * Development CSP: the production policy sent by the `app://` handler in
 * electron/main.cts, plus Vite's HMR WebSocket origin. The renderer only
 * reaches the main process over IPC, so no other connect-src host is needed.
 */
const DEV_CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' ws://127.0.0.1:5173",
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "base-uri 'self'"
].join('; ');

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
