import {
  API_DOCS_PATH_PREFIX,
  TELEGRAM_AUTH_HTML_PREFIX,
  apiCspAllowsInlineScripts,
  apiHelmetCspDirectives,
} from './api-csp';

describe('API Helmet CSP (#2070)', () => {
  it('drops script-src unsafe-inline on JSON and health paths', () => {
    for (const path of ['/health', '/withdraw', '/involve/postback', '/']) {
      expect(apiCspAllowsInlineScripts(path)).toBe(false);
      expect(apiHelmetCspDirectives(path).scriptSrc).toEqual(["'self'"]);
    }
  });

  it('keeps script-src unsafe-inline only for Swagger HTML/JSON and Telegram HTML', () => {
    expect(apiCspAllowsInlineScripts(API_DOCS_PATH_PREFIX)).toBe(true);
    expect(apiCspAllowsInlineScripts(`${API_DOCS_PATH_PREFIX}-json`)).toBe(
      true,
    );
    expect(
      apiCspAllowsInlineScripts(`${API_DOCS_PATH_PREFIX}/swagger-ui.css`),
    ).toBe(true);
    expect(
      apiCspAllowsInlineScripts(`${TELEGRAM_AUTH_HTML_PREFIX}verify`),
    ).toBe(true);
    expect(apiHelmetCspDirectives(API_DOCS_PATH_PREFIX).scriptSrc).toEqual([
      "'self'",
      "'unsafe-inline'",
    ]);
  });

  it('does not treat similarly prefixed money paths as docs', () => {
    expect(apiCspAllowsInlineScripts('/doc_other')).toBe(false);
    expect(apiCspAllowsInlineScripts('/telegram')).toBe(false);
  });
});
