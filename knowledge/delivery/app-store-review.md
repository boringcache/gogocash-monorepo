---
type: Runbook
title: App Store review
description: GoGoCash iOS is public on the App Store; retain 2.1/4.1 review history and the Sign in with Apple signing blocker for the next IPA.
tags: [audience:internal, delivery, ios, app-store]
timestamp: 2026-08-24T20:41:00+07:00
---

# App Store review

Canonical paste kit: [apps/app/store/ios/DECLARATIONS.md](../../apps/app/store/ios/DECLARATIONS.md).
Recovery plan (historical): [docs/superpowers/plans/2026-08-22-ios-app-review-2-1-4-1.md](../../docs/superpowers/plans/2026-08-22-ios-app-review-2-1-4-1.md).
Never put demo passwords in git, chat, or EAS JSON.

## Current provider state (2026-08-24)

- Bundle: `co.gogocash.app`
- ASC version record: **1.0**
- App Store Connect status: **Ready for Distribution** — iOS **1.0 is public**
- Founder receipt: App Store Connect → Apps → GoGoCash shows green **iOS 1.0 Ready for Distribution** (2026-08-24)
- Do **not** treat review as still open; further binary uploads are normal release work, not a resubmit of the 0.7.0 review thread

Account Holder still must accept any new **Apple Developer Program License Agreement** banner before updating existing apps or submitting new ones.

## What Apple rejected, and what we answered (shipped)

| Date | Guideline | Cause | Answer on the approved resubmit |
| --- | --- | --- | --- |
| 2026-08-13 | 4.8, 5.1.2(i) | Google without Apple; cookie wording on native consent | 0.7.0 (20) hides third-party social; consent copy has no cookie language |
| 2026-08-16 | 2.1(a) | Could not sign in. Screenshot is email form, boxes unchecked, Sign in disabled | ASC **Sign-in required** on. Demo user `appstore-review@gogocash.co` (Thai market). Notes tell reviewer to tick **both** legal boxes, then email (not phone OTP, not Apple/Google) |
| 2026-08-16 | 4.1(b) | Template: resembles GoGoCash without authorization | Resolution Center reply: we **are** GoGoCash (`co.gogocash.app`, gogocash.co). Company registration PDF attached. Operator Kunanon Jarat |
| 2026-08-22 | — | Resubmit after 2.1 + 4.1 answers | Submission `64251591-0394-46a3-a9d5-10d3111b83bd` / binary **0.7.0 (20)** went to Waiting for Review, then approved into **1.0 Ready for Distribution** |

The public 1.0 binary does **not** show Sign in with Apple or Google. Keep reviewer notes aligned with the binary that is actually live.

## Next IPA

**Option B in flight (2026-08-24):** store update with `ios.usesAppleSignIn:
false` while GOGO HOLDING org enrollment is still processing (enrollment ID
`4J79CNBTJZ`). Auth surface matches public 1.0 — phone + email only; Apple and
Google stay coupled-off via `extra.appleSignInEntitlementEnabled`. Flip the
`appleSignInEntitlementEnabled` constant in `apps/app/app.config.js` only after
Identifiers can enable Sign In with Apple.

**Option A (blocked on enrollment):** iOS **0.9.0 (22)**
(`6c4d2f8a-37a3-43a5-9759-afdebf92fd7e`) **ERRORED**: App Store profile missing
Sign In with Apple / `com.apple.developer.applesignin`. Source with
`usesAppleSignIn: true` needs:

1. Apple Developer → Identifiers → `co.gogocash.app` → enable **Sign In with Apple**
2. New `eas build --platform ios --profile production` that signs
3. Review notes switch to the “Next IPA” Apple-first-then-Google block in `DECLARATIONS.md`

See [auth-providers](../identity/auth-providers.md).

## Reviewer mailbox

- App Store: `appstore-review@gogocash.co` (Workspace alias on `info@gogocash.co` is mail only)
- Play Store: `playstore-review@gogocash.co` — **different form**, see [play-production-access](./play-production-access.md)

Passwords live only in the store consoles.
