/**
 * Coupon insights.
 *
 * /offer/coupons/:id/insights — a metrics object, not a list, so this does not
 * use the list hook.
 */
import type { AdminApiClient } from "./client";

export type CouponInsights = {
  code: string;
  name: string;
  offerName: string;
  codeCopies: number;
  detailViews: number;
  usageAmount: number;
};

export async function getCouponInsights(
  client: AdminApiClient,
  couponId: string,
): Promise<CouponInsights | null> {
  const body = await client.request<{
    coupon?: { code?: string; name?: string; offerName?: string };
    metrics?: {
      codeCopies?: number;
      detailViews?: number;
      usageAmount?: number;
    };
  }>(`/offer/coupons/${encodeURIComponent(couponId)}/insights`);
  if (!body?.coupon && !body?.metrics) return null;
  const n = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? v : 0;
  return {
    code: body.coupon?.code ?? "—",
    name: body.coupon?.name ?? "—",
    offerName: body.coupon?.offerName ?? "—",
    codeCopies: n(body.metrics?.codeCopies),
    detailViews: n(body.metrics?.detailViews),
    usageAmount: n(body.metrics?.usageAmount),
  };
}
