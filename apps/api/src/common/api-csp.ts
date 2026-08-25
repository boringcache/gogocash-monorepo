/**
 * #2070 — API Content-Security-Policy.
 *
 * JSON routes must not carry `script-src 'unsafe-inline'`. That token exists
 * only so Swagger UI and the local Telegram verify HTML can run their inline
 * scripts. Those HTML surfaces are path-scoped; everything else, including
 * production `/health` and money-path JSON, stays `'self'`.
 *
 * `style-src 'unsafe-inline'` stays global: Swagger and the Telegram pages
 * inline CSS, and JSON responses do not execute styles.
 */

export const API_DOCS_PATH_PREFIX = '/doc_68bf99fed9667685c1637607';
export const TELEGRAM_AUTH_HTML_PREFIX = '/telegram-auth/';

export function apiCspAllowsInlineScripts(requestPath: string): boolean {
  return (
    requestPath === API_DOCS_PATH_PREFIX ||
    requestPath.startsWith(`${API_DOCS_PATH_PREFIX}-`) ||
    requestPath.startsWith(`${API_DOCS_PATH_PREFIX}/`) ||
    requestPath.startsWith(TELEGRAM_AUTH_HTML_PREFIX)
  );
}

export function apiHelmetCspDirectives(requestPath: string): {
  defaultSrc: string[];
  scriptSrc: string[];
  styleSrc: string[];
  imgSrc: string[];
  connectSrc: string[];
} {
  return {
    defaultSrc: ["'self'"],
    scriptSrc: apiCspAllowsInlineScripts(requestPath)
      ? ["'self'", "'unsafe-inline'"]
      : ["'self'"],
    styleSrc: ["'self'", "'unsafe-inline'", 'https:'],
    imgSrc: ["'self'", 'data:', 'https:'],
    connectSrc: ["'self'"],
  };
}
