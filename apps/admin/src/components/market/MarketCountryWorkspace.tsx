"use client";

import AuthProviderAvailabilityMatrix from "@/components/auth-provider-config/AuthProviderAvailabilityMatrix";
import AppMenuPanel from "@/components/market/AppMenuPanel";
import HomeLayoutPanel from "@/components/market/HomeLayoutPanel";
import MarketAvailabilityPanel from "@/components/market/MarketAvailabilityPanel";
import MarketCmsOccupancy from "@/components/market/MarketCmsOccupancy";
import MarketSupplyPanel from "@/components/market/MarketSupplyPanel";
import { countryCodeToFlagEmoji } from "@/data/feeCountrySelectOptions";
import { marketDisplayName, type MarketFilter } from "@/lib/marketFilter";

export default function MarketCountryWorkspace({
  market,
}: {
  market: MarketFilter;
}) {
  return (
    <div className="space-y-10">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {countryCodeToFlagEmoji(market)} {marketDisplayName(market)} ({market}).
        Placement and payouts stay separate from the customer menu. Banner
        editors stay on their own pages so a save here cannot overwrite another
        country&apos;s artwork. Brand membership below tags this ISO-2 on the
        existing offer.
      </p>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          Placement & payouts
        </h2>
        <MarketAvailabilityPanel focusMarket={market} />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          App menu
        </h2>
        <AppMenuPanel lockedMarket={market} />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          Home layout
        </h2>
        <HomeLayoutPanel market={market} />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          Social login
        </h2>
        <AuthProviderAvailabilityMatrix market={market} />
      </section>

      <MarketCmsOccupancy market={market} />
      <MarketSupplyPanel market={market} />
    </div>
  );
}
