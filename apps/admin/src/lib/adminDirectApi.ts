/**
 * Direct-to-API transport mode (Phase 0 of the Expo migration).
 *
 * Today the browser calls the same-origin BFF at `/api/backend/*`, which
 * attaches the Nest JWT server-side. Expo has no server runtime, so that path
 * cannot survive the migration. Direct mode instead calls the API origin and
 * attaches a short-lived access token held in memory by `lib/adminSession`.
 *
 * Behind a flag on purpose. This changes the transport for EVERY admin API
 * call, so it ships dark, is enabled per environment, and is switched off by
 * removing one variable — no redeploy of application logic required.
 *
 * `NEXT_PUBLIC_*` is correct here: this is a boolean routing switch, not a
 * secret. No credential is ever placed in a public variable.
 */

/**
 * Read as a loose record rather than a one-property shape: `process.env` is an
 * index-signature type, and a single-optional-property interface has no
 * structural overlap with it under TS7 (TS2559).
 */
export type AdminDirectApiEnv = Record<string, string | undefined>;

/** Only the exact string "1" enables it — fail closed on typos and "true". */
export function isAdminDirectApiEnabled(
  env: AdminDirectApiEnv = process.env,
): boolean {
  return env.NEXT_PUBLIC_ADMIN_DIRECT_API === "1";
}

/**
 * Base URL for admin API calls.
 *
 * Direct mode needs the absolute API origin in the browser, because the request
 * no longer passes through the same-origin proxy. Server-side rendering already
 * used the absolute URL, so it is unchanged.
 */
export function resolveAdminTransportBaseURL(options: {
  realApiUrl: string | undefined;
  isBrowser: boolean;
  directApi: boolean;
  bffBaseUrl: string;
  mockBaseUrl: string;
}): string {
  const realApi = options.realApiUrl?.trim().replace(/\/+$/, "");
  if (!realApi) return options.isBrowser ? options.mockBaseUrl : "";
  if (!options.isBrowser) return realApi;
  return options.directApi ? realApi : options.bffBaseUrl;
}
