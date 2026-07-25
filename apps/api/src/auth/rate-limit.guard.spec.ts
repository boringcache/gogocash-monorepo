import 'reflect-metadata';
import { ExecutionContext, HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RATE_LIMIT_KEY, RateLimitGuard } from './rate-limit.guard';

/**
 * `RateLimitGuard` keys its per-IP bucket on `req.route.path` by default, so
 * two different Express routes always get independent budgets even when
 * `@RateLimit` on each points at the same options object (see
 * gototrack-rate-limit.ts). Finding 4 of the final branch review: the
 * "shared budget" comments on `ACTIVATE_RATE_LIMIT` were false until the
 * guard was taught to prefer an explicit `key` over the route path. This
 * suite pins both: the new shared-key behavior, and that omitting `key`
 * keeps every other `@RateLimit` caller's existing per-route behavior
 * unchanged.
 */
describe('RateLimitGuard', () => {
  const makeContext = (
    handler: (...args: unknown[]) => unknown,
    routePath: string,
    ip: string,
  ): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          ip,
          route: { path: routePath },
          headers: {},
        }),
      }),
      getHandler: () => handler,
      getClass: () => class {},
    }) as unknown as ExecutionContext;

  it('given no explicit key > buckets two different route paths independently (default/backward-compatible behavior)', () => {
    const guard = new RateLimitGuard(new Reflector());
    const handler = () => undefined;
    Reflect.defineMetadata(
      RATE_LIMIT_KEY,
      { windowMs: 60_000, max: 1 },
      handler,
    );

    // Same handler function object stands in for "same options, no key" —
    // what matters is that req.route.path differs between the two calls.
    expect(guard.canActivate(makeContext(handler, '/route-a', '1.2.3.4'))).toBe(
      true,
    );
    expect(guard.canActivate(makeContext(handler, '/route-b', '1.2.3.4'))).toBe(
      true,
    );
  });

  it('given an explicit key shared by two options objects > enforces one combined bucket across different route paths', () => {
    const guard = new RateLimitGuard(new Reflector());
    const sharedOptions = {
      windowMs: 60_000,
      max: 2,
      key: 'shared-bucket-under-test',
    };
    const handlerA = () => undefined;
    const handlerB = () => undefined;
    Reflect.defineMetadata(RATE_LIMIT_KEY, sharedOptions, handlerA);
    Reflect.defineMetadata(RATE_LIMIT_KEY, sharedOptions, handlerB);

    // Two hits split across the two distinct route paths still count
    // against the same bucket because both declare the same `key`.
    expect(
      guard.canActivate(makeContext(handlerA, '/route-a', '5.6.7.8')),
    ).toBe(true);
    expect(
      guard.canActivate(makeContext(handlerB, '/route-b', '5.6.7.8')),
    ).toBe(true);

    // Third hit, on either route, exceeds the combined max=2.
    expect(() =>
      guard.canActivate(makeContext(handlerA, '/route-a', '5.6.7.8')),
    ).toThrow(HttpException);
  });
});
