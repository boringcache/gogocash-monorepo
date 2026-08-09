import { describe, expect, it, vi } from "vitest";

import type { AdminApiClient } from "@admin/api/client";
import { listCreditScores, listReferrals } from "@admin/api/adminModulesApi";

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

const q = { page: 0, pageSize: 20, search: "" };

describe("flat page envelope", () => {
  it("reads total from the TOP level, not from body.pagination", async () => {
    // /admin/referrals and /admin/credit-scores return { data, page, limit,
    // total, totalPages } — unlike /user and /admin which nest under
    // `pagination`. Reading body.pagination.total here yields undefined and a
    // permanently-zero count.
    const body = {
      data: [{ id: "r1" }],
      page: 1,
      limit: 20,
      total: 87,
      totalPages: 5,
    };
    await expect(listReferrals(clientReturning(body), q)).resolves.toEqual({
      rows: [{ id: "r1" }],
      total: 87,
    });
  });

  it("does NOT read a nested pagination envelope", async () => {
    // Guards the inverse mistake: if someone "fixes" this to look under
    // pagination, a flat response silently reports 0.
    const nested = { data: [{ id: "r1" }], pagination: { total: 99 } };
    await expect(
      listReferrals(clientReturning(nested), q),
    ).resolves.toMatchObject({
      total: 0,
    });
  });
});

describe("listReferrals", () => {
  it("hits /admin/referrals with 1-indexed paging", async () => {
    const client = clientReturning({ data: [] });
    await listReferrals(client, { page: 2, pageSize: 25, search: "" });
    const url = (client.request.mock.calls[0] as [string])[0];
    expect(url).toContain("/admin/referrals?");
    expect(url).toContain("page=3");
    expect(url).toContain("limit=25");
  });

  it("omits a whitespace-only search", async () => {
    const client = clientReturning({ data: [] });
    await listReferrals(client, { ...q, search: "  " });
    expect((client.request.mock.calls[0] as [string])[0]).not.toContain(
      "search",
    );
  });

  it("normalises a missing envelope", async () => {
    await expect(listReferrals(clientReturning({}), q)).resolves.toEqual({
      rows: [],
      total: 0,
    });
  });
});

describe("listCreditScores", () => {
  it("hits /admin/credit-scores", async () => {
    const client = clientReturning({ data: [] });
    await listCreditScores(client, q);
    expect((client.request.mock.calls[0] as [string])[0]).toContain(
      "/admin/credit-scores?",
    );
  });

  it("returns rows keyed by userId, not _id", async () => {
    // This endpoint keys by user rather than a score-row id; a keyExtractor
    // reading _id would collide every row onto undefined.
    const rows = [
      { userId: "u1", userName: "Ada", currentScore: 720, tier: "gold" },
      { userId: "u2", email: "grace@example.com", currentScore: 640 },
    ];
    const result = await listCreditScores(
      clientReturning({ data: rows, total: 2 }),
      q,
    );
    expect(result.rows.map((r) => r.userId)).toEqual(["u1", "u2"]);
    expect(result.total).toBe(2);
  });

  it("propagates auth failure rather than showing an empty table", async () => {
    const client = {
      request: vi.fn().mockRejectedValue(new Error("Not signed in.")),
      login: vi.fn(),
      logout: vi.fn(),
    } as unknown as AdminApiClient;
    await expect(listCreditScores(client, q)).rejects.toThrow(/not signed in/i);
  });
});
