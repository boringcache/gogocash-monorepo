import { usePathname } from "expo-router";
import { useEffect, useRef } from "react";

import { trackPageView } from "@mobile/analytics/events";
import { buildPageViewArgs, shouldTrackPageView } from "@mobile/analytics/pageTracking";
import { useAnalytics } from "@mobile/analytics/useAnalytics";
import { useAuthGuardSession } from "@mobile/auth/useAuthGuardSession";
import { useConsentStore } from "@mobile/pdpa/consentStore";

// Render-null route tracker — mirrors the web RouteAnalyticsTracker: fire one
// page_view per distinct pathname (deduped), with login_state derived from the
// auth guard session (synchronous-correct + hasUsableMobileSessionToken). Mounted
// once inside AppProviders so it has PostHog + the router in scope and covers
// every screen without per-screen edits.
export function RouteAnalyticsTracker() {
  const pathname = usePathname();
  const analytics = useAnalytics();
  const { isAuthed, ready } = useAuthGuardSession();
  const { consent } = useConsentStore();
  const lastTrackedRef = useRef("");
  // Watch product_analytics false→true so granting consent while the user sits
  // still can re-fire the landing page_view (the path latch would otherwise hold).
  const prevProductAnalyticsRef = useRef(consent.product_analytics);

  useEffect(() => {
    const prevGranted = prevProductAnalyticsRef.current;
    prevProductAnalyticsRef.current = consent.product_analytics;
    if (!prevGranted && consent.product_analytics) {
      lastTrackedRef.current = "";
    }

    // Wait for the auth guard to finish its initial read — firing early would
    // latch login_state: "guest" against the landing path on native.
    if (!ready) {
      return;
    }

    if (!pathname) {
      return;
    }

    if (!shouldTrackPageView(lastTrackedRef.current, pathname)) {
      return;
    }

    lastTrackedRef.current = pathname;

    trackPageView(analytics, buildPageViewArgs(pathname, isAuthed));
  }, [analytics, pathname, isAuthed, ready, consent.product_analytics]);

  return null;
}
