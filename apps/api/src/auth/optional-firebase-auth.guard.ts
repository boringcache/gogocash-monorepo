import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { FirebaseAuthGuard } from './firebase-auth.guard';

/**
 * Optional auth for public routes that can enrich the request when a session
 * is present (e.g. PDPA consent). No Bearer token → allow anonymous.
 * Present but invalid Bearer → 401 (same as FirebaseAuthGuard; do not silently
 * treat a bad token as anonymous).
 */
@Injectable()
export class OptionalFirebaseAuthGuard implements CanActivate {
  constructor(private readonly firebaseAuthGuard: FirebaseAuthGuard) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const [type, token] = request.headers.authorization?.split(' ') ?? [];

    if (type !== 'Bearer' || !token) {
      return true;
    }

    return this.firebaseAuthGuard.canActivate(context);
  }
}
