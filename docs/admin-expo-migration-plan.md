# Admin panel → Expo migration plan

**Status:** approved by the founder 2026-08-09, with the tradeoffs below stated
and accepted. This document is the plan, not a commitment to any phase beyond
Phase 0.

## Decision and accepted tradeoffs

Moving `apps/admin` from Next.js to Expo. The recorded objections, accepted:

- Multi-month effort against 116,632 LOC.
- Every data grid, chart, and calendar is replaced, not ported.
- Delivers an iOS/Android admin surface with no requested use case.
- The Next.js BFF disappears; admin auth must be rebuilt before any UI moves.

## Measured scope (2026-08-09)

| Metric | Count |
| ------ | ----- |
| Files (`.ts` / `.tsx`) | 707 |
| Lines | 116,632 |
| App Router pages | 76 |
| Server route handlers | 3 |
| Files importing `next/*` | 149 |
| `"use client"` directives | 179 |
| `next-auth` files | 21 |
| Direct `document.` / `window.` / `localStorage` | 46 / 36 / 14 |
| MUI (incl. X Data Grid) | 12 |
| ApexCharts / Recharts | 9 |
| FullCalendar | 1 |

## The auth problem, and why it is smaller than it looked

Expo has no server runtime. Admin today depends on two server-side pieces:

- `apps/admin/src/app/api/backend/[...path]/route.ts` — the BFF, which holds the
  Nest admin JWT server-side and attaches it per request. It exists so that
  token never reaches browser JS (#43).
- `apps/admin/src/proxy.ts` — edge middleware doing session checks and RBAC
  before a route renders.

Neither has an Expo equivalent. The naive migration hands a
`JWT_ADMIN_SECRET`-signed token to client JavaScript on an internal panel that
approves withdrawals. That is not acceptable and is not what this plan does.

**The API already ships the replacement.** `apps/api/src/admin/session/`
contains:

- `ADMIN_REFRESH_COOKIE` (`admin_refresh_token`) — `httpOnly`, `secure`,
  `sameSite: 'strict'`, path-scoped to `/admin/session`
- `AdminSessionService` — 15-minute access TTL, `refresh()`
- `admin-session.controller.ts`
- `admin-session-origin.ts` — origin validation (CSRF defence)

An httpOnly refresh cookie plus a short-lived in-memory access token gives the
same "JWT never persisted in JS" property the BFF provides, without needing a
web server in front. Admin simply does not use it yet — it uses NextAuth plus
the BFF with a Bearer header.

## Phasing

Each phase must stand on its own. The project can be abandoned at any phase
boundary without stranding work.

### Phase 0 — Auth cutover, **on Next.js** (do this first, regardless)

Move admin from NextAuth + BFF to the existing `admin/session` cookie flow while
still on Next.js.

- Independently valuable: removes a bespoke auth layer and 21 `next-auth` files.
- Fully reversible; no UI touched.
- De-risks the entire migration by proving the auth model in production before
  any framework change.
- **If Phase 0 fails or proves unstable, stop here.** The rest is not viable
  without it.

Exit criteria: admin signs in, refreshes, and signs out against
`/admin/session`; no admin JWT in `localStorage` or JS-reachable storage; the
BFF is no longer load-bearing for auth; RBAC enforced API-side (it already is —
`AuthAdminGuard` + `RolesGuard`), with client-side guards purely cosmetic.

### Phase 1 — Component replacement inventory

Decide replacements before writing any Expo code. DOM-only today:

| Current | Files | Replacement decision |
| ------- | ----- | -------------------- |
| MUI X Data Grid | 2 | **Unresolved.** No RN equivalent at parity. Highest risk item in this plan. |
| MUI Material | 11 | RN component library or bespoke |
| ApexCharts / Recharts | 9 | `victory-native` / `react-native-svg` |
| FullCalendar | 1 | bespoke or RN calendar lib |

Do not start Phase 2 until the Data Grid decision is written down and
prototyped against the largest real admin table.

### Phase 2 — Routing and shell

76 App Router pages → Expo Router. Middleware RBAC becomes client-side route
guards; the API remains the enforcement point.

### Phase 3 — Strangler migration

Migrate route-by-route behind a reverse proxy, keeping both apps live. Never a
big-bang cutover. Order by risk: read-only screens first, money-path screens
(withdrawals, offers) last.

## Risks

1. **MUI X Data Grid has no RN equivalent at parity.** Sorting, filtering,
   pagination, and virtualisation over admin-scale rows are load-bearing. This
   can invalidate the whole migration; resolve it in Phase 1, not Phase 3.
2. **96 files touch `document`/`window` directly** and will not run on RN
   primitives.
3. **Money-path screens** (withdraw approval, offer publishing) must not migrate
   until the replacement has been exercised against real data.
4. **No parallel-run safety net** unless Phase 3 keeps both apps addressable.

## Kill criteria

Stop and reassess if any hold:

- Phase 0 cannot deliver a session model without a JS-reachable admin token.
- No Data Grid replacement reaches parity on the largest real admin table.
- Phase 3 cannot keep both apps live simultaneously.

## Cheaper alternatives, recorded

Rejected in favour of Option A, retained so the reasoning is not lost:

- **Shared types only** — extend `packages/contracts`. Days, not months.
- **PWA shell** over the existing responsive admin — roughly a day.
- **Stay on Next.js** — currently 16.2.12 / React 19.2.8, both current.

## Related

`knowledge/delivery/environments.md`, `docs/TECH_STACK.md`
