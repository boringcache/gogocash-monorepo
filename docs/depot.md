# Depot — maximize the subscription

GoGoCash pays for Depot. The private monorepo runs **native Depot CI** only —
no active `.github/workflows/*.yml` (retired under `_retired/`).

## What's wired

| Surface | Where | What you get |
| --- | --- | --- |
| Native Depot CI | `.depot/workflows/*` | PR gate, DevSecOps, bake, image publish, pre-deploy verify, backup break-glass |
| Container builds | `docker-bake.hcl` | `cache-warm` + `preview` + `production` groups |
| Project link | `depot.json` → `8jr212srbj` | Local `depot build` / bake share the same cache |
| Deploy registry | `ghcr.io/mygogocash/*` | Durable tags Railway can pull (Depot Registry stays the build cache) |

## Local builds (warm the same cache)

```bash
# One target — save-tag must be a bare Docker tag (no colon); Depot maps it to
# registry.depot.dev/8jr212srbj:<save-tag>
depot build -f apps/api/Dockerfile --project 8jr212srbj --save --save-tag gogocash-api-local .

# Cache-warm group
depot bake -f docker-bake.hcl --project 8jr212srbj --save cache-warm

# Preview deploy tags (needs docker login ghcr.io)
COMMIT_SHA=$(git rev-parse HEAD) depot bake -f docker-bake.hcl --project 8jr212srbj --push preview

# Or npm aliases
npm run depot:build:api
npm run depot:bake
```

## Runner sizing

| Job class | Label | Why |
| --- | --- | --- |
| Heavy (api / app / admin / repo-wide) | `depot-ubuntu-24.04-8` | Jest + tsc + knip want RAM/CPU |
| Medium (mcp / knowledge / delivery / secrets / docker bake / scans) | `depot-ubuntu-24.04-4` | Install + scan |
| Light (changes / workflows / ci-gate) | `depot-ubuntu-24.04` | Cheap fan-out |

## Auth

- **OIDC** for Depot builds: project `8jr212srbj` → trust GitHub `mygogocash` / `gogocash-monorepo`.
- **GHCR push**: Depot CI `packages:write` + optional `GHCR_TOKEN` secret.
- **Depot CI secrets**: `depot ci secrets list` — backup must use `MONGO_BACKUP_R2_*`, not app `R2_*`.

## Railway image cutover

Bake + GHCR publish is live on push to `preview` / `production`. Railway still
builds from Dockerfiles until each service Source is flipped to the GHCR image.
Founder runbook: [depot-railway-image-cutover.md](./depot-railway-image-cutover.md).

## Related

[ci-workflows](../knowledge/delivery/ci-workflows.md),
[deploy-lanes](../knowledge/delivery/deploy-lanes.md).
