import { describe, expect, it, vi } from "vitest";

import type { AdminApiClient } from "@admin/api/client";
import { listAdminActivity } from "@admin/api/activityApi";

function client(body: unknown = { data: [], total: 0 }): AdminApiClient {
  return {
    login: vi.fn(),
    logout: vi.fn(),
    request: vi.fn().mockResolvedValue(body),
  } as unknown as AdminApiClient;
}

describe("listAdminActivity", () => {
  it("converts 0-indexed paging to the API's 1-indexed page", async () => {
    const c = client();
    await listAdminActivity(c, { page: 0, pageSize: 20, search: "" });
    expect(c.request).toHaveBeenCalledWith("/admin/activity?page=1&limit=20");

    await listAdminActivity(c, { page: 3, pageSize: 20, search: "" });
    // Off by one here shows page 2 when the operator asked for page 1 and
    // silently hides the first page of results.
    expect(c.request).toHaveBeenLastCalledWith(
      "/admin/activity?page=4&limit=20",
    );
  });

  it("omits an empty search rather than sending search=", async () => {
    const c = client();
    await listAdminActivity(c, { page: 0, pageSize: 20, search: "" });
    expect(
      String((c.request as ReturnType<typeof vi.fn>).mock.calls[0][0]),
    ).not.toContain("search");
  });

  it("includes and encodes a search term", async () => {
    const c = client();
    await listAdminActivity(c, { page: 0, pageSize: 20, search: "a b&c" });
    expect(c.request).toHaveBeenCalledWith(
      "/admin/activity?page=1&limit=20&search=a+b%26c",
    );
  });

  it("unwraps rows and total", async () => {
    const rows = [{ _id: "1", summary: "did a thing" }];
    await expect(
      listAdminActivity(client({ data: rows, total: 42 }), {
        page: 0,
        pageSize: 20,
        search: "",
      }),
    ).resolves.toEqual({ rows, total: 42 });
  });

  it("degrades to empty rather than throwing on a missing envelope", async () => {
    await expect(
      listAdminActivity(client({}), { page: 0, pageSize: 20, search: "" }),
    ).resolves.toEqual({ rows: [], total: 0 });
  });

  it("propagates an auth failure instead of rendering an empty feed", async () => {
    const c = {
      login: vi.fn(),
      logout: vi.fn(),
      request: vi.fn().mockRejectedValue(new Error("Not signed in.")),
    } as unknown as AdminApiClient;
    await expect(
      listAdminActivity(c, { page: 0, pageSize: 20, search: "" }),
    ).rejects.toThrow(/not signed in/i);
  });
});
