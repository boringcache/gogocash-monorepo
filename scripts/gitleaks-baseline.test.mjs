import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  readAndValidateGitleaksBaseline,
  validateGitleaksBaseline,
} from "./gitleaks-baseline-validate.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const baselinePath = resolve(repoRoot, ".gitleaks-baseline.json");
const metadataPath = resolve(repoRoot, ".gitleaks-baseline-metadata.json");
const configPath = resolve(repoRoot, ".gitleaks.toml");
const temporaryRoots = [];

function git(cwd, ...args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Gitleaks Canary",
      GIT_AUTHOR_EMAIL: "gitleaks-canary@test.invalid",
      GIT_COMMITTER_NAME: "Gitleaks Canary",
      GIT_COMMITTER_EMAIL: "gitleaks-canary@test.invalid",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_SYSTEM: "/dev/null",
    },
  });
}

test.after(() => {
  for (const root of temporaryRoots) {
    rmSync(root, { recursive: true, force: true });
  }
});

test("baseline > committed report is fully redacted and fingerprinted", () => {
  const summary = readAndValidateGitleaksBaseline(baselinePath);

  assert.ok(summary.findingCount > 0);
  assert.ok(summary.fingerprintCount > 0);
  assert.ok(summary.fingerprintCount <= summary.findingCount);
});

test("baseline > metadata is complete, value-free, and matches the report", () => {
  const findings = JSON.parse(readFileSync(baselinePath, "utf8"));
  const metadataText = readFileSync(metadataPath, "utf8");
  const metadata = JSON.parse(metadataText);
  const reportFingerprints = [
    ...new Set(findings.map((item) => item.Fingerprint)),
  ].sort();
  const metadataFingerprints = metadata.fingerprints
    .map((item) => item.fingerprint)
    .sort();

  assert.match(metadata.source_sha, /^[0-9a-f]{40}$/);
  const sourceIsReachable = spawnSync(
    "git",
    ["merge-base", "--is-ancestor", metadata.source_sha, "HEAD"],
    { cwd: repoRoot, encoding: "utf8" },
  );
  assert.equal(sourceIsReachable.status, 0);
  assert.equal(
    metadata.config_sha256,
    createHash("sha256").update(readFileSync(configPath)).digest("hex"),
  );
  assert.equal(metadata.scanner.version, "8.30.1");
  assert.equal(metadata.finding_count, findings.length);
  assert.equal(metadata.fingerprint_count, reportFingerprints.length);
  assert.deepEqual(metadataFingerprints, reportFingerprints);
  assert.ok(
    metadata.fingerprints.every((item) =>
      ["rotate", "restrict", "revoke", "justified false positive"].includes(
        item.disposition,
      ),
    ),
  );
  assert.doesNotMatch(metadataText, /"Secret"|"Match"|"Author"|"Email"/);
});

test("baseline > unsafe Secret or Match fields fail validation", () => {
  const safeFinding = {
    Fingerprint: "commit:file:rule:1",
    Secret: "REDACTED",
    Match: "JWT_SECRET=REDACTED",
    RuleID: "rule",
    File: "file",
    Commit: "commit",
    Date: "2026-07-28T00:00:00Z",
  };

  assert.throws(
    () =>
      validateGitleaksBaseline([
        { ...safeFinding, Secret: ["fresh", "fake", "credential"].join("-") },
      ]),
    /unsafe Secret/,
  );
  assert.throws(
    () =>
      validateGitleaksBaseline([
        { ...safeFinding, Match: ["JWT_SECRET", "=", "unsafe"].join("") },
      ]),
    /unsafe Match/,
  );
});

test("baseline > current HEAD history passes against the committed baseline", () => {
  const result = spawnSync(
    "gitleaks",
    [
      "git",
      "--no-banner",
      "--redact=100",
      "--config",
      configPath,
      "--baseline-path",
      baselinePath,
      "--log-opts=HEAD",
    ],
    { cwd: repoRoot, encoding: "utf8" },
  );

  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
});

test("regression canary > a newly committed fake credential fails with a redacted report", () => {
  const root = mkdtempSync(join(tmpdir(), "gitleaks-canary-"));
  temporaryRoots.push(root);
  const reportPath = join(root, "report.json");
  const fixtureConfig = join(root, ".gitleaks.toml");
  cpSync(configPath, fixtureConfig);

  git(root, "init", "-q", "--initial-branch=main");
  writeFileSync(
    join(root, "canary.env"),
    `JWT_SECRET=${["canary", "not", "real", "0123456789abcdef"].join("-")}\n`,
    { mode: 0o600 },
  );
  git(root, "add", "canary.env");
  git(root, "commit", "-q", "-m", "canary");

  const result = spawnSync(
    "gitleaks",
    [
      "git",
      "--no-banner",
      "--redact=100",
      "--config",
      fixtureConfig,
      "--report-format",
      "json",
      "--report-path",
      reportPath,
      "--log-opts=HEAD",
    ],
    { cwd: root, encoding: "utf8" },
  );

  assert.equal(
    result.status,
    1,
    `expected leak exit 1, got ${result.status}\n${result.stdout}${result.stderr}`,
  );
  const report = JSON.parse(readFileSync(reportPath, "utf8"));
  assert.ok(
    report.some(
      (finding) =>
        finding.File === "canary.env" &&
        finding.RuleID === "gogocash-jwt-secret" &&
        finding.Secret === "REDACTED",
    ),
    "canary report must contain the expected redacted fixture finding",
  );
});

test("regression canary > a scanner launch failure cannot pass as detection", () => {
  const result = spawnSync("gitleaks-binary-that-does-not-exist", [], {
    cwd: repoRoot,
    encoding: "utf8",
  });

  assert.equal(result.status, null);
  assert.ok(result.error);
});
