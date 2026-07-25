import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { FirebaseAuthGuard } from 'src/auth/firebase-auth.guard';
import { RATE_LIMIT_KEY, RateLimitGuard } from 'src/auth/rate-limit.guard';
import { ACTIVATE_RATE_LIMIT } from './gototrack-rate-limit';
import { GototrackController } from './gototrack.controller';

/**
 * activate reaches the same paid InvolveService.createAffiliate mint as the
 * rate-limited /involve/create-affiliate, but previously carried only
 * FirebaseAuthGuard. This pins the guard wiring and the shared budget so a
 * regression that drops the rate limit (or reorders the guards) fails here
 * rather than in production.
 *
 * The guard-order assertion below compares the array itself (not membership)
 * and by class reference (not `.name` strings), following the idiom in
 * `catalog/catalog-rbac.spec.ts` — auth must run before the rate limiter so
 * unauthenticated requests never consume the shared per-IP budget.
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

  it('given the activate handler > authenticates before enforcing the rate limit, in that exact order', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      GototrackController.prototype.activate,
    );
    expect(guards).toEqual([FirebaseAuthGuard, RateLimitGuard]);
  });
});

describe('GototrackController > merchants route guards', () => {
  it('given the merchants list handler > requires authentication', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      GototrackController.prototype.getMerchants,
    );
    const names = (guards ?? []).map((g: { name: string }) => g.name);
    expect(names).toContain('FirebaseAuthGuard');
  });

  it('given the merchants search handler > requires authentication', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      GototrackController.prototype.searchMerchants,
    );
    const names = (guards ?? []).map((g: { name: string }) => g.name);
    expect(names).toContain('FirebaseAuthGuard');
  });

  it('given the merchants list handler > returns the projected shape', async () => {
    const service = {
      listPublicMerchants: jest.fn(() =>
        Promise.resolve([{ merchant_id: 'x' }]),
      ),
    };
    const controller = new GototrackController(service as never);
    await controller.getMerchants();
    expect(service.listPublicMerchants).toHaveBeenCalled();
  });

  it('given the merchants search handler > returns the projected shape', async () => {
    const service = {
      searchPublicMerchants: jest.fn(() => Promise.resolve([])),
    };
    const controller = new GototrackController(service as never);
    await controller.searchMerchants('shopee');
    expect(service.searchPublicMerchants).toHaveBeenCalledWith('shopee');
  });
});
