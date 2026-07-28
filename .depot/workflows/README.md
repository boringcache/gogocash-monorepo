# Depot CI — canonical gates

Native Depot CI is the **sole** scheduled CI/CD engine for this private repo.
GitHub Actions workflow files under `.github/workflows/` are retired (see that
directory's README). Project: `8jr212srbj` (`depot.json`).

## Workflows

| File | Trigger | What it does | Secrets |
| --- | --- | --- | --- |
| `ci.yml` | PR → `main` | Path-filtered FAST gate on sized Depot runners (`-8` for api/app/admin/repo-wide). Mirrors `.githooks/pre-push`. Single `ci-gate` status check. | none |
| `devsecops.yml` | PR → `main` + weekly | Full-history gitleaks, Semgrep JS/TS, Trivy filesystem. Kept out of `ci.yml` so the PR typecheck gate stays lean. | none |
| `docker-cache.yml` | Dockerfile / bake / lockfile on PR + `main` | `depot/bake-action` `cache-warm` group — NVMe layer cache into Depot Registry. | OIDC → Depot |
| `images.yml` | push → `preview` / `production` | Bake env group → push `ghcr.io/mygogocash/*` → Trivy image scan. Railway pulls these after cutover. | `GHCR_TOKEN` (optional if `GITHUB_TOKEN` can write packages) |
| `pre-deploy-verify.yml` | push → `preview` / `production` | Waits for Railway, then `scripts/railway-acceptance.sh`. | none |
| `mongo-r2-backup.yml` | manual break-glass | Offsite mongodump → private R2. Railway owns the schedule. | `MONGO_BACKUP_*` |
| `mongo-restore-drill.yml` | weekly + manual | Restore proof into throwaway Mongo. | `MONGO_BACKUP_R2_*` |

## Runner sizing

| Job class | Label |
| --- | --- |
| Heavy (api / app / admin / repo-wide) | `depot-ubuntu-24.04-8` |
| Medium (mcp / knowledge / delivery / secrets / bake / scans) | `depot-ubuntu-24.04-4` |
| Light (changes / workflows / ci-gate) | `depot-ubuntu-24.04` |

## Secrets (Depot CI settings)

Backup + restore require **dedicated** `MONGO_BACKUP_URI` + `MONGO_BACKUP_R2_*`
pointed at a **private** bucket and Railway prod `rs0`. Never reuse app `R2_*`
(public media).

Image publish: set `GHCR_TOKEN` (PAT with `write:packages`) if the default
`GITHUB_TOKEN` cannot publish to the `mygogocash` GHCR namespace.

Import from GitHub once: `depot ci migrate secrets-and-vars`.

## Contract

`scripts/ci-workflows.test.mjs` (pre-push + workflows job) keeps this tree lean,
Depot-only, and secret-safe.

## Related

[`docs/depot.md`](../../docs/depot.md),
[`docs/depot-railway-image-cutover.md`](../../docs/depot-railway-image-cutover.md),
[`knowledge/delivery/ci-workflows.md`](../../knowledge/delivery/ci-workflows.md).
