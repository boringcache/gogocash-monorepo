// Dependency hygiene contract (issue #61).
//
// npm `overrides` are silently ignored in this workspaces repo (verified on
// npm 10.9.8, 11.17.0, and 12.0.1), so the security floors below are enforced
// by direct package-lock.json pins. Any `npm install` reconcile can silently
// revert those pins — this contract turns that revert into a CI failure.
//
// Floors map to the repo's Dependabot alerts:
//   #24 postcss  < 8.5.10            (GHSA-qx2v-qp2m-jg93)
//   #25 ws       >= 8.0.0, < 8.20.1  (GHSA-58qx-3vcg-4xpx)
//   #39 js-yaml  >= 4.0.0, < 4.3.0   (merge-key quadratic CPU, dev scope)
//   #68 js-yaml  >= 5.0.0, <= 5.2.1  (flow-collection exponential parse)
//   #69 brace-expansion <= 5.0.7     (GHSA-mh99-v99m-4gvg, unbounded expansion DoS)
//   #43 sharp    < 0.35.0             (libvips CVE-2026-33327/33328/35590/35591)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const lockPath =
  process.env.DEPENDENCY_HYGIENE_LOCKFILE ??
  resolve(repoRoot, "package-lock.json");
const lock = JSON.parse(readFileSync(lockPath, "utf8"));

function parseVersion(raw) {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(raw ?? "");
  assert.ok(match, `unparseable version ${JSON.stringify(raw)}`);
  return match.slice(1, 4).map(Number);
}

function compareVersions(a, b) {
  const [aa, bb] = [parseVersion(a), parseVersion(b)];
  for (let i = 0; i < 3; i += 1) {
    if (aa[i] !== bb[i]) return aa[i] - bb[i];
  }
  return 0;
}

function lockEntriesFor(packageName) {
  const suffix = `node_modules/${packageName}`;
  return Object.entries(lock.packages ?? {})
    .filter(([path]) => path === suffix || path.endsWith(`/${suffix}`))
    .map(([path, meta]) => ({ path, version: meta.version }));
}

test("lockfile > postcss > every copy is >= 8.5.10 (Dependabot #24)", () => {
  const stale = lockEntriesFor("postcss").filter(
    ({ version }) => compareVersions(version, "8.5.10") < 0,
  );
  assert.deepEqual(
    stale,
    [],
    "postcss below the GHSA-qx2v-qp2m-jg93 floor — restore the package-lock.json pin (npm overrides are ignored in this workspaces repo; see issue #61)",
  );
});

test("lockfile > ws > no copy in the vulnerable 8.0.0–8.20.0 range (Dependabot #25)", () => {
  const vulnerable = lockEntriesFor("ws").filter(
    ({ version }) =>
      compareVersions(version, "8.0.0") >= 0 &&
      compareVersions(version, "8.20.1") < 0,
  );
  assert.deepEqual(
    vulnerable,
    [],
    "ws inside the GHSA-58qx-3vcg-4xpx range — restore the package-lock.json resolution (see issue #61)",
  );
});

// js-yaml has two independent advisories on two release lines, so the floor is
// per-line: 4.x must reach 4.3.0 and 5.x must reach 5.2.2. A single ">= 4.3.0"
// check would wrongly pass a vulnerable 5.2.1.
test("lockfile > js-yaml > no 4.x copy below 4.3.0 (Dependabot #39)", () => {
  const stale = lockEntriesFor("js-yaml").filter(
    ({ version }) =>
      compareVersions(version, "4.0.0") >= 0 &&
      compareVersions(version, "4.3.0") < 0,
  );
  assert.deepEqual(
    stale,
    [],
    "js-yaml 4.x below the 4.3.0 merge-key floor — restore the package-lock.json pin (npm overrides are ignored in this workspaces repo; see issue #61)",
  );
});

test("lockfile > js-yaml > no 5.x copy in the vulnerable 5.0.0–5.2.1 range (Dependabot #68)", () => {
  const vulnerable = lockEntriesFor("js-yaml").filter(
    ({ version }) =>
      compareVersions(version, "5.0.0") >= 0 &&
      compareVersions(version, "5.2.2") < 0,
  );
  assert.deepEqual(
    vulnerable,
    [],
    "js-yaml 5.x below 5.2.2 (flow-collection exponential parse) — restore the package-lock.json pin (see issue #61)",
  );
});

// GHSA-mh99-v99m-4gvg is fixed only in 5.0.8; upstream did not backport to the
// 1.x/2.x lines, so this floor intentionally covers ONLY the 5.x copies that can
// actually be pinned forward. The remaining 1.1.x/2.1.x copies are transitive
// deps of dev tooling (eslint, jest, glob, rimraf, firebase-tools) whose parents
// pin those majors; forcing them to 5.x is a breaking upgrade tracked separately.
test("lockfile > brace-expansion > no 5.x copy below 5.0.8 (Dependabot #69)", () => {
  const stale = lockEntriesFor("brace-expansion").filter(
    ({ version }) =>
      compareVersions(version, "5.0.0") >= 0 &&
      compareVersions(version, "5.0.8") < 0,
  );
  assert.deepEqual(
    stale,
    [],
    "brace-expansion 5.x below the GHSA-mh99-v99m-4gvg floor — restore the package-lock.json pin (see issue #61)",
  );
});

// sharp reaches libvips, so the floor covers BOTH the wrapper and its @img/*
// platform binaries — bumping sharp alone would leave the vulnerable libvips
// binaries installed. next pins sharp as an optionalDependency at ^0.34.5, so the
// root copy is held here by a lockfile pin until next widens the range (its
// canary already requires ^0.35.3).
test("lockfile > sharp > every copy is >= 0.35.0 (Dependabot #43)", () => {
  const stale = lockEntriesFor("sharp").filter(
    ({ version }) => compareVersions(version, "0.35.0") < 0,
  );
  assert.deepEqual(
    stale,
    [],
    "sharp below the libvips-CVE floor — restore the package-lock.json pin (npm overrides are ignored in this workspaces repo; see issue #61 and #778)",
  );
});

test("lockfile > @img/sharp-libvips-* > every copy is >= 1.3.2 (Dependabot #43)", () => {
  const stale = Object.entries(lock.packages ?? {})
    .filter(([path]) => /node_modules\/@img\/sharp-libvips-/.test(path))
    .map(([path, meta]) => ({ path, version: meta.version }))
    .filter(({ version }) => compareVersions(version, "1.3.2") < 0);
  assert.deepEqual(
    stale,
    [],
    "@img/sharp-libvips-* below 1.3.2 — the vulnerable libvips binaries would still be installed even with sharp bumped (see #778)",
  );
});
