"use client";

import { useState } from "react";
import toast from "react-hot-toast";

import {
  COUNTRY_FEE_LANES,
  COUNTRY_LOCALE_PACKS,
  COUNTRY_PAYOUT_RAILS,
  SHIPPED_LOCALE_IDS,
  type CountryFeeLane,
  type CountryLocaleId,
  type CountryPayoutRail,
  type CountryRecord,
} from "@gogocash/contracts";

import apiClient from "@/lib/api";
import { getApiErrorMessage } from "@/lib/getApiErrorMessage";

export default function CreateCountryForm({
  onCreated,
}: {
  onCreated: (countries: CountryRecord[]) => void;
}) {
  const [iso2, setIso2] = useState("");
  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("Asia/Bangkok");
  const [localeIds, setLocaleIds] = useState<CountryLocaleId[]>(["en"]);
  const [payoutRails, setPayoutRails] = useState<CountryPayoutRail[]>([
    "crypto",
  ]);
  const [feeLane, setFeeLane] = useState<CountryFeeLane>("USD");
  const [saving, setSaving] = useState(false);

  const toggleLocale = (id: CountryLocaleId) => {
    setLocaleIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const toggleRail = (rail: CountryPayoutRail) => {
    setPayoutRails((current) =>
      current.includes(rail)
        ? current.filter((item) => item !== rail)
        : [...current, rail],
    );
  };

  const save = async () => {
    setSaving(true);
    try {
      const next = await apiClient.createCountry({
        iso2,
        name,
        timezone,
        locale_ids: localeIds,
        payout_rails: payoutRails,
        fee_lane: feeLane,
      });
      onCreated(next.countries);
      setIso2("");
      setName("");
      toast.success("Country created");
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
        Create country
      </h2>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Identity only. Does not compile a binary, add GCash/MoMo, or ship a
        catalog. Launch stays on Placement (unknown = not launched). Popup
        windows use a fixed-offset table for SEA zones; unknown IANA names
        evaluate as Asia/Bangkok.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          ISO-2
          <input
            aria-label="ISO-2"
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-800 dark:bg-transparent"
            maxLength={2}
            value={iso2}
            onChange={(event) => setIso2(event.target.value.toUpperCase())}
          />
        </label>
        <label className="text-sm">
          Name
          <input
            aria-label="Country name"
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-800 dark:bg-transparent"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="text-sm sm:col-span-2">
          Timezone
          <input
            aria-label="Timezone"
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-800 dark:bg-transparent"
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
          />
        </label>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm">Locale packs</legend>
        <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
          Language picker stays {SHIPPED_LOCALE_IDS.join(", ")}. Unshipped packs
          are identity until a catalog lands.
        </p>
        <div className="flex flex-wrap gap-2">
          {COUNTRY_LOCALE_PACKS.map((pack) => (
            <label key={pack.id} className="text-sm">
              <input
                type="checkbox"
                className="mr-1"
                checked={localeIds.includes(pack.id)}
                onChange={() => toggleLocale(pack.id)}
              />
              {pack.shipped
                ? `${pack.label} (${pack.id})`
                : `${pack.label} (${pack.id}, identity)`}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm">Payout rails</legend>
        <div className="flex flex-wrap gap-2">
          {COUNTRY_PAYOUT_RAILS.map((rail) => (
            <label key={rail} className="text-sm">
              <input
                type="checkbox"
                className="mr-1"
                checked={payoutRails.includes(rail)}
                onChange={() => toggleRail(rail)}
              />
              {rail}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm">Fee lane</legend>
        <div role="radiogroup" aria-label="Fee lane" className="flex gap-2">
          {COUNTRY_FEE_LANES.map((lane) => (
            <label key={lane} className="text-sm">
              <input
                type="radio"
                name="fee_lane"
                className="mr-1"
                checked={feeLane === lane}
                onChange={() => setFeeLane(lane)}
              />
              {lane}
            </label>
          ))}
        </div>
      </fieldset>
      <button
        type="submit"
        className="bg-brand-500 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        disabled={
          saving ||
          !iso2 ||
          !name ||
          localeIds.length === 0 ||
          payoutRails.length === 0
        }
      >
        {saving ? "Creating…" : "Create country"}
      </button>
    </form>
  );
}
