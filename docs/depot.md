# Depot — maximize the subscription

GoGoCash pays for Depot. Use it for **compute + cache**, not GitHub-hosted
minutes (those are billing-blocked anyway).

## What's wired

| Surface | Where | What you get |
| --- | --- | --- |
| GitHub Actions runners | `.github/workflows/*` `runs-on: depot-ubuntu-24.04*` | Depot Cache for `actions/cache` / setup-node; faster CPUs |
| Native Depot CI | `.depot/workflows/*` | Same workflows, Depot CI engine |
| Container builds | `docker-bake.hcl` + `docker-cache.yml` | Persistent NVMe Docker layer cache for Railway Dockerfiles |
| Project link | `depot.json` → `8jr212srbj` | Local `depot build` / bake share the same cache |

## Local builds (warm the same cache)

```bash
# One target — save-tag must be a bare Docker tag (no colon); Depot maps it to
# registry.depot.dev/8jr212srbj:<save-tag>
depot build -f apps/api/Dockerfile --project 8jr212srbj --save --save-tag gogocash-api-local .

# Everything in docker-bake.hcl
depot bake -f docker-bake.hcl --project 8jr212srbj --save

# Or npm aliases
npm run depot:build:api
npm run depot:bake
```

Optional: `depot configure-docker` so plain `docker build` routes through Depot
on your machine (modifies local Docker config — do it yourself if you want).

## Runner sizing

| Job class | Label | Why |
| --- | --- | --- |
| Heavy (api / app / admin / repo-wide) | `depot-ubuntu-24.04-8` | Jest + tsc + knip want RAM/CPU |
| Medium (mcp / knowledge / delivery / secrets / docker bake) | `depot-ubuntu-24.04-4` | Install + scan |
| Light (changes / workflows / ci-gate) | `depot-ubuntu-24.04` | Cheap fan-out |

Billed minutes = elapsed × multiplier (8-CPU = 4×). Still cheaper wall-clock
than thrashing a 2-CPU box, and it burns the plan we already pay for.

## Auth for CI container builds

`docker-cache.yml` uses OIDC (`id-token: write`). In Depot → project
`8jr212srbj` → Settings → **Add trust relationship** → GitHub →
`mygogocash` / `gogocash-monorepo`.

## Not yet (needs an explicit yes)

**Railway pulling prebuilt Depot images** instead of Railpack/`docker build` on
Railway. That changes the production deploy path (R1). Cache-warm today;
cutover later if we want.

## Related

[ci-workflows](../knowledge/delivery/ci-workflows.md),
[deploy-lanes](../knowledge/delivery/deploy-lanes.md).
