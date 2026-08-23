"use client";

import { ADMIN_TABLE_SCROLL_CLASS } from "@/lib/adminResponsive";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  COMPILED_COUNTRIES,
  HOME_MARKET,
  type CountryRecord,
} from "@gogocash/contracts";

import NoData from "@/components/common/NoData";
import CreateCountryForm from "@/components/market/CreateCountryForm";
import { FEE_RULE_CELL } from "@/components/market/MarketAvailabilityPanel";
import { countryCodeToFlagEmoji } from "@/data/feeCountrySelectOptions";
import apiClient, {
  type AppChromeView,
  type MarketAvailabilityView,
  type MarketReadiness,
} from "@/lib/api";
import { type MarketFilter } from "@/lib/marketFilter";
import { marketCockpitHref } from "@/lib/marketsCockpit";
import { formatDateTime } from "@/lib/dateFormat";
import { devError } from "@/lib/devConsole";
import { getApiErrorMessage } from "@/lib/getApiErrorMessage";

function readinessFor(
  view: MarketAvailabilityView,
  market: string,
): MarketReadiness | undefined {
  return view.readiness?.find((row) => row.market === market);
}

export default function MarketsIndex() {
  const [availability, setAvailability] =
    useState<MarketAvailabilityView | null>(null);
  const [chrome, setChrome] = useState<AppChromeView | null>(null);
  const [countries, setCountries] = useState<CountryRecord[]>(() => [
    ...COMPILED_COUNTRIES,
  ]);
  const [loading, setLoading] = useState(true);

  const applyFailure = useCallback((error: unknown) => {
    devError("markets cockpit load failed", error);
    setAvailability(null);
    toast.error(getApiErrorMessage(error));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [nextAvailability, nextChrome, nextCountries] = await Promise.all([
        apiClient.getMarketAvailability(),
        apiClient.getAppChrome(),
        apiClient.listCountries(),
      ]);
      setAvailability(nextAvailability);
      setChrome(nextChrome);
      setCountries(nextCountries.countries);
    } catch (error) {
      applyFailure(error);
    } finally {
      setLoading(false);
    }
  }, [applyFailure]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [nextAvailability, nextChrome, nextCountries] = await Promise.all(
          [
            apiClient.getMarketAvailability(),
            apiClient.getAppChrome(),
            apiClient.listCountries(),
          ],
        );
        if (cancelled) return;
        setAvailability(nextAvailability);
        setChrome(nextChrome);
        setCountries(nextCountries.countries);
      } catch (error) {
        if (!cancelled) applyFailure(error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyFailure]);

  if (loading && !availability) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Loading markets…
        </p>
      </div>
    );
  }

  if (!availability) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
        <NoData title="Could not read markets">
          The current state is unknown. Do not assume markets are closed or
          payouts are paused — retry, and escalate if this persists.
        </NoData>
        <button
          type="button"
          onClick={() => void load()}
          className="bg-brand-500 mt-4 rounded-lg px-4 py-2 text-sm font-medium text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div
        className={`${ADMIN_TABLE_SCROLL_CLASS} rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]`}
      >
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left dark:border-gray-800">
              <th className="px-6 py-4 font-medium text-gray-500 dark:text-gray-400">
                Market
              </th>
              <th className="px-6 py-4 font-medium text-gray-500 dark:text-gray-400">
                Open to new accounts
              </th>
              <th className="px-6 py-4 font-medium text-gray-500 dark:text-gray-400">
                Withdrawals
              </th>
              <th className="px-6 py-4 font-medium text-gray-500 dark:text-gray-400">
                Fee rule
              </th>
              <th className="px-6 py-4 font-medium text-gray-500 dark:text-gray-400">
                Legal
              </th>
              <th className="px-6 py-4 font-medium text-gray-500 dark:text-gray-400">
                App menu
              </th>
            </tr>
          </thead>
          <tbody>
            {countries.map((country) => {
              const market = country.iso2;
              const compiled =
                market in availability.availability
                  ? availability.availability[market as MarketFilter]
                  : undefined;
              const state = compiled;
              const readiness = readinessFor(availability, market);
              const feeCell = readiness
                ? FEE_RULE_CELL[readiness.feeRule]
                : undefined;
              const isHome = market === HOME_MARKET;
              const menu = chrome?.chrome[market as MarketFilter];
              const record = availability.recorded.find(
                (row) => row.market === market,
              );
              return (
                <tr
                  key={market}
                  className="border-b border-gray-100 last:border-0 dark:border-gray-800"
                >
                  <td className="px-6 py-5">
                    <Link
                      href={marketCockpitHref(market)}
                      className="font-medium text-gray-800 hover:underline dark:text-white/90"
                    >
                      {countryCodeToFlagEmoji(market)} {country.name} ({market})
                      {isHome ? (
                        <span className="ml-2 rounded bg-gray-100 px-2 py-0.5 text-xs font-normal text-gray-600 dark:bg-white/10 dark:text-gray-300">
                          home
                        </span>
                      ) : null}
                    </Link>
                    {record?.updated_at ? (
                      <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        set {formatDateTime(record.updated_at)}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-6 py-5 text-gray-700 dark:text-gray-300">
                    {isHome
                      ? "Open · locked"
                      : state?.launched
                        ? "Open"
                        : "Closed"}
                  </td>
                  <td className="px-6 py-5 text-gray-700 dark:text-gray-300">
                    {state?.withdrawalsEnabled
                      ? "Running"
                      : "Paused (brake on)"}
                  </td>
                  <td className="px-6 py-5">
                    {feeCell ? (
                      <span className={feeCell.className}>{feeCell.label}</span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                  <td className="px-6 py-5 text-gray-600 dark:text-gray-300">
                    {readiness
                      ? readiness.legalVariants > 0
                        ? `${readiness.legalVariants} variant${readiness.legalVariants === 1 ? "" : "s"}`
                        : "Base documents"
                      : "—"}
                  </td>
                  <td className="px-6 py-5 text-gray-600 capitalize dark:text-gray-300">
                    {menu
                      ? `${menu.mobile.density} tabs · ${menu.bottom_nav_4}`
                      : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <CreateCountryForm onCreated={setCountries} />
    </div>
  );
}
