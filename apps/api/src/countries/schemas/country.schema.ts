import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type CountryDocument = HydratedDocument<CountryEntry>;

const COUNTRIES_COLLECTION = 'countries';

/**
 * Identity of one country. Launch/brake live on `market_availability`.
 * An ABSENT row is not "Thailand" — unknown iso2 is fail-closed.
 */
@Schema({ timestamps: false, collection: COUNTRIES_COLLECTION })
export class CountryEntry {
  @Prop({ type: String, required: true })
  iso2: string;

  @Prop({ type: String, required: true })
  name: string;

  @Prop({ type: String, required: true })
  timezone: string;

  @Prop({ type: [String], required: true })
  locale_ids: string[];

  @Prop({ type: [String], required: true })
  payout_rails: string[];

  @Prop({ type: String, required: true })
  fee_lane: string;

  @Prop({ type: Date, required: true })
  updated_at: Date;

  @Prop({ type: String, required: true })
  updated_by: string;
}

export const CountryEntrySchema = SchemaFactory.createForClass(CountryEntry);

CountryEntrySchema.index(
  { iso2: 1 },
  { unique: true, name: 'uniq_country_iso2' },
);
