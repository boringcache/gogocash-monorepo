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

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: unknown }).code === 11000
  );
}

function filteredHits(cutoff: number) {
  return {
    $filter: {
      input: { $ifNull: ['$hits', []] },
      as: 'h',
      cond: { $gt: ['$$h', cutoff] },
    },
  };
}

/**
 * #2068 — shared sliding-window store for API replicas.
 *
 * Consume is one `findOneAndUpdate` with `$expr: size < max` and a pipeline
 * `$concatArrays` append. Concurrent callers serialize on the document: one
 * increments, the rest are denied. A first-doc upsert race retries on
 * duplicate key (E11000). That is not × replica count and not last-write-wins.
 *
 * Mongo errors propagate: rate-limited routes already need Mongo for the
 * handler (login, mint, postback), so a 500 here is fail-closed vs an
 * unbounded in-memory fallback.
 */
@Injectable()
export class MongoRateLimitHitStore implements RateLimitHitStore {
  private readonly logger = new Logger(MongoRateLimitHitStore.name);

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async tryConsume(
    key: string,
    now: number,
    windowMs: number,
    max: number,
  ): Promise<RateLimitConsumeResult> {
    const cutoff = now - windowMs;
    const windowed = filteredHits(cutoff);
    const filter = {
      _id: key,
      $expr: { $lt: [{ $size: windowed }, max] },
    };
    const pipeline = [
      {
        $set: {
          hits: { $concatArrays: [windowed, [now]] },
          expiresAt: new Date(now + RATE_LIMIT_MAX_TRACKED_WINDOW_MS),
        },
      },
    ];

    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const updated = await this.col().findOneAndUpdate(filter, pipeline, {
          upsert: attempt === 0,
          returnDocument: 'after',
        });
        if (updated) {
          return { allowed: true, recent: updated.hits ?? [] };
        }
        const recent = await this.peek(key, now, windowMs);
        if (recent.length >= max) {
          return { allowed: false, recent };
        }
      } catch (error) {
        if (!isDuplicateKey(error)) throw error;
      }
    }
    return { allowed: false, recent: await this.peek(key, now, windowMs) };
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

  private async peek(
    key: string,
    now: number,
    windowMs: number,
  ): Promise<number[]> {
    const cutoff = now - windowMs;
    const current = await this.col().findOne({ _id: key });
    return (current?.hits ?? []).filter((ts) => ts > cutoff);
  }

  private col() {
    return this.connection.collection<RateLimitHitDoc>(
      RATE_LIMIT_HITS_COLLECTION,
    );
  }
}
