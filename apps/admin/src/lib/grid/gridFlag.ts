/**
 * Opt-in switch for the headless grid replacing MUI X Data Grid (Phase 1 of the
 * Expo migration).
 *
 * Behind a flag because the first screen it touches is the withdraw detail
 * grid, where the displayed figures decide a payout. The adapter carries
 * cell-by-cell equivalence tests against lib/conversionFormat, but no unit test
 * proves parity at production row counts — so this ships dark and is enabled
 * per environment for comparison.
 *
 * `NEXT_PUBLIC_*` is correct: a rendering switch, not a secret.
 */

export type AdminGridEnv = Record<string, string | undefined>;

/** Only the exact string "1" enables it — fail closed on typos and "true". */
export function isAdminGridV2Enabled(env: AdminGridEnv = process.env): boolean {
  return env.NEXT_PUBLIC_ADMIN_GRID_V2 === "1";
}
