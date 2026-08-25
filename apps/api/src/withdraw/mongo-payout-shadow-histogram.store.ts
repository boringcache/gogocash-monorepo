import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

import type {
  PayoutIdentifierField,
  PayoutIdentifierReason,
} from '@gogocash/contracts';

import {
  isPersistableShadowHit,
  PAYOUT_SHADOW_COLLECTION,
  PAYOUT_SHADOW_TTL_MS,
  PayoutShadowHistogramStore,
  PayoutShadowRejectionHit,
  shadowRejectionKey,
  utcDay,
} from './payout-shadow-histogram.store';

type ShadowDoc = {
  _id: string;
  day: string;
  dto: string;
  field: PayoutIdentifierField;
  reason: PayoutIdentifierReason;
  count: number;
  updatedAt: Date;
  expiresAt: Date;
};

@Injectable()
export class MongoPayoutShadowHistogramStore implements PayoutShadowHistogramStore {
  private readonly logger = new Logger(MongoPayoutShadowHistogramStore.name);

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async record(
    hit: PayoutShadowRejectionHit,
    at: Date = new Date(),
  ): Promise<void> {
    if (!isPersistableShadowHit(hit)) return;
    const day = utcDay(at);
    const _id = shadowRejectionKey(day, hit);
    await this.col().updateOne(
      { _id },
      {
        $inc: { count: 1 },
        $set: {
          updatedAt: at,
          expiresAt: new Date(at.getTime() + PAYOUT_SHADOW_TTL_MS),
        },
        $setOnInsert: {
          day,
          dto: hit.dto,
          field: hit.field,
          reason: hit.reason,
        },
      },
      { maxTimeMS: 2_000, upsert: true },
    );
  }

  async ensureIndexes(): Promise<void> {
    try {
      await this.col().createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      await this.col().createIndex({ day: 1, field: 1, reason: 1 });
    } catch (error) {
      this.logger.warn(
        `payout-shadow TTL index skipped: ${
          error instanceof Error ? error.name : 'unknown'
        }`,
      );
    }
  }

  private col() {
    return this.connection.collection<ShadowDoc>(PAYOUT_SHADOW_COLLECTION);
  }
}
