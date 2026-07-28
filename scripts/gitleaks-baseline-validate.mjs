#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const EXACT_FINGERPRINT =
  /^[0-9a-f]{40}:[^:*?\s]+:[a-z0-9][a-z0-9-]*:\d+$/;

export function validateGitleaksIgnore(fingerprints) {
  if (!Array.isArray(fingerprints) || fingerprints.length === 0) {
    throw new Error("Gitleaks ignore must contain exact fingerprints");
  }

  const unique = new Set();
  for (const [index, fingerprint] of fingerprints.entries()) {
    if (typeof fingerprint !== "string" || !EXACT_FINGERPRINT.test(fingerprint)) {
      throw new Error(
        `Gitleaks ignore entry ${index} is not an exact commit:path:rule:line fingerprint`,
      );
    }
    if (unique.has(fingerprint)) {
      throw new Error(`Gitleaks ignore entry ${index} is duplicated`);
    }
    unique.add(fingerprint);
  }

  const sorted = [...fingerprints].sort();
  if (sorted.some((fingerprint, index) => fingerprint !== fingerprints[index])) {
    throw new Error("Gitleaks ignore fingerprints must be sorted");
  }

  return { fingerprintCount: unique.size };
}

export function readAndValidateGitleaksIgnore(path) {
  const fingerprints = readFileSync(path, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return validateGitleaksIgnore(fingerprints);
}

function main() {
  const ignorePath = process.argv[2] ?? ".gitleaksignore";
  const summary = readAndValidateGitleaksIgnore(ignorePath);
  process.stdout.write(
    `[gitleaks-baseline] fingerprints=${summary.fingerprintCount}\n`,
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
