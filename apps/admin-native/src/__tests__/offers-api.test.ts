import { describe, expect, it, vi } from "vitest";

import type { AdminApiClient } from "@admin/api/client";
import { listOffers } from "@admin/api/offersApi";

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
const rows = [{ _id: "o1", offer_name: "Shopee", categories: "retail" }];

describe("listOffers", () => {
  it("hits /offer/admin — brands are offers, there is no /brands list route", async () => {
    // /brand/:id/... exists but serves integrations; guessing the plural 404s
    // into an empty catalogue.
    const client = clientReturning({ data: rows });
    await listOffers(client, q);
    expect((client.request.mock.calls[0] as [string])[0]).toMatch(
      /^\/offer\/admin\?/,
    );
  });

  it("converts 0-indexed paging to the endpoint's 1-indexed page", async () => {
    const client = clientReturning({ data: rows });
    await listOffers(client, { ...q, page: 4 });
    expect((client.request.mock.calls[0] as [string])[0]).toContain("page=5");
  });

  it("reads total from the FLAT envelope, not a nested pagination object", async () => {
    await expect(
      listOffers(clientReturning({ data: rows, total: 512 }), q),
    ).resolves.toEqual({ rows, total: 512 });
    // The inverse: a nested shape must report 0 rather than silently working.
    await expect(
      listOffers(clientReturning({ data: rows, pagination: { total: 9 } }), q),
    ).resolves.toMatchObject({ total: 0 });
  });

  it("omits a whitespace-only search", async () => {
    const client = clientReturning({ data: rows });
    await listOffers(client, { ...q, search: "   " });
    expect((client.request.mock.calls[0] as [string])[0]).not.toContain(
      "search",
    );
  });

  it("normalises a missing envelope", async () => {
    await expect(listOffers(clientReturning({}), q)).resolves.toEqual({
      rows: [],
      total: 0,
    });
  });

  it("propagates auth failure", async () => {
    const client = {
      request: vi.fn().mockRejectedValue(new Error("Not signed in.")),
      login: vi.fn(),
      logout: vi.fn(),
    } as unknown as AdminApiClient;
    await expect(listOffers(client, q)).rejects.toThrow(/not signed in/i);
  });
});
