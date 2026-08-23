import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type HomeLayoutDocument = HydratedDocument<HomeLayoutEntry>;

const HOME_LAYOUT_COLLECTION = 'market_home_layout';

/**
 * One closed catalog member as stored. Order is array position, never a
 * separate `order` field — two sources of truth would let a hand edit
 * disagree with the admin composer.
 */
@Schema({ _id: false })
export class HomeLayoutModuleItem {
  @Prop({ type: String, required: true })
  id: string;

  @Prop({ type: String, required: true })
  state: string;
}

export const HomeLayoutModuleItemSchema =
  SchemaFactory.createForClass(HomeLayoutModuleItem);

/**
 * One document per market. An ABSENT document is not "hide everything".
 * It means no opinion has been recorded, and `resolveHomeLayout` applies
 * the compiled Thailand home order.
 */
@Schema({ timestamps: false, collection: HOME_LAYOUT_COLLECTION })
export class HomeLayoutEntry {
  @Prop({ type: String, required: true })
  market: string;

  @Prop({ type: [HomeLayoutModuleItemSchema], default: [] })
  modules: HomeLayoutModuleItem[];

  @Prop({ type: Date, required: true })
  updated_at: Date;

  @Prop({ type: String, required: true })
  updated_by: string;
}

export const HomeLayoutEntrySchema =
  SchemaFactory.createForClass(HomeLayoutEntry);

HomeLayoutEntrySchema.index(
  { market: 1 },
  { unique: true, name: 'uniq_market_home_layout' },
);
