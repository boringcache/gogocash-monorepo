import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

import {
  RATE_LIMIT_MAX_TRACKED_WINDOW_MS,
  RateLimitConsumeResult,
  RateLimitHitStore,
} from './rate-limit.store';

export const RATE_LIMIT_HITS_COLLECTION = 'rate_limit_hits';

type RateLimitHitDoc = {
  _id: string;
  hits: number[];
  expiresAt: Date;
};

/**
 * #2068 — shared sliding-window store for API replicas.
 *
 * Peek + write is two round trips, so two replicas can both admit a request
 * at the exact max boundary. That is at most +1 over the cap, not × replica
 * count. The in-memory map was × replica count.
 *
 * Mongo errors propagate: rate-limited routes already need Mongo for the
 * handler (login, mint, postback), so a 500 here is fail-closed vs an
 * unbounded in-memory fallback.
 */
@Injectable()
export class MongoRateLimitHitStore implements RateLimitHitStore {
  private readonly logger = new Logger(MongoRateLimitHitStore.name);

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async peek(key: string, now: number, windowMs: number): Promise<number[]> {
    const cutoff = now - windowMs;
    const current = await this.col().findOne({ _id: key });
    return (current?.hits ?? []).filter((ts) => ts > cutoff);
  }

  async record(key: string, now: number, windowMs: number): Promise<void> {
    const cutoff = now - windowMs;
    const current = await this.col().findOne({ _id: key });
    const next = [...(current?.hits ?? []).filter((ts) => ts > cutoff), now];
    await this.col().updateOne(
      { _id: key },
      {
        $set: {
          hits: next,
          expiresAt: new Date(now + RATE_LIMIT_MAX_TRACKED_WINDOW_MS),
        },
      },
      { upsert: true },
    );
  }

  async consume(
    key: string,
    now: number,
    windowMs: number,
    max: number,
  ): Promise<RateLimitConsumeResult> {
    const recent = await this.peek(key, now, windowMs);
    if (recent.length >= max) {
      return { allowed: false, recent };
    }
    await this.record(key, now, windowMs);
    return { allowed: true, recent: [...recent, now] };
  }

  async ensureIndexes(): Promise<void> {
    try {
      await this.connection
        .collection(RATE_LIMIT_HITS_COLLECTION)
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    } catch (error) {
      this.logger.warn(
        `rate-limit TTL index skipped: ${
          error instanceof Error ? error.name : 'unknown'
        }`,
      );
    }
  }

  private col() {
    return this.connection.collection<RateLimitHitDoc>(
      RATE_LIMIT_HITS_COLLECTION,
    );
  }
}
