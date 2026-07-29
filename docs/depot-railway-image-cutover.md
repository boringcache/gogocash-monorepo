# Railway ← GHCR image cutover (Depot B)

**Status:** preview app-web pulls the floating GHCR `:preview` tag and still
needs a digest repin; production app-web builds from GitHub until the R0 Source
cutover below.

**Risk:** preview = R1; production = R0 (explicit go). Promote chain stays
manual (`npm run promote:preview|production`).

## Prerequisites

1. Railway plan supports **private registry credentials** (Pro).
2. Depot CI has published and scanned at least one candidate:
   - `ghcr.io/mygogocash/gogocash-api:candidate-<sha>`
   - `ghcr.io/mygogocash/gogocash-admin:candidate-preview-<sha>`
   - `ghcr.io/mygogocash/gogocash-app-web:candidate-preview-<sha>`
   - (optional) `ghcr.io/mygogocash/gogocash-mongo-backup:candidate-<sha>`
3. GHCR packages are visible to a read token (PAT or deploy token).
4. Manual promote still owns branch movement — this cutover only changes *how*
   Railway gets the image after `preview` / `production` advances.

## Preview cutover (do this first)

For issue #1112, cut over `gogocash-app-preview` first. Other preview services
may follow only when their own row exists in the same exact-image evidence:

1. Railway → service → **Settings → Source** → **Docker Image**
2. Download the `image-evidence-preview-<sha>` artifact from the successful
   Depot run and read `preview-exact-image-refs.tsv`.
3. Image: use the recorded digest reference, for example
   `ghcr.io/mygogocash/gogocash-app-web@sha256:<64 hex>`. Never configure
   Railway from the floating `:preview` tag.
4. **Registry Credentials**: username = GitHub user/org; password = PAT with
   `read:packages` (or a GHCR deploy token).
5. Keep existing start command, healthcheck, `numReplicas` (API must stay **1**).
6. Deploy once from the dashboard.
7. Confirm Railway Source still contains the exact digest and the deploy log
   shows **image pull**, not Dockerfile build.
8. Wait for [`.depot/workflows/pre-deploy-verify.yml`](../.depot/workflows/pre-deploy-verify.yml)
   / run `bash scripts/railway-acceptance.sh` against preview hosts.

Soak **48–72h** (deploys, health, cashback smoke, logs) before production.

### Rollback (preview)

Prefer the previous exact digest from the prior release evidence. If the image
lane itself is suspect, flip Source back to the GitHub repo + Dockerfile path
from `apps/*/railway.json`. Redeploy. No data migration.

## Production cutover (R0 — wait for explicit go)

Use the `gogocash-app-web` row in `production-exact-image-refs.tsv` for
`app.gogocash.co`. Production evidence currently contains app-web and admin
only; API and backup remain on their existing lane until signed preview-build
provenance is available. Record the current app-web GitHub source preimage and
the new exact digest before changing Source. Verify the customer host and API
health plus Railway edge headers. Keep API `numReplicas: 1` (in-process money
cron).

### Rollback (production)

Restore the recorded previous exact digest. If registry/image delivery is the
failure boundary, restore the GitHub Dockerfile source and redeploy the
recorded previous known-good production commit.

## Optional: auto-redeploy after GHCR push

Do not auto-redeploy floating tags. A future automation must read the scanned
digest from release evidence, compare-and-set Railway Source to that exact
digest, and retain the prior digest as the rollback target.

## Out of scope

- EAS native builds (Expo cloud)
- Auto-promote `main → preview` / `preview → production`
- Scheduling Mongo backup on Depot (Railway cron remains sole producer)
