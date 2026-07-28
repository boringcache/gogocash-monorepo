# Offsite MongoDB backup — setup runbook

Restores the daily offsite backup that stopped on **2026-07-25** when GitHub
Actions was retired. Runs as a Railway **cron service**.

> **Volume snapshots do not cover this.** They protect against volume loss. This
> protects against losing the whole Railway project or an entire region. That
> second layer has had **no cover since 2026-07-25**.

---

## ⚠️ Decide this first: which database?

Backing up the wrong one produces a green job that protects nothing.

| Database | Holds | Back it up? |
| --- | --- | --- |
| **Railway `MongoDB`** (`mongodb.railway.internal`, `rs0`) | **Live money path.** API `MONGO_URI` points here. | ✅ **Yes — this job** |
| Railway `MongoDB-ET0m` (`mongodb-et0m.railway.internal`) | Learn CMS (Payload), not the wallet ledger | Separate concern |
| MongoDB Atlas (`gogocash`) | Rollback copy after the Railway cutover | Atlas's own snapshot schedule |

See [production-cutover-status](../../knowledge/delivery/production-cutover-status.md)
and [backups](../../knowledge/platform/backups.md).

**Point `MONGO_BACKUP_URI` at Railway `MongoDB`.** A Railway reference
`${{ MongoDB.MONGO_URL }}` is fine — the script appends
`authSource=admin&replicaSet=rs0` when those query params are absent.

---

## Step 1 — Create a **new, private** R2 bucket

> ### 🚨 Do not reuse the existing R2 setup
>
> `gogocash-api` already has `R2_BUCKET`, `R2_ACCESS_KEY_ID`, and
> `R2_SECRET_ACCESS_KEY` — but those are for **media uploads** (brand logos,
> avatars). That bucket has an **`R2_PUBLIC_BASE_URL`**: it is **publicly
> readable**, because browsers fetch from it.
>
> Writing a Mongo dump there would publish every user's PII to the internet.
> The variable names are nearly identical to what this job needs, which is
> exactly what makes it dangerous.
>
> **Backups get their own private bucket and their own token**, under the
> namespaced `MONGO_BACKUP_R2_*` variables below.

Cloudflare dashboard → R2 → **Create bucket**, e.g. `gogocash-mongo-backups`.

- **No public access.** Do not attach a public r2.dev URL or custom domain.
- Verify: the bucket's Settings → Public Access must read *disabled*.

Then **Manage R2 API Tokens** → create a token scoped to **Object Read & Write**
on **that bucket only**. Note the Access Key ID, Secret, and your Account ID.

Do not reuse the media token, and do not use an account-wide token.

## Step 2 — Mongo URI (read-only preferred)

Prefer a dedicated Mongo user with **`readAnyDatabase`** only. Until that exists,
a reference to `${{ MongoDB.MONGO_URL }}` works — that is the root credential;
treat it as a temporary trade-off. The script appends `replicaSet=rs0` when
needed.

Never put the URI in this repo.

## Step 3 — Create the Railway service

In the **GoGoCash** project, `production` environment:

1. **+ New** → **GitHub Repo** → `mygogocash/gogocash-monorepo`
2. Name it `mongo-backup`
3. Settings → **Source** → set **Root Directory** to `/` (repo root — the
   Dockerfile path is relative to it)
4. Settings → **Config as code** → point at `scripts/backup/railway.json`

> ❌ **Do not add the cron schedule to the MongoDB service.** Railway's cron
> makes a service *run and exit* on a schedule. Applied to your database, that
> takes Mongo down. It must be its own service.

## Step 4 — Variables

Settings → **Variables**. Set these **by hand in the dashboard** — never in the repo:

| Variable | Value |
| --- | --- |
| `MONGO_BACKUP_URI` | `${{ MongoDB.MONGO_URL }}` (reference) or a read-only user URI |
| `MONGO_BACKUP_R2_ACCOUNT_ID` | Cloudflare account id |
| `MONGO_BACKUP_R2_ACCESS_KEY_ID` | from step 1 |
| `MONGO_BACKUP_R2_SECRET_ACCESS_KEY` | from step 1 |
| `MONGO_BACKUP_R2_BUCKET` | `gogocash-mongo-backups` |
| `BACKUP_LABEL` | `railway` (default in the script; set explicitly for clarity) |
| `BACKUP_RETENTION_DAYS` | `30` (optional) |
| `BACKUP_DEADMAN_URL` | healthchecks.io ping URL (**required before calling the gap closed**) |

## Step 5 — Schedule

`scripts/backup/railway.json` pins:

```
0 17 * * *
```

⚠️ **Railway cron is UTC.** Midnight Bangkok (UTC+7) is **17:00 UTC the previous
day**. `0 0 * * *` would run at 07:00 Bangkok — a seven-hour miss that looks
correct in the config.

Also set the same expression on the service via the dashboard / MCP
(`cron_schedule`) — config-as-code applies per deployment and does not write
back to dashboard settings.

Leave **Serverless** off. `restartPolicyType: NEVER` stops Railway restarting a
job that has legitimately finished.

## Step 6 — Run it once, now

Deployments → **⋯** → **Redeploy**. Do not wait for the schedule.

Expected log tail:

```
[backup] dumping to s3://gogocash-mongo-backups/mongo/.incoming/railway-<stamp>.archive.gz
[backup] uploaded <N> bytes
[backup] promoted mongo/railway-<stamp>.archive.gz
[backup] done
```

The job exits 0 and the service goes idle. That is correct, not a crash.

## Step 7 — Prove a restore ⚠️

**A backup that has never been restored is not a backup.** Do this once, today:

```bash
aws s3 cp "s3://gogocash-mongo-backups/mongo/<newest railway-*.archive.gz>" ./test.archive.gz \
  --endpoint-url "https://<MONGO_BACKUP_R2_ACCOUNT_ID>.r2.cloudflarestorage.com"

docker run -d --name restore-test -p 27099:27017 mongo:8.3.7
mongorestore --uri="mongodb://localhost:27099" --gzip --archive=./test.archive.gz
mongosh "mongodb://localhost:27099" --eval 'db.getMongo().getDBNames()'
```

Confirm the expected databases and a sane document count in a money collection.
Then `docker rm -f restore-test` and delete the local archive — it contains PII.

If a second label (e.g. Atlas) later shares the `mongo/` prefix, filter by
`BACKUP_LABEL` before “newest by lexicographic sort” — otherwise the wrong
archive wins.

## Step 8 — Wire the dead-man's switch

Create a check at healthchecks.io with period **1 day**, grace **2 hours**, and
put its ping URL in `BACKUP_DEADMAN_URL`.

The script pings **only on success**. Without this, a job that silently stops
being scheduled looks identical to one that is working — which is exactly how
the last gap went unnoticed. **Do not mark the offsite gap closed until this
pings.**

---

## Design notes

- **Quarantine then promote.** Stream to `mongo/.incoming/`, size-check, then
  `aws s3 mv` to the final key. Truncated dumps never become restore targets.
- **Streamed, never staged on disk.** `mongodump | aws s3 cp -` means no PII is
  written to a container layer.
- **Namespaced R2 vars.** `MONGO_BACKUP_R2_*` cannot collide with the public
  media bucket's `R2_*` names.
- **Read-only credential (preferred).** The backup user cannot write, so a
  compromised container cannot corrupt production.
- **Non-root container.** It holds a DB credential and an R2 key.
