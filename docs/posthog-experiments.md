# PostHog Phase 4 — UI-Only Flags & First Experiment (PH-4.2)

Design record only. **No experiment is launched against the PostHog API by
this doc or by any code in this PR.** `packages/analytics-schema/posthog/`
(the Phase 3 manifest system) has no `experiment` entity in
`types.ts`/`validate.ts`/`translate.ts`/`apply.ts` today — adding one is a
real schema change (new manifest section, diff/apply support, tests), not a
"drop a draft in" edit, so it is intentionally left out of this PR's scope
per the plan's own guidance ("unless easy to add ... as draft"). This
document is the reviewed source of truth until that infrastructure exists.

## `getUiFlag` — the only sanctioned flag entry point

`apps/app/src/analytics/uiFlags.ts` exports:

```ts
function getUiFlag<T extends string | boolean>(key: string, safeDefault: T): T
```

- Wraps `posthogAnalytics.getFeatureFlag` (web → posthog-js, native →
  posthog-react-native) when the SDK is live.
- Returns `safeDefault` whenever: the SDK isn't live/configured, the flag is
  unset, the returned value's type doesn't match `safeDefault`'s type, or the
  underlying call throws. Analytics must never take the app down or return a
  value the caller didn't ask the shape of.
- **Hard rule:** never import `getUiFlag`/`uiFlags` from a money-path module
  (`ledger`, `fee`, `withdraw`, `point`, `involve`, `payout`,
  `reward-calculation` in `apps/api`, or the equivalent money screens in
  `apps/app`). Enforced by
  `apps/app/src/__tests__/analytics-flag-money-path-ban.test.ts`, which greps
  those directories for any PostHog/flag import or call. A flag may change
  copy, ordering, or which onboarding card renders first — it must never
  change what a customer is paid, charged, or owed.

## Initial flag candidates (UI-only, non-money)

| Flag key | Surface | Purpose | Safe default |
| --- | --- | --- | --- |
| `gototrack-education-v1` | GoGoTrack onboarding (`/gototrack/onboarding`) | A/B the activation education copy/flow (see experiment below) | `"control"` |
| `home-search-popular-order-v1` | `HomeSearchPopularPopover` | Reorder popular-search suggestions | `"control"` |
| `quest-history-empty-state-v1` | Quest history empty state | Alternate empty-state copy/CTA to nudge quest starts | `false` |
| `discover-brand-rail-density-v1` | Discover / Brand rail | Number of brand tiles shown above the fold | `"control"` |

All four are UI-only: they never touch fee calculation, withdrawal limits,
reward amounts, or conversion status. None are wired into PostHog yet — this
table is the reviewed candidate list for whoever creates the flags in the
PostHog UI.

## Experiment design record: `gototrack-education-v1`

**Status: design only — not created in PostHog.**

| Field | Value |
| --- | --- |
| Flag key | `gototrack-education-v1` |
| Surface | GoGoTrack onboarding flow (`apps/app/src/gototrack/`, routes `gototrackOnboarding`/`gototrackPermissions`) |
| Hypothesis | A clearer education step before requesting background-tracking permission increases completed activation (`gototrack_activation_completed`) without increasing permission-request abandonment. |
| Variants | `control` (current copy) vs. `test` (expanded "why we need this" education card before the permission prompt) |
| Baseline | Current weekly `gototrack_activation_completed` unique-user count from the `gogotrack_activation_weekly` insight (Phase 3 manifest) — pull the trailing 4-week average as the pre-experiment baseline before launch. |
| Sample size target | Powered to detect a **+5 percentage point** absolute lift in activation-completion rate at 80% power / 95% confidence, computed from the baseline conversion rate once pulled (do not hardcode a user count until the baseline query runs — recompute at launch time). |
| Primary metric | **Server-confirmed activation** — `gototrack_activation_completed` (the server-verified completion event, not a client-only "permission granted" signal) — matches `verified_cashback_earner`-style discipline in the Phase 3 manifest (client intent ≠ server truth). |
| Guardrail metrics | (1) GoGoTrack permission-request abandonment rate must not regress by more than 2pp; (2) `$exception` volume on onboarding screens must not increase; (3) no change to `affiliate_link_opened` weekly volume (activation education must not cannibalize the existing funnel). |
| Exclusions | Users who already completed GoGoTrack onboarding before the experiment start; internal/test accounts (`filterTestAccounts`). |
| Rollback | Flip `gototrack-education-v1` back to `control` for 100% of traffic — no schema, deploy, or migration involved since this is a pure client-side copy/flow branch behind `getUiFlag`. |

### Launch checklist (when actually created — out of scope for this PR)

1. [ ] Create the feature flag in PostHog (`gototrack-education-v1`, 2
       variants: `control` / `test`, 50/50 split).
2. [ ] Pull the trailing-4-week baseline from `gogotrack_activation_weekly`
       and compute the real sample-size target before launch.
3. [ ] Wire `getUiFlag("gototrack-education-v1", "control")` into the
       onboarding screen render branch.
4. [ ] Confirm `gototrack_activation_completed` still fires identically for
       both variants (same server-side event, different client path).
5. [ ] Launch in PostHog Experiments, monitor guardrails daily for the first
       week.
6. [ ] Ship the winning variant as the new `control` default and retire the
       flag once decided.

## Test receipt

`apps/app/src/__tests__/analytics-flag-money-path-ban.test.ts` — proves the
money-path ban is live and would actually catch a violation (includes a
synthetic-source sanity check, not just an absence-of-matches assertion).
