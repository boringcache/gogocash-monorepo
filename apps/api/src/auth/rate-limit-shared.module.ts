import { Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { MongoRateLimitHitStore } from './mongo-rate-limit.store';
import { setSharedRateLimitStore } from './rate-limit.store';

/**
 * Installs the Mongo hit store as the process-wide rate-limit budget so every
 * `RateLimitGuard` (each feature module constructs its own) shares one map
 * across API replicas. Tests leave NODE_ENV=test so this module does not
 * steal the per-Reflector in-memory isolation the guard specs rely on.
 */
@Module({
  providers: [MongoRateLimitHitStore],
  exports: [MongoRateLimitHitStore],
})
export class RateLimitSharedModule implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly store: MongoRateLimitHitStore) {}

  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === 'test') return;
    await this.store.ensureIndexes();
    setSharedRateLimitStore(this.store);
  }

  onModuleDestroy(): void {
    setSharedRateLimitStore(undefined);
  }
}
