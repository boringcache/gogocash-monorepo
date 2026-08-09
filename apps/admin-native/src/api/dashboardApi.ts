/**
 * Dashboard stats and summary.
 *
 * Two endpoints, deliberately kept separate rather than merged into one screen
 * query: /admin/dashboard/stats is a cheap pair of counts, while
 * /admin/dashboard/summary aggregates conversions and withdrawals. Failing the
 * expensive one must not blank the cheap one.
 */
import type { AdminApiClient } from "./client";

export type DashboardStats = {
  gogocashUsers: number;
  mycashbackUsers: number;
};

export type WithdrawBucket = { count: number; total: number };

export type DashboardSummary = {
  currency: string;
  conversionCount: number;
  conversionTotalPayout: number;
  withdrawByStatus: {
    pending: WithdrawBucket;
    approved: WithdrawBucket;
    rejected: WithdrawBucket;
  };
};

const EMPTY_BUCKET: WithdrawBucket = { count: 0, total: 0 };

function bucket(value: unknown): WithdrawBucket {
  if (!value || typeof value !== "object") return EMPTY_BUCKET;
  const b = value as Partial<WithdrawBucket>;
  return {
    count: typeof b.count === "number" ? b.count : 0,
    total: typeof b.total === "number" ? b.total : 0,
  };
}

export async function getDashboardStats(
  client: AdminApiClient,
): Promise<DashboardStats> {
  const body = await client.request<Partial<DashboardStats>>(
    "/admin/dashboard/stats",
  );
  return {
    gogocashUsers:
      typeof body.gogocashUsers === "number" ? body.gogocashUsers : 0,
    mycashbackUsers:
      typeof body.mycashbackUsers === "number" ? body.mycashbackUsers : 0,
  };
}

export async function getDashboardSummary(
  client: AdminApiClient,
): Promise<DashboardSummary> {
  const body = await client.request<Record<string, unknown>>(
    "/admin/dashboard/summary",
  );
  const byStatus = (body.withdrawByStatus ?? {}) as Record<string, unknown>;
  return {
    // Never assume THB. The field exists precisely because the API declares
    // which currency every scalar in the response is denominated in, and
    // hardcoding it would mislabel real money if that ever changes.
    currency: typeof body.currency === "string" ? body.currency : "",
    conversionCount:
      typeof body.conversionCount === "number" ? body.conversionCount : 0,
    conversionTotalPayout:
      typeof body.conversionTotalPayout === "number"
        ? body.conversionTotalPayout
        : 0,
    withdrawByStatus: {
      pending: bucket(byStatus.pending),
      approved: bucket(byStatus.approved),
      rejected: bucket(byStatus.rejected),
    },
  };
}
