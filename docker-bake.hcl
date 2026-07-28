# Depot Bake targets — warm persistent NVMe layer cache for Railway Dockerfiles.
# Built by .github/workflows/docker-cache.yml (and .depot/workflows mirror).
# Cache-warm only: images are saved to the Depot Registry, not pushed to a public registry.
# Placeholder build-args are preview-shaped so frontend ARG layers still cache.

group "default" {
  targets = ["api", "admin", "app-web", "backup"]
}

target "api" {
  context    = "."
  dockerfile = "apps/api/Dockerfile"
  platforms  = ["linux/amd64"]
  # Tag must be a bare Docker tag (no colon) — Depot saves to
  # registry.depot.dev/<project>:<tag>.
  tags       = ["gogocash-api-depot"]
}

target "admin" {
  context    = "."
  dockerfile = "apps/admin/Dockerfile"
  platforms  = ["linux/amd64"]
  tags       = ["gogocash-admin-depot"]
  args = {
    NEXT_PUBLIC_API_URL             = "https://api-preview.gogocash.co"
    NEXT_PUBLIC_APP_URL             = "https://admin-preview.gogocash.co"
    NEXT_PUBLIC_ENABLE_CREDIT_SCORE = "false"
    NEXT_PUBLIC_ENABLE_GOGOPASS     = "true"
    RAILWAY_GIT_COMMIT_SHA          = "depot-cache-warm"
  }
}

target "app-web" {
  context    = "."
  dockerfile = "apps/app/Dockerfile.web.railway"
  platforms  = ["linux/amd64"]
  tags       = ["gogocash-app-web-depot"]
  args = {
    # Not free-form placeholders: Dockerfile.web.railway sets
    # EXPO_PUBLIC_WEB_BUILD_HOSTED=1, which arms webExportEnvGuard.mjs. The
    # guard demands ACCOUNT_DATA_SOURCE="backend" (anything else would ship a
    # fixtures-wired bundle) and pairs preview.gogocash.co with the preview API
    # and APP_ENV "staging". Drift here fails the bake at `npm run export:web`.
    EXPO_PUBLIC_API_URL                   = "https://api-preview.gogocash.co"
    EXPO_PUBLIC_APP_ENV                   = "staging"
    EXPO_PUBLIC_ACCOUNT_DATA_SOURCE       = "backend"
    EXPO_PUBLIC_FRONTEND_URL              = "https://preview.gogocash.co"
    EXPO_PUBLIC_LIFF_ID                   = ""
    EXPO_PUBLIC_FIREBASE_API_KEY          = ""
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN      = ""
    EXPO_PUBLIC_FIREBASE_PROJECT_ID       = ""
    EXPO_PUBLIC_FIREBASE_APP_ID           = ""
    EXPO_PUBLIC_POSTHOG_KEY               = ""
    EXPO_PUBLIC_POSTHOG_HOST              = "https://us.i.posthog.com"
    EXPO_PUBLIC_GA4_MEASUREMENT_ID        = ""
    EXPO_PUBLIC_SENTRY_DSN                = ""
    EXPO_PUBLIC_EAS_PROJECT_ID            = "0039c25f-f88e-491d-8da9-85b8d3a0e0e0"
    EXPO_PUBLIC_ENABLE_GOGOPASS           = "1"
    EXPO_PUBLIC_ENABLE_GOTOTRACK          = "1"
    EXPO_PUBLIC_ENABLE_GOLINK             = "1"
    EXPO_PUBLIC_GOLINK_COMING_SOON        = "0"
    EXPO_PUBLIC_ENABLE_CREDIT_SCORE       = "0"
    EXPO_PUBLIC_ENABLE_INVOLVE_XTRA_SHOPS = "0"
    EXPO_PUBLIC_MYCASHBACK_CLAIM_ENABLED  = "false"
    EXPO_PUBLIC_TELEGRAM_BOT_USERNAME     = ""
    EXPO_PUBLIC_TELEGRAM_BOT_ID           = ""
    RAILWAY_GIT_COMMIT_SHA                = "depot-cache-warm"
  }
}

target "backup" {
  # Context is the monorepo root, not scripts/backup — the Dockerfile's COPY is
  # root-relative (`COPY scripts/backup/mongo-r2-backup.sh`) because Railway
  # builds it that way (scripts/backup/railway.json → dockerfilePath from root).
  # A narrower context both breaks the COPY and warms layers Railway never hits.
  context    = "."
  dockerfile = "scripts/backup/Dockerfile"
  platforms  = ["linux/amd64"]
  tags       = ["gogocash-mongo-backup-depot"]
}
