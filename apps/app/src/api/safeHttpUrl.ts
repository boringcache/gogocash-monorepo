/**
 * Single gate for every URL this app hands to `Linking.openURL`.
 *
 * The minted-deeplink path and the coupon path each already validated their
 * own URLs, but the raw `offer.tracking_link` fallback — the branch taken on
 * every mint timeout or anonymous tap — did not. On Android an unvalidated
 * `intent://` value reaching openURL is an app-to-app hijack vector, so the
 * fallback needs the same check as the paths around it.
 */
export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    const hasSafeProtocol =
      url.protocol === "https:" || url.protocol === "http:";
    if (!hasSafeProtocol || url.username || url.password) return null;
    return text;
  } catch {
    return null;
  }
}
