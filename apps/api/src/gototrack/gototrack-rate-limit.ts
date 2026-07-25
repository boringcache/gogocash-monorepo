/**
 * Both `POST /gototrack/activate` (GototrackController) and
 * `POST /agent/v1/gototrack/activate-cashback` (GototrackAgentController)
 * delegate to the same `GototrackService.activate`, which reaches the same
 * paid `InvolveService.createAffiliate` mint that `/involve/create-affiliate`
 * throttles. The budget lives in one shared constant — imported by both
 * controllers — so the two routes to the same provider call can never drift
 * apart.
 */
export const ACTIVATE_RATE_LIMIT = {
  windowMs: 60_000,
  max: 10,
} as const;
