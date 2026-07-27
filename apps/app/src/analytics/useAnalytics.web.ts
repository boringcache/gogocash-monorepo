import type { MobileAnalyticsClient } from "@mobile/analytics/events";

/**
 * Web: no PostHogProvider, so there is no usePostHog() context. Helpers already
 * ignore their client argument and delegate to the typed bus (D2 stage 1), so
 * returning null is correct — screens keep calling trackX(useAnalytics(), …)
 * safely without pulling posthog-react-native into the web bundle.
 */
export function useAnalytics(): MobileAnalyticsClient | null {
  return null;
}
