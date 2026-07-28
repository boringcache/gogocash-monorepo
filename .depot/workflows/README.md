# Depot CI — canonical gates

Native Depot CI is the **sole** scheduled CI/CD engine for this private repo.
GitHub Actions workflow files under `.github/workflows/` are retired (see that
directory's README). Project: `8jr212srbj` (`depot.json`).

## Workflows

| File                      | Trigger                                     | What it does                                                                                                                                                       | Secrets                                                                 |
| ------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `ci.yml`                  | PR → `main`                                 | Path-filtered FAST gate on sized Depot runners (`-8` for api/app/admin/repo-wide). Mirrors `.githooks/pre-push`. Single `ci-gate` status check.                    | none                                                                    |
| `devsecops.yml`           | PR → `main` + deploy-branch push + weekly   | Pinned Gitleaks on immutable `HEAD` history, pinned Semgrep, Trivy vulnerability scan, and a blocking aggregate gate.                                              | none                                                                    |
| `docker-cache.yml`        | Dockerfile / bake / lockfile on PR + `main` | `depot/bake-action` `cache-warm` group — NVMe layer cache into Depot Registry.                                                                                     | OIDC → Depot                                                            |
| `images.yml`              | push → `preview` / `production`             | Bake env group → inject/upload private PostHog web maps → push map-free `ghcr.io/mygogocash/*` → Trivy. Railway pulls these only after the explicit image cutover. | `GHCR_TOKEN`; branch-scoped `POSTHOG_CLI_*`                             |
| `pre-deploy-verify.yml`   | push → `preview` / `production`             | Waits for Railway, then `scripts/railway-acceptance.sh`.                                                                                                           | none                                                                    |
| `mongo-restore-drill.yml` | weekly + exact-key manual                   | Read-only restore proof of Railway archives into throwaway Mongo.                                                                                                  | four read-only `MONGO_BACKUP_R2_*` values + `RESTORE_DRILL_DEADMAN_URL` |

## Runner sizing

| Job class                                                    | Label                  |
| ------------------------------------------------------------ | ---------------------- |
| Heavy (api / app / admin / repo-wide)                        | `depot-ubuntu-24.04-8` |
| Medium (mcp / knowledge / delivery / secrets / bake / scans) | `depot-ubuntu-24.04-4` |
| Light (changes / workflows / ci-gate)                        | `depot-ubuntu-24.04`   |

## Secrets (Depot CI settings)

Depot never receives `MONGO_BACKUP_URI` and never produces a dump. The restore
workflow receives only four workflow-scoped, read-only
`MONGO_BACKUP_R2_{ACCOUNT_ID,ACCESS_KEY_ID,SECRET_ACCESS_KEY,BUCKET}` values
for the private bucket. Never reuse app `R2_*` (public media).
The producer publishes a SHA-256 sidecar beside each archive; the drill
requires an exact digest match before restoring into an authenticated Mongo
container exposed only on runner loopback.

Image publish: set `GHCR_TOKEN` (PAT with `write:packages`) if the default
`GITHUB_TOKEN` cannot publish to the `mygogocash` GHCR namespace.

Web source maps: set branch-scoped variants of `POSTHOG_CLI_API_KEY`,
`POSTHOG_CLI_PROJECT_ID`, and `POSTHOG_CLI_HOST`, restricted to this repository
and `images.yml`. Preview and production must target distinct PostHog projects.
The API key needs only `error_tracking:write` and `organization:read`. BuildKit
mounts it into deploy targets; never convert it to a Docker build argument.

Import from GitHub once: `depot ci migrate secrets-and-vars`.

## Contract

`scripts/ci-workflows.test.mjs` (pre-push + workflows job) keeps this tree lean,
Depot-only, and secret-safe.

## Related

[`docs/depot.md`](../../docs/depot.md),
[`docs/depot-railway-image-cutover.md`](../../docs/depot-railway-image-cutover.md),
[`knowledge/delivery/ci-workflows.md`](../../knowledge/delivery/ci-workflows.md).
