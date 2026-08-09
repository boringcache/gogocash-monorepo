import { NotFoundException, UnauthorizedException } from '@nestjs/common';

import { AdminSessionController } from './admin-session.controller';
import {
  ADMIN_NATIVE_SESSION_FLAG,
  isAdminNativeSessionEnabled,
} from './admin-native-session';
import { ADMIN_ACCESS_TTL } from './admin-session.service';

describe('isAdminNativeSessionEnabled', () => {
  it('enables only on the exact string "true"', () => {
    expect(
      isAdminNativeSessionEnabled({ [ADMIN_NATIVE_SESSION_FLAG]: 'true' }),
    ).toBe(true);
  });

  it('fails closed on anything else', () => {
    for (const value of [
      'TRUE',
      'True',
      '1',
      'yes',
      'on',
      '',
      ' true',
      'true ',
    ]) {
      expect(
        isAdminNativeSessionEnabled({ [ADMIN_NATIVE_SESSION_FLAG]: value }),
      ).toBe(false);
    }
    expect(isAdminNativeSessionEnabled({})).toBe(false);
  });
});

describe('AdminSessionController.nativeRefresh', () => {
  const original = process.env[ADMIN_NATIVE_SESSION_FLAG];

  afterEach(() => {
    if (original === undefined) delete process.env[ADMIN_NATIVE_SESSION_FLAG];
    else process.env[ADMIN_NATIVE_SESSION_FLAG] = original;
  });

  function makeController(refresh = jest.fn()) {
    const sessions = { refresh } as unknown as ConstructorParameters<
      typeof AdminSessionController
    >[0];
    return { controller: new AdminSessionController(sessions), refresh };
  }

  it('404s when disabled, without touching the session service', async () => {
    delete process.env[ADMIN_NATIVE_SESSION_FLAG];
    const { controller, refresh } = makeController();

    await expect(
      controller.nativeRefresh({ refreshToken: 'anything' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    // 404 not 403: a disabled route must not advertise that it exists.
    expect(refresh).not.toHaveBeenCalled();
  });

  it('stays disabled for near-miss flag values', async () => {
    process.env[ADMIN_NATIVE_SESSION_FLAG] = 'TRUE';
    const { controller, refresh } = makeController();

    await expect(
      controller.nativeRefresh({ refreshToken: 'anything' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('returns the rotated refresh token in the body when enabled', async () => {
    process.env[ADMIN_NATIVE_SESSION_FLAG] = 'true';
    const refresh = jest.fn().mockResolvedValue({
      accessToken: 'access-1',
      refreshToken: 'refresh-2',
      refreshTtlSeconds: 604800,
    });
    const { controller } = makeController(refresh);

    await expect(
      controller.nativeRefresh({ refreshToken: 'refresh-1' }),
    ).resolves.toEqual({
      token: 'access-1',
      refresh_token: 'refresh-2',
      expires_in: ADMIN_ACCESS_TTL,
      refresh_expires_in: 604800,
    });
    expect(refresh).toHaveBeenCalledWith('refresh-1');
  });

  it('reuses the shared refresh path, so rotation and revocation are identical', async () => {
    process.env[ADMIN_NATIVE_SESSION_FLAG] = 'true';
    const refresh = jest
      .fn()
      .mockRejectedValue(new UnauthorizedException('nope'));
    const { controller } = makeController(refresh);

    // A rejected credential surfaces exactly as it does on the cookie route:
    // the service decides, this endpoint does not soften it.
    await expect(
      controller.nativeRefresh({ refreshToken: 'spent' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('never sets a cookie — native clients own their own storage', async () => {
    process.env[ADMIN_NATIVE_SESSION_FLAG] = 'true';
    const refresh = jest.fn().mockResolvedValue({
      accessToken: 'a',
      refreshToken: 'b',
      refreshTtlSeconds: 1,
    });
    const { controller } = makeController(refresh);

    // The handler takes no Response object at all, so it structurally cannot
    // emit Set-Cookie. Asserted via arity to keep that a deliberate property.
    expect(controller.nativeRefresh.length).toBe(1);
    await controller.nativeRefresh({ refreshToken: 'x' });
  });
});
