import { describe, expect, it, vi } from "vitest";

import type { AdminApiClient } from "@admin/api/client";
import { listUsers } from "@admin/api/usersApi";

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

const rows = [
  { _id: "u1", name: "Ada", email: "ada@example.com", status: "active" },
  { _id: "u2", email: "grace@example.com", status: "suspended" },
];

describe("listUsers", () => {
  it("hits /user, not /admin/users", async () => {
    // /admin/users does not exist; getting this wrong is a silent 404 → empty list.
    const client = clientReturning({ data: rows });
    await listUsers(client, { page: 0, pageSize: 20, search: "" });
    expect((client.request.mock.calls[0] as [string])[0]).toMatch(/^\/user\?/);
  });

  it("converts useListQuery's 0-indexed page to the API's 1-indexed page", async () => {
    const client = clientReturning({ data: rows });
    await listUsers(client, { page: 0, pageSize: 20, search: "" });
    // Sending page=0 would show page 2 to an operator who asked for page 1.
    expect((client.request.mock.calls[0] as [string])[0]).toContain("page=1");

    await listUsers(client, { page: 3, pageSize: 20, search: "" });
    expect((client.request.mock.calls[1] as [string])[0]).toContain("page=4");
  });

  it("passes the page size through as limit", async () => {
    const client = clientReturning({ data: rows });
    await listUsers(client, { page: 0, pageSize: 50, search: "" });
    expect((client.request.mock.calls[0] as [string])[0]).toContain("limit=50");
  });

  it("omits an empty or whitespace-only search rather than sending it", async () => {
    const client = clientReturning({ data: rows });
    await listUsers(client, { page: 0, pageSize: 20, search: "   " });
    expect((client.request.mock.calls[0] as [string])[0]).not.toContain(
      "search",
    );
  });

  it("trims and encodes a real search term", async () => {
    const client = clientReturning({ data: rows });
    await listUsers(client, { page: 0, pageSize: 20, search: "  a b&c  " });
    expect((client.request.mock.calls[0] as [string])[0]).toContain(
      "search=a+b%26c",
    );
  });

  it("returns rows and total from the pagination envelope", async () => {
    const client = clientReturning({
      data: rows,
      pagination: { page: 1, limit: 20, total: 137, totalPages: 7 },
    });
    await expect(
      listUsers(client, { page: 0, pageSize: 20, search: "" }),
    ).resolves.toEqual({ rows, total: 137 });
  });

  it("normalises a response missing data or pagination", async () => {
    await expect(
      listUsers(clientReturning({}), { page: 0, pageSize: 20, search: "" }),
    ).resolves.toEqual({ rows: [], total: 0 });
  });

  it("propagates auth failure rather than rendering an empty list", async () => {
    const client = {
      request: vi.fn().mockRejectedValue(new Error("Not signed in.")),
      login: vi.fn(),
      logout: vi.fn(),
    } as unknown as AdminApiClient;
    await expect(
      listUsers(client, { page: 0, pageSize: 20, search: "" }),
    ).rejects.toThrow(/not signed in/i);
  });
});
