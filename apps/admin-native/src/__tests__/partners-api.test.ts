import { describe, expect, it, vi } from "vitest";

import type { AdminApiClient } from "@admin/api/client";
import { listPartners } from "@admin/api/partnersApi";

function clientReturning(body: unknown): AdminApiClient {
  return {
    login: vi.fn(),
    logout: vi.fn(),
    request: vi.fn().mockResolvedValue(body),
  } as unknown as AdminApiClient;
}

describe("listPartners", () => {
  const rows = [
    { partner_key: "minipay", display_name: "MiniPay", status: "active" },
    { partner_key: "acme", display_name: "Acme", status: "pending" },
  ];

  it("calls the admin partners endpoint", async () => {
    const client = clientReturning({ data: rows });
    await listPartners(client);
    expect(client.request).toHaveBeenCalledWith("/admin/partners");
  });

  it("unwraps a {data} envelope", async () => {
    await expect(
      listPartners(clientReturning({ data: rows })),
    ).resolves.toEqual(rows);
  });

  it("tolerates a bare array", async () => {
    await expect(listPartners(clientReturning(rows))).resolves.toEqual(rows);
  });

  it("returns [] rather than throwing on an unexpected shape", async () => {
    await expect(listPartners(clientReturning({}))).resolves.toEqual([]);
  });

  it("propagates auth failures instead of rendering an empty table", async () => {
    const client = {
      login: vi.fn(),
      logout: vi.fn(),
      request: vi.fn().mockRejectedValue(new Error("Not signed in.")),
    } as unknown as AdminApiClient;
    await expect(listPartners(client)).rejects.toThrow(/not signed in/i);
  });
});
