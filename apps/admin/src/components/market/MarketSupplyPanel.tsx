"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import apiClient from "@/lib/api";
import { getApiErrorMessage } from "@/lib/getApiErrorMessage";
import { marketCmsHrefs } from "@/lib/marketsCockpit";
import { getOfferDisplayName } from "@/lib/offerDisplay";
import { type MarketFilter } from "@/lib/marketFilter";

const XTRA_SERVED = new Set(["TH", "VN", "PH", "LA"]);

export default function MarketSupplyPanel({
  market,
}: {
  market: MarketFilter;
}) {
  const hrefs = marketCmsHrefs(market);
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const brandsQuery = useQuery({
    queryKey: ["admin", "offers", "market", market],
    queryFn: () => apiClient.getOffers({ market, limit: 50, page: 1 }),
  });
  const searchQuery = useQuery({
    queryKey: ["admin", "offers", "search", search],
    queryFn: () =>
      apiClient.getOffers({ search: search.trim(), limit: 20, page: 1 }),
    enabled: search.trim().length >= 2,
  });

  const membership = useMutation({
    mutationFn: (input: { offerId: string; op: "add" | "remove" }) =>
      apiClient.patchOfferCountryMembership(input.offerId, {
        market,
        op: input.op,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["admin", "offers", "market", market],
      });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error));
    },
  });

  const rows = brandsQuery.data?.data ?? [];
  const xtraServed = XTRA_SERVED.has(market);

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          Brands in this country
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Adds or removes this ISO-2 on the existing offer. Does not clone
          tracking links. International/Global offers stay visible here.
        </p>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {brandsQuery.isError
            ? "Could not read brands"
            : `${brandsQuery.data?.total ?? 0} brand${
                (brandsQuery.data?.total ?? 0) === 1 ? "" : "s"
              } tagged for ${market}`}{" "}
          ·{" "}
          <Link href={hrefs.brands} className="underline">
            Open Brands
          </Link>
        </p>
        <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
          {rows.slice(0, 12).map((offer) => (
            <li
              key={offer._id}
              className="flex items-center justify-between gap-3 px-4 py-2 text-sm"
            >
              <Link
                href={`/brands/${offer._id}`}
                className="min-w-0 truncate text-gray-900 hover:underline dark:text-white"
              >
                {getOfferDisplayName(offer)}
              </Link>
              <button
                type="button"
                className="shrink-0 text-xs text-red-600 hover:underline"
                onClick={() =>
                  membership.mutate({ offerId: offer._id, op: "remove" })
                }
              >
                Remove
              </button>
            </li>
          ))}
          {rows.length === 0 && !brandsQuery.isLoading ? (
            <li className="px-4 py-3 text-sm text-gray-500">
              No brands tagged for {market} yet.
            </li>
          ) : null}
        </ul>
        <div className="space-y-2">
          <label className="text-sm text-gray-700 dark:text-gray-300">
            Add an existing brand
            <input
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-800 dark:bg-transparent"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search offer name"
            />
          </label>
          {search.trim().length >= 2 ? (
            <ul className="rounded-lg border border-gray-200 text-sm dark:border-gray-800">
              {(searchQuery.data?.data ?? []).slice(0, 8).map((offer) => (
                <li key={offer._id}>
                  <button
                    type="button"
                    className="w-full px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-white/5"
                    onClick={() => {
                      membership.mutate({ offerId: offer._id, op: "add" });
                      setSearch("");
                    }}
                  >
                    {getOfferDisplayName(offer)}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          Shops and products
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
            <Link
              href={hrefs.shops}
              className="text-sm font-medium text-gray-900 hover:underline dark:text-white"
            >
              1P shops
            </Link>
            <p className="mt-1 text-xs text-gray-500">
              First-party shops inherit the linked brand&apos;s countries. Empty
              list is correct if nothing is sold here.
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
            <Link
              href={hrefs.products}
              className="text-sm font-medium text-gray-900 hover:underline dark:text-white"
            >
              1P products
            </Link>
            <p className="mt-1 text-xs text-gray-500">
              Same membership as shops. Do not clone Thai SKUs into this market.
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:col-span-2 dark:border-gray-800 dark:bg-white/[0.03]">
            <p className="text-sm font-medium text-gray-900 dark:text-white">
              Involve Xtra / Explore deals
            </p>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
              {xtraServed
                ? "Involve serves this market. Empty Explore means no live Xtra rows, not a Thai fallback."
                : "Involve does not serve this market. Explore stays empty — not Thai Shopee Xtra."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
