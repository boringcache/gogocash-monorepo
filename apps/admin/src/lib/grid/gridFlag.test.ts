import { describe, expect, it } from "vitest";

import { isAdminGridV2Enabled } from "./gridFlag";

describe("isAdminGridV2Enabled", () => {
  it("enables only on the exact string 1", () => {
    expect(isAdminGridV2Enabled({ NEXT_PUBLIC_ADMIN_GRID_V2: "1" })).toBe(true);
  });

  it("fails closed on anything else", () => {
    for (const value of ["true", "TRUE", "yes", "0", "", " 1", "1 ", "on"]) {
      expect(isAdminGridV2Enabled({ NEXT_PUBLIC_ADMIN_GRID_V2: value })).toBe(
        false,
      );
    }
    expect(isAdminGridV2Enabled({})).toBe(false);
  });
});
