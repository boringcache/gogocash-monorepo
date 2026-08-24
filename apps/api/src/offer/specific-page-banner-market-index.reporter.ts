import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Banner } from './schemas/banner.schema';
import { SPECIFIC_PAGE_BANNER_MODEL } from './schemas/specific-page-banner.schema';

export const SPECIFIC_PAGE_BANNER_MARKET_INDEX_NAME =
  'uniq_specific_page_banner_target_market';
export const SPECIFIC_PAGE_BANNER_MARKET_INDEX_MIGRATE =
  'migrate:specific-page-banner-market-index';

const LEGACY_TARGET_KEY = JSON.stringify({ target: 1 });
const CLONED_HOME_MARKET_KEY = JSON.stringify({ market: 1 });

/**
 * Widen `specific_page_banners` identity from unique `target` to sparse
 * `{ target, market }` so VN all-brands can exist beside TH all-brands.
 *
 * Do not stamp `market: 'TH'` onto untagged rows — same two-step TH read as
 * home banners. Drop the cloned home-banner unique on `market` alone or two
 * VN page targets would collide.
 */
@Injectable()
export class SpecificPageBannerMarketIndexReporter implements OnApplicationBootstrap {
  private readonly logger = new Logger(
    SpecificPageBannerMarketIndexReporter.name,
  );

  constructor(
    @InjectModel(SPECIFIC_PAGE_BANNER_MODEL)
    private readonly specificPageBannerModel: Model<Banner>,
  ) {}

  onApplicationBootstrap(): void {
    void this.ensureMarketUniqueIndex();
  }

  async ensureMarketUniqueIndex(): Promise<void> {
    try {
      const collection = this.specificPageBannerModel.collection;
      const dbName = this.specificPageBannerModel.db.name;
      const indexes = await collection.indexes();
      for (const index of indexes) {
        const key = JSON.stringify(index.key);
        const dropLegacyTarget =
          key === LEGACY_TARGET_KEY &&
          index.unique === true &&
          index.name !== SPECIFIC_PAGE_BANNER_MARKET_INDEX_NAME;
        const dropClonedHomeMarket =
          key === CLONED_HOME_MARKET_KEY && index.unique === true;
        if ((dropLegacyTarget || dropClonedHomeMarket) && index.name) {
          await collection.dropIndex(index.name);
          this.logger.log(
            `specific_page_banner_market_index_dropped_legacy name=${index.name} db=${dbName}`,
          );
        }
      }

      await collection.createIndex(
        { target: 1, market: 1 },
        {
          unique: true,
          sparse: true,
          name: SPECIFIC_PAGE_BANNER_MARKET_INDEX_NAME,
        },
      );
      this.logger.log(`specific_page_banner_market_index_ready db=${dbName}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `specific_page_banner_market_index_check_skipped: ${message} — market overlay writes can fail with E11000 until \`${SPECIFIC_PAGE_BANNER_MARKET_INDEX_MIGRATE}\` runs.`,
      );
    }
  }
}
