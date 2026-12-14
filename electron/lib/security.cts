import { app, session, shell } from 'electron';
import type { WebContents } from 'electron';
import { rendererCsp } from '../shared/csp.js';

/**
 * Resolve the development renderer URL. Loading a dev-server page hands the
 * renderer's full preload API to whatever HTML that server returns, so the
 * variable is only honored by an unpackaged build and only for http(s).
 */
function resolveDevServerUrl(value: string | undefined): string | null {
  if (!value || app.isPackaged) {
    if (value && app.isPackaged) {
      console.warn('GitGlance: ignoring VITE_DEV_SERVER_URL in a packaged build.');
    }
    return null;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      console.warn('GitGlance: ignoring VITE_DEV_SERVER_URL with an unsupported protocol.');
      return null;
    }
    return url.href;
  } catch {
    console.warn('GitGlance: ignoring malformed VITE_DEV_SERVER_URL.');
    return null;
  }
}

interface RendererSecurity {
  /** Approved dev-server URL; null when the packaged app serves its own bundle. */
  devServerUrl: string | null;
  /** CSP sent with every app:// response; the dev server reuses it. */
  policy: string;
  /** Deny every renderer permission by default. */
  configureSessionPermissions(): void;
  /** Deny window.open and block navigations outside the allowed origins. */
  guardRendererNavigation(contents: WebContents): void;
}

export function createRendererSecurity(rawDevServerUrl: string | undefined): RendererSecurity {
  const devServerUrl = resolveDevServerUrl(rawDevServerUrl);
  const devServerOrigin = devServerUrl ? new URL(devServerUrl).origin : null;

  const isAllowedRendererUrl = (url: string): boolean => {
    try {
      const target = new URL(url);
      if (target.protocol === 'app:') return target.host === 'bundle';
      return devServerOrigin !== null && target.origin === devServerOrigin;
    } catch {
      return false;
    }
  };

  return {
    devServerUrl,
    policy: rendererCsp("'self'"),
    /**
     * Only the sanitized clipboard write behind the copy buttons is granted,
     * and only to the bundled app (or the dev server while developing), so a
     * page that navigated elsewhere cannot reach the camera, microphone,
     * screen, notification, or geolocation APIs.
     */
    configureSessionPermissions(): void {
      const allowed = (permission: string, source: string | undefined): boolean =>
        permission === 'clipboard-sanitized-write' && isAllowedRendererUrl(source || '');
      session.defaultSession.setPermissionRequestHandler((_contents, permission, callback, details) => {
        callback(allowed(permission, details.requestingUrl));
      });
      session.defaultSession.setPermissionCheckHandler((_contents, permission, requestingOrigin) => {
        return allowed(permission, requestingOrigin);
      });
    },
    guardRendererNavigation(contents: WebContents): void {
      contents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
        return { action: 'deny' };
      });
      contents.on('will-navigate', (event, url) => {
        if (!isAllowedRendererUrl(url)) event.preventDefault();
      });
    }
  };
}
