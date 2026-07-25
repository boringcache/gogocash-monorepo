import { GUEST_AFF_SUB_ID } from "@gogocash/contracts";

/**
 * Per-user affiliate tracking links.
 *
 * The offer's raw `tracking_link` carries NO user identity — a click through
 * it converts anonymously and the cashback cannot attribute to the buyer.
 * `POST /involve/create-affiliate` (the same endpoint production web uses)
 * mints a per-user link with `aff_sub=user_id:<mongoId>` baked in server-side;
 * Involve echoes aff_sub into conversion postbacks, which is how the API
 * credits the purchase to the user.
 *
 * Returns null on ANY problem so callers can fall back to the raw tracking
 * link — losing attribution is bad, but losing the sale is worse.
 */
function credentialFreeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

// A backend mint (POST /involve/create-affiliate) can chain auth + a 401 refresh
// + a retried provider call (PROVIDER_TIMEOUT_MS = 10s each on the API), so it
// may run for tens of seconds when the affiliate provider is slow or offline.
// The Shop Now overlay only covers ~2.5s (REDIRECT_MIN_DURATION_MS) and
// `openMerchantUrl` awaits this promise before opening the merchant — so with no
// client cap the redirect hangs ("takes a long time to open Lazada"). Abort
// after `timeoutMs` and return null; the caller then opens the raw tracking link
// (anonymous attribution, but the sale isn't lost). Tunable trade-off: higher =
// wider attribution window, lower = snappier redirect.
const DEFAULT_MINT_TIMEOUT_MS = 2500;

/**
 * Why a mint fell back to the anonymous tracking link. Surfaced so lost
 * attribution is measurable: "provider down" and "user not signed in" are
 * both a null return, but only one of them is a bug worth paging about.
 */
export type MintFallbackReason =
  | "missing_auth"
  | "missing_ids"
  | "http_error"
  | "timeout"
  | "network_error"
  | "invalid_url";

/**
 * #711 REQ-ATTR-2 — append the per-user attribution sub-ID to a pre-minted
 * Involve `trackingLink` at click time.
 *
 * Involve Xtra shops ship a shared, already-minted `trackingLink`; reusing it
 * (instead of `POST /involve/create-affiliate` per user per shop) is what keeps
 * the 1,000-unique/30-day `/deeplink/generate` cap untouched (REQ-ATTR-1). The
 * shared link attributes to GoGoCash as publisher but carries no buyer identity,
 * so we append `aff_sub=user_id:<mongoId>` — the exact convention the server bakes
 * in on mint (involve.service `aff_sub: user_id:${user_id}`) and matches back from
 * the conversion postback's `aff_sub1`. The colon is percent-encoded (`%3A`) to
 * mirror the minted links; Involve URL-decodes it before matching.
 *
 * A logged-out user has no account to credit, so a missing/blank `userId` buckets
 * as `aff_sub=user_id:guest` (REQ-OPEN-3 decision, 2026-07-25): no real user has
 * the mongo `_id` "guest", so it can never mis-credit, while still distinguishing
 * guest-driven Xtra volume from truly-unattributed clicks in reporting. A blank
 * `trackingLink` yields "" (nothing to attribute).
 *
 * The sentinel comes from @gogocash/contracts because the API parses it back off
 * the conversion postback to pick a quarantine reason. Nothing in the app ->
 * Involve -> API round trip validates the string, so a rename here would not
 * fail anything — it would silently mis-file guest conversions.
 */
export function appendUserAffSub(
  trackingLink: string,
  userId: string | null | undefined,
): string {
  const link = trackingLink.trim();
  if (!link) return link;
  const id = typeof userId === "string" ? userId.trim() : "";
  const sub = id || GUEST_AFF_SUB_ID;
  const separator = link.includes("?") ? "&" : "?";
  return `${link}${separator}aff_sub=${encodeURIComponent(`user_id:${sub}`)}`;
}

/**
 * Bound on the click registration.
 *
 * Unlike DEFAULT_MINT_TIMEOUT_MS this does NOT gate the redirect — nothing awaits
 * this call — so it can be generous enough for a slow mobile network to succeed.
 * It exists so a request that never settles cannot stay pending forever: while it
 * hangs the caller's `.then` never runs, so a LOST attribution is never reported.
 * Aborting converts that silence into a `false` the caller can log.
 */
