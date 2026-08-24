import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const isAvailableAsync = vi.fn(async () => true);

vi.mock("expo-apple-authentication", () => ({
  isAvailableAsync: () => isAvailableAsync(),
}));

describe("useNativeAppleSignInAvailable / entitlement gate", () => {
  beforeEach(() => {
    vi.resetModules();
    isAvailableAsync.mockReset();
    isAvailableAsync.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.doUnmock("expo-constants");
    vi.doUnmock("react-native");
  });

  it("isAppleSignInEntitlementEnabled > false when extra flag is off", async () => {
    vi.doMock("expo-constants", () => ({
      default: {
        expoConfig: { extra: { appleSignInEntitlementEnabled: false } },
      },
    }));
    vi.doMock("react-native", () => ({
      Platform: { OS: "ios" },
    }));
    const { isAppleSignInEntitlementEnabled } = await import(
      "@mobile/auth/useNativeAppleSignInAvailable"
    );
    expect(isAppleSignInEntitlementEnabled()).toBe(false);
  });

  it("isAppleSignInEntitlementEnabled > true only when extra flag is exactly true", async () => {
    vi.doMock("expo-constants", () => ({
      default: {
        expoConfig: { extra: { appleSignInEntitlementEnabled: true } },
      },
    }));
    vi.doMock("react-native", () => ({
      Platform: { OS: "ios" },
    }));
    const { isAppleSignInEntitlementEnabled } = await import(
      "@mobile/auth/useNativeAppleSignInAvailable"
    );
    expect(isAppleSignInEntitlementEnabled()).toBe(true);
  });
});

describe("app.config Option B entitlement", () => {
  it("ships usesAppleSignIn false and mirrors it in extra (Option B)", async () => {
    const { createRequire } = await import("node:module");
    const path = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const require = createRequire(import.meta.url);
    const configPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../app.config.js",
    );
    delete require.cache[require.resolve(configPath)];
    const loadConfig = require(configPath) as (ctx: {
      config: Record<string, unknown>;
    }) => {
      ios?: { usesAppleSignIn?: boolean };
      extra?: { appleSignInEntitlementEnabled?: boolean };
      plugins?: unknown[];
    };
    const config = loadConfig({ config: {} });
    expect(config.ios?.usesAppleSignIn).toBe(false);
    expect(config.extra?.appleSignInEntitlementEnabled).toBe(false);
    expect(config.plugins).not.toContain("expo-apple-authentication");
    expect(config.plugins).toEqual(
      expect.arrayContaining([
        [
          "./plugins/withOptionalAppleSignInEntitlement",
          { enabled: false },
        ],
      ]),
    );
  });
});
