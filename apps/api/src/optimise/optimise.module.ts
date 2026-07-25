import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Offer, OfferSchema } from 'src/offer/schemas/offer.schema';
import { Deeplink, DeeplinkSchema } from 'src/involve/schemas/deeplink.schema';
import { InvolveModule } from 'src/involve/involve.module';
import { OptimiseService } from './optimise.service';
import { OptimiseController } from './optimise.controller';

@Module({
  imports: [
    InvolveModule,
    MongooseModule.forFeature([
      { name: Offer.name, schema: OfferSchema },
      { name: Deeplink.name, schema: DeeplinkSchema },
    ]),
  ],
  controllers: [OptimiseController],
  providers: [OptimiseService],
  exports: [OptimiseService],
})
export class OptimiseModule {}