const DEFAULT_XTRA_CLICK_TIMEOUT_MS = 10_000;

/**
 * Tell the API we sent this user out to an Involve Xtra shop.
 *
 * The Xtra flow deliberately never mints (#711 REQ-ATTR-1 — the
 * /deeplink/generate cap), so the API has no record that the click happened. Its
 * postback attribution gate reads a missing record as an unattributable claim
 * and quarantines the conversion, which costs the member their cashback. This
 * call supplies the missing evidence. It is NOT part of the redirect: callers
 * fire it alongside the navigation and never await it, because a member must
 * never wait on bookkeeping to reach the merchant.
 *
 * Sends only `offer_id`. The owner is derived server-side from the bearer token —
 * a client-named user would let a caller pre-authorise attribution for someone
 * else, which is the forgery the quarantine exists to stop.
 *
 * Resolves `false` rather than throwing on any failure: this runs unawaited
 * during a navigation, so a rejection would surface as an unhandled crash on a
 * screen already going away. `false` means attribution may be lost, which is
 * worth reporting but never worth losing the sale over.
 */
export async function registerXtraClick({
  accessToken,
  apiUrl,
  fetchImpl = fetch,
  offerId,
  timeoutMs = DEFAULT_XTRA_CLICK_TIMEOUT_MS,
}: {
  accessToken: string | undefined;
  apiUrl: string;
  fetchImpl?: typeof fetch;
  offerId: number | undefined;
  /** Abort and resolve false after this many ms so the request cannot hang forever. */
  timeoutMs?: number;
}): Promise<boolean> {
  // A logged-out click has no account to credit, so there is nothing to record —
  // the API buckets it as aff_sub=user_id:guest either way.
  if (!accessToken || !offerId) return false;
  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${apiUrl}/involve/xtra-click`, {
      body: JSON.stringify({ offer_id: offerId }),
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      method: "POST",
      signal: controller.signal,
    });
    return Boolean(response?.ok);
  } catch {
    // Includes AbortError on timeout. Never rethrows: this runs unawaited during
    // a navigation, where an unhandled rejection would crash a screen already
    // going away.
    return false;
  } finally {
    clearTimeout(abortTimer);
  }
}

export async function mintUserTrackingLink({
  accessToken,
  apiUrl,
  deeplink,
  fetchImpl = fetch,
  merchantId,
  offerId,
  onFallback,
  timeoutMs = DEFAULT_MINT_TIMEOUT_MS,
}: {
  accessToken: string | undefined;
  apiUrl: string;
  /** Optional target page (GoGoLink's pasted product URL); "" for shop-level. */
  deeplink: string;
  fetchImpl?: typeof fetch;
  merchantId: number | undefined;
  offerId: number | undefined;
  /** Reports why a mint fell back to null, for observability. Optional and additive. */
  onFallback?: (reason: MintFallbackReason) => void;
  /** Abort the mint + return null after this many ms so the redirect never hangs. */
  timeoutMs?: number;
}): Promise<string | null> {
  if (!accessToken) {
    onFallback?.("missing_auth");
    return null;
  }
  if (!offerId || !merchantId) {
    onFallback?.("missing_ids");
    return null;
  }
  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${apiUrl}/involve/create-affiliate`, {
      body: JSON.stringify({
        deeplink,
        merchant_id: merchantId,
        offer_id: offerId,
      }),
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      method: "POST",
      signal: controller.signal,
    });
    if (!response.ok) {
      onFallback?.("http_error");
      return null;
    }
    const doc = (await response.json()) as { deeplink?: string };
    const safe = credentialFreeHttpUrl(doc?.deeplink);
    if (!safe) {
      onFallback?.("invalid_url");
      return null;
    }
    return safe;
  } catch (error) {
    // Includes AbortError on timeout — fall back to the raw link.
    onFallback?.(
      (error as { name?: string })?.name === "AbortError"
        ? "timeout"
        : "network_error",
    );
    return null;
  } finally {
    clearTimeout(abortTimer);
  }
}
