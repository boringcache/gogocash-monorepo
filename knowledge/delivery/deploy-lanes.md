---
type: Policy
title: Deploy lanes
description: What actually deploys what, and the Depot CI gate that guards it.
tags: [audience:internal, delivery]
timestamp: 2026-07-28T00:00:00Z
---

# Deploy lanes

## CI: native Depot CI (private repo)

GitHub Actions was **retired for cost on 2026-07-25**, reintroduced lean on
Depot runners, then cut over to **native Depot CI** so the private repo does not
burn Actions minutes. Canonical workflows live in `.depot/workflows/`. See
[ci-workflows](./ci-workflows.md) and [docs/depot.md](../../docs/depot.md).

| Workflow | When | What |
| --- | --- | --- |
| `ci.yml` | PR → `main`, push → `main` | Path-filtered fast gate mirroring `pre-push`. One `ci-gate` status check; the post-merge run binds it to the release SHA. |
| `devsecops.yml` | PR + push → `main` + weekly | gitleaks history, Semgrep, Trivy fs; the post-merge run binds the aggregate to the release SHA. |
| `images.yml` | push → `preview` / `production` | Bake → GHCR → Trivy image scan. |
| `pre-deploy-verify.yml` | push → `preview` / `production` | Railway acceptance smoke. |
| `mongo-r2-backup.yml` | manual break-glass | Offsite dump; Railway owns the daily schedule. |
| `mongo-restore-drill.yml` | weekly | Proves the backups restore. |

**Advisory only** on GitHub Free (no branch protection). Hooks remain
load-bearing:

| Hook | Runs |
| --- | --- |
| `.githooks/pre-commit` | gitleaks staged scan; legal-placeholder scan |
| `.githooks/pre-push` | path-filtered typecheck / lint / tests / knip + `.depot/**` workflow contract |

Both are bypassable with `--no-verify`.

## What deploys

| Trigger | Effect |
| --- | --- |
| Push to `preview` | Railway preview hosts (Dockerfile build today; GHCR pull after [image cutover](../../docs/depot-railway-image-cutover.md)) + Depot `images.yml` publish |
| Push to `production` | Railway canonical production + Depot `images.yml` publish |
| EAS Build | Native iOS / Android binaries |

⚠️ **This promote chain is the only API deploy lane for real users.** Cloud Run
is parked rollback. See [production-cutover-status](./production-cutover-status.md).

**Verify a production API deploy** with response headers on
`https://api.gogocash.co`. `GET /offer/deployment-proof` returns 503 on
production by design.

⚠️ **There is no `staging` branch.** Staging hostnames are served from the
`preview` git branch.

## Promote chain

`main` → `preview` → `production`, via `npm run promote:preview` and
`npm run promote:production`. Both use `git merge --ff-only`. Scripts never
push — they print the `git push` for a deliberate founder action.

New commits also require successful `CI gate` and
`Release readiness · DevSecOps` GitHub checks plus a current independent
GitHub approval covering the PR's final head SHA. Local review ledgers and
unavailable GitHub evidence fail closed. See
[release-readiness](../../docs/release-readiness.md).

If `promote:check` reports NOT PROMOTABLE, reconcile through `main` — never
force-overwrite a money-path branch.

Every build, deploy, acceptance result, and incident must use the correlation
contract in [release-evidence](./release-evidence.md). A Slack message or a
Railway health endpoint alone is not a release receipt.

## Runbooks

[railway-execution-runbook.md](../../docs/railway-execution-runbook.md),
[depot-railway-image-cutover.md](../../docs/depot-railway-image-cutover.md),
[RECOVERY.md](../../docs/RECOVERY.md)
