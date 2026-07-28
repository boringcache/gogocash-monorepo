#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const REDACTED = "REDACTED";

export function validateGitleaksBaseline(findings) {
  if (!Array.isArray(findings) || findings.length === 0) {
    throw new Error("Gitleaks baseline must be a non-empty JSON array");
  }

  const fingerprints = new Set();
  const rules = new Set();

  findings.forEach((finding, index) => {
    if (!finding || typeof finding !== "object" || Array.isArray(finding)) {
      throw new Error(`Baseline finding ${index} is not an object`);
    }
    if (
      typeof finding.Fingerprint !== "string" ||
      finding.Fingerprint.length === 0
    ) {
      throw new Error(`Baseline finding ${index} has no fingerprint`);
    }
    if (finding.Secret !== REDACTED) {
      throw new Error(`Baseline finding ${index} has an unsafe Secret field`);
    }
    if (
      typeof finding.Match !== "string" ||
      !finding.Match.includes(REDACTED)
    ) {
      throw new Error(`Baseline finding ${index} has an unsafe Match field`);
    }
    if (
      typeof finding.RuleID !== "string" ||
      typeof finding.File !== "string" ||
      typeof finding.Commit !== "string" ||
      typeof finding.Date !== "string"
    ) {
      throw new Error(`Baseline finding ${index} is missing triage metadata`);
    }

    fingerprints.add(finding.Fingerprint);
    rules.add(finding.RuleID);
  });

  return {
    findingCount: findings.length,
    fingerprintCount: fingerprints.size,
    rules: [...rules].sort(),
  };
}

export function readAndValidateGitleaksBaseline(path) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error("Gitleaks baseline is not valid JSON");
  }
  return validateGitleaksBaseline(parsed);
}

function main() {
  const baselinePath = process.argv[2] ?? ".gitleaks-baseline.json";
  const summary = readAndValidateGitleaksBaseline(baselinePath);
  process.stdout.write(
    `[gitleaks-baseline] findings=${summary.findingCount} fingerprints=${summary.fingerprintCount} rules=${summary.rules.join(",")}\n`,
  );
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    main();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "unknown validation failure";
    process.stderr.write(`[gitleaks-baseline] FAILED: ${message}\n`);
    process.exitCode = 1;
  }
}
