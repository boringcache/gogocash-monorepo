import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(testDir, "../..");

function readMobileFile(relativePath: string) {
  return fs.readFileSync(path.join(mobileRoot, relativePath), "utf8");
}

describe("posthog native config > env and dependencies", () => {
  it("documents EXPO_PUBLIC_POSTHOG_KEY in .env.example for native analytics", () => {
    const envExample = readMobileFile(".env.example");

    expect(envExample).toContain("EXPO_PUBLIC_POSTHOG_KEY=");
    expect(envExample).toContain("EXPO_PUBLIC_POSTHOG_HOST=");
  });

  it("includes posthog-react-native and posthog-js in package.json dependencies", () => {
    const packageJson = JSON.parse(readMobileFile("package.json")) as {
      dependencies?: Record<string, string>;
    };

    expect(packageJson.dependencies?.["posthog-react-native"]).toBeTruthy();
    expect(packageJson.dependencies?.["posthog-js"]).toBeTruthy();
  });

  // PostHog SDK Health: keep RN client on a current minor (dashboard flags 4.57+ as outdated).
  it("pins posthog-react-native to a current 4.60.x release", () => {
    const packageJson = JSON.parse(readMobileFile("package.json")) as {
      dependencies?: Record<string, string>;
    };
    const version = packageJson.dependencies?.["posthog-react-native"] ?? "";
    expect(version).toMatch(/^4\.60(\.|$)/);
  });

  it("includes expo-application so native SDK can populate $app_version", () => {
    const packageJson = JSON.parse(readMobileFile("package.json")) as {
      dependencies?: Record<string, string>;
    };
    expect(packageJson.dependencies?.["expo-application"]).toBeTruthy();

    const bus = readMobileFile("src/analytics/bus.ts");
    expect(bus).toContain('from "expo-application"');
    expect(bus).toContain("nativeApplicationVersion");
  });

  it("dual-SDK split keeps posthog-react-native out of the web client module", () => {
    const webClient = readMobileFile("src/analytics/createPostHogClient.web.ts");
    const nativeClient = readMobileFile(
      "src/analytics/createPostHogClient.native.ts",
    );
    const contract = readMobileFile("src/analytics/posthogContract.ts");
    const bus = readMobileFile("src/analytics/bus.ts");

    expect(webClient).toMatch(/from ["']posthog-js["']/);
    expect(webClient).not.toMatch(/from ["']posthog-react-native["']/);
    expect(nativeClient).toMatch(/from ["']posthog-react-native["']/);
    expect(nativeClient).not.toMatch(/from ["']posthog-js["']/);
    expect(contract).toContain("PostHogAnalyticsContract");
    expect(contract).toContain("setRoute");
    expect(contract).toContain("setConsent");
    // bus must stay vendor-free (contract claim + blanked-beta guard).
    expect(bus).not.toMatch(/from ["']posthog-(js|react-native)["']/);
  });

  it("wires PostHogRoot through the crash-fenced client factory (no provider on web)", () => {
    const appProviders = readMobileFile("src/providers/AppProviders.tsx");
    const postHogRootWeb = readMobileFile("src/analytics/PostHogRoot.web.tsx");
    const postHogRootNative = readMobileFile(
      "src/analytics/PostHogRoot.native.tsx",
    );
    const observability = readMobileFile("src/observability/client.ts");

    expect(appProviders).toContain("PostHogRoot");
    expect(appProviders).toContain("createPostHogClient(posthogConfig");
    expect(appProviders).not.toContain("apiKey={");
    // AppProviders itself must not import the RN provider (web lifecycle spam).
    expect(appProviders).not.toMatch(
      /import\s*\{[^}]*PostHogProvider[^}]*\}\s*from\s*["']posthog-react-native["']/,
    );
    expect(appProviders).not.toMatch(/from ["']posthog-react-native["']/);
    // PDPA: construction is additionally gated on explicit analytics consent.
    expect(appProviders).toContain("analyticsConsentGranted");
    expect(appProviders).toContain("consent.product_analytics");
    expect(appProviders).toContain("useConsentStore");

    expect(postHogRootWeb).not.toMatch(/from ["']posthog-react-native["']/);
    expect(postHogRootWeb).not.toMatch(/<\s*PostHogProvider\b/);
    expect(postHogRootNative).toMatch(/from ["']posthog-react-native["']/);
    expect(postHogRootNative).toContain("autocapture={false}");

    expect(observability).toContain("posthogKey");
    expect(observability).toContain("posthogHost");
  });

  it("includes a posthog storage module so the real native client can initialize", () => {
    const packageJson = JSON.parse(readMobileFile("package.json")) as {
      dependencies?: Record<string, string>;
    };

    expect(
      packageJson.dependencies?.["@react-native-async-storage/async-storage"],
    ).toBeTruthy();
  });

  it("proxies first-party /ingest through app-web nginx (not the Nest API)", () => {
    const nginx = readMobileFile("nginx.conf.template");
    const webClient = readMobileFile("src/analytics/createPostHogClient.web.ts");

    expect(nginx).toMatch(/location\s+\^~\s+\/ingest\/static\//);
    expect(nginx).toContain("us-assets.i.posthog.com");
    expect(nginx).toMatch(/location\s+\^~\s+\/ingest\//);
    expect(nginx).toContain("us.i.posthog.com");
    expect(nginx).toContain("proxy_ssl_server_name on");
    expect(nginx).toMatch(/proxy_set_header\s+Host\s+us(-assets)?\.i\.posthog\.com/);

    expect(webClient).toMatch(/api_host:\s*["']\/ingest["']/);
  });
});
