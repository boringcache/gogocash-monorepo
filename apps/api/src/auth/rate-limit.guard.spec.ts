import { ExecutionContext, HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { RateLimitGuard, RateLimitOptions } from './rate-limit.guard';

// prod-readiness F10: an attacker who bypasses Cloudflare and hits the origin
// directly can forge CF-Connecting-IP per request to rotate the rate-limit
// bucket. The guard must only trust client-IP headers when the request carries
// the Cloudflare-edge shared secret; otherwise all such traffic is pinned to a
// single bucket so it cannot be spread out.
describe('RateLimitGuard edge-trust bucketing', () => {
  const ORIGINAL_SECRET = process.env.CF_EDGE_SECRET;
  const ORIGINAL_ENV = process.env.NODE_ENV;

  afterEach(() => {
    if (ORIGINAL_SECRET === undefined) delete process.env.CF_EDGE_SECRET;
    else process.env.CF_EDGE_SECRET = ORIGINAL_SECRET;
    process.env.NODE_ENV = ORIGINAL_ENV;
    jest.restoreAllMocks();
  });

  const makeGuard = (opts: RateLimitOptions) => {
    const reflector = {
      get: jest.fn().mockReturnValue(opts),
    } as unknown as Reflector;
    return new RateLimitGuard(reflector);
  };

  const ctxWithHeaders = (headers: Record<string, string>): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          route: { path: '/admin/login' },
          socket: { remoteAddress: '10.0.0.1' }, // our edge, constant
          headers,
        }),
      }),
      getHandler: () => function adminLogin() {},
    }) as unknown as ExecutionContext;

  it('secret unset > preserves header-derived bucketing (backward compatible)', () => {
    delete process.env.CF_EDGE_SECRET;
    process.env.NODE_ENV = 'test';
    const guard = makeGuard({ windowMs: 60_000, max: 1 });

    expect(
      guard.canActivate(ctxWithHeaders({ 'cf-connecting-ip': '1.1.1.1' })),
    ).toBe(true);
    // Different header IP => different bucket => still allowed at max 1.
    expect(
      guard.canActivate(ctxWithHeaders({ 'cf-connecting-ip': '2.2.2.2' })),
    ).toBe(true);
  });

  it('secret set + valid edge header > buckets per real client IP', () => {
    process.env.CF_EDGE_SECRET = 'edge-secret';
    const guard = makeGuard({ windowMs: 60_000, max: 1 });
    const trusted = (ip: string) =>
      ctxWithHeaders({ 'x-edge-auth': 'edge-secret', 'cf-connecting-ip': ip });

    expect(guard.canActivate(trusted('1.1.1.1'))).toBe(true);
    expect(guard.canActivate(trusted('2.2.2.2'))).toBe(true); // distinct real client
    // Same real client a second time trips the max-1 limit.
    expect(() => guard.canActivate(trusted('1.1.1.1'))).toThrow(HttpException);
  });

  it('secret set + forged/absent edge header > all bypass traffic shares one bucket', () => {
    process.env.CF_EDGE_SECRET = 'edge-secret';
    const guard = makeGuard({ windowMs: 60_000, max: 1 });
    // Attacker rotates the forged CF-Connecting-IP but has no valid edge secret.
    const forged = (ip: string) => ctxWithHeaders({ 'cf-connecting-ip': ip });

    expect(guard.canActivate(forged('1.1.1.1'))).toBe(true);
    // Rotating the forged IP does NOT escape the shared "edge-unverified" bucket.
    expect(() => guard.canActivate(forged('9.9.9.9'))).toThrow(HttpException);
  });

  it('secret set + wrong edge secret > treated as unverified (single bucket)', () => {
    process.env.CF_EDGE_SECRET = 'edge-secret';
    const guard = makeGuard({ windowMs: 60_000, max: 1 });
    const wrong = (ip: string) =>
      ctxWithHeaders({ 'x-edge-auth': 'nope', 'cf-connecting-ip': ip });

    expect(wrong('1.1.1.1') && guard.canActivate(wrong('1.1.1.1'))).toBe(true);
    expect(() => guard.canActivate(wrong('2.2.2.2'))).toThrow(HttpException);
  });
});
