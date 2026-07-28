import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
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
  readAndValidateGitleaksIgnore,
  validateGitleaksIgnore,
} from "./gitleaks-baseline-validate.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ignorePath = resolve(repoRoot, ".gitleaksignore");
const unsafeReportPath = resolve(repoRoot, ".gitleaks-baseline.json");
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

test("baseline > committed ignore contains only exact immutable fingerprints", () => {
  const summary = readAndValidateGitleaksIgnore(ignorePath);

  assert.ok(summary.fingerprintCount > 0);
  assert.equal(
    existsSync(unsafeReportPath),
    false,
    "raw Gitleaks JSON reports duplicate contributor PII and must not be committed",
  );
});

test("baseline > metadata is complete, value-free, and matches the ignore", () => {
  const ignoredFingerprints = readFileSync(ignorePath, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .sort();
  const metadataText = readFileSync(metadataPath, "utf8");
  const metadata = JSON.parse(metadataText);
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
  assert.ok(metadata.finding_count >= ignoredFingerprints.length);
  assert.equal(metadata.fingerprint_count, ignoredFingerprints.length);
  assert.deepEqual(metadataFingerprints, ignoredFingerprints);
  assert.ok(
    metadata.fingerprints.every((item) =>
      ["rotate", "restrict", "revoke", "justified false positive"].includes(
        item.disposition,
      ),
    ),
  );
  assert.doesNotMatch(metadataText, /"Secret"|"Match"|"Author"|"Email"/);
});

test("baseline > broad, duplicate, or unsorted ignores fail validation", () => {
  const first = "0000000000000000000000000000000000000000:file:rule:1";
  const second = "1111111111111111111111111111111111111111:file:rule:2";
  assert.throws(
    () => validateGitleaksIgnore(["file:rule"]),
    /not an exact/,
  );
  assert.throws(
    () => validateGitleaksIgnore([first, first]),
    /duplicated/,
  );
  assert.throws(() => validateGitleaksIgnore([second, first]), /must be sorted/);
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
