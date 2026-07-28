import { posthogAnalytics } from "@mobile/analytics/createPostHogClient";

/**
 * PH-4.2 — typed, safe-default feature-flag reader for UI-only decisions
 * (copy variants, onboarding order, experiment arms, etc).
 *
 * Contract:
 * - Always returns `safeDefault` when the SDK is unavailable, the flag is
 *   unset, or the returned value's type does not match `safeDefault`'s type
 *   (fail-closed on shape mismatch rather than trusting a stale/misconfigured
 *   flag value).
 * - Never throws — analytics must never take the app down (see
 *   createPostHogClient's incident note).
 * - NEVER import this from a money-path module (ledger, fee, withdraw,
 *   payout, reward-calculation, or any `apps/api` equivalent) — enforced by
 *   `apps/app/src/__tests__/analytics-flag-money-path-ban.test.ts`. UI flags
 *   may change copy or ordering; they must never change what a customer is
 *   paid, charged, or owed.
 */
export function getUiFlag<T extends string | boolean>(key: string, safeDefault: T): T {
  try {
    const value = posthogAnalytics.getFeatureFlag?.(key);
    if (value === undefined || value === null) return safeDefault;
    if (typeof value !== typeof safeDefault) return safeDefault;
    return value as T;
  } catch (error) {
    console.warn("[analytics] getUiFlag failed", error);
    return safeDefault;
  }
}
