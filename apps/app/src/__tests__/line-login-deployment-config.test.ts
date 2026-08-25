import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const appRoot = resolve(__dirname, "../..");
const repoRoot = resolve(appRoot, "../..");

const readRepoFile = (relativePath: string) =>
  readFileSync(resolve(repoRoot, relativePath), "utf8");

describe("LINE Login staging deployment config", () => {
  it("passes the LIFF ID into the Railway Expo web export", () => {
    const dockerfile = readRepoFile("apps/app/Dockerfile.web.railway");

    expect(dockerfile).toContain("ARG EXPO_PUBLIC_LIFF_ID");
    expect(dockerfile).toContain("EXPO_PUBLIC_LIFF_ID=$EXPO_PUBLIC_LIFF_ID");
  });

  it("documents the developing LIFF ID as a Railway build variable", () => {
    const envMatrix = readRepoFile("docs/railway-env-matrix.md");

    expect(envMatrix).toContain(
      "railway variable set 'EXPO_PUBLIC_LIFF_ID=2008237916-KY5oR5mW' --service '@gogocash/mobile' --environment staging",
    );
    expect(envMatrix).toContain("docs/line-login-channel.md");
  });

  it("gives app-web a drain window so LINE Mini App is not a Railway 404 mid-restart", () => {
    for (const file of [
      "apps/app/railway.json",
      "apps/app/railway.preview.json",
    ]) {
      const config = JSON.parse(readRepoFile(file)) as {
        deploy?: { drainingSeconds?: number };
      };
      expect(typeof config.deploy?.drainingSeconds).toBe("number");
      expect(config.deploy?.drainingSeconds).toBeGreaterThan(0);
    }
  });

  it("documents LINE Developing-channel publish steps for issue #382", () => {
    const runbook = readRepoFile("docs/line-login-channel.md");
    expect(runbook).toContain("developing status");
    expect(runbook).toContain("2008237916");
    expect(runbook).toContain("Published");
  });
});
