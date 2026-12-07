# GitHub Actions — retired (native Depot CI)

The private monorepo no longer schedules GitHub Actions workflows for normal CI/CD.
**Canonical CI/CD lives in [`.depot/workflows/`](../../.depot/workflows/)** and runs
on the Depot CI engine (project `8jr212srbj`). See [`docs/depot.md`](../../docs/depot.md).

## API shard pilot

This fork runs the API shard benchmark on manual dispatch. It tests a pinned
upstream commit and uses separate npm cache keys for each runner provider.

`full-ci-control.yml` measures the upstream CI gate and four Docker Bake
targets on standard GitHub runners. Run `seed` on the fork's `benchmark` branch to populate
the Docker layer cache. `noop` repeats the same commit and `edit` selects jobs
for a pinned one-file change. Both replay phases only restore the Docker cache.
All CI jobs run the upstream clean dependency install.

`full-ci-boringcache.yml` runs the same checks with a Jest transform cache per
API shard, native Turbo caching, and managed BuildKit. Dispatch it on the
fork's `benchmark` branch with the benchmark workspace connection.

## Native iOS release builds

`native-ios-macos.yml` is the iOS release workflow. It exists solely
because Depot CI is Linux-only and cannot provide macOS compute, whereas Depot's
`depot-macos-26` runner is provided via GitHub Actions.

This exception is strictly bound:
- It is `workflow_dispatch` only (manual releases, never PR or schedule triggers).
- It runs exclusively on `depot-macos-26` (external runners, billed at $0 by GitHub).
- It performs `eas build --local` so compute is entirely on Depot.

## Why

- Private GitHub repos bill Actions minutes; we already pay for Depot.
- Dual-running `.github/` + `.depot/` double-fired side-effect jobs
  (backup break-glass, docker bake, pre-deploy verify).
- Depot Code Access app is installed on `mygogocash/gogocash-monorepo`.

## Recovery

Prior workflow YAML is under [`_retired/`](./_retired/) for break-glass restore
only. Do **not** move them back to this directory without also disabling the
Depot copies — side effects would fire twice.

Dependabot (`.github/dependabot.yml`) still opens PRs; those PRs are gated by
Depot CI + `.githooks/pre-push`.

## Contract

`scripts/ci-workflows.test.mjs` allows the iOS release and the benchmark
workflows. Each runs only on manual dispatch. The iOS workflow uses
`depot-macos-26`.
