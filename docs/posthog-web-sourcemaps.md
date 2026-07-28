# PostHog web source maps

Expo web source maps are private build inputs. They must not be public files and
the PostHog personal API key must never be a Docker `ARG`, image `ENV`, client
variable, or repository secret.

## Exact-artifact lane

`.depot/workflows/images.yml` builds the exact injected GHCR image:

1. `apps/app/Dockerfile.web.railway` runs the guarded production Expo export
   with `--source-maps`.
2. Depot passes PostHog credentials to BuildKit secret mounts for the
   `app-web-preview` or `app-web-production` target.
3. PostHog CLI `0.7.14` injects `chunkId` metadata into the generated JavaScript
   and uploads the matching maps under release `gogocash-app-web` and the exact
   source SHA.
4. The build deletes every `.map` before the final nginx stage copies `dist`.
   Source maps must not be public, while the served JavaScript must retain the
   injected `chunkId`.

The cache-warm target receives no PostHog credential. A direct Railway
Dockerfile build also receives no credential and strips maps without uploading.
This is deliberate: Railway currently exposes Dockerfile build variables only
through `ARG`, which is not acceptable for a personal API key.

## One-time provider setup

Create three Depot CI secrets with variants scoped to this repository,
`images.yml`, and each exact branch (`preview` or `production`):

- `POSTHOG_CLI_API_KEY`: personal API key with only `error_tracking:write` and
  `organization:read`.
- `POSTHOG_CLI_PROJECT_ID`: distinct preview project on `preview`; production
  project on `production`.
- `POSTHOG_CLI_HOST`: the matching API host, normally
  `https://us.posthog.com`.

Do not use the public ingestion key as the CLI key. Do not make the production
variant available to pull requests, `main`, or `preview`.

When all three variants are absent for a lane, the image build logs that the
upload was skipped, deletes the maps, and continues publishing the map-free
image. This keeps API, admin, app-web, and backup image delivery available
before the one-time PostHog setup is complete. A partial configuration fails
closed: configure all three matching variants or none of them.
Depot also supplies a non-secret workflow-attempt nonce to the app-web deploy
targets. BuildKit excludes secret values from cache keys, so this nonce ensures
every deploy attempt rechecks the credential state and performs any configured
upload instead of reusing an earlier skipped layer.

## Railway delivery boundary

Railway is canonical production; Cloud Run is rollback only. Railway currently
builds app-web from the GitHub Dockerfile, so a successful Depot upload alone
does not prove the live bundle can symbolicate. After preview acceptance, set
the Railway app-web Source to **Docker Image** and pull the environment's exact
GHCR tag, following `docs/depot-railway-image-cutover.md`. Before that cutover,
mirror every environment-specific `EXPO_PUBLIC_*` build value currently supplied
by Railway into the matching Depot bake secret or variable; the committed empty
placeholders are not production configuration.

Acceptance requires all of the following:

1. Depot `images.yml` succeeds for the exact preview or production SHA.
2. PostHog Error Tracking → Symbol sets shows that release SHA.
3. Railway deploy logs show an image pull for the same immutable SHA tag.
4. A served production JavaScript asset contains `//# chunkId=...`.
5. Requesting that asset with `.map` appended returns 404.
6. A controlled web exception on a consented test account resolves to original
   source in PostHog instead of `NoSourcemap`.

Until the Depot secrets exist and Railway pulls that exact image, the repository
lane is ready but the live `NoSourcemap` state is not closed.
