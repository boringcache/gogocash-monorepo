/**
 * Compile-time payload contracts for currently client-emitted events.
 * `tsc --noEmit` fails if a literal drifts from EventPayloadMap.
 */
import type { EventPayloadMap } from "@gogocash/analytics-schema";

const page_view = {
  page_type: "home",
  page_path: "/",
} satisfies EventPayloadMap["page_view"];

const merchant_category_select = {
  merchant_category: "fashion",
  source_section: "home",
} satisfies EventPayloadMap["merchant_category_select"];

const shop_view = {
  shop_count: 12,
  source_section: "explore",
  country: "TH",
} satisfies EventPayloadMap["shop_view"];

const shop_click = {
  shop_id: "42",
  cashback: "5%",
  shop_position: 1,
  source_section: "explore",
  is_xtra: true,
} satisfies EventPayloadMap["shop_click"];

const search_open = {
  source_section: "header",
} satisfies EventPayloadMap["search_open"];

const search_submit = {
  search_term: "shopee",
  source_section: "header",
  result_count: 3,
  has_results: true,
} satisfies EventPayloadMap["search_submit"];

const select_promotion = {
  promotion_id: "promo-1",
  promotion_name: "Weekend",
  creative_slot: "home_banner",
  destination: "/shops",
} satisfies EventPayloadMap["select_promotion"];

const quest_started = {
  quest_id: "quest-1",
  source_section: "home",
} satisfies EventPayloadMap["quest_started"];

const cashback_withdraw_success = {
  amount_band: "100-500",
  withdraw_method: "bank_transfer",
} satisfies EventPayloadMap["cashback_withdraw_success"];

const complete_registration = {
  auth_provider: "phone",
  source_section: "login",
} satisfies EventPayloadMap["complete_registration"];

const cashback_activation_started = {
  brand_id: "shop-1",
  offer_id: "42",
  cashback_rate: "5%",
  source_section: "shop_detail",
} satisfies EventPayloadMap["cashback_activation_started"];

const cashback_activation_abandoned = {
  brand_id: "shop-1",
  last_stage: "login_required",
  elapsed_ms: 10,
} satisfies EventPayloadMap["cashback_activation_abandoned"];

const affiliate_deeplink_generated = {
  brand_id: "shop-1",
  offer_id: 42,
  merchant_id: 7,
  generation_ms: 120,
  source_flow: "shop_detail",
  link_type: "minted",
} satisfies EventPayloadMap["affiliate_deeplink_generated"];

const affiliate_link_opened = {
  brand_id: "shop-1",
  open_method: "external",
  time_to_open_ms: 200,
} satisfies EventPayloadMap["affiliate_link_opened"];

const affiliate_link_failed = {
  brand_id: "shop-1",
  failure_stage: "mint",
  failure_reason: "timeout",
} satisfies EventPayloadMap["affiliate_link_failed"];

void [
  page_view,
  merchant_category_select,
  shop_view,
  shop_click,
  search_open,
  search_submit,
  select_promotion,
  quest_started,
  cashback_withdraw_success,
  complete_registration,
  cashback_activation_started,
  cashback_activation_abandoned,
  affiliate_deeplink_generated,
  affiliate_link_opened,
  affiliate_link_failed,
];
