# Control System Cleanup Plan — GoGoCash Admin

Status: Phases 0-2 built. Phase 3 not started. Owner: TBD.

## Why

`docs/DESIGN_SYSTEM.md` already specifies a control ladder and a card surface.
Neither is enforced, so the codebase has drifted a long way from the document.
This is a conformance programme, not a redesign — the target is mostly what the
design system already says.

Measured on 2026-08-25 across `apps/admin/src` (tests excluded):

**Seven ways to build a button**

| Implementation               | Reach                    | Height                       |
| ---------------------------- | ------------------------ | ---------------------------- |
| raw `<button className=…>`   | 321 uses across 96 files | whatever padding gives       |
| `Button` (generic)           | 30 files                 | padding-based, ~44px / ~48px |
| `SecondaryButton`            | 13 files                 | 36px                         |
| `PrimaryButton`              | 7 files                  | 44px                         |
| `SupportButton`              | 3 files                  | 28px                         |
| `TextButton`                 | 1 file                   | 36px                         |
| raw `<a>` styled as a button | e.g. the quest header    | 38px                         |

**Six explicit control heights:** `h-11` ×133, `h-10` ×42, `h-8` ×28, `h-12` ×20,
`h-9` ×15, `h-7` ×14 — before counting padding-derived heights.

**Four fills for one job:** `bg-brand-500` ×112, `bg-brand-600` ×51,
`bg-blue-600` ×19, `bg-blue-700` ×16. `brand-500` is `#465fff`; `blue-600` sits
beside it, so the same action reads as two different colours.

**Twelve dark surfaces:** `bg-gray-800` ×247, `bg-gray-900` ×217,
`bg-white/[0.03]` ×113, `bg-gray-900/40` ×42, `bg-gray-800/50` ×28,
`bg-gray-700` ×28, `bg-white/[0.02]` ×23, plus `gray-950`, `800/40`,
`white/[0.04]`, `900/60`, `800/30`. Borders split three ways: `gray-700` ×290,
`gray-600` ×249, `gray-800` ×231.

The design system says a card is `dark:bg-white/[0.03]` with
`dark:border-gray-800`. The undocumented `bg-gray-800` outnumbers it 247 to 113.

## Decisions taken

Agreed with the founder on 2026-08-25:

1. The size rule covers **every control** — buttons, inputs, selects, search bars.
2. Small controls **step up on touch** rather than staying 28px, because the
   admin ships phone and tablet layouts and 28px is below a comfortable tap
   target.
3. Rollout is **gate first, then convert screen by screen**, not one sweep.
4. **Four** button colour roles.

## Target

### Sizes

Two sizes, expressed with heights the codebase already uses. Nothing new is
invented; the touch variant is one rung up the same ladder.

| Size | Below `lg`    | `lg` and up  |
| ---- | ------------- | ------------ |
| `L`  | `h-11` — 44px | `h-9` — 36px |
| `S`  | `h-9` — 36px  | `h-7` — 28px |

Written mobile-first as `h-11 lg:h-9` and `h-9 lg:h-7`. The breakpoint is `lg`
because `ADMIN_DESKTOP_NAV_MIN_PX` is 1024, which is exactly Tailwind's `lg`,
and DESIGN_SYSTEM.md requires JS and CSS to share that cutoff. There is no
pointer-based variant: this codebase has no pointer detection anywhere, so
"touch" has always meant "narrower than the nav cutoff", and a second
definition of touch would put two disagreeing answers in one codebase. Being a
CSS breakpoint rather than a hook also keeps these components server-renderable
with no hydration mismatch.

`L` is the default. `S` is for dense contexts — table row actions, filter bars,
pagination. Applies to buttons, text inputs, selects, and search fields alike,
so a control row lines up without per-site nudging.

An **icon-only** variant is square at the same heights (36×36, 28×28). This is
not a third size; it exists because a meaningful share of the 321 raw buttons
are icon affordances (copy-to-clipboard, close, sort) that have no text to pad.

### Colour roles

Four roles for interactive controls. Every other fill becomes a lint failure.

