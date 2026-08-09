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

  function makeController(refresh = jest.fn(), login = jest.fn()) {
    const sessions = { refresh } as unknown as ConstructorParameters<
      typeof AdminSessionController
    >[0];
    const userAdmins = { login } as unknown as ConstructorParameters<
      typeof AdminSessionController
    >[1];
    return {
      controller: new AdminSessionController(sessions, userAdmins),
      refresh,
      login,
    };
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

describe('AdminSessionController.nativeLogin', () => {
  const original = process.env[ADMIN_NATIVE_SESSION_FLAG];

  afterEach(() => {
    if (original === undefined) delete process.env[ADMIN_NATIVE_SESSION_FLAG];
    else process.env[ADMIN_NATIVE_SESSION_FLAG] = original;
  });

  const adminRow = {
    _id: 'admin-1',
    email: 'ops@gogocash.co',
    username: 'ops',
    role: 'support',
    session_version: 3,
  };

  function makeLoginController(issueTokens = jest.fn()) {
    const login = jest.fn().mockResolvedValue({
      ...adminRow,
      // UserAdminService.login returns a 7d/30d bearer in its body. The native
      // route must NOT hand this to the client.
      token: 'seven-day-token',
    });
    const sessions = { issueTokens } as unknown as ConstructorParameters<
      typeof AdminSessionController
    >[0];
    const userAdmins = { login } as unknown as ConstructorParameters<
      typeof AdminSessionController
    >[1];
    return {
      controller: new AdminSessionController(sessions, userAdmins),
      login,
      issueTokens,
    };
  }

  it('404s when disabled, without validating credentials', async () => {
    delete process.env[ADMIN_NATIVE_SESSION_FLAG];
    const { controller, login } = makeLoginController();

    await expect(
      controller.nativeLogin({ email: 'ops@gogocash.co', password: 'pw' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(login).not.toHaveBeenCalled();
  });

  it('returns the 15-minute access token, never login()’s 7-day one', async () => {
    process.env[ADMIN_NATIVE_SESSION_FLAG] = 'true';
    const issueTokens = jest.fn().mockReturnValue({
      accessToken: 'fifteen-minute-token',
      refreshToken: 'refresh-1',
      refreshTtlSeconds: 604800,
    });
    const { controller } = makeLoginController(issueTokens);

    const result = await controller.nativeLogin({
      email: 'ops@gogocash.co',
      password: 'pw',
    });

    expect(result.token).toBe('fifteen-minute-token');
    expect(result.token).not.toBe('seven-day-token');
    expect(result.expires_in).toBe(ADMIN_ACCESS_TTL);
    expect(ADMIN_ACCESS_TTL).toBe(15 * 60);
  });

  it('returns the refresh token in the body for secure storage', async () => {
    process.env[ADMIN_NATIVE_SESSION_FLAG] = 'true';
    const { controller } = makeLoginController(
      jest.fn().mockReturnValue({
        accessToken: 'a',
        refreshToken: 'refresh-1',
        refreshTtlSeconds: 604800,
      }),
    );

    const result = await controller.nativeLogin({
      email: 'ops@gogocash.co',
      password: 'pw',
    });
    expect(result.refresh_token).toBe('refresh-1');
    expect(result.refresh_expires_in).toBe(604800);
  });

  it('never mints a 30-day refresh window on native', async () => {
    process.env[ADMIN_NATIVE_SESSION_FLAG] = 'true';
    const issueTokens = jest.fn().mockReturnValue({
      accessToken: 'a',
      refreshToken: 'b',
      refreshTtlSeconds: 604800,
    });
    const { controller } = makeLoginController(issueTokens);

    await controller.nativeLogin({
      email: 'ops@gogocash.co',
      password: 'pw',
    });

    // A phone is lost far more often than a desk browser: rememberMe is absent
    // from AdminNativeLoginDto, so this must always be false.
    expect(issueTokens).toHaveBeenCalledWith(
      expect.objectContaining({ _id: 'admin-1' }),
      { rememberMe: false },
    );
  });

  it('returns only identity fields, not the whole admin row', async () => {
    process.env[ADMIN_NATIVE_SESSION_FLAG] = 'true';
    const { controller } = makeLoginController(
      jest.fn().mockReturnValue({
        accessToken: 'a',
        refreshToken: 'b',
        refreshTtlSeconds: 1,
      }),
    );

    const result = await controller.nativeLogin({
      email: 'ops@gogocash.co',
      password: 'pw',
    });
    expect(result.admin).toEqual({
      _id: 'admin-1',
      email: 'ops@gogocash.co',
      username: 'ops',
      role: 'support',
    });
    expect(result.admin).not.toHaveProperty('session_version');
    expect(result.admin).not.toHaveProperty('password');
  });

  it('never sets a cookie — no @Res(), so Set-Cookie is impossible', () => {
    // Arity is the assertion: a handler that takes no Response object cannot
    // emit Set-Cookie, so RN's ambient cookie jar has nothing to capture.
    const { controller } = makeLoginController();
    expect(controller.nativeLogin.length).toBe(1);
  });

  it('propagates a credential rejection unchanged', async () => {
    process.env[ADMIN_NATIVE_SESSION_FLAG] = 'true';
    const sessions = {} as unknown as ConstructorParameters<
      typeof AdminSessionController
    >[0];
    const userAdmins = {
      login: jest.fn().mockRejectedValue(new UnauthorizedException('bad')),
    } as unknown as ConstructorParameters<typeof AdminSessionController>[1];
    const controller = new AdminSessionController(sessions, userAdmins);

    await expect(
      controller.nativeLogin({ email: 'ops@gogocash.co', password: 'wrong' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
