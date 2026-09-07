# GoGoTrack device acceptance — 46-merchant detection sweep (Seeker, 2026-09-07)

## Correlation

Device `SM02G4061912033` (Solana Mobile Seeker, Android 16 / SDK 36), USB adb.
Repo tip `4be1d8f4` on `main`. Screenshots and `uiautomator` dumps are kept
outside the repo in `~/Desktop/gogotrack-seeker-2026-09-07/` (69 MB).

## Founder signal

Founder asked to verify the GoGoTrack feature end to end on their phone, then
to install every catalog merchant app and check which brands raise the
"Cashback available" prompt.

## Build under test

| Item | Value |
| --- | --- |
| APK | EAS build `a373f9ac`, profile `production-gototrack`, 1.0.6 (versionCode 96), commit `dd93d3cf` |
| Channel | `production-gototrack`, no OTA published |
| API | `https://api.gogocash.co` (production) |
| Native | `co.gogocash.gototrack.GototrackMonitorService` present, `PACKAGE_USAGE_STATS` declared |
| Grants | `appops set co.gogocash.app GET_USAGE_STATS allow`, `POST_NOTIFICATIONS` granted |
| Settings | Show cashback prompt while shopping: on. Usage access detection: on. PII minimization: on |

The phone previously ran `production-push-internal` 1.0.8 (106). That build
strips the monitor service and, because its channel was missing from
`isProductionUpdateChannel`, hid GoGoTrack entirely. Fixed alongside this
record.

## Method

1. Install every missing catalog merchant from Google Play over adb
   (`market://details?id=<pkg>`, tap Install). 46 of 48 installed. Stylevana is
   not available in Thailand; the TikTok seed package `com.zhiliaoapp.musically`
   is not distributed in Thailand (the phone has `com.ss.android.ugc.trill`).
2. For each installed merchant: `am force-stop`, launch via `monkey`, dismiss a
   first-run permission dialog with BACK if the permission controller took the
   foreground, wait 16 s, expand the shade, read the GoGoTrack prompt text.
3. Retest every miss with a 30 s window and `dumpsys usagestats` proof that the
   merchant's own activity was resumed.

## Results

| Outcome | Count | Merchants |
| --- | --- | --- |
| Prompt fired with the correct merchant name | 44 | Shopee, Lazada, AliExpress, SHEIN, Banggood, DHGate, Agoda, AirAsia MOVE, Traveloka, Klook, KKday, Pelago, Tiqets, Airpaz, Accor, IHG Hotels, Omio, Kiwi, Zen Hotels, Malaysia Airlines, Etihad Airways, TrainPal, Expedia, Hotels.com, Gother, Central, B2S, HomePro, Power Buy, Supersports, Thisshop, adidas, CHARLES & KEITH, JD Sports, Sephora, HBX, iHerb, OPPO, Xiaomi, GoWabi, Hungry Hub, Airalo, SimOptions, SEAGM |
| Installed, own activity foreground 30 s, no prompt | 2 | CheapOair `com.fp.cheapoair`, Trip.com `ctrip.english` |
| Not in the catalog | 1 | Temu `com.einnovation.temu` |
| Catalog package not distributed in Thailand | 1 | TikTok Shop (`com.zhiliaoapp.musically`; device has `com.ss.android.ugc.trill`) |
| Not installable in Thailand | 1 | Stylevana |

Notes:

- OPPO, HBX and IHG Hotels missed the 16 s window and fired on the 30 s retest.
  Slow first launch, not a detection fault.
- B2S fired only after its own "Allow B2S to send you notifications?" dialog was
  answered; until then the permission controller, not B2S, was the foreground
  package.
- The in-app merchant detail route (`gogocash://gototrack/merchant/<merchant_id>`)
  reads "Live catalog marks this merchant as supported" for Lazada and Agoda and
  "Merchant is not in the live GoGoTrack catalog yet" for CheapOair and
  Trip.com. The live catalog is `merchants.find({ enabled: true })`
  (`apps/api/src/gototrack/gototrack.service.ts`). CheapOair is held on purpose
  (seed comment: `commission_store` is 100, label would read "100% cashback").
  Trip.com has no documented reason.
- Accept was not tapped on any prompt, so activation (`POST /gototrack/activate`)
  is not covered by this record. Build 96 predates #2380 and #2413 (prompt
  Accept fixes); a fresh `production-gototrack` build is needed before an
  activation pass.

## Receipts

| Check | Result |
| --- | --- |
| `npm run test:gototrack` (apps/app) | PASS — 36 files / 222 unit, 13 files / 77 render |
| `npm test -- --testPathPatterns=gototrack` (apps/api) | PASS — 17 suites / 246 |
| `npm run typecheck -w @gogocash/mobile` | PASS — 0 errors |
| `npm test -w @gogocash/analytics-schema` | PASS — 225 |
| `@gogocash/gototrack-mcp` build + node test | PASS — 36 |
| `dumpsys activity services` | `GototrackMonitorService` isForeground=true, channel `gototrack_monitor` |
| `dumpsys notification` | prompt id 7102 on channel `gototrack_prompt`, importance 4, actions Dismiss / Accept |
| `https://api.gogocash.co/health` | 200 |
| `https://api-staging.gogocash.co/health` | 404 Railway "Application not found" (former preflight default; now `api-preview`) |

## Follow-ups

1. Enable Trip.com in production or record why it stays off.
2. Add `com.ss.android.ugc.trill` to TikTok Shop once the External Traffic partner link exists.
3. Add a Temu merchant row once the Impact program is approved.
4. Cut a fresh `production-gototrack` build and run an activation pass (Accept).
5. Staging `gogocash-api` remains unbound (`api-staging` Railway edge 404);
   preflight default now targets `api-preview.gogocash.co`.