| Role      | Treatment                                                         |
| --------- | ----------------------------------------------------------------- |
| Primary   | `bg-brand-500`, hover `bg-brand-600`, white text                  |
| Secondary | white/`gray-900` fill, `border-gray-300` / `dark:border-gray-600` |
| Danger    | `bg-error-500`, hover `bg-error-600`, white text                  |
| Ghost     | brand text only, no fill, no border                               |

Banned on interactive elements: `bg-blue-*` (duplicates brand), `bg-brand-600`
as a resting fill (it is the hover state), and `bg-success-500` /
`bg-warning-500` as button fills. Success and warning ramps stay for badges and
status, which is what they are for.

### Surfaces

Three surfaces, matching what `DESIGN_SYSTEM.md` already prescribes.

| Surface                     | Treatment                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------- |
| Page                        | `bg-gray-50` / `dark:bg-gray-900`                                                               |
| Card                        | `bg-white` / `dark:bg-white/[0.03]`, `border-gray-200` / `dark:border-gray-800`, `rounded-2xl`  |
| Inset panel (inside a card) | `bg-gray-50` / `dark:bg-white/[0.02]`, `border-gray-200` / `dark:border-gray-800`, `rounded-xl` |

Banned on surfaces: `dark:bg-gray-700`, `dark:bg-gray-800`, `dark:bg-gray-950`,
every partial-opacity grey (`/30`, `/40`, `/50`, `/60`), and
`dark:border-gray-700`.

**Correction, made while building.** An earlier draft of this plan banned
`dark:border-gray-600` and gave controls `dark:border-gray-700`. That was
backwards. `border-gray-300` / `dark:border-gray-600` is what PrimaryButton,
SecondaryButton, SupportButton, SearchBar and SortByDropdown all already pair —
it is the established control border, not drift. `dark:border-gray-700` (297
hits) belongs to neither the documented card border nor the control border, and
is the one to remove. Controls and surfaces keep different border weights on
purpose; collapsing them would flatten a real distinction.

`dark:bg-gray-900` stays legal: it is both the page background and the fill of
every text input.

## Phases

### Phase 0 — Tokens

Write the ladder above into `DESIGN_SYSTEM.md` and into a single source the
components and the linter both read, so the rule and its enforcement cannot
drift apart.

### Phase 1 — One control family

Collapse the seven implementations into one primitive plus thin wrappers:
`Button` with `size: "L" | "S"` and `variant: "primary" | "secondary" |
"danger" | "ghost"`, alongside `TextInput`, `Select` and `SearchInput` sharing
the same size tokens.

**Additive, not aliased.** An earlier draft had the four legacy buttons
delegating to the new primitive. That would have changed the height of every
existing call site the moment it landed — a tree-wide visual change disguised as
a refactor, and the opposite of the screen-by-screen rollout that was chosen.
They are therefore left untouched, and `ControlButton` / `ControlIconButton` /
`ControlInput` / `ControlSelect` are opt-in. Nothing on any of the 68 screens
moves in Phases 0-2.

### Phase 2 — The gate

Add `scripts/check-control-system.mjs`, modelled on the existing
`scripts/check-dark-pairs.mjs`, which already enforces the light/dark pairing
rule and reports 471 files clean. It fails on:

- a control height outside the ladder (`h-8`, `h-10`, `h-12`, and their
  `min-`/`max-` forms), judged only on chunks that also carry horizontal
  padding — `h-8 w-8 animate-spin` is a spinner and `h-10 w-10 object-cover` is
  an avatar, and neither is a control
- a banned fill, judged only on chunks that declare a hover, focus or disabled
  state, so the rule lands on actions rather than on every status badge
- a banned surface background or border

**A fingerprint baseline, not a path allowlist.** `check-dark-pairs.mjs`
rejects path allowlists in its own header, for a good reason: "allowlisting a
file blinds this check to the next real bug in that file." That objection
applies here with equal force, so the baseline pins individual findings by
fingerprint — file + rule + token, and how many of each were known. A file with
a known `bg-blue-600` is still gated on every other rule, and a _second_
`bg-blue-600` appearing in it still fails. A finding that gets fixed while its
baseline entry remains is reported as stale, so the baseline shrinks with the
work instead of outliving it.

