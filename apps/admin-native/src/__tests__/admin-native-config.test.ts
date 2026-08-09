import { describe, expect, it } from "vitest";

import {
  ADMIN_NATIVE_ENABLED_FLAG,
  isAdminNativeEnabled,
  resolveApiBaseUrl,
} from "@admin/config/adminAppConfig";

describe("isAdminNativeEnabled", () => {
  it("requires the exact string true", () => {
    expect(isAdminNativeEnabled({ [ADMIN_NATIVE_ENABLED_FLAG]: "true" })).toBe(
      true,
    );
    for (const v of ["TRUE", "1", "yes", "", " true"]) {
      expect(isAdminNativeEnabled({ [ADMIN_NATIVE_ENABLED_FLAG]: v })).toBe(
        false,
      );
    }
    expect(isAdminNativeEnabled({})).toBe(false);
  });
});

describe("resolveApiBaseUrl", () => {
  it("defaults to staging, never production", () => {
    expect(resolveApiBaseUrl({})).toBe("https://api-staging.gogocash.co");
  });

  it("honours an explicit URL and strips trailing slashes", () => {
    expect(
      resolveApiBaseUrl({ EXPO_PUBLIC_API_URL: "https://api.example/" }),
    ).toBe("https://api.example");
  });
});
