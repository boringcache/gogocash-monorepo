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

None of the heavy *product* jobs that got CI deleted returned inside `ci.yml`
(no Mongo e2e, no `next build` / `expo export` / EAS / macOS). Docker image
builds and DevSecOps live in separate lanes so the PR gate stays lean.

| Workflow | When | What |
| --- | --- | --- |
| `ci.yml` | PR → `main`, push → `main` | Path-filtered fast gate on sized Depot runners (`-8` for api/app/admin/repo-wide). Mirrors `.githooks/pre-push`. Single `ci-gate` status check. The push run attaches evidence to the exact merge SHA used by promotion. |
| `devsecops.yml` | PR → `main`, push → `main`, weekly | Blocking full-history gitleaks, pinned Semgrep JS/TS, Trivy filesystem, one release-readiness aggregate. The push run attaches evidence to the exact merge SHA. |
| `docker-cache.yml` | Dockerfile / bake / lockfile on PR + `main` | `depot/bake-action` `cache-warm` group → Depot Registry. |
| `images.yml` | push → `preview` / `production` | Require preview = main or production = preview, then bake immutable candidates → Trivy scan → exact-digest `ghcr.io/mygogocash/*` lane tags. Production publishes only env-specific frontends; neutral API/backup promotion is held until signed preview provenance exists. |
| `pre-deploy-verify.yml` | push → `preview` / `production` | Waits for Railway, then `scripts/railway-acceptance.sh`. |
| `mongo-r2-backup.yml` | manual break-glass | Offsite `mongodump` → private R2. Railway is the sole scheduled producer. |
| `mongo-restore-drill.yml` | weekly | Restore proof into throwaway Mongo. |
| `.depot/actions/setup-node-monorepo` | — | Composite: Node 26 + node_modules/turbo caching. |

Advisory merge gate on GitHub Free (no branch protection). `.githooks/` remain
load-bearing. Promotion fails closed unless the exact source SHA has successful
`CI gate` and `Release readiness · DevSecOps` checks plus a current independent
GitHub approval covering the final PR head. Contract:
`scripts/ci-workflows.test.mjs`; evidence schema: `docs/release-readiness.md`.

⚠️ **Backup ownership and secret hygiene (money-path PII).** Railway's
`mongo-backup` service is the sole scheduled producer (`0 17 * * *` UTC). The
Depot copy is manual break-glass only. Require dedicated `MONGO_BACKUP_R2_*`
and `MONGO_BACKUP_URI` → Railway prod `rs0`. Never reuse app `R2_*`.

⚠️ **Railway image pull.** `images.yml` publishes GHCR tags; Railway still
builds from Dockerfiles until each service Source is flipped — see
[depot-railway-image-cutover.md](../../docs/depot-railway-image-cutover.md).

## Retired lanes (deleted 2026-07-25, recoverable at `e80ee652`)

⚠️ See [GITHUB-ACTIONS-RETIREMENT.md](../../docs/GITHUB-ACTIONS-RETIREMENT.md).

| Workflow | Role |
| --- | --- |
| `ci.yml` (Actions) | CI gate only — **never** a staging deploy |
| `codeql.yml` | Static analysis — replaced by Semgrep in `devsecops.yml`; traps in [codeql](../testing/codeql.md) |
| `app-ota-staging.yml` | Standalone OTA publisher — **intentionally removed** |
| `release-staging.yml`, `deploy-*-staging.yml` | Legacy GCP Cloud Run rollback |

## The native-compatibility filter

Any OTA replacement CI must reproduce the JS-only vs native-sensitive split —
see [ota-vs-native](./ota-vs-native.md).

## Branch protection

Release gates should target the **`production`** branch. Note this never
actually enforced: the repo is private on the GitHub Free plan, where the
branch-protection API answers *"Upgrade to GitHub Pro"*.
