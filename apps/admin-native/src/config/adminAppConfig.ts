/**
 * Runtime config. Staging is the default on purpose: this app is dark, and a
 * build that silently pointed at production would be the worst kind of default.
 */
const STAGING_API = "https://api-staging.gogocash.co";

export const ADMIN_NATIVE_ENABLED_FLAG = "EXPO_PUBLIC_ADMIN_NATIVE_ENABLED";

/** Exact-string "true" only, matching the API's isAdminNativeSessionEnabled. */
export function isAdminNativeEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env[ADMIN_NATIVE_ENABLED_FLAG] === "true";
}

export function resolveApiBaseUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const configured = env.EXPO_PUBLIC_API_URL?.trim();
  return (configured || STAGING_API).replace(/\/+$/, "");
}
