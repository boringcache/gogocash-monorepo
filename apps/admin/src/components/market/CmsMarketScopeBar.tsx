"use client";

import Link from "next/link";

import {
  MARKET_FILTERS,
  MARKET_LABEL,
  pathWithMarket,
  type MarketFilter,
} from "@/lib/marketFilter";

export default function CmsMarketScopeBar({
  pathname,
  search,
  market,
}: {
  pathname: string;
  search: string;
  market: MarketFilter;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="navigation" aria-label="Market">
      {MARKET_FILTERS.map((code) => {
        const active = code === market;
        return (
          <Link
            key={code}
            href={pathWithMarket(pathname, search, code)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              active
                ? "bg-brand-500 text-white"
                : "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300"
            }`}
            aria-current={active ? "page" : undefined}
          >
            {code} — {MARKET_LABEL[code]}
          </Link>
        );
      })}
    </div>
  );
}
