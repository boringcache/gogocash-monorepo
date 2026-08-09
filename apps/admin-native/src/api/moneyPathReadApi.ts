/**
 * Read-only money-path collections: transactions, missing orders, stuck
 * reservations.
 *
 * SHIPPED DARK, like withdrawApi. There are no routes for these screens, and
 * resolveScreenTarget() refuses every money-path route without an explicit
 * parallel-run approval entry — so this module exists, is tested, and cannot be
 * reached by an operator.
 *
 * That is deliberate. Money-path screens must not cut over without a parallel
 * run in a non-payout window, and the safest way to be ready for that window is
 * to have the read path already written and covered rather than writing it
 * under time pressure on the day.
 *
 * READ ONLY. No approve, reject, retry, clear or export. A test asserts the
 * module's entire export surface so a mutation cannot be added here quietly —
 * on this band a wrong write moves money.
 */
import type { AdminApiClient } from "./client";

export type TransactionRow = {
  _id: string;
  user_id?: string;
  type?: string;
  amount?: number;
  status?: string;
  createdAt?: string;
};

export type MissingOrderRow = {
  _id: string;
  offer_name?: string;
  user_email?: string;
  status?: string;
};

export type StuckReservationRow = {
  _id: string;
  offer_name?: string;
  reserved_at?: string;
  amount?: number;
};

type Page<T> = { data?: T[]; total?: number | string };

function pageQuery(q: { page: number; pageSize: number; search: string }) {
  const params = new URLSearchParams();
  // useListQuery is 0-indexed; these endpoints are 1-indexed.
  params.set("page", String(q.page + 1));
  params.set("limit", String(q.pageSize));
  if (q.search.trim()) params.set("search", q.search.trim());
  return params.toString();
}

async function readPage<T>(
  client: AdminApiClient,
  path: string,
  q: { page: number; pageSize: number; search: string },
): Promise<{ rows: T[]; total: number }> {
  const body = await client.request<Page<T>>(`${path}?${pageQuery(q)}`);
  const rows = Array.isArray(body?.data) ? body.data : [];
  // Some money-path endpoints echo `total` as a string, as /offer/get-coupon
  // does. Coerce with a finite check rather than rendering "NaN" beside a
  // payout figure.
  const total = Number(body?.total ?? rows.length);
  return { rows, total: Number.isFinite(total) ? total : rows.length };
}

export const listTransactions = (
  c: AdminApiClient,
  q: { page: number; pageSize: number; search: string },
) => readPage<TransactionRow>(c, "/admin/transactions", q);

export const listMissingOrders = (
  c: AdminApiClient,
  q: { page: number; pageSize: number; search: string },
) => readPage<MissingOrderRow>(c, "/admin/missing-orders", q);

/** Affiliate namespace, not a top-level /admin/stuck-reservations route. */
export const listStuckReservations = (
  c: AdminApiClient,
  q: { page: number; pageSize: number; search: string },
) => readPage<StuckReservationRow>(c, "/admin/affiliate/stuck-reservations", q);

export type ConversionRow = {
  _id: string;
  offer_name?: string;
  payout?: number;
  status?: string;
};

export type FeeRateRow = { _id: string; name?: string; rate?: number };

export type MembershipUserRow = {
  _id: string;
  email?: string;
  tier?: string;
};

export type SubscriptionRow = {
  _id: string;
  user_email?: string;
  plan?: string;
  status?: string;
};

/** Note the singular: /admin/conversion-all, not /admin/conversions. */
export const listConversions = (
  c: AdminApiClient,
  q: { page: number; pageSize: number; search: string },
) => readPage<ConversionRow>(c, "/admin/conversion-all", q);

/**
 * Fee rates are a small unpaginated set, but read through the same helper so
 * a page envelope appearing later does not silently truncate them.
 */
export const listFeeRates = (
  c: AdminApiClient,
  q: { page: number; pageSize: number; search: string },
) => readPage<FeeRateRow>(c, "/admin/get-fee-rate", q);

export const listMembershipUsers = (
  c: AdminApiClient,
  q: { page: number; pageSize: number; search: string },
) => readPage<MembershipUserRow>(c, "/admin/membership/users", q);

/** Nested under the subscription namespace, twice: /subscription/subscriptions. */
export const listSubscriptions = (
  c: AdminApiClient,
  q: { page: number; pageSize: number; search: string },
) => readPage<SubscriptionRow>(c, "/admin/subscription/subscriptions", q);

export type WithdrawFeeCouponRow = {
  _id: string;
  code?: string;
  name?: string;
  status?: string;
};

/**
 * Withdraw-fee coupons. Note this is /admin/withdraw-fee-coupons — a
 * top-level route, NOT nested under /coupon or /withdraw despite the screen
 * living at /coupon/withdraw-fee. Neither half of the route name predicts it.
 */
export const listWithdrawFeeCoupons = (
  c: AdminApiClient,
  q: { page: number; pageSize: number; search: string },
) => readPage<WithdrawFeeCouponRow>(c, "/admin/withdraw-fee-coupons", q);
