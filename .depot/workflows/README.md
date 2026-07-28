# Depot CI — canonical gates

Native Depot CI is the **sole** scheduled CI/CD engine for this private repo.
GitHub Actions workflow files under `.github/workflows/` are retired (see that
directory's README). Project: `8jr212srbj` (`depot.json`).

## Workflows

| File | Trigger | What it does | Secrets |
| --- | --- | --- | --- |
| `ci.yml` | PR → `main`, push → `main` | Path-filtered FAST gate on sized Depot runners (`-8` for api/app/admin/repo-wide). Mirrors `.githooks/pre-push`; the push run binds evidence to the merge SHA. | none |
| `devsecops.yml` | PR → `main`, push → `main`, weekly | Blocking full-history gitleaks, pinned Semgrep JS/TS, Trivy filesystem, and one `Release readiness · DevSecOps` aggregate. The push run binds evidence to the merge SHA. Historical secrets are limited to the 31 exact immutable fingerprints in `.gitleaksignore`. Source and image scans share one package/version-scoped, documented no-fix exception in `.trivyignore.yaml` that expires 2026-09-30; every other HIGH/CRITICAL finding blocks. | none |
| `docker-cache.yml` | Dockerfile / bake / lockfile on PR + `main` | `depot/bake-action` `cache-warm` group — NVMe layer cache into Depot Registry. | OIDC → Depot |
| `images.yml` | push → `preview` / `production` | Bake env group → push `ghcr.io/mygogocash/*` → Trivy image scan. Railway pulls these after cutover. | `GHCR_TOKEN` (optional if `GITHUB_TOKEN` can write packages) |
| `pre-deploy-verify.yml` | push → `preview` / `production` | Waits for Railway, then `scripts/railway-acceptance.sh`. | none |
| `mongo-r2-backup.yml` | manual break-glass | Offsite mongodump → private R2. Railway owns the schedule. | `MONGO_BACKUP_*` |
| `mongo-restore-drill.yml` | weekly + manual | Restore proof into throwaway Mongo. | `MONGO_BACKUP_R2_*` |
| `posthog-control-plane.yml` | manual | Read-only declarative plan, or protected main-only plan/apply/re-plan. | Environment-scoped `POSTHOG_PLAN_PERSONAL_API_KEY` / `POSTHOG_APPLY_PERSONAL_API_KEY` |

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

PostHog control plane: create protected Depot/GitHub environments named
`posthog-preview-plan`, `posthog-production-plan`, `posthog-preview-apply`, and
`posthog-production-apply`. Set `POSTHOG_PROJECT_ID` as an environment
variable; the reviewed workflow pins GoGoCash to PostHog US so a personal key
cannot be redirected. Use a read-only personal key for plan and a scoped write
key for apply. Require reviewer approval on both apply environments.
Never copy either personal key into Railway runtime variables.

Import from GitHub once: `depot ci migrate secrets-and-vars`.

## Contract

`scripts/ci-workflows.test.mjs` (pre-push + workflows job) keeps this tree lean,
Depot-only, and secret-safe. Promotion separately requires the `CI gate` and
`Release readiness · DevSecOps` checks; see
[`docs/release-readiness.md`](../../docs/release-readiness.md).

## Related

[`docs/depot.md`](../../docs/depot.md),
[`docs/depot-railway-image-cutover.md`](../../docs/depot-railway-image-cutover.md),
[`knowledge/delivery/ci-workflows.md`](../../knowledge/delivery/ci-workflows.md).
