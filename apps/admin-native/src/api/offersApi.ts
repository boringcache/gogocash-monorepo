/**
 * Brand/offer catalogue.
 *
 * The web /brands screen is backed by the OFFER endpoint — `/offer/admin` —
 * not a `/brand` route. `/brand/:id/...` exists but serves integrations, so
 * guessing the plural would 404 into an empty catalogue.
 *
 * Returns the FLAT page envelope ({ data, page, limit, total, totalPages }),
 * the same shape as /admin/referrals and unlike /user's nested `pagination`.
 */
import type { AdminApiClient } from "./client";

export type OfferRow = {
  _id: string;
  offer_name?: string;
  categories?: string;
  status?: string;
};

type FlatPage<T> = { data?: T[]; total?: number };

export async function listOffers(
  client: AdminApiClient,
  query: { page: number; pageSize: number; search: string },
): Promise<{ rows: OfferRow[]; total: number }> {
  const params = new URLSearchParams();
  // useListQuery is 0-indexed; the endpoint is 1-indexed.
  params.set("page", String(query.page + 1));
  params.set("limit", String(query.pageSize));
  if (query.search.trim()) params.set("search", query.search.trim());

  const body = await client.request<FlatPage<OfferRow>>(
    `/offer/admin?${params.toString()}`,
  );
  return { rows: body.data ?? [], total: body.total ?? 0 };
}
