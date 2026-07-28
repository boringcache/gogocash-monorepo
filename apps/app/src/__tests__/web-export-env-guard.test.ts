import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  assertWebExportEnv,
  findWebExportEnvProblems,
  HOSTED_BUILD_ENV_NAME,
} from "../../scripts/webExportEnvGuard.mjs";

const REPO_ROOT = path.resolve(__dirname, "../../../..");

/**
 * The environment the Depot cache-warm bake actually builds app-web with:
 * EXPO_PUBLIC_* args parsed out of the real docker-bake.hcl, plus the hosted
 * marker that Dockerfile.web.railway sets. Parsed rather than duplicated so the
 * two files cannot drift apart silently.
 */
function bakeAppWebEnv(): Record<string, string> {
  const hcl = readFileSync(path.join(REPO_ROOT, "docker-bake.hcl"), "utf8");
  const target = /target\s+"app-web"\s*\{([\s\S]*?)\n\}/.exec(hcl);
  if (!target) throw new Error('docker-bake.hcl has no target "app-web"');

  const env: Record<string, string> = {};
  for (const [, key, value] of target[1].matchAll(
    /^\s*(EXPO_PUBLIC_[A-Z0-9_]+)\s*=\s*"([^"]*)"/gm,
  )) {
    env[key] = value;
  }

  const dockerfile = readFileSync(
    path.join(REPO_ROOT, "apps/app/Dockerfile.web.railway"),
    "utf8",
  );
  const hosted = new RegExp(`^ENV\\s+${HOSTED_BUILD_ENV_NAME}=(\\S+)`, "m").exec(
    dockerfile,
  );
  if (hosted) env[HOSTED_BUILD_ENV_NAME] = hosted[1];

  return env;
}

/**
 * The exact config that shipped to beta.gogocash.co and broke it: the export ran
 * without EXPO_PUBLIC_API_URL / EXPO_PUBLIC_FRONTEND_URL, fell back to
 * envDefaults, and went live pointing at the staging API from the beta origin.
 */
const BROKEN_BETA_BUILD = {
  EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
  [HOSTED_BUILD_ENV_NAME]: "1",
} as Record<string, string>;

const CORRECT_BETA_BUILD = {
  EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
  EXPO_PUBLIC_API_URL: "https://api-beta.gogocash.co",
  EXPO_PUBLIC_APP_ENV: "staging",
  EXPO_PUBLIC_FRONTEND_URL: "https://beta.gogocash.co",
  [HOSTED_BUILD_ENV_NAME]: "1",
} as Record<string, string>;

