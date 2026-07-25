#!/usr/bin/env node
// Wire git to the versioned .githooks/ directory so the gitleaks pre-commit hook
// runs locally (issue #539). Invoked by the root `prepare` npm script, so it
// activates on `npm install`. No-ops outside a git work tree (e.g. tarball /
// CI cache installs) so it never breaks a non-git environment.
//
// Uses execFileSync with argument arrays (no shell) — no interpolation, no
// command-injection surface.
import { execFileSync } from "node:child_process";

try {
  execFileSync("git", ["rev-parse", "--is-inside-work-tree"], { stdio: "ignore" });
} catch {
  process.exit(0); // not a git checkout — nothing to wire
}

try {
  execFileSync("git", ["config", "core.hooksPath", ".githooks"], { stdio: "ignore" });
  console.log("[hooks] core.hooksPath -> .githooks (gitleaks pre-commit active)");
} catch (err) {
  // Non-fatal: a missing hook wiring must not fail install; CI is the hard gate.
  console.warn(`[hooks] could not set core.hooksPath: ${err?.message ?? err}`);
}
