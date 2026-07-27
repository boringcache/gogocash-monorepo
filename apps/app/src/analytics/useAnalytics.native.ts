import { usePostHog } from "posthog-react-native";

import type { MobileAnalyticsClient } from "@mobile/analytics/events";

/**
 * Bridges posthog-react-native's usePostHog() to the client-agnostic
 * MobileAnalyticsClient the event helpers accept. Helpers already no-op on a
 * null client and ignore the argument when delegating to the bus.
 *
 * Native AppProviders mounts <PostHogRoot> → <PostHogProvider> (real or no-op
 * client) so usePostHog() always resolves from context.
 */
export function useAnalytics(): MobileAnalyticsClient | null {
  const posthog = usePostHog();

  if (!posthog) {
    return null;
  }

  return posthog as unknown as MobileAnalyticsClient;
}
