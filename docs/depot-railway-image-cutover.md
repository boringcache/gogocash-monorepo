# Railway ← GHCR image cutover (Depot B)

**Status:** code path ships images to GHCR; Railway services still build from
GitHub Dockerfiles until you flip Source below.

**Risk:** preview = R1; production = R0 (explicit go). Promote chain stays
manual (`npm run promote:preview|production`).

## Prerequisites

1. Railway plan supports **private registry credentials** (Pro).
2. Depot CI has published at least one tag:
   - `ghcr.io/mygogocash/gogocash-api:preview`
   - `ghcr.io/mygogocash/gogocash-admin:preview`
   - `ghcr.io/mygogocash/gogocash-app-web:preview`
   - (optional) `ghcr.io/mygogocash/gogocash-mongo-backup:preview`
3. GHCR packages are visible to a read token (PAT or deploy token).
4. Manual promote still owns branch movement — this cutover only changes *how*
   Railway gets the image after `preview` / `production` advances.

## Preview cutover (do this first)

For each preview service (`api`, `admin`, mobile web; backup optional):

1. Railway → service → **Settings → Source** → **Docker Image**
2. Image: `ghcr.io/mygogocash/gogocash-<svc>:preview`
3. **Registry Credentials**: username = GitHub user/org; password = PAT with
   `read:packages` (or a GHCR deploy token).
4. Keep existing start command, healthcheck, `numReplicas` (API must stay **1**).
5. Deploy once from the dashboard (or wait for next `images.yml` +
   `railway redeploy` if wired).
6. Confirm the deploy log shows **image pull**, not Dockerfile build.
7. Wait for [`.depot/workflows/pre-deploy-verify.yml`](../.depot/workflows/pre-deploy-verify.yml)
   / run `bash scripts/railway-acceptance.sh` against preview hosts.

Soak **48–72h** (deploys, health, cashback smoke, logs) before production.

### Rollback (preview)

Flip Source back to the GitHub repo + Dockerfile path from
`apps/*/railway.json`. Redeploy. No data migration.

## Production cutover (R0 — wait for explicit go)

Same steps with `:production` tags and prod hosts (`api` / `admin` /
`app.gogocash.co`). Verify `https://api.gogocash.co` health + Railway edge
headers. Keep API `numReplicas: 1` (in-process money cron).

### Rollback (production)

Same as preview: restore GitHub Dockerfile source and redeploy previous known
good commit on `production`.

## Optional: auto-redeploy after GHCR push

After preview Source flip is stable, add a Depot CI step (or Railway webhook)
that runs `railway redeploy -s <service> -y` with a project token stored in
Depot secrets (`RAILWAY_TOKEN`). Not required for the first cutover — a push to
`preview` that updates the floating `:preview` tag can be redeployed manually.

## Out of scope

- EAS native builds (Expo cloud)
- Auto-promote `main → preview` / `preview → production`
- Scheduling Mongo backup on Depot (Railway cron remains sole producer)