Seeded at **743 findings across 142 files** — 702 surfaces, 33 fills, 8
heights. The gate lands green without converting anything, and blocks new drift
from the first commit. Every conversion PR deletes entries, so the baseline is
the worklist, the progress bar, and the drift guard at once.

Wired into `lint` and `lint:ci` beside `lint:dark-pairs`. No pre-push edit is
needed: `.githooks/pre-push` reaches it indirectly through
`npm run lint:ci -w gogocash-admin`.

### Phase 3 — Convert, screen by screen

Roughly ten PRs. The shared group below is listed last but should run first;
the screen order is otherwise by how many eyes are on the screen:

1. Quest, Reward, Points
2. Withdraw, Transactions — money path, most scrutinised
3. Users, MyCashback, Membership
4. Brands, Commission, Policy, Tracking liveness
5. Markets, Market availability
6. Banner/CMS, Catalog
7. Dashboard, Executive, Activity
8. Admin users, Roles, Legal, remainder
   **Do this one FIRST, ahead of the screens above.** Shared chrome and shared
   components — the sidebar and header (market switcher, theme toggle, avatar,
   notification dropdown) plus `components/common/` (pagination bars, table
   skeletons, empty states, confirm dialogs) and the legacy button primitives.

It was added after the Transactions and Users conversions, where the only
off-system tokens left on a fully converted page turned out to be the furniture
around it: the chrome, then a pagination input. These belong to no screen, so an
ordering by screen misses them entirely, and they render on every page.

Group membership is by FUNCTION, not by directory. `AdminScopeChip` lives in
`components/admin/` but renders in the header on every page, so it belongs
here and not with the Admin Management screens. Sorting by path would have left
it behind.

It is **26 findings** against 485 for all the remaining screens combined, which
makes it the cheapest group and the most visible one. Converting it first also
shrinks every later screen PR, because a converted screen stops being polluted
by furniture it does not own.

### Phase 4 — Close it out

When the allowlist is empty, delete it and make the gate absolute.

## Verification per PR

- Control heights **measured in the browser**, not asserted on class names. A
  class assertion passes while the rendered control is still the wrong height;
  this repo has already been burned by a token check going green while a tap
  target was less than half its required size.
- `check-control-system` green, with strictly fewer allowlist entries than the
  previous PR.
- Existing suites plus `lint:ci`.
- Before/after screenshots at desktop and at 375px.

## Known blind spot: padding-derived heights

The gate judges heights **by class**, so it cannot see a height produced by
padding, and it does not look at hover variants either — `dark:hover:bg-gray-800`
slips past a rule matching `dark:bg-`.

Both were found in the shared pagination and fixed: `TablePagination` measured
34px from `px-3 py-1.5`, and `SUPPORT_BUTTON_CLASS` was a bare `h-7`, so 28px on
a phone as well as a desktop. The gate reported those files clean and was right
to; the rule simply cannot reach them.

The duplication that made this worse is now gone: `CouponTable` carried a
hand-rolled copy of the pagination strip, so the S-ladder fix had to be applied
twice. It uses the shared component as of the coupon refactor, and a test pins
the shared component's own accessibility markers so a third copy cannot appear
quietly. Every table in the admin now paginates through either
`TablePagination` or `AdminPaginationBar`.

The standing mitigation is the one used there: where a shared control's height
matters, assert the ladder in a unit test
(`paginationControlSize.test.tsx`) and measure it in a browser. Tightening the
gate to parse padding is not worth it — it would need a box model, and the
false-positive rate on non-controls would be far worse than the gap.

## Risks

- **Inputs shrink from 44px to 36px on every form** — but only from `lg` up,
  and only once a screen is converted in Phase 3. This is the most visible part
  of the change and it makes the desktop admin denser. Convert one screen first
  and look at it before committing to the rest.
- **`Button`'s `size="sm" | "md"` cannot be blind-renamed.** Both render around
  44px today, so each of the 30 files needs a judgement about whether the site
  wants `L` or `S`.
- **The 321 raw buttons are not uniform.** Icon buttons, pagination and copy
  affordances will not all fit a text-button shape; the square icon variant
  above exists to absorb them, and more one-offs may surface during conversion.
