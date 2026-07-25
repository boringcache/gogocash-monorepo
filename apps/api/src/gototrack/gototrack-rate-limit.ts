/**
 * Both `POST /gototrack/activate` (GototrackController) and
 * `POST /agent/v1/gototrack/activate-cashback` (GototrackAgentController)
 * delegate to the same `GototrackService.activate`, which reaches the same
 * paid `InvolveService.createAffiliate` mint that `/involve/create-affiliate`
 * throttles.
 *
 * `RateLimitGuard` normally keys its per-IP bucket on `req.route.path`, and
 * these two controllers sit at different Express paths — so without the
 * explicit `key` below, importing the same constant object would NOT be
 * enough to make the budget actually shared; each route would still get its
 * own independent 10/min bucket (20/min combined to the provider). Setting
 * `key` here pins both routes to one bucket, so the 10/min ceiling this
 * constant documents is the real combined ceiling, not just a per-route one.
 */
export const ACTIVATE_RATE_LIMIT = {
  windowMs: 60_000,
  max: 10,
  key: 'gototrack:activate-mint',
} as const;
