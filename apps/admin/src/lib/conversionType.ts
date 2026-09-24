/**
 * Client-side mirror of the API's `isSyntheticPayoutConversion`
 * (apps/api/src/withdraw/synthetic-payout-conversion.ts). Admin must not
 * import the API package.
 *
 * Every conversion in the ledger is either a brand purchase or money GoGoCash
 * minted to pay somebody. The four pills exist so an operator can tell at a
 * glance why a row looks the way it does — e.g. a GoGoQuest prize carries no
 * affiliate sale, so its Sale Amount is 0 by design, not by breakage.
 *
 * Name matching is exact, like the backend's `$nin` list: inventing case
 * folding here would classify a row the money pipeline treats differently.
 */
export const CONVERSION_TYPES = [
  "affiliate",
  "quest",
  "referral",
  "adjustment",
] as const;

export type ConversionType = (typeof CONVERSION_TYPES)[number];

const QUEST_REWARD_OFFER_NAME = "reward_conversion_quest";
const REFERRAL_BONUS_OFFER_NAME = "referral_bonus_conversion";
const EXTRA_CASHBACK_OFFER_NAME = "Extra cashback";

export function classifyConversionType(row: {
  offer_name?: unknown;
  quest_synthetic_reward?: unknown;
}): ConversionType {
  const name = String(row.offer_name ?? "");
  if (name === REFERRAL_BONUS_OFFER_NAME) return "referral";
  if (name === QUEST_REWARD_OFFER_NAME) return "quest";
  // The flag is the backend's own synthetic marker; a flagged row that is not
  // a referral is quest-family money, never a purchase.
  if (row.quest_synthetic_reward === true) return "quest";
  if (name === EXTRA_CASHBACK_OFFER_NAME) return "adjustment";
  return "affiliate";
}

export const CONVERSION_TYPE_META: Record<
  ConversionType,
  { label: string; pill: string; title: string }
> = {
  affiliate: {
    label: "Affiliate",
    pill: "bg-gray-100 text-gray-800 dark:bg-white/[0.06] dark:text-gray-300",
    title: "Brand purchase via affiliate tracking",
  },
  quest: {
    label: "GoGoQuest",
    pill: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
    title: "GoGoQuest prize payout — no affiliate sale behind it",
  },
  referral: {
    label: "Referral",
    pill: "bg-success-50 text-green-700 dark:bg-success-500/15 dark:text-success-600",
    title: "Referral bonus — 15% of the invited friend's cashback",
  },
  adjustment: {
    label: "Adjustment",
    pill: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-amber-600",
    title: "Manual admin wallet credit (Extra cashback)",
  },
};
