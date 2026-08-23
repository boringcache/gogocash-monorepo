import {
  COMPILED_DEFAULT_HOME_LAYOUT,
  resolveHomeLayout,
  type HomeLayoutModule,
} from "@gogocash/contracts";
import { useMobileSessionSnapshot } from "@mobile/auth/useMobileSessionSnapshot";
import { getMobileEnv } from "@mobile/config/env";
import { useRegion } from "@mobile/i18n/LocaleProvider";
import { resolveBottomNavMarket } from "@mobile/navigation/bottomNavMarketItems";
import { useEffect, useState } from "react";

/**
 * Fetch and cache the admin-controlled home composer.
 *
 * Same fail-closed rule as app chrome: a missing or untrusted answer is
 * today's Thailand home order, which shipped for months. An empty payload
 * is not "hide everything".
 */

const LAYOUT_TIMEOUT_MS = 2_500;

const lastGoodByMarket = new Map<string, HomeLayoutModule[]>();

function layoutCacheKey(market?: string | null): string {
  return (market ?? "").trim().toUpperCase();
}

function layoutBeforeFetch(marketKey: string): HomeLayoutModule[] {
  return lastGoodByMarket.get(marketKey) ?? resolveHomeLayout([]);
}

/**
 * Keep only a catalog this build recognises. Unknown module ids are dropped
 * by `resolveHomeLayout`; a non-object payload is ignored so we do not
 * cache a fabricated hide-all.
 */
export function parsePublicHomeLayout(
  payload: unknown,
): HomeLayoutModule[] | undefined {
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const body = payload as { modules?: unknown };
  if (!Array.isArray(body.modules)) {
    return [...COMPILED_DEFAULT_HOME_LAYOUT];
  }
  return resolveHomeLayout(body.modules);
}

export async function fetchHomeLayout(
  apiUrl: string,
  fetchImpl: typeof fetch = fetch,
  market?: string | null,
): Promise<HomeLayoutModule[] | undefined> {
  const cacheKey = layoutCacheKey(market);

  if (!apiUrl) {
    return lastGoodByMarket.get(cacheKey);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LAYOUT_TIMEOUT_MS);
  try {
    const marketParam = cacheKey
      ? `?market=${encodeURIComponent(cacheKey)}`
      : "";
    const response = await fetchImpl(
      `${apiUrl.replace(/\/+$/, "")}/home-layout${marketParam}`,
      { headers: { Accept: "application/json" }, signal: controller.signal },
    );
    if (!response.ok) {
      return lastGoodByMarket.get(cacheKey);
    }
    const parsed = parsePublicHomeLayout(await response.json());
    if (!parsed) {
      return lastGoodByMarket.get(cacheKey);
    }
    lastGoodByMarket.set(cacheKey, parsed);
    return parsed;
  } catch {
    return lastGoodByMarket.get(cacheKey);
  } finally {
    clearTimeout(timeout);
  }
}

export function resetHomeLayoutCacheForTests(): void {
  lastGoodByMarket.clear();
}

export function useHomeComposer(
  market: string | null | undefined,
): HomeLayoutModule[] {
  const key = layoutCacheKey(market);
  const [modules, setModules] = useState<HomeLayoutModule[]>(() =>
    layoutBeforeFetch(key),
  );

  useEffect(() => {
    setModules(layoutBeforeFetch(key));
    let cancelled = false;
    void fetchHomeLayout(getMobileEnv().apiUrl, fetch, key).then((next) => {
      if (!cancelled && next) setModules(next);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return modules;
}

export function useSessionHomeComposer(): HomeLayoutModule[] {
  const session = useMobileSessionSnapshot();
  const { region } = useRegion();
  return useHomeComposer(
    resolveBottomNavMarket(
      typeof session?.market === "string" ? session.market : undefined,
      region,
    ),
  );
}
