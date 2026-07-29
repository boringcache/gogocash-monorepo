# Native Firebase + PostHog on EAS (#1124 L0-01 / L0-06)

## Policy

- **Sentry:** unused. Never set `EXPO_PUBLIC_SENTRY_DSN` (see `docs/sentry-native-eas.md`).
- **PostHog:** product analytics for native + web. Production project **214303**.
- **Firebase:** web already uses production project `gogocash-7518f` on Railway.
  Native EAS still needs the matching **google-services files** as EAS file secrets
  (committed `apps/app/google-services.json` is still `gogocash-staging`).

## Already done (2026-07-28)

| Item | Where |
| --- | --- |
| Remove shaped fake Sentry DSN from `eas.json` | PR for #1124 |
| Bind `environment: production` / `preview` on store profiles | same PR |
| Copy PostHog + Firebase **web** keys from Railway → EAS `production` | expo.dev project env |
| Copy Google web client id (prod `347313…`) → EAS `production` | expo.dev |

Verify names only:

```bash
# Repo-side name checklist (no secrets; also gates Play assets + legal URLs)
npm run store-release:agent-preflight

cd apps/app
eas env:list --environment production --format short
# expect: EXPO_PUBLIC_POSTHOG_*, EXPO_PUBLIC_FIREBASE_*, EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
# expect: GOOGLE_SERVICES_JSON + ANDROID_FIREBASE_API_FINGERPRINT_SHA256 (after L0-01)
# expect: NO EXPO_PUBLIC_SENTRY_DSN
```

## Still human — native google-services files (L0-01 AC)

Railway only has the **JS** Firebase config keys. Phone OTP / native Google Sign-In
need the Android + iOS service files from Firebase console for **`gogocash-7518f`**:

1. Firebase console → project `gogocash-7518f`
2. Confirm Android app `co.gogocash.app` + iOS app exist; add Play App Signing SHA-256
   when Play App Signing is available (can upload files before that for EAS env).
3. Download `google-services.json` and `GoogleService-Info.plist` to a **local
   gitignored path** (never commit; committed repo files are still
   `gogocash-staging` and must fail the helper below).
4. Validate + print fingerprints / `eas env:create` commands (no API keys printed):

```bash
# from repo root — paths are local downloads, not the committed staging files
npm run store-release:l0-01-firebase-files -- \
  --android ./google-services.prod.json \
  --ios ./GoogleService-Info.prod.plist
```

5. From `apps/app` after `eas login`, run the printed `eas env:create` lines for
   `GOOGLE_SERVICES_JSON`, `GOOGLE_SERVICE_INFO_PLIST`,
   `ANDROID_FIREBASE_API_FINGERPRINT_SHA256`,
   `IOS_FIREBASE_API_FINGERPRINT_SHA256`, and
   `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` on environment `production`.

(`app.config.js` already prefers these env names over the committed staging files.)

6. Rebuild native: `eas build -p android --profile production-closed` (preferred
   closed cohort) or `production`; iOS after Apple creds.
7. Confirm Firebase Auth console shows the OTP against **`gogocash-7518f`**, not `gogocash-staging`

## Preview / staging PostHog

Use a **distinct** PostHog project (not 214303). Set on EAS environment `preview`
the same way. Do not reuse the production `phc_` key on preview builds.
