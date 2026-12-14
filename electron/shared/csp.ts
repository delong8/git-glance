/**
 * Renderer Content Security Policy shared by the production app:// responses
 * (electron/main.cts) and Vite's dev-server headers (vite.config.mjs), so the
 * two cannot drift apart. Only connect-src differs: development adds the HMR
 * WebSocket origin.
 *
 * The renderer talks to the main process over IPC, so connect-src stays on
 * 'self' in production and an injected script gets no outbound channel.
 */
const DIRECTIVES_BEFORE_CONNECT_SRC = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:"
];

const DIRECTIVES_AFTER_CONNECT_SRC = [
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "base-uri 'self'"
];

/** Builds the renderer CSP with the given connect-src source list. */
export function rendererCsp(connectSrc: string): string {
  return [
    ...DIRECTIVES_BEFORE_CONNECT_SRC,
    `connect-src ${connectSrc}`,
    ...DIRECTIVES_AFTER_CONNECT_SRC
  ].join('; ');
}
