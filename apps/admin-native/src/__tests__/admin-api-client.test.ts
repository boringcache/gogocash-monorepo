import { describe, expect, it, vi } from "vitest";

import { AdminApiError, createAdminApiClient } from "@admin/api/client";
import {
  type AdminSession,
  type SecureStoreLike,
  createSecureAdminSessionStore,
} from "@admin/auth/adminSessionStore";

const BASE = "https://api.example";

function fakeSecureStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItemAsync: vi.fn(async (k: string) => data.get(k) ?? null),
    setItemAsync: vi.fn(async (k: string, v: string) => {
      data.set(k, v);
    }),
    deleteItemAsync: vi.fn(async (k: string) => {
      data.delete(k);
    }),
  } satisfies SecureStoreLike;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const live: AdminSession = {
  access_token: "access-1",
  refresh_token: "refresh-1",
  access_expires_at: 9_999_999_999_999,
  _id: "admin-1",
  role: "support",
};

async function storeWith(session?: AdminSession) {
  const store = createSecureAdminSessionStore(fakeSecureStore());
  if (session) await store.write(session);
  return store;
}

describe("login", () => {
  it("stores the session and never sends credentials as cookies", async () => {
    const store = await storeWith();
    const fetchImpl = vi.fn().mockResolvedValue(
      json({
        token: "a",
        refresh_token: "r",
        expires_in: 900,
        admin: { _id: "admin-1", role: "support" },
      }),
    );
    const client = createAdminApiClient({
      baseUrl: BASE,
      store,
      fetchImpl,
      now: () => 0,
    });

    await client.login("ops@gogocash.co", "pw");

    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/admin/session/native/login`);
    expect(init.credentials).toBe("omit");
    await expect(store.read()).resolves.toMatchObject({
      access_token: "a",
      refresh_token: "r",
      _id: "admin-1",
    });
  });

  it("applies the renewal skew so a token is stale before it truly expires", async () => {
    const store = await storeWith();
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(
        json({ token: "a", refresh_token: "r", expires_in: 900 }),
      );
    const client = createAdminApiClient({
      baseUrl: BASE,
      store,
      fetchImpl,
      now: () => 0,
    });

    await client.login("ops@gogocash.co", "pw");
    // 900s TTL minus the 60s skew.
    await expect(store.read()).resolves.toMatchObject({
      access_expires_at: 840_000,
    });
  });

  it("explains a 404 as the feature flag being off", async () => {
    const store = await storeWith();
    const fetchImpl = vi.fn().mockResolvedValue(json({}, 404));
    const client = createAdminApiClient({ baseUrl: BASE, store, fetchImpl });

    await expect(client.login("a@b.co", "pw")).rejects.toThrow(/not enabled/i);
  });
});

describe("request auth", () => {
  it("sends Bearer from the store", async () => {
    const store = await storeWith(live);
    const fetchImpl = vi.fn().mockResolvedValue(json({ ok: true }));
    const client = createAdminApiClient({ baseUrl: BASE, store, fetchImpl });

    await client.request("/admin/partners");

    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer access-1",
    );
    expect(init.credentials).toBe("omit");
  });

  it("fails closed with NO request when there is no session", async () => {
    const store = await storeWith();
    const fetchImpl = vi.fn();
    const client = createAdminApiClient({ baseUrl: BASE, store, fetchImpl });

    await expect(client.request("/admin/partners")).rejects.toBeInstanceOf(
      AdminApiError,
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("refresh behaviour", () => {
  it("refreshes on 401 and retries the original request once", async () => {
    const store = await storeWith(live);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(
        json({
          token: "access-2",
          refresh_token: "refresh-2",
          expires_in: 900,
        }),
      )
      .mockResolvedValueOnce(json({ data: "ok" }));
    const client = createAdminApiClient({
      baseUrl: BASE,
      store,
      fetchImpl,
      now: () => 0,
    });

    await expect(client.request("/admin/partners")).resolves.toEqual({
      data: "ok",
    });

    const refreshCall = fetchImpl.mock.calls[1] as [string, RequestInit];
    expect(refreshCall[0]).toBe(`${BASE}/admin/session/native/refresh`);
    // camelCase — AdminNativeRefreshDto, NOT the customer client's refresh_token
    expect(JSON.parse(refreshCall[1].body as string)).toEqual({
      refreshToken: "refresh-1",
    });
    const retry = fetchImpl.mock.calls[2] as [string, RequestInit];
    expect((retry[1].headers as Record<string, string>).Authorization).toBe(
      "Bearer access-2",
    );
  });

  it("preserves identity across a refresh", async () => {
    const store = await storeWith(live);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(
        json({
          token: "access-2",
          refresh_token: "refresh-2",
          expires_in: 900,
        }),
      )
      .mockResolvedValueOnce(json({}));
    const client = createAdminApiClient({
      baseUrl: BASE,
      store,
      fetchImpl,
      now: () => 0,
    });

    await client.request("/admin/partners");
    // The refresh response carries no admin block; identity must survive.
    await expect(store.read()).resolves.toMatchObject({
      _id: "admin-1",
      role: "support",
    });
  });

  it("clears the session when refresh returns 401", async () => {
    const store = await storeWith(live);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json({}, 401));
    const client = createAdminApiClient({ baseUrl: BASE, store, fetchImpl });

    await expect(client.request("/admin/partners")).rejects.toThrow(/expired/i);
    await expect(store.read()).resolves.toBeNull();
  });

  it("clears on 404 — the kill switch was thrown under a live fleet", async () => {
    const store = await storeWith(live);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json({}, 404));
    const client = createAdminApiClient({ baseUrl: BASE, store, fetchImpl });

    await expect(client.request("/admin/partners")).rejects.toThrow();
    // A client that only special-cases 401 would retry a 404 forever.
    await expect(store.read()).resolves.toBeNull();
  });

  it("does NOT clear on 503 — a database blip must not sign out the ops team", async () => {
    const store = await storeWith(live);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json({}, 503));
    const client = createAdminApiClient({ baseUrl: BASE, store, fetchImpl });

    await expect(client.request("/admin/partners")).rejects.toThrow();
    await expect(store.read()).resolves.toMatchObject({
      refresh_token: "refresh-1",
    });
  });

  it("does NOT clear on a network error", async () => {
    const store = await storeWith(live);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json({}, 401))
      .mockRejectedValueOnce(new Error("offline"));
    const client = createAdminApiClient({ baseUrl: BASE, store, fetchImpl });

    await expect(client.request("/admin/partners")).rejects.toThrow();
    await expect(store.read()).resolves.toMatchObject({
      refresh_token: "refresh-1",
    });
  });

  it("collapses concurrent 401s into ONE refresh", async () => {
    const store = await storeWith(live);
    let refreshCalls = 0;
    const fetchImpl = vi.fn(async (url: string) => {
      if (url.endsWith("/native/refresh")) {
        refreshCalls += 1;
        return json({
          token: "access-2",
          refresh_token: "refresh-2",
          expires_in: 900,
        });
      }
      return json({}, 401);
    });
    const client = createAdminApiClient({
      baseUrl: BASE,
      store,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => 0,
    });

    await Promise.allSettled([
      client.request("/admin/partners"),
      client.request("/admin/activity"),
      client.request("/admin/users"),
    ]);

    expect(refreshCalls).toBe(1);
  });

  it("refreshes proactively once inside the skew window", async () => {
    const store = await storeWith({ ...live, access_expires_at: 500 });
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          token: "access-2",
          refresh_token: "refresh-2",
          expires_in: 900,
        }),
      )
      .mockResolvedValueOnce(json({ ok: true }));
    const client = createAdminApiClient({
      baseUrl: BASE,
      store,
      fetchImpl,
      now: () => 1_000,
    });

    await client.request("/admin/partners");
    // Refresh happened FIRST, without waiting for a 401.
    expect((fetchImpl.mock.calls[0] as [string])[0]).toContain(
      "/native/refresh",
    );
  });
});

describe("logout", () => {
  it("clears locally and makes no server call", async () => {
    const store = await storeWith(live);
    const fetchImpl = vi.fn();
    const client = createAdminApiClient({ baseUrl: BASE, store, fetchImpl });

    await client.logout();
    // /admin/session/logout is origin-gated; a native client gets 403 anyway.
    expect(fetchImpl).not.toHaveBeenCalled();
    await expect(store.read()).resolves.toBeNull();
  });
});
