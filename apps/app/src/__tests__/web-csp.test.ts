import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const nginx = readFileSync(
  path.resolve(__dirname, "../../nginx.conf.template"),
  "utf8",
);

const enforcedFramePolicy =
  "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://line.me https://*.line.me https://us.posthog.com";

const requiredReportOnlyDirectives = [
  "default-src",
  "base-uri",
  "object-src",
  "script-src",
  "connect-src",
  "img-src",
  "style-src",
  "font-src",
  "frame-src",
  "worker-src",
  "manifest-src",
  "form-action",
  "frame-ancestors",
] as const;

function headerValues(name: string): string[] {
  const pattern = new RegExp(
    `add_header\\s+${name}\\s+"([^"]+)"\\s+always\\s*;`,
    "g",
  );
  return [...nginx.matchAll(pattern)].map((match) => match[1]);
}

function parseDirectives(policy: string): Map<string, string[]> {
  return new Map(
    policy
      .split(";")
      .map((directive) => directive.trim())
      .filter(Boolean)
      .map((directive) => {
        const [name, ...sources] = directive.split(/\s+/);
        return [name, sources];
      }),
  );
}

describe("customer web CSP", () => {
  it("keeps the enforced policy limited to the exact approved frame allowlist", () => {
    expect(headerValues("Content-Security-Policy")).toEqual([
      enforcedFramePolicy,
    ]);
  });

  it("ships one complete policy as Report-Only, not enforcement", () => {
    const reportOnlyPolicies = headerValues(
      "Content-Security-Policy-Report-Only",
    );
    expect(reportOnlyPolicies).toHaveLength(1);

    const reportOnly = parseDirectives(reportOnlyPolicies[0]);
    expect([...reportOnly.keys()]).toEqual(requiredReportOnlyDirectives);
    for (const directive of requiredReportOnlyDirectives) {
      expect(
        reportOnly.get(directive),
        `${directive} must have a value`,
      ).not.toHaveLength(0);
    }

    expect(reportOnly.get("frame-ancestors")?.join(" ")).toBe(
      enforcedFramePolicy.replace("frame-ancestors ", ""),
    );
    expect(reportOnly.get("default-src")).toEqual(["'self'"]);
    expect(reportOnly.get("base-uri")).toEqual(["'none'"]);
    expect(reportOnly.get("object-src")).toEqual(["'none'"]);

    const enforced = parseDirectives(
      headerValues("Content-Security-Policy")[0],
    );
    expect([...enforced.keys()]).toEqual(["frame-ancestors"]);
  });

  it("covers the current app, auth, analytics, font, and media origins explicitly", () => {
    const [policy] = headerValues("Content-Security-Policy-Report-Only");
    const directives = parseDirectives(policy);

    expect(directives.get("script-src")).toEqual(
      expect.arrayContaining([
        "'self'",
        "'unsafe-inline'",
        "https://www.googletagmanager.com",
        "https://www.google.com",
        "https://www.gstatic.com",
        "https://static.line-scdn.net",
        "https://telegram.org",
      ]),
    );
    expect(directives.get("connect-src")).toEqual(
      expect.arrayContaining([
        "'self'",
        "https://api.gogocash.co",
        "https://api-preview.gogocash.co",
        "https://api-staging.gogocash.co",
        "https://api.dev.gogocash.co",
        "https://identitytoolkit.googleapis.com",
        "https://securetoken.googleapis.com",
        "https://oauth.telegram.org",
      ]),
    );
    expect(directives.get("img-src")).toEqual(
      expect.arrayContaining([
        "'self'",
        "data:",
        "blob:",
        "https://api.gogocash.co",
        "https://api-preview.gogocash.co",
        "https://api-staging.gogocash.co",
        "https://media.gogocash.co",
        "https://media-staging.gogocash.co",
        "https://pub-c616887c1eed4e24b02759b6e995a101.r2.dev",
        "https://img.involve.asia",
      ]),
    );
    expect(directives.get("style-src")).toEqual(
      expect.arrayContaining([
        "'self'",
        "'unsafe-inline'",
        "https://fonts.googleapis.com",
      ]),
    );
    expect(directives.get("font-src")).toEqual(
      expect.arrayContaining(["'self'", "data:", "https://fonts.gstatic.com"]),
    );
  });

  it("rejects dangerous catch-alls, insecure HTTP, eval, and unconfigured reporting", () => {
    const [policy] = headerValues("Content-Security-Policy-Report-Only");
    const directives = parseDirectives(policy);
    const sources = [...directives.values()].flat();

    expect(sources).not.toContain("*");
    expect(sources).not.toContain("'unsafe-eval'");
    expect(sources.some((source) => /^http:(?:$|\/\/)/.test(source))).toBe(
      false,
    );
    expect(directives.has("report-uri")).toBe(false);
    expect(directives.has("report-to")).toBe(false);
    expect(nginx).not.toMatch(/location\s+(?:=|\^~)?\s*\/csp-report\b/);
  });
});
