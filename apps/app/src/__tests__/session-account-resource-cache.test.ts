import { describe, expect, it } from "vitest";

import {
  resolveCustomerAccountResourceSessionScope,
} from "../account/customerAccountResourceQueryKey";

describe("resolveCustomerAccountResourceSessionScope", () => {
  it("wallet > given a signed-in user id > then scopes cache entries to that identity", () => {
    expect(
      resolveCustomerAccountResourceSessionScope("wallet", {
        _id: "user-123",
        access_token: "jwt",
      }),
    ).toBe("user-123");
  });

  it("wallet > given only an access token > then falls back to a token scope", () => {
    expect(
      resolveCustomerAccountResourceSessionScope("wallet", {
        access_token: "demo-session",
      }),
    ).toBe("token:demo-session");
  });

  it("topBrand > given any session > then stays on the shared public scope", () => {
    expect(
      resolveCustomerAccountResourceSessionScope("topBrand", {
        _id: "user-123",
        access_token: "jwt",
      }),
    ).toBe("public");
  });
});

/**
 * The MyCashback balance is per-user money. If `walletMyCashback` is missing from
 * AUTH_SCOPED_CUSTOMER_ACCOUNT_RESOURCE_IDS its cache key collapses to the shared
 * "public" scope, and one member's withdrawable MyCashback total is served from
 * cache to the next session on the device — a real balance shown to the wrong
 * person, next to a Withdraw button.
 */
describe("walletMyCashback session scoping", () => {
  it("scopes cache entries to the signed-in identity, never the public scope", () => {
    expect(
      resolveCustomerAccountResourceSessionScope("walletMyCashback", {
        _id: "user-123",
        access_token: "jwt",
      }),
    ).toBe("user-123");
  });

  it("given only an access token > still scopes per session, not publicly", () => {
    const scope = resolveCustomerAccountResourceSessionScope("walletMyCashback", {
      access_token: "demo-session",
    });
    expect(scope).toBe("token:demo-session");
    expect(scope).not.toBe("public");
  });
});
