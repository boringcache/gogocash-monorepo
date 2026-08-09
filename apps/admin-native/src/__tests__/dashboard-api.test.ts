import { describe, expect, it, vi } from "vitest";

import type { AdminApiClient } from "@admin/api/client";
import {
  getDashboardStats,
  getDashboardSummary,
} from "@admin/api/dashboardApi";

function clientReturning(body: unknown) {
  const request = vi.fn().mockResolvedValue(body);
  return {
    request,
    login: vi.fn(),
    logout: vi.fn(),
  } as unknown as AdminApiClient & {
    request: ReturnType<typeof vi.fn>;
  };
}

describe("getDashboardStats", () => {
  it("hits /admin/dashboard/stats", async () => {
    const client = clientReturning({ gogocashUsers: 5, mycashbackUsers: 7 });
    await getDashboardStats(client);
    expect(client.request).toHaveBeenCalledWith("/admin/dashboard/stats");
  });

  it("defaults missing counts to 0 rather than undefined", async () => {
    // undefined would render as a blank tile that reads like a loading state.
    await expect(getDashboardStats(clientReturning({}))).resolves.toEqual({
      gogocashUsers: 0,
      mycashbackUsers: 0,
    });
  });

  it("rejects a non-numeric count", async () => {
    await expect(
      getDashboardStats(clientReturning({ gogocashUsers: "12" })),
    ).resolves.toMatchObject({ gogocashUsers: 0 });
  });
});

describe("getDashboardSummary", () => {
  const full = {
    currency: "THB",
    conversionCount: 42,
    conversionTotalPayout: 1234.5,
    withdrawByStatus: {
      pending: { count: 3, total: 900 },
      approved: { count: 10, total: 5000 },
      rejected: { count: 1, total: 100 },
    },
  };

  it("hits /admin/dashboard/summary and maps every bucket", async () => {
    const client = clientReturning(full);
    await expect(getDashboardSummary(client)).resolves.toEqual(full);
    expect(client.request).toHaveBeenCalledWith("/admin/dashboard/summary");
  });

  it("never hardcodes THB — an absent currency is empty, not assumed", async () => {
    // The API declares the currency every scalar is denominated in. Defaulting
    // to THB would mislabel real money if that ever changes.
    const result = await getDashboardSummary(
      clientReturning({ conversionCount: 1 }),
    );
    expect(result.currency).toBe("");
    expect(result.currency).not.toBe("THB");
  });

  it("fills every withdraw bucket even when the API omits them", async () => {
    // A missing bucket must chart as zero, not crash on `.count` of undefined.
    const result = await getDashboardSummary(clientReturning({}));
    expect(result.withdrawByStatus).toEqual({
      pending: { count: 0, total: 0 },
      approved: { count: 0, total: 0 },
      rejected: { count: 0, total: 0 },
    });
  });

  it("survives a partially-shaped bucket", async () => {
    const result = await getDashboardSummary(
      clientReturning({ withdrawByStatus: { pending: { count: 4 } } }),
    );
    expect(result.withdrawByStatus.pending).toEqual({ count: 4, total: 0 });
  });

  it("propagates auth failure", async () => {
    const client = {
      request: vi.fn().mockRejectedValue(new Error("Not signed in.")),
      login: vi.fn(),
      logout: vi.fn(),
    } as unknown as AdminApiClient;
    await expect(getDashboardSummary(client)).rejects.toThrow(/not signed in/i);
  });
});
