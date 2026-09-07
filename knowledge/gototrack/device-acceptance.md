---
type: Runbook
title: Device acceptance
description: Running GoGoTrack preflight on a real Android, and what an agent cannot do remotely.
tags: [audience:internal, gototrack, mobile, testing]
timestamp: 2026-07-26T00:00:00Z
---

# Device acceptance

Validating GoGoTrack on a physical Android. Preflight defaults to
`api-preview.gogocash.co`.

> **2026-09-07:** `https://api-staging.gogocash.co` (and `app-staging`) answer with
> Railway's edge 404 `{"message":"Application not found"}` while `admin-staging`
> is up, so staging is no longer the default. Preflight now targets
> `https://api-preview.gogocash.co`. Pass `--api-url` (or set `GOGOTRACK_API_URL`)
> for production or a restored staging lane. The preflight names a Railway edge
> 404 instead of suggesting a reseed.

## What the founder must supply

| Input | Notes |
| --- | --- |
| `EXPO_TOKEN` | For EAS operations |
| `GOGOTRACK_AUTH_TOKEN` | A backend JWT. Falls back to `GOTOTRACK_AUTH_TOKEN`, then `GOGOSENSE_AUTH_TOKEN`. |
| A physical Android | Emulators do not exercise UsageStats meaningfully |

On the target API (default `api-preview`), mint the JWT with that lane's
Railway `JWT_SECRET` against a seeded user.

## Running preflight

```
gototrack:preflight --merchant-packages com.shopee.th --detect-package com.shopee.th
```

The target API requires `POST /gototrack/settings` with `enabled: true`
**before** detect, or the API returns `400 tracking disabled`.

Railway preview/production `gogocash-api` needs `INVOLVE_SECRET` set for
`POST /gototrack/activate` to work at all.

### Phase 7 — demo-day Android

Rehearse with:

```
gototrack:preflight --require-background-prompt --return-to-gototrack
```

⚠️ **`--require-background-prompt` alone may not emit the check.** Pass both
flags. Checklist: preview APK containing `GototrackMonitorService`, preview
API (or `--api-url` override), JWT injected via `staging:inject-auth-wallet`
(or `GOGOTRACK_AUTH_TOKEN`), tracking enabled, background prompts on, Usage
Access granted, `com.shopee.th` installed. **No native phone OTP required.**

A **failed OTP-only EAS build does not block GoGoTrack** — what matters is
whether the monitor service is in the installed APK, not whether OTP shipped.

## ⚠️ What an agent cannot do

An agent can run preflight and `adb`, but **cannot grant Usage Access
remotely.** That is a human action on the device. `POST_NOTIFICATION` must also
be re-granted by hand after Android OS updates.

Plan around this — do not design an acceptance flow that assumes an agent can
complete permission grants.

## Seeding merchants

Seed via the **Railway dev API shell**. A local `railway run` cannot reach
`mongo-staging.railway.internal`.

## Maestro

A physical device must be **unlocked**. The cookie-dismiss subflow must set
`appId`.

## Build prerequisite

The installed APK must already contain `GototrackMonitorService` — native
Kotlin, so an EAS rebuild is required and OTA cannot deliver it. See
[ota-vs-native](../delivery/ota-vs-native.md) and
[platform-support](./platform-support.md).

## Related

[gototrack-android-acceptance-plan.md](../../docs/gototrack-android-acceptance-plan.md)

Device handoff lives in the acceptance plan above. The historical
`docs/android-bug-hunt-2026-07-09.md` note was removed from the tree
(`916e72f5`); recover with
`git show 916e72f5^:docs/android-bug-hunt-2026-07-09.md` if needed.
