import 'reflect-metadata';
import { RATE_LIMIT_KEY } from 'src/auth/rate-limit.guard';
import {
  ACTIVATE_RATE_LIMIT,
  GototrackController,
} from './gototrack.controller';

/**
 * activate reaches the same paid InvolveService.createAffiliate mint as the
 * rate-limited /involve/create-affiliate, but previously carried only
 * FirebaseAuthGuard. This pins the guard wiring and the shared budget so a
 * regression that drops the rate limit (or reorders the guards) fails here
 * rather than in production.
 */
describe('GototrackController > activate route guards', () => {
  it('given the activate handler > declares a rate-limit budget', () => {
    const options = Reflect.getMetadata(
      RATE_LIMIT_KEY,
      GototrackController.prototype.activate,
    );
    expect(options).toEqual(ACTIVATE_RATE_LIMIT);
  });

  it('given the activate budget > matches the sibling mint route budget', () => {
    expect(ACTIVATE_RATE_LIMIT).toEqual({ windowMs: 60_000, max: 10 });
  });

  it('given the activate handler > keeps auth and adds the rate-limit guard', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      GototrackController.prototype.activate,
    );
    const names = (guards ?? []).map((g: { name: string }) => g.name);
    expect(names).toContain('FirebaseAuthGuard');
    expect(names).toContain('RateLimitGuard');
  });
});
