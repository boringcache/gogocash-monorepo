# GitHub Actions — lean gates on Depot

GitHub Actions was retired for cost on 2026-07-25 (`docs/GITHUB-ACTIONS-RETIREMENT.md`).
These workflows are the **cost-lean** reintroduction, now executed on **Depot** runners
(see `docs/depot.md`). The heavy per-PR product jobs that made CI too expensive (Mongo e2e,
`next build`, `expo export`, EAS, macOS CodeQL) stay out of `ci.yml` —
`scripts/ci-workflows.test.mjs` fails if they reappear there. Docker image builds live in
the separate `docker-cache.yml` lane so we still burn the Depot subscription for NVMe layer
cache without bloating the PR gate.

## Workflows

| File | Trigger | What it does | Secrets |
| --- | --- | --- | --- |
| `ci.yml` | PR → `main` | Path-filtered FAST gate on sized Depot runners (`-8` for api/app/admin/repo-wide). Mirrors `.githooks/pre-push`. Single `ci-gate` status check. | none |
| `docker-cache.yml` | Dockerfile / bake / lockfile paths + manual | `depot/bake-action` over `docker-bake.hcl` — warms api/admin/app-web/backup layers into Depot Registry. | OIDC → Depot project `8jr212srbj` |
| `pre-deploy-verify.yml` | push → `preview` / `production` | Waits for the Railway deploy to go live (staging: exact commit via `/offer/deployment-proof`; production: `/health`), then runs the read-only `scripts/railway-acceptance.sh` smoke. | none |
| `mongo-r2-backup.yml` | manual break-glass | Streams `mongodump --gzip --archive` straight to Cloudflare R2. Railway is the sole scheduled producer at 00:00 Bangkok. | R2 + Mongo (below) |
| `mongo-restore-drill.yml` | weekly Mon 05:00 UTC + manual | Restores the latest R2 archive into a throwaway `mongo:7` and asserts documents came back — proves the backups are restorable. | R2 (below) |

## Enforcement

Branch protection is unavailable on the GitHub **Free** plan for a private repo (the API
answers *"Upgrade to GitHub Pro"*). So `ci.yml` is **advisory** — it surfaces red on the PR
but cannot block a merge. It pairs with the local `.githooks/pre-push` gate. To make it a hard
wall later: go GitHub Pro (or make the repo public), then require the **`ci-gate`** check on
`main`. That single check is the only one to add — it aggregates every gate job.

## Required repository secrets (add via Settings → Secrets and variables → Actions)

Only the backup workflows need secrets. Add these **by name** — never commit the values.
Every secret is referenced as `${{ secrets.NAME }}`; nothing sensitive lives in the YAML.

> ⚠️ **Use these DEDICATED backup names — NOT the app's `R2_*`.** `R2_BUCKET` /
> `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` already point at the **public** catalog/media
> bucket (`media.gogocash.co`, see `apps/api/src/catalog/media.service.ts`). Reusing them would
> upload the Mongo archive — **user PII — to a public origin.** The backup bucket must be
> **private**. And `MONGO_BACKUP_URI` must target the **canonical production Railway
> `rs0`**. Atlas is retained as the rollback copy, not the scheduled backup source.

| Name | Used by | Notes |
| --- | --- | --- |
| `MONGO_BACKUP_URI` | manual backup | Dedicated **read-only** backup user (`readAnyDatabase`) on canonical production Railway `rs0`. **Never the root user.** |
| `MONGO_BACKUP_R2_ACCOUNT_ID` | backup, drill | Cloudflare account id (the R2 endpoint subdomain). |
| `MONGO_BACKUP_R2_ACCESS_KEY_ID` | backup, drill | R2 access key scoped to the **private** backup bucket (write for backup; read for the drill). |
| `MONGO_BACKUP_R2_SECRET_ACCESS_KEY` | backup, drill | R2 secret for that key. |
| `MONGO_BACKUP_R2_BUCKET` | backup, drill | A **private** bucket dedicated to backups, e.g. `gogocash-mongo-backups`. Verify it is not public before first use. |
| `BACKUP_DEADMAN_URL` | backup (optional) | healthchecks.io-style URL pinged on success only — a silent failure trips the dead-man switch. |
| `BACKUP_RETENTION_DAYS` | backup (optional) | Prune archives older than N days after upload. |
| `RESTORE_DRILL_DEADMAN_URL` | drill (optional) | Pinged on drill success only. |

After adding the secrets, run `mongo-restore-drill.yml` once via **workflow_dispatch**.
Use `mongo-r2-backup.yml` only for an intentional break-glass archive; Railway owns the
daily schedule, so scheduling this workflow would create competing backup producers.

## Zero-downtime posture (why this is a gate, not a deploy tool)

A GitHub Action cannot make production deploys zero-downtime. Deploys are driven by
Railway's GitHub integration, and true zero-downtime needs an overlap window where the
old and new API containers run at once — during which the **in-process money cron**
(`ScheduleModule.forRoot()`, no distributed lock) would double-fire. The only guard,
`CRON_ENABLED`, is a service-level env identical on both containers, so it can't make an
overlap safe. See `knowledge/practice/scale-baseline.md` (the canonical record) and
`knowledge/delivery/environments.md`.

Interim stance shipped here:

- `apps/api/railway.json` now pins `numReplicas: 1` in-repo (was dashboard-only), so nothing
  accidentally scales the API to 2 and double-fires the money path.
- Current safe deploy is graceful **stop-start**: `app.enableShutdownHooks()`
  (`apps/api/src/main.ts`) drains in-flight requests, so downtime is a few seconds, not a gap
  of dropped traffic.
- `pre-deploy-verify.yml` confirms each environment came back healthy after a push.

**Verified 2026-07-26 — deploy overlap is already money-safe.** The money path is double-fire-safe
under concurrency, proven by the existing suite (not just sequential re-runs):
`apps/api/src/point/tasksService.spec.ts` runs `Promise.all([handleCron(), handleCron()])`, and
`apps/api/src/tasks/legacy-reward-schedulers.mongo.spec.ts` runs **8 concurrent rank-payout
workers** against Mongo — both asserting exactly one ledger effect per recipient (idempotency
keys). So a Railway health-gated rolling deploy (which briefly overlaps two API instances)
**cannot double-pay** — zero-downtime deploys are money-safe today, even at `numReplicas: 1`.

Still open: **horizontal scaling** (N steady-state API replicas). Dropping `numReplicas: 1` would
make every replica run every cron each tick — money-safe (idempotent) but N× affiliate-API load
and rate-limit risk. That needs single-ownership: extract the cron to a dedicated 1-replica worker,
or a Mongo lease / leader election per money cron (quest-v2 outbox pattern). Separate R0 track, not
a CI change — **keep the pin until then.**

## Hardening notes

- **SHA-pin third-party actions.** `ci.yml` / `pre-deploy-verify.yml` reference
  `actions/checkout@v4` and `dorny/paths-filter@v3` by tag for readability; pin them to a
  commit SHA (as `setup-node-monorepo` already does for `actions/setup-node` /
  `actions/cache`) to match repo convention and pre-empt tag-move supply-chain risk.
- **gitleaks version.** `ci.yml` pins gitleaks **8.30.x** — the version `.gitleaks.toml`'s
  allowlist is tuned for (and what the pre-commit hook uses locally). Older engines (e.g.
  8.21.2) don't suppress the same baseline and flag ~68 false positives, so keep CI in step
  with the local version. A wrong version 404s the install step and fails loudly.