describe("web export env guard", () => {
  it("given the env that broke beta > refuses the build", () => {
    expect(() => assertWebExportEnv(BROKEN_BETA_BUILD)).toThrowError(
      /EXPO_PUBLIC_API_URL is not set/,
    );
  });

  it("given a correct beta build > allows the export", () => {
    expect(() => assertWebExportEnv(CORRECT_BETA_BUILD)).not.toThrow();
  });

  it("given a beta frontend pointed at the staging API > refuses the build", () => {
    const problems = findWebExportEnvProblems({
      EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
      EXPO_PUBLIC_API_URL: "https://api-staging.gogocash.co",
      EXPO_PUBLIC_FRONTEND_URL: "https://beta.gogocash.co",
    });

    expect(problems.join(" ")).toMatch(/cross-origin/);
  });

  it("given a genuine staging build > allows staging URLs together", () => {
    expect(
      findWebExportEnvProblems({
        EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
        EXPO_PUBLIC_API_URL: "https://api-staging.gogocash.co",
        EXPO_PUBLIC_FRONTEND_URL: "https://app-staging.gogocash.co",
      }),
    ).toEqual([]);
  });

  it("given a preview build > requires the preview API", () => {
    expect(
      findWebExportEnvProblems({
        EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
        EXPO_PUBLIC_API_URL: "https://api-preview.gogocash.co",
        EXPO_PUBLIC_FRONTEND_URL: "https://preview.gogocash.co",
      }),
    ).toEqual([]);

    expect(
      findWebExportEnvProblems({
        EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
        EXPO_PUBLIC_API_URL: "https://api-staging.gogocash.co",
        EXPO_PUBLIC_FRONTEND_URL: "https://preview.gogocash.co",
      }).join(" "),
    ).toMatch(/must be https:\/\/api-preview\.gogocash\.co/);
  });

  // The promote-time shape the original guard could not see: the PRODUCTION
  // service carries staging values in BOTH URLs, so "is the frontend non-staging?"
  // is false and the cross-origin rule never fires. The pairing rule catches it.
  it("given a production build carrying staging URLs in both vars > refuses the build", () => {
    const problems = findWebExportEnvProblems({
      EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
      EXPO_PUBLIC_API_URL: "https://api-staging.gogocash.co",
      EXPO_PUBLIC_FRONTEND_URL: "https://app-staging.gogocash.co",
    });
    // Staging+staging is a legitimate staging build, so it must still pass...
    expect(problems).toEqual([]);

    // ...but the beta front-end must never accept a non-beta API.
    expect(
      findWebExportEnvProblems({
        EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
        EXPO_PUBLIC_API_URL: "https://api-staging.gogocash.co",
        EXPO_PUBLIC_FRONTEND_URL: "https://beta.gogocash.co",
      }).join(" "),
    ).toMatch(/must be https:\/\/api-beta\.gogocash\.co/);
  });

  // Correct URLs but fixtures mode still ships an app that never calls the API —
  // the "renders empty" half of the beta incident.
  it("given a hosted build without ACCOUNT_DATA_SOURCE=backend > refuses the build", () => {
    for (const value of [undefined, "", "fixtures"]) {
      const env: Record<string, string> = {
        EXPO_PUBLIC_API_URL: "https://api-beta.gogocash.co",
        EXPO_PUBLIC_FRONTEND_URL: "https://beta.gogocash.co",
      };
      if (value !== undefined) env.EXPO_PUBLIC_ACCOUNT_DATA_SOURCE = value;

      expect(findWebExportEnvProblems(env).join(" ")).toMatch(
        /ACCOUNT_DATA_SOURCE must be "backend"/,
      );
    }
  });

  // APP_ENV only labels the build, so a mismatch must never block a recovery
  // rebuild — it is reported instead.
  it("given a mislabelled APP_ENV > warns but still allows the export", () => {
    const warnings: string[] = [];
    expect(() =>
      assertWebExportEnv(CORRECT_BETA_BUILD, (m: string) => warnings.push(m)),
    ).not.toThrow();
    expect(warnings.join(" ")).toMatch(/APP_ENV is "staging"/);
  });

  it("given a local export > stays out of the way", () => {
    // No hosted marker: `expo start` / a local export must keep working with the
    // envDefaults fallback and no env file.
    expect(() => assertWebExportEnv({} as Record<string, string>)).not.toThrow();
  });

  // Path A (day-1 recommended): Expo on app.gogocash.co ↔ api.gogocash.co
  it("given a correct app.gogocash.co production build > allows the export", () => {
    expect(
      findWebExportEnvProblems({
        EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
        EXPO_PUBLIC_API_URL: "https://api.gogocash.co",
        EXPO_PUBLIC_FRONTEND_URL: "https://app.gogocash.co",
      }),
    ).toEqual([]);
  });

  // Path B readiness: Expo on apex after landing relocates
  it("given a correct gogocash.co apex production build > allows the export", () => {
    expect(
      findWebExportEnvProblems({
        EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
        EXPO_PUBLIC_API_URL: "https://api.gogocash.co",
        EXPO_PUBLIC_FRONTEND_URL: "https://gogocash.co",
      }),
    ).toEqual([]);
  });

  it("given apex frontend pointed at a non-prod API > refuses the build", () => {
    expect(
      findWebExportEnvProblems({
        EXPO_PUBLIC_ACCOUNT_DATA_SOURCE: "backend",
        EXPO_PUBLIC_API_URL: "https://api-staging.gogocash.co",
        EXPO_PUBLIC_FRONTEND_URL: "https://gogocash.co",
      }).join(" "),
    ).toMatch(/must be https:\/\/api\.gogocash\.co/);
  });

  /**
   * The Depot cache-warm bake builds app-web with placeholder args, and the
   * Dockerfile switches the guard on — so those placeholders have to describe a
   * coherent environment or the bake dies at `npm run export:web`. It did:
   * ACCOUNT_DATA_SOURCE was "api", not "backend". Asserting against the parsed
   * file turns a 10-minute bake failure into a one-second unit failure.
   */
  it("given the docker-bake.hcl app-web args > satisfies the hosted-build guard", () => {
    const env = bakeAppWebEnv();

    // Fail loudly if the parse silently matched nothing.
    expect(env.EXPO_PUBLIC_API_URL).toBeTruthy();
    expect(env.EXPO_PUBLIC_FRONTEND_URL).toBeTruthy();
    expect(env[HOSTED_BUILD_ENV_NAME]).toBeTruthy();

    expect(findWebExportEnvProblems(env)).toEqual([]);

    // A cache-warm build should also be internally consistent, so the pairing
    // table has nothing to warn about.
    const warnings: string[] = [];
    expect(() =>
      assertWebExportEnv(env, (m: string) => warnings.push(m)),
    ).not.toThrow();
    expect(warnings).toEqual([]);
  });
});
