/**
 * Admin activity feed.
 *
 * Types re-declared rather than imported from apps/admin for the same reason as
 * partnersApi: that module imports the axios singleton whose interceptor
 * DELETES the Authorization header, because on web auth arrives from the
 * NextAuth cookie via the same-origin BFF. A Bearer-token native client needs
 * the opposite.
 *
 * Shapes mirror apps/admin/src/lib/api/activityApi.ts. Keeping them structural
 * means an API tightening breaks tsc here and forces a matching update, which
 * is the review signal we want.
 */
import type { AdminApiClient } from "./client";

export type AdminActivityEvent = {
  _id: string;
  occurred_at: string;
  actor_type: "admin" | "customer" | "system";
  actor_id?: string;
  actor_label?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  summary: string;
};

export type ActivityListResponse = {
  data: AdminActivityEvent[];
  total: number;
  page: number;
  limit: number;
};

export type ActivityQuery = {
  page: number;
  pageSize: number;
  search: string;
};

function toQueryString(query: ActivityQuery): string {
  const params = new URLSearchParams();
  // The API is 1-indexed; useListQuery is 0-indexed. Getting this wrong shows
  // page 2 when the operator asked for page 1 and silently hides the first
  // page of results.
  params.set("page", String(query.page + 1));
  params.set("limit", String(query.pageSize));
  if (query.search) params.set("search", query.search);
  return params.toString();
}

export async function listAdminActivity(
  client: AdminApiClient,
  query: ActivityQuery,
): Promise<{ rows: AdminActivityEvent[]; total: number }> {
  const body = await client.request<ActivityListResponse>(
    `/admin/activity?${toQueryString(query)}`,
  );
  return { rows: body.data ?? [], total: body.total ?? 0 };
}
