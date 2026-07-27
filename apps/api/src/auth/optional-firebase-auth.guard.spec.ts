import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { FirebaseAuthGuard } from './firebase-auth.guard';
import { OptionalFirebaseAuthGuard } from './optional-firebase-auth.guard';

describe('OptionalFirebaseAuthGuard', () => {
  const contextFor = (authorization?: string) => {
    const request: Record<string, unknown> = {
      headers: authorization ? { authorization } : {},
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as ExecutionContext;
    return { context, request };
  };

  it('given no Authorization header > then allows the request through without a user', async () => {
    const firebaseAuthGuard = {
      canActivate: jest.fn(),
    } as unknown as FirebaseAuthGuard;
    const guard = new OptionalFirebaseAuthGuard(firebaseAuthGuard);
    const { context, request } = contextFor();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(firebaseAuthGuard.canActivate).not.toHaveBeenCalled();
    expect(request.user).toBeUndefined();
  });

  it('given a non-Bearer Authorization scheme > then allows through without verifying', async () => {
    const firebaseAuthGuard = {
      canActivate: jest.fn(),
    } as unknown as FirebaseAuthGuard;
    const guard = new OptionalFirebaseAuthGuard(firebaseAuthGuard);
    const { context } = contextFor('Basic abc');

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(firebaseAuthGuard.canActivate).not.toHaveBeenCalled();
  });

  it('given a valid Bearer token > then attaches the user via FirebaseAuthGuard', async () => {
    const firebaseAuthGuard = {
      canActivate: jest.fn(async (ctx: ExecutionContext) => {
        const req = ctx.switchToHttp().getRequest();
        req.user = { sub: 'user-1', userId: 'user-1' };
        return true;
      }),
    } as unknown as FirebaseAuthGuard;
    const guard = new OptionalFirebaseAuthGuard(firebaseAuthGuard);
    const { context, request } = contextFor('Bearer good-token');

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(firebaseAuthGuard.canActivate).toHaveBeenCalledWith(context);
    expect((request.user as { sub: string }).sub).toBe('user-1');
  });

  it('given a present but invalid Bearer token > then rejects with 401', async () => {
    const firebaseAuthGuard = {
      canActivate: jest.fn(async () => {
        throw new UnauthorizedException(
          'Your session has expired. Please sign in again.',
        );
      }),
    } as unknown as FirebaseAuthGuard;
    const guard = new OptionalFirebaseAuthGuard(firebaseAuthGuard);
    const { context } = contextFor('Bearer bad-token');

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
