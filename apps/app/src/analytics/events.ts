// Mobile analytics event vocabulary — mirrors the web app
// (gogocash_app-staging/src/lib/analytics.ts) PostHog/GA4 events EXACTLY: same
// event names and the same snake_case property keys, so cross-platform
// dashboards/funnels stay comparable. The ONE intentional divergence is
// platform: "mobile" in the identify payload (web sends "web").
//
// Only events whose payloads do NOT depend on the parked merchant/offer data
// model (DataOffer/commissions, consumed by the web's mapMerchantToItem) are
// ported here. view_item / select_item / view_item_list stay parked until the
// live-data layer lands, so we never fabricate item shapes.
//
// Stage-1 migration (D2): helpers keep the MobileAnalyticsClient argument for
// call-site compatibility but IGNORE it and delegate to trackClientEvent so
// production traffic hits the bus/schema path. Stage-3 deletes this file.

import { amountBand, type EventName } from "@gogocash/analytics-schema";

import { setAnalyticsLoginState } from "@mobile/analytics/analyticsAmbient";
import {
  identifyClientUser,
  resetClientUser,
  trackClientEvent,
} from "@mobile/analytics/bus";

export const ANALYTICS_EVENTS = {
  pageView: "page_view",
  categorySelect: "merchant_category_select",
  selectPromotion: "select_promotion",
  questStarted: "quest_started",
  cashbackWithdrawSuccess: "cashback_withdraw_success",
  completeRegistration: "complete_registration",
  searchOpen: "search_open",
  searchSubmit: "search_submit",
  // #586 — Involve Commission Xtra shops surface (Explore Shops directory).
  // Coarse, PDPA-safe props only (numeric shop id / rate, no PII).
  xtraShopView: "shop_view",
  xtraShopClick: "shop_click",
  // D9 — affiliate click-out (shop detail / GoLink).
  cashbackActivationStarted: "cashback_activation_started",
  cashbackActivationAbandoned: "cashback_activation_abandoned",
  affiliateDeeplinkGenerated: "affiliate_deeplink_generated",
  affiliateLinkOpened: "affiliate_link_opened",
  affiliateLinkFailed: "affiliate_link_failed",
} as const satisfies Record<string, EventName>;

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

export type LoginState = "authenticated" | "guest";
export type AppLocale = "en" | "th";

export interface MobileAnalyticsClient {
  capture: (event: string, properties?: Record<string, unknown>) => void;
  identify?: (distinctId: string, properties?: Record<string, unknown>) => void;
  reset?: () => void;
}

type AnalyticsProps = Record<string, unknown>;

/** Drop undefined/null/"" keys so optional schema fields stay compact. */
function compact<T extends AnalyticsProps>(props: T): T {
  return Object.fromEntries(
    Object.entries(props).filter(
      ([, v]) => v !== undefined && v !== null && v !== "",
    ),
  ) as T;
}

export function trackPageView(
  _client: MobileAnalyticsClient | null | undefined,
  args: {
    pageType: string;
    pagePath: string;
    loginState?: LoginState;
    referrerPageType?: string;
  },
): void {
  if (args.loginState) {
    setAnalyticsLoginState(args.loginState);
  }
  trackClientEvent(
    ANALYTICS_EVENTS.pageView,
    compact({
      page_type: args.pageType,
      page_path: args.pagePath,
      referrer_page_type: args.referrerPageType,
    }),
  );
}

export function trackCategorySelect(
  _client: MobileAnalyticsClient | null | undefined,
  args: { categoryName: string; source: string },
): void {
  trackClientEvent(ANALYTICS_EVENTS.categorySelect, {
    merchant_category: args.categoryName,
    source_section: args.source,
  });
}

export function trackXtraShopView(
  _client: MobileAnalyticsClient | null | undefined,
  args: { count: number; source: string; country?: string },
): void {
  trackClientEvent(
    ANALYTICS_EVENTS.xtraShopView,
    compact({
      shop_count: args.count,
      source_section: args.source,
      country: args.country,
    }),
  );
}

export function trackXtraShopClick(
  _client: MobileAnalyticsClient | null | undefined,
  args: {
    shopId: string;
    cashback?: string;
    position?: number;
    source: string;
    isXtra?: boolean;
  },
): void {
  trackClientEvent(
    ANALYTICS_EVENTS.xtraShopClick,
    compact({
      shop_id: args.shopId,
      cashback: args.cashback,
      shop_position: args.position,
      source_section: args.source,
      is_xtra: args.isXtra,
    }),
  );
}

export function trackCashbackActivationStarted(
  _client: MobileAnalyticsClient | null | undefined,
  args: {
    brandId: string;
    offerId?: string | number;
    cashbackRate?: string;
    source?: string;
  },
): void {
  trackClientEvent(
    ANALYTICS_EVENTS.cashbackActivationStarted,
    compact({
      brand_id: args.brandId,
      offer_id:
        args.offerId === undefined || args.offerId === null
          ? undefined
          : String(args.offerId),
      cashback_rate: args.cashbackRate,
      source_section: args.source,
    }),
  );
}

