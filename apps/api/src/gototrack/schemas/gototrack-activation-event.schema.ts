import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type GototrackActivationEventDocument =
  HydratedDocument<GototrackActivationEvent>;

export const GOTOTRACK_ACTIVATION_EVENT_COLLECTION =
  'gogosense_activation_events';
export const MANUAL_OFFER_ACTIVATION_SOURCE = 'shop_detail_manual';
export const MANUAL_OFFER_ACTIVATION_TTL_INDEX =
  'manual_offer_activation_expiry_v1';

@Schema({
  timestamps: true,
  collection: GOTOTRACK_ACTIVATION_EVENT_COLLECTION,
})
export class GototrackActivationEvent {
  @Prop({ required: true, index: true })
  user_id: string;

  @Prop({ required: false, index: true })
  detection_event_id?: string;

  @Prop({ required: true, index: true })
  merchant_id: string;

  @Prop({ required: true, type: Number })
  offer_id: number;

  @Prop({ required: true, type: Number })
  network_merchant_id: number;

  /** Trusted Involve identity configured on the manual catalogue row. */
  @Prop({ required: false, type: Number })
  provider_offer_id?: number;

  @Prop({ required: false, type: Number })
  provider_merchant_id?: number;

  @Prop({ required: true })
  source: string;

  @Prop({ required: true })
  deeplink: string;

  @Prop({ required: false })
  expires_at?: Date;
}

export const GototrackActivationEventSchema = SchemaFactory.createForClass(
  GototrackActivationEvent,
);

GototrackActivationEventSchema.index({ user_id: 1, createdAt: -1 });

/**
 * Manual click receipts contain user-linked URLs and are only attribution
 * evidence during the configured 30-day window. Other GoGoTrack events remain
 * durable; the partial TTL can never delete them.
 */
GototrackActivationEventSchema.index(
  { expires_at: 1 },
  {
    name: MANUAL_OFFER_ACTIVATION_TTL_INDEX,
    expireAfterSeconds: 0,
    partialFilterExpression: {
      source: MANUAL_OFFER_ACTIVATION_SOURCE,
    },
  },
);

/**
 * Closes the activate() check-then-create race: at most one activation row per
 * user + detection event when detection_event_id is populated.
 */
GototrackActivationEventSchema.index(
  { user_id: 1, detection_event_id: 1 },
  {
    unique: true,
    partialFilterExpression: {
      detection_event_id: { $exists: true, $type: 'string' },
    },
  },
);
