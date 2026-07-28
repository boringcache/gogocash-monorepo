---
type: Runbook
title: CI workflows
description: Native Depot CI gates, DevSecOps, GHCR image publish, and retired lanes.
tags: [audience:internal, delivery, testing]
timestamp: 2026-07-28T00:00:00Z
---

# CI workflows

## Current — native Depot CI (2026-07-28)

The private monorepo schedules **native Depot CI** only (`.depot/workflows/*`,
project `8jr212srbj`). Active `.github/workflows/*.yml` files are retired under
`.github/workflows/_retired/`. See [docs/depot.md](../../docs/depot.md).

None of the heavy _product_ jobs that got CI deleted returned inside `ci.yml`
(no Mongo e2e, no `next build` / `expo export` / EAS / macOS). Docker image
builds and DevSecOps live in separate lanes so the PR gate stays lean.

| Workflow                             | When                                        | What                                                                                                                                            |
| ------------------------------------ | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`                             | PR → `main`                                 | Path-filtered fast gate on sized Depot runners (`-8` for api/app/admin/repo-wide). Mirrors `.githooks/pre-push`. Single `ci-gate` status check. |
| `devsecops.yml`                      | PR → `main` + deploy-branch push + weekly   | Gitleaks `8.30.1` on immutable checked-out `HEAD` history, Semgrep `1.171.0`, Trivy `0.72.0`, and one always-running blocking aggregation gate. |
| `docker-cache.yml`                   | Dockerfile / bake / lockfile on PR + `main` | `depot/bake-action` `cache-warm` group → Depot Registry.                                                                                        |
| `images.yml`                         | push → `preview` / `production`             | Bake env group → private PostHog web source-map inject/upload → map-free `ghcr.io/mygogocash/*` → Trivy image scan.                             |
| `pre-deploy-verify.yml`              | push → `preview` / `production`             | Waits for Railway, then `scripts/railway-acceptance.sh`.                                                                                        |
| `mongo-restore-drill.yml`            | weekly + exact-key manual                   | Restore newest Railway archive into throwaway Mongo with oplog replay, freshness, floors, and value-free schema checks.                         |
| `.depot/actions/setup-node-monorepo` | —                                           | Composite: Node 26 + node_modules/turbo caching.                                                                                                |

The DevSecOps workflow itself fails unless Gitleaks, Semgrep, and Trivy all
succeed; skipped scanner jobs are failures. GitHub Free still cannot enforce the
workflow as protected branch policy, so `.githooks/` remain load-bearing.
Contract: `scripts/ci-workflows.test.mjs`.

Exact SHAs pushed directly to `main`, `preview`, or `production` are scanned
too. Because Railway still watches deploy branches, that post-push result is
detection rather than a pre-deploy barrier. The safe release path remains a
green PR into `main`, followed by deliberate promotion of the already-scanned
SHA.

⚠️ **Backup ownership and secret hygiene (money-path PII).** Railway's
`mongo-backup` service is the sole scheduled producer (`0 17 * * *` UTC). The
Depot does not produce dumps. The recurring verifier gets only four
workflow-scoped, read-only `MONGO_BACKUP_R2_*` values. Railway alone holds
`MONGO_BACKUP_URI` and the write-capable backup R2 token. Never reuse app
`R2_*`.

⚠️ **Railway image pull.** `images.yml` publishes GHCR tags; Railway still
builds from Dockerfiles until each service Source is flipped — see
[depot-railway-image-cutover.md](../../docs/depot-railway-image-cutover.md).
The PostHog web symbol set matches the served bundle only after Railway pulls
that exact injected app-web image; see
[posthog-web-sourcemaps.md](../../docs/posthog-web-sourcemaps.md).

## Retired lanes (deleted 2026-07-25, recoverable at `e80ee652`)

⚠️ See [GITHUB-ACTIONS-RETIREMENT.md](../../docs/GITHUB-ACTIONS-RETIREMENT.md).

| Workflow                                      | Role                                                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `ci.yml` (Actions)                            | CI gate only — **never** a staging deploy                                                         |
| `codeql.yml`                                  | Static analysis — replaced by Semgrep in `devsecops.yml`; traps in [codeql](../testing/codeql.md) |
| `app-ota-staging.yml`                         | Standalone OTA publisher — **intentionally removed**                                              |
| `release-staging.yml`, `deploy-*-staging.yml` | Legacy GCP Cloud Run rollback                                                                     |

## The native-compatibility filter

Any OTA replacement CI must reproduce the JS-only vs native-sensitive split —
see [ota-vs-native](./ota-vs-native.md).

## Branch protection

Release gates should target the **`production`** branch. Note this never
actually enforced: the repo is private on the GitHub Free plan, where the
branch-protection API answers _"Upgrade to GitHub Pro"_.