export function trackCashbackActivationAbandoned(
  _client: MobileAnalyticsClient | null | undefined,
  args: {
    brandId: string;
    lastStage: string;
    elapsedMs?: number;
  },
): void {
  trackClientEvent(
    ANALYTICS_EVENTS.cashbackActivationAbandoned,
    compact({
      brand_id: args.brandId,
      last_stage: args.lastStage,
      elapsed_ms: args.elapsedMs,
    }),
  );
}

export function trackAffiliateDeeplinkGenerated(
  _client: MobileAnalyticsClient | null | undefined,
  args: {
    brandId?: string;
    offerId?: string | number;
    merchantId?: string | number;
    network?: string;
    affSub?: string;
    linkType?: string;
    generationMs?: number;
    sourceFlow?: string;
  },
): void {
  trackClientEvent(
    ANALYTICS_EVENTS.affiliateDeeplinkGenerated,
    compact({
      brand_id: args.brandId,
      offer_id: args.offerId,
      merchant_id: args.merchantId,
      network: args.network,
      aff_sub: args.affSub,
      link_type: args.linkType,
      generation_ms: args.generationMs,
      source_flow: args.sourceFlow,
    }),
  );
}

export function trackAffiliateLinkOpened(
  _client: MobileAnalyticsClient | null | undefined,
  args: {
    brandId: string;
    openMethod: "inapp_browser" | "external" | "app_deeplink";
    timeToOpenMs?: number;
  },
): void {
  trackClientEvent(
    ANALYTICS_EVENTS.affiliateLinkOpened,
    compact({
      brand_id: args.brandId,
      open_method: args.openMethod,
      time_to_open_ms: args.timeToOpenMs,
    }),
  );
}

export function trackAffiliateLinkFailed(
  _client: MobileAnalyticsClient | null | undefined,
  args: {
    brandId: string;
    failureStage: string;
    failureReason: string;
  },
): void {
  trackClientEvent(ANALYTICS_EVENTS.affiliateLinkFailed, {
    brand_id: args.brandId,
    failure_stage: args.failureStage,
    failure_reason: args.failureReason,
  });
}

export function trackPromotionSelect(
  _client: MobileAnalyticsClient | null | undefined,
  args: {
    promotionId: string;
    promotionName: string;
    creativeSlot: string;
    destination?: string;
  },
): void {
  trackClientEvent(
    ANALYTICS_EVENTS.selectPromotion,
    compact({
      promotion_id: args.promotionId,
      promotion_name: args.promotionName,
      creative_slot: args.creativeSlot,
      destination: args.destination,
    }),
  );
}

export function trackQuestStarted(
  _client: MobileAnalyticsClient | null | undefined,
  args: { questId: string; source?: string },
): void {
  trackClientEvent(
    ANALYTICS_EVENTS.questStarted,
    compact({
      quest_id: args.questId,
      source_section: args.source,
    }),
  );
}

export function trackCashbackWithdrawSuccess(
  _client: MobileAnalyticsClient | null | undefined,
  args: { amount: number; currency: string; method: string; source?: string },
): void {
  // Call sites still pass amount/currency for wiring-test parity; the schema
  // path only ships amount_band + withdraw_method (PDPA-safe).
  void args.currency;
  void args.source;
  trackClientEvent(ANALYTICS_EVENTS.cashbackWithdrawSuccess, {
    amount_band: amountBand(args.amount),
    withdraw_method: args.method,
  });
}

export function trackCompleteRegistration(
  _client: MobileAnalyticsClient | null | undefined,
  args: { authProvider?: string; source?: string } = {},
): void {
  trackClientEvent(
    ANALYTICS_EVENTS.completeRegistration,
    compact({
      auth_provider: args.authProvider ?? "unknown",
      source_section: args.source,
    }),
  );
}

export function trackSearchOpen(
  _client: MobileAnalyticsClient | null | undefined,
  args: { source: string },
): void {
  trackClientEvent(ANALYTICS_EVENTS.searchOpen, {
    source_section: args.source,
  });
}

export function trackSearchSubmit(
  _client: MobileAnalyticsClient | null | undefined,
  args: {
    query: string;
    source: string;
    resultCount?: number;
    hasResults?: boolean;
  },
): void {
  // Interim defaults until search_submit moves to results-resolved (schema
  // requires result_count/has_results; keypress call sites cannot supply them).
  trackClientEvent(ANALYTICS_EVENTS.searchSubmit, {
    search_term: args.query,
    source_section: args.source,
    result_count: args.resultCount ?? 0,
    has_results: args.hasResults ?? false,
  });
}

/**
 * Identify the signed-in user — mirrors web PostHogAuthSync's identify payload
 * (region/locale/login_state/auth_flow) but sends platform: "mobile".
 * Delegates to the bus; the client argument is ignored (D2 stage 1).
 */
export function identifyUser(
  _client: MobileAnalyticsClient | null | undefined,
  userId: string,
  args: { region?: string; locale: AppLocale; authFlow?: string },
): void {
  try {
    identifyClientUser(
      userId,
      compact({
        region: args.region,
        locale: args.locale,
        login_state: "authenticated",
        platform: "mobile",
        auth_flow: args.authFlow,
      }),
    );
  } catch {
    // Swallowed — telemetry must not break auth flow.
  }
}

/** Clear PostHog identity on logout (mirrors web reset()). */
export function resetIdentity(
  _client: MobileAnalyticsClient | null | undefined,
): void {
  try {
    resetClientUser();
  } catch {
    // Swallowed.
  }
}
