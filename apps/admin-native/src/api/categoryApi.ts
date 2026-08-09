/**
 * Catalog categories — the first Phase 3 (catalog/content) endpoint.
 *
 * Read-only here on purpose: category create/edit/delete are write paths, and
 * the plan defers every write until the read surface is proven.
 */
import type { AdminApiClient } from "./client";

export type AdminCategory = {
  _id: string;
  name?: string;
  slug?: string;
  status?: string;
  order?: number;
};

export type CategoryListResponse = { data?: AdminCategory[]; total?: number };

export async function listCategories(
  client: AdminApiClient,
  query: { page: number; pageSize: number; search: string },
): Promise<{ rows: AdminCategory[]; total: number }> {
  const params = new URLSearchParams();
  params.set("page", String(query.page + 1));
  params.set("limit", String(query.pageSize));
  if (query.search) params.set("search", query.search);

  const body = await client.request<CategoryListResponse | AdminCategory[]>(
    `/admin/category?${params.toString()}`,
  );
  if (Array.isArray(body)) return { rows: body, total: body.length };
  return { rows: body.data ?? [], total: body.total ?? body.data?.length ?? 0 };
}
