# Security program v3 — Wave 0 inventory

- Status: **COMPLETE as a read-only packet** — no runtime PR, no env write, no pentest booking
- Observed: `2026-08-25T00:40Z`–`2026-08-25T01:00Z`
- Operator: Grok (CTO co-founder session), GitHub `KunanonJ`
- Source tree: `docs/security-program-v3-inventory` at `5022873f9f4a059110ade7e0b72b41a53c0fa50e` (`origin/main`, porcelain clean)
- Mode: local source + bounded Railway control-plane (names/presence only) + public HTTPS health/proof + Dependabot API
- Runtime, data-plane, provider, and infrastructure changes: **none**
- Sensitive values: **not read into chat, evidence, or issue bodies**. Railway variable maps were classified in-process and discarded.

This packet is Wave 0 of the money-first program. It does **not** reopen closed #41–#46, #1058, #1149 and children, #1707, #1759–#1761, #1880, #1909, #1922.

---

## Candidate identity

| Surface | Observed identity | Result |
| --- | --- | --- |
| Local source | `origin/main` `5022873f` (merge of docs PR #2064). API paths last changed in the stablecoin-lane line (`8cf9efcb`); admin-chrome `#2063` / docs `#2064` did not retouch `apps/api`. | **PROVEN** clean |
| Preview API | Railway `gogocash-api-preview`; `GET /offer/deployment-proof` → revision `8cf9efcbbbb261d5d4e727429c9143e3626d8bd1`. `GET /health` HTTP 200. | **PROVEN** reachable; SHA is the stablecoin-lane API, not the docs merge |
| Production API | `GET /health` HTTP 200. `GET /offer/deployment-proof` HTTP **503** `Deployment proof is unavailable`. Last Railway deploy `2026-08-24 16:42:58Z`. | Health **PROVEN**. Revision via that endpoint **UNPROVEN** (503). Promote receipts still pin API to `8cf9efcb` |
| Production admin | Last Railway deploy `2026-08-24 23:30:17Z` (admin-chrome `de39a57c`) | **PROVEN** for the admin artifact only |
| Live OpenAPI | Preview `GET /doc_68bf99fed9667685c1637607-json` HTTP **404**. Production Swagger is off unless `ENABLE_API_DOCS=1` (`shouldExposeApiDocs`) | Route-set match vs live OpenAPI **UNPROVEN**. Source inventory vs CI pin **PROVEN** (below) |

One aligned audit SHA for API source **and** preview runtime is `8cf9efcb` (code), not `5022873f` (docs merge on `main`). The inventory generator stamps `HEAD`, so `--verify-preview` would fail `DEPLOYMENT_PROOF_MISMATCH` even when the API route set is the same. That is a docs-SHA vs API-SHA mismatch, not a drifted API.

---

## Source route inventory (Nest metadata + Swagger, value-free)

Command: `npm run audit:api-route-inventory -w gogocash-api` on `5022873f`.

Counts match `apps/api/src/audit/api-route-inventory.spec.ts` pin:

| | Controllers | Paths | Operations | public | authenticated | role_gated | partner | internal |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Source `5022873f` | 66 | 383 | 442 | 70 | 96 | 269 | 1 | 6 |

Money-adjacent filter (path/handler matches withdraw/postback/payout/session/login/billing/pdpa/partner): **96** operations.

### Internal (partner postback + keyed mint)

| Method | Path | Guards |
| --- | --- | --- |
| GET | `/involve/postback` | `InvolvePostbackTokenGuard`, `RateLimitGuard` |
| GET | `/optimise/postback` | `OptimisePostbackTokenGuard`, `RateLimitGuard` |
| POST | `/optimise/postback` | same |
| GET | `/accesstrade/postback` | `AccesstradePostbackTokenGuard`, `RateLimitGuard` |
| POST | `/accesstrade/postback` | same |
| POST | `/involve/create-affiliate-ai/{email}` | `ApiKeyGuard`, `RateLimitGuard` |

Involve postback is **GET-only**. Optimise and AccessTrade expose GET+POST.

### Public money/auth (intentional)

Representative, not exhaustive: `POST /admin/login`, `POST /admin/session/refresh|logout`, native session login/refresh/logout (flag-gated 404 when native session is off), `POST /auth/*` login/otp/refresh/register, `POST /customer-billing/webhooks/revenuecat` (no Nest guard; service verifies Authorization + HMAC), `POST /pdpa/consent` (`OptionalFirebaseAuthGuard` + rate limit), `GET /auth/provider-availability` (unguarded by design — pre-login button matrix).

`GET /admin/referral-bonus-percent` is `@Public()` (customer Share & Earn copy). Class-level `AuthAdminGuard` still appears in metadata; runtime uses `@Public()`. Not filed as ungated admin.

`PATCH /withdraw/{id}` and `DELETE /withdraw/{id}` remain **absent** (#1248 pin).

Helmet CSP on live preview **and** production health responses includes `script-src 'self' 'unsafe-inline'` (API HTML / Swagger / Telegram verify). JSON bodies are unaffected.

---

## Dependabot / Code scanning / secret scanning

| Check | Result |
| --- | --- |
| `GET /repos/mygogocash/gogocash-monorepo/dependabot/alerts?state=open` | **0** open |
| GitHub code scanning alerts | **SKIPPED** — Advanced Security not enabled (HTTP 403) |
| GitHub secret scanning alerts | **SKIPPED** — secret scanning disabled (HTTP 404) |
| In-repo substitute | Gitleaks + Semgrep + Trivy in `.depot/workflows/devsecops.yml`; `npm run test:security` |

Trivy remains the floor, not the ceiling (`knowledge/practice/security-baseline.md`). No Dependabot ticket to file from this window.

---

## image-size Trivy waivers (expire 2026-09-08)

Today is **2026-08-25**. **14 days** remain.

| Fact | Evidence |
| --- | --- |
| Waived purl | `pkg:npm/image-size@1.2.1` for CVE-2025-71329 and CVE-2025-71330 (`.trivyignore.yaml`) |
| Still in the lockfile | `package-lock.json` `node_modules/image-size` **1.2.1** |
| Why it is there | `metro@0.84.4` → `image-size@1.2.1` via `@expo/metro@56.0.0` (resolved under `apps/admin-native` / Expo). `npm ls image-size -w gogocash-api` is empty — **not** in the API runtime tree |
| Upstream metro | `metro@0.84.3` and `metro@0.87.0` (latest) still declare `image-size: ^1.0.2` |
| image-size line | Latest published is **2.0.2**. The 1.x line still ends at **1.2.1**. Waiver statement “no fixed image-size release” remains true for the 1.x range Metro accepts |
| Asset guard | `scripts/image-asset-magic-bytes.test.mjs` **present** |
| Reachability | Unchanged vs the waiver write-up: trusted repo images at Metro/Expo **build** time; nginx app-web has no Node; member/money-path input cannot reach this parser. Residual: a contributor with write access could DoS a CI worker |

Do **not** extend the waiver without a new reachability write-up. Do **not** override to image-size 2.x without proving Metro accepts it. Calendar item is real.

---

## Railway kill-switch names (presence only)

Project `GoGoCash`. Environments: `production`, `preview`. GraphQL `variables` maps classified in-process; values never printed.

| Flag | prod `gogocash-api` | prod `gogocash-worker` | prod `gogocash-admin` | preview `gogocash-api-preview` | preview `gogocash-admin-preview` |
| --- | --- | --- | --- | --- | --- |
| `TELEGRAM_MOCK_AUTH_ENABLED` | absent | absent | absent | absent | absent |
| `ALLOW_MOCK_ADMIN_PASSWORD` | absent | absent | absent | absent | absent |
| `NEXT_PUBLIC_FIREBASE_STATIC` | absent | absent | absent | absent | absent |
| `BUILD_FOR_FIREBASE` | absent | absent | absent | absent | absent |
| `WITHDRAW_PAYOUT_VALIDATION` | present, mode **shadow** | present, mode **shadow** | absent | **absent** (= shadow) | absent |
| `ADMIN_NATIVE_WRITES_ENABLED` | absent | absent | absent | absent | absent |
| `ADMIN_NATIVE_WRITE_CAPABILITIES` | absent | absent | absent | absent | absent |
| `ADMIN_NATIVE_SESSION_ENABLED` | absent | absent | absent | present, **not** exact `true` | absent |
| `ADMIN_NATIVE_SESSION_GENERATION` | absent | absent | absent | present (length 18) | absent |
| `ADMIN_REFRESH_REUSE_DETECTION_ENABLED` | absent | absent | absent | present, exact `true` | absent |
| `WITHDRAWALS_ENABLED` | present, **not** exact `false` | absent | absent | absent | absent |
| `WITHDRAWAL_REQUESTS_ENABLED` | absent | absent | absent | absent | absent |
| `WITHDRAWAL_SETTLEMENTS_ENABLED` | absent | absent | absent | absent | absent |
| `MINIPAY_ENABLED` | present, exact `false` | absent | absent | present, exact `false` | absent |
| `POLICY_QA_FAILURE_INJECTION_ENABLED` | absent | absent | absent | absent | absent |

Fail-closed attestations that passed: Telegram mock mint **unset**; admin mock password **unset**; native writes **unset**; MiniPay **braked**.

Fail-closed that did **not** flip to enforce: payout identifier validation is **SHADOW** on production API and worker. Preview is unset, which is the same shadow path.

Replica / process layout (Railway environment status, 2026-08-25): production `gogocash-api` **1** active deployment, `gogocash-worker` **1** active deployment. Preview API was SLEEPING until the health/proof probes woke it. In-memory `RateLimitGuard` is coherent for a single HTTP replica **today**; it does not survive a second API replica.

---

## Shadow `withdraw_payout_identifier_rejected` counts

Code (`payout.validators.ts`) logs `{ event, field, reason, dto, count: 1 }` and never the identifier value.

| Window | Result |
| --- | --- |
| Railway deploy-log search, 7 days, API + worker | **UNPROVEN** — MCP `get_logs` returned “No Deploy logs found” for the current deployments |
| Railway CLI `logs --json -n 200` on prod `gogocash-api` | **0** matches. Parsed 200 lines spanning `2026-08-25T00:25:14Z`–`2026-08-25T00:57:42Z` (~32 min). That is **not** a 7-day quiet certificate |

Gate 1 (`WITHDRAW_PAYOUT_VALIDATION=enforce`) stays **blocked**. Recent quiet ≠ week-quiet. Do not flip the env from this packet.

---

## Postback idempotency recert

| Network | HTTP token guard | Duplicate-id proof |
| --- | --- | --- |
| Involve GET `/involve/postback` | **PROVEN** (`involve-postback.integration.spec.ts`) | Row identity: `findOneAndUpdate({ conversion_id }, …, { upsert: true })`. Spec “same conversion_id twice → upserts twice (idempotent key)” **PASS**. That proves **one document**, not “ledger/points credited once” |
| Optimise GET+POST | **PROVEN** (token + mapping specs; ingest mocked) | **No** Optimise-owned duplicate-id spec. Handler calls `upsertFromNetworkPostback` |
| AccessTrade GET+POST | **PROVEN** (token + mapping specs; ingest mocked) | **No** AccessTrade-owned duplicate-id spec. Same ingest helper |

Shared machine:

- `ConversionLifecycleService.ingest` treats identical payload as `outcome: 'duplicate'` and emits `conversion_recorded` once — **PROVEN** in `conversion-lifecycle.service.spec.ts` (suite PASS, 2026-08-25).
- Schema declares `uniq_conversion_provider_identity` unique, but `autoIndex: false`. `conversion_id_1` is **non-unique** after the provider-identity migration (`apps/api/README.md`). Uniqueness is a **migration**, not bootstrap.
- Notifications use occurrence id `involve:conversion:{id}` so “tracked” email is fenced. Ledger credit is a different path.

Verdict: **do not call postback replay closed**. Involve row-upsert is real. Cross-network + points/ledger double-credit is **not** proven by HTTP tests.

---

## #1880 customer session revocation (close-out proof)

Issue is **CLOSED** (2026-08-16). Wave 0 must prove the body, not reopen it.

| Claim | Proof | Result |
| --- | --- | --- |
| Access token `session_version` checked on every request | `FirebaseAuthGuard` + `firebase-auth.guard.backend-token.spec.ts` | **PROVEN** (suite PASS) |
| Disabled account rejected on the same window, not only at refresh | same spec, `disabled: true` | **PROVEN** |
| Cache TTL = 60s (founder “within a minute”) | `SESSION_VERSION_CACHE_TTL_MS = 60_000` | **PROVEN** in source |
| Sign-out-everywhere is atomic `$inc` | `auth.service.spec.ts` `revokeAllSessions` | **PROVEN** (in the 82-test batch) |
| Live production latency | not probed with a real account | **UNPROVEN** as runtime acceptance — do not reopen the issue for that |

No new ticket. Wave 2a is optional live recert, not a reopen.

---

## Remaining decorator-less bodies (`forbidUnknownValues: false`)

Global pipe: whitelist + `forbidNonWhitelisted: true`, `forbidUnknownValues: false` (`validation-pipe.options.ts`).

Still not class DTOs (non-exhaustive):

| Route | Body type | Note |
| --- | --- | --- |
| `POST /offer` (admin create) | `Record<string, any>` | Multipart + JSON mix; **real** remaining DTO |
| Optimise/AccessTrade POST postback | `Record<string, unknown>` | Token-guarded partner surface |
| RevenueCat webhook | `unknown` | HMAC + Authorization before parse — keep |
| Telegram `completeLogin` | inline `{ sessionId, type }` | Behind `TELEGRAM_MOCK_AUTH_ENABLED === 'true'` which is **unset** on prod/preview |

Tightening `forbidUnknownValues` without DTOs 400s production writes. Wave 2b.

---

## Fail-open `EXPO_PUBLIC_ENABLE_*`

Contract: enabled unless literal `"0"` (`apps/app/src/config/featureFlags.ts`).

Dockerfile.web.railway / depot:

| ARG | Default in Dockerfile | Notes |
| --- | --- | --- |
| `EXPO_PUBLIC_ENABLE_GOGOPASS` | `=0` | Pinned |
| `EXPO_PUBLIC_ENABLE_INVOLVE_XTRA_SHOPS` | `=0` | Pinned |
| `EXPO_PUBLIC_ENABLE_GOTOTRACK` | **none** | EAS production pins `"0"`; omitted Docker ARG = enabled |
| `EXPO_PUBLIC_ENABLE_GOLINK` | **none** | No `eas.json` pin found |
| `EXPO_PUBLIC_ENABLE_CREDIT_SCORE` | **none** | Deliberate #959 Phase 4 launch (fail-open is the product contract) |
| `EXPO_PUBLIC_ENABLE_REFERRAL_REWARD` | **none** | EAS production pins `"0"` |

There is **no** repo-wide CI test that a newly added `EXPO_PUBLIC_ENABLE_*` Dockerfile ARG must default to `0`. That is the repeating leak class.

---

## #1880 / payout / rate-limit tests run this window

```
cd apps/api && npm test -- --testPathPatterns='payout.validators.spec|firebase-auth.guard.backend-token.spec|conversion-lifecycle.service.spec'
```

**PASS** — 3 suites, 82 tests.

```
cd apps/api && npm test -- --testPathPatterns='conversion-ingest.service.spec' -t 'same conversion_id twice'
```

**PASS** — 1 test.

---

## Ranked findings (only what this packet proves)

Do **not** treat this list as a license to flip env or enable native writes.

| Rank | Issue | Severity | Finding | Wave |
| --- | --- | --- | --- | --- |
| 1 | [#2065](https://github.com/mygogocash/gogocash-monorepo/issues/2065) | P1 money | Payout identifier still **SHADOW** on prod API+worker. 7-day shadow histogram missing | 1c Gate 1 |
| 2 | [#2066](https://github.com/mygogocash/gogocash-monorepo/issues/2066) | P1 money | Postback duplicate vendor id: Involve row-upsert only; Optimise/AccessTrade + ledger credit unproven | 1b |
| 3 | [#2067](https://github.com/mygogocash/gogocash-monorepo/issues/2067) | P1 calendar | image-size 1.2.1 waivers expire **2026-09-08** (14 days). Metro still `^1.0.2` | 4 |
| 4 | [#2068](https://github.com/mygogocash/gogocash-monorepo/issues/2068) | P1 residual | `RateLimitGuard` is in-memory per process. Prod HTTP replica count is 1 **today** | 1a |
| 5 | [#2069](https://github.com/mygogocash/gogocash-monorepo/issues/2069) | P2 | Remaining non-DTO bodies block `forbidUnknownValues: true` | 2b |
| 6 | [#2070](https://github.com/mygogocash/gogocash-monorepo/issues/2070) | P2 | API Helmet `script-src 'unsafe-inline'` confirmed on live health CSP | 3a |
| 7 | [#2071](https://github.com/mygogocash/gogocash-monorepo/issues/2071) | P2 | Fail-open `EXPO_PUBLIC_ENABLE_*` has no new-flag CI contract; several Docker ARGs have no `=0` | 3b |

Already open, **not** filed again:

- **#1895** Counsel: stablecoin terms (human/legal, `p0`, `solve: human`)
- **#1897** iOS crypto tab reachable for non-TH (`p1`, `solve: human`, awaiting-founder-proof)

Explicitly **not** issues from this packet: Telegram mock (unset), admin mock password (unset), native writes (unset), #1880 (proven in tests), Dependabot (zero open), live OpenAPI 404 (docs policy, not a hole).

---

## Out of scope (unchanged)

- Play production, iOS SIWA, EAS, `ADMIN_NATIVE_WRITES_ENABLED`, local-fiat #1900, auto-unpause `withdrawals_enabled`, Quest TZ, paid pentest before Wave 1–2 receipts
- `WITHDRAW_PAYOUT_VALIDATION=enforce` without a named Gate 1 after a real 7-day histogram

---

## First code after founder picks Wave 1

Do not start a runtime PR until the ranked list above is accepted. Suggested first slice remains **1b** (postback duplicate credit) or **4** (image-size calendar) — both reversible. **1c enforce** is not first.
