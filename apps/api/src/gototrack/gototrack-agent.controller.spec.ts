import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { FirebaseAuthGuard } from 'src/auth/firebase-auth.guard';
import { RATE_LIMIT_KEY, RateLimitGuard } from 'src/auth/rate-limit.guard';
import { GototrackAgentController } from './gototrack-agent.controller';
import { ACTIVATE_RATE_LIMIT } from './gototrack-rate-limit';

/**
 * activate-cashback delegates to the same GototrackService.activate that
 * GototrackController.activate protects with a rate limit — both front the
 * same paid InvolveService.createAffiliate mint. This route previously
 * carried only FirebaseAuthGuard, so it was a second, unthrottled path to
 * the same provider call. Pin the guard wiring and the shared budget (and
 * its exact order — auth before rate limit, so unauthenticated requests
 * never consume the shared per-IP budget) so a regression fails here rather
 * than in production.
 */
/**
 * #972 defect 1 — `GET /agent/v1/gototrack/merchants/search` declared
 * `@UseGuards(RateLimitGuard)` only, so it published the merchant catalogue AND
 * its cashback rates to the open internet, and handed anonymous callers a
 * repeated full-collection read against Mongo (Atlas M0 = 512 MB): each call
 * full-reads `gogosense_merchants` and filters in memory.
 *
 * The sibling `GET /gototrack/merchants/search` on GototrackController was
 * already behind FirebaseAuthGuard, so the agent route was an unauthenticated
 * duplicate of an authenticated one — an accident rather than a documented
 * decision. Nothing pinned it either: this spec previously covered
 * activate-cashback only.
 */
describe('GototrackAgentController > merchants/search route guards', () => {
  it('given the agent merchants search handler > authenticates before enforcing the rate limit, in that exact order', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      GototrackAgentController.prototype.searchMerchants,
    );
    expect(guards).toEqual([FirebaseAuthGuard, RateLimitGuard]);
  });

  it('given the agent merchants search handler > keeps its own read budget', () => {
    const options = Reflect.getMetadata(
      RATE_LIMIT_KEY,
      GototrackAgentController.prototype.searchMerchants,
    );
    expect(options).toEqual({ windowMs: 60_000, max: 60 });
  });
});

describe('GototrackAgentController > activate-cashback route guards', () => {
  it('given the activate-cashback handler > declares the shared rate-limit budget', () => {
    const options = Reflect.getMetadata(
      RATE_LIMIT_KEY,
      GototrackAgentController.prototype.activateCashback,
    );
    expect(options).toEqual(ACTIVATE_RATE_LIMIT);
  });

  it('given the activate-cashback handler > authenticates before enforcing the rate limit, in that exact order', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      GototrackAgentController.prototype.activateCashback,
    );
    expect(guards).toEqual([FirebaseAuthGuard, RateLimitGuard]);
  });
});
