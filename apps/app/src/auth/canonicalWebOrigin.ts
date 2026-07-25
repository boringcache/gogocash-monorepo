import { Platform } from "react-native";

/**
 * Staging previously served the same Railway app on both
 * `staging.gogocash.co` and `app-staging.gogocash.co`. LIFF Endpoint URL is the
 * latter, and browser storage is origin-scoped — so LINE login started on the
 * alias never lands a usable GoGoCash session on the host the user is viewing.
 */
const STAGING_WEB_HOST_ALIASES = new Set(["staging.gogocash.co"]);

/**
 * Path B: when the configured frontend is apex `gogocash.co`, `www` is the same
 * app on a second origin (edge may 301 later). Only alias when canonical is apex
 * — never redirect www→app under Path A (www stays marketing).
 */
const APEX_WEB_HOST = "gogocash.co";
const APEX_WEB_HOST_ALIASES = new Set(["www.gogocash.co"]);

/**
 * Railway also serves every service on its generated `*.up.railway.app` host, in
 * ALL environments (staging and production). That host is a second origin for the
 * same app, so a LIFF / Telegram Mini App launch that lands there stores its
 * session under the wrong origin — the same failure the staging alias caused.
 * Treated as an alias in every environment, not just staging.
 */
const RAILWAY_GENERATED_HOST_SUFFIX = ".up.railway.app";

function isKnownWebHostAlias(
  hostname: string,
  canonicalHostname: string | null,
): boolean {
  if (
    STAGING_WEB_HOST_ALIASES.has(hostname) ||
    hostname.endsWith(RAILWAY_GENERATED_HOST_SUFFIX)
  ) {
    return true;
  }

  return (
    canonicalHostname === APEX_WEB_HOST && APEX_WEB_HOST_ALIASES.has(hostname)
  );
}

export function getConfiguredFrontendOrigin(
  frontendUrl = process.env.EXPO_PUBLIC_FRONTEND_URL?.trim() ?? "",
): string | null {
  if (!frontendUrl) {
    return null;
  }

  try {
    const origin = new URL(frontendUrl).origin;
    return origin.startsWith("http") ? origin : null;
  } catch {
    return null;
  }
}

export function resolveLineLoginOrigin(currentHref: string): string {
  const configured = getConfiguredFrontendOrigin();
  if (configured) {
    return configured;
  }

  return new URL(currentHref).origin;
}

export function shouldRedirectToCanonicalWebOrigin(
  currentHref: string,
  frontendUrl = process.env.EXPO_PUBLIC_FRONTEND_URL?.trim() ?? "",
): string | null {
  const canonicalOrigin = getConfiguredFrontendOrigin(frontendUrl);
  if (!canonicalOrigin) {
    return null;
  }

  let current: URL;
  try {
    current = new URL(currentHref);
  } catch {
    return null;
  }

  if (current.origin === canonicalOrigin) {
    return null;
  }

  let canonicalHostname: string | null = null;
  try {
    canonicalHostname = new URL(canonicalOrigin).hostname;
  } catch {
    return null;
  }

  if (!isKnownWebHostAlias(current.hostname, canonicalHostname)) {
    return null;
  }

  return `${canonicalOrigin}${current.pathname}${current.search}${current.hash}`;
}

/** Top-level redirect for Expo web when the user opened a known staging alias. */
export function redirectStagingWebAliasToCanonicalHost(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") {
    return false;
  }

  const target = shouldRedirectToCanonicalWebOrigin(window.location.href);
  if (!target) {
    return false;
  }

  window.location.replace(target);
  return true;
}
