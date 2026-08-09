/**
 * Referrals and credit scores.
 *
 * These two endpoints return a FLAT page envelope — `{ data, page, limit,
 * total, totalPages }` with total at the top level — unlike /user and /admin,
 * which nest it under `pagination`. Reading `body.pagination.total` here yields
 * undefined and a permanently-zero row count, so the difference is asserted.
 *
 * Types re-declared for the same reason as the other api modules.
 */
import type { AdminApiClient } from "./client";

type FlatPage<T> = {
  data?: T[];
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
};

export type ReferralRow = {
  id: string;
  referrerName?: string;
  refereeName?: string;
  status?: string;
  date?: string;
};

export type CreditScoreRow = {
  /** Note: userId, NOT _id — this endpoint keys by user, not by a score row. */
  userId: string;
  userName?: string;
  email?: string;
  currentScore?: number;
  tier?: string;
};

function pageParams(query: { page: number; pageSize: number; search: string }) {
  const params = new URLSearchParams();
  // useListQuery is 0-indexed; both endpoints are 1-indexed.
  params.set("page", String(query.page + 1));
  params.set("limit", String(query.pageSize));
  if (query.search.trim()) params.set("search", query.search.trim());
  return params.toString();
}

export async function listReferrals(
  client: AdminApiClient,
  query: { page: number; pageSize: number; search: string },
): Promise<{ rows: ReferralRow[]; total: number }> {
  const body = await client.request<FlatPage<ReferralRow>>(
    `/admin/referrals?${pageParams(query)}`,
  );
  return { rows: body.data ?? [], total: body.total ?? 0 };
}

export async function listCreditScores(
  client: AdminApiClient,
  query: { page: number; pageSize: number; search: string },
): Promise<{ rows: CreditScoreRow[]; total: number }> {
  const body = await client.request<FlatPage<CreditScoreRow>>(
    `/admin/credit-scores?${pageParams(query)}`,
  );
  return { rows: body.data ?? [], total: body.total ?? 0 };
}
