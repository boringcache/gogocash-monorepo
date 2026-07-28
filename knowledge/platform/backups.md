---
type: Policy
title: Backup coverage
description: What each backup layer actually protects against, and the offsite R2 status.
tags: [audience:internal, platform, money-path]
timestamp: 2026-07-28T00:00:00Z
---

# Backup coverage

Three distinct failure modes, three different answers. They are often confused.

| Failure | Covered by | Status |
| --- | --- | --- |
| Volume loss | Railway volume snapshots | ✅ |
| Bad write / accidental drop | Railway native backups — daily + weekly | ✅ verified 2026-07-26 |
| **Losing the Railway project or region** | Offsite copy in Cloudflare R2 | ⚠️ **script hardened 2026-07-27; not closed until live run + deadman + restore** |

## Railway native backups — live

The `MongoDB` service in the Railway `production` environment runs **Daily** and
**Weekly** schedules, plus manual snapshots. Roughly 1.3 GB per archive.
Railway UI → MongoDB service → **Backups**.

## Offsite layer (R2)

Railway backups live **inside Railway**. They restore a bad write; they do not
survive losing the account, project, or region.

The Railway cron port lives in [`scripts/backup/`](../../scripts/backup/README.md):

- Streams `mongodump` → private R2 under `mongo/.incoming/`, size-checks, then
  promotes to `mongo/railway-<stamp>.archive.gz`.
- Uses **namespaced** `MONGO_BACKUP_R2_*` variables — never the public media
  `R2_*` names on `gogocash-api`.
- Schedule: `0 17 * * *` UTC (= 00:00 Bangkok), `restartPolicyType: NEVER`.
- The GitHub and Depot `mongo-r2-backup.yml` copies are **manual break-glass
  only**. Do not add a schedule there: two producers can race, duplicate cost,
  and make failure ownership ambiguous.

**Gap stays open until all three are true:** a successful cron run, a
`BACKUP_DEADMAN_URL` that has pinged, and a proven restore. A deployed job
without a dead-man switch looks identical to a job that silently stopped.

## Which database is actually protected

**Canonical production Mongo is Railway `rs0`** — see
[production-cutover-status](../delivery/production-cutover-status.md). Railway
native backups protect the live money path.

Atlas is the **rollback copy** only (Cloud Run parked). Keep Atlas snapshots
configured for the rollback window; they are not the primary production backup
lane after cutover.

Do not point this job at any Learn/CMS database service or at the public media
R2 bucket.

## Related

[production-cutover-status](../delivery/production-cutover-status.md),
[mongo-ops](./mongo-ops.md),
[GITHUB-ACTIONS-RETIREMENT.md](../../docs/GITHUB-ACTIONS-RETIREMENT.md)
