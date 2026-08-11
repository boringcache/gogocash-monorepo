# Admin design system — phase progress

Execution state for the plan approved on 2026-08-11
(`~/.claude/plans/role-design-context-stateful-sloth.md`).

**Build/verify commands** (this repo has no root `build`/`check` script; per
workspace):

```bash
npm run typecheck -w @gogocash/admin-native
npm test -w @gogocash/admin-native
npm run test:coverage -w @gogocash/admin-native   # 60% floors on src/**/*.ts
```

CI is **Depot** (`.depot/workflows/`), not GitHub Actions. `.github/workflows/`
is deliberately empty. The pre-deploy-verify check-run reports `failure` while
still running, so merge decisions read `depot ci logs <job>` rather than trusting
the status rollup.

## Statuses

`[ ] Pending` · `[/] In Progress` · `[PR Pending]` · `[PR Merged]` · `[x] Completed`

| Phase | Scope | Branch | PR | CI | Status |
|---|---|---|---|---|---|
| A | Token foundation — palette, contrast, tokens, typography, breakpoints, elevation, numeric, gate test | `feat/admin-native-design-system` | [#1677](https://github.com/mygogocash/gogocash-monorepo/pull/1677) | CLEAN 17/17 | `[x] Completed` |
| B1 | Provider slice — ThemeProvider, useThemedStyles, preference store, ThemedStack, stub extensions | same | [#1677](https://github.com/mygogocash/gogocash-monorepo/pull/1677) | CLEAN 17/17 | `[x] Completed` |
| B2 | `surfaces.ts` composite recipes | same | [#1677](https://github.com/mygogocash/gogocash-monorepo/pull/1677) | CLEAN 17/17 | `[x] Completed` |
| C1 | Shared primitives — BarChart, MoneyPathListScreen, ConfirmWriteSheet, WebFallbackScreen | same | [#1677](https://github.com/mygogocash/gogocash-monorepo/pull/1677) | CLEAN 17/17 | `[x] Completed` |
| C2 | Read-only band — 14 files | same | [#1677](https://github.com/mygogocash/gogocash-monorepo/pull/1677) | CLEAN 17/17 | `[x] Completed` |
| C3 | Catalog band — 13 files | merged into `feat/admin-native-design-system` | [#1678](https://github.com/mygogocash/gogocash-monorepo/pull/1678) | n/a (feature-branch base) | `[x] Completed` — merged via #1677; verified locally: tsc clean, 572 tests, gate 25/25 |
| C4 | Money-path write screens — 5 files | `feat/admin-native-money-path-styles` | [#1679](https://github.com/mygogocash/gogocash-monorepo/pull/1679) | rebased onto `main`, CLEAN | `[PR Pending]` — **AWAITING FOUNDER MERGE. Verified, deliberately not merged.** |
| C5 | Flip `DARK_MODE_ENABLED`, theme picker, ratchet → 0 | — | — | — | `[ ] Pending` — blocked on C3+C4 |
| D | Read-only analytics backfill (API) | — | — | — | `[ ] Pending` |
| E | Region + settlement (schema) | — | — | — | `[ ] Pending` — security review |
| F | Money-path batch | — | — | — | **Not built, by decision** |
| G | Lending domain | — | — | — | `[ ] Pending` — new financial product |

## Migration ratchet

`UNMIGRATED` in `apps/admin-native/src/__tests__/theme-contract.test.ts` is the
progress bar. Seeded at the measured **36**; the count may only fall.

| Checkpoint | Remaining |
|---|---|
| Seed | 36 |
| After C1 | 32 |
| After C2 | 18 |
| After C3 | 5 |
| After C4 (#1679, unmerged) | **0** |

Ratchet reaches 0 when #1679 merges, which unblocks C5. C5 is deliberately not
queued: flipping `DARK_MODE_ENABLED` is the first time any screen renders dark,
and no test can tell you whether it looks right. That wants eyes on a device.

#1679 was verified against `main` rather than taken on the subagent's word —
`parallelRunApprovals.ts`, `screenRegistry.ts`, `darkModeFlag.ts` and
`useConfirmedMutation.ts` are all byte-identical to `main`.

`feat/admin-native-design-system` is fully merged into `main` and nothing depends
on it now. Safe to delete; left in place rather than removed unasked.

## Phases that do NOT auto-merge

The directive says auto-merge on green. Two exceptions, stated rather than
assumed:

1. **C4 and anything touching `parallelRunApprovals.ts`.** That file is a
   committed artifact precisely so granting a money-path approval is a pull
   request with a diff, a reviewer and a date. Auto-merging it would defeat the
   control it exists to be. PR opens; a human merges.
2. **Phases E and G.** A schema migration on withdrawals and a net-new lending
   ledger both trigger security review under the repo mandate.

Everything else — tokens, components, read-only and catalog restyles, tests —
auto-merges once Depot is green.

## Notes

- **This worktree is shared.** Another session committed #1672 into it and moved
  HEAD off the feature branch mid-edit. Parallel subagents therefore run with
  `isolation: "worktree"`, never in the shared tree.
- **The base moves under long-running work.** #1674 and #1676 landed during
  Phase C; a rebase and full re-verify is required before every push, because a
  PR is checked out as `refs/pull/N/merge` and inherits base defects.
- `min-release-age=7` means CI can go red ~7 days after a dependency publishes,
  on a commit that changed nothing. A red with no culprit commit is that.

## Merged to main

| Commit | Contents |
|---|---|
| `0131b10a` (#1677) | Phases A, B1, B2, C1, C2 + C3 (catalog band, via #1678). Verified on `main`: tsc clean, 53 files / 572 tests, ratchet at 5. |

`feat/admin-native-design-system` is deliberately NOT deleted: C4 is in flight
against it. Once C4 lands, rebase onto `main` and open a fresh PR rather than
re-merging a squashed branch.
