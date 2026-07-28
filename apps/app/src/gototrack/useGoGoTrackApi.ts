import { useEffect, useMemo, useState } from "react";

import { getSharedMobileApiClient } from "@mobile/api/sharedClient";
import { hasUsableMobileSessionToken } from "@mobile/auth/sessionValidity";
import { useMobileSessionSnapshot } from "@mobile/auth/useMobileSessionSnapshot";
import { getMobileEnv } from "@mobile/config/env";

import { createGoGoTrackApi } from "./api";

type GoGoTrackApi = ReturnType<typeof createGoGoTrackApi>;

/**
 * Builds the authed GoGoTrack api from the shared mobile api client. Resolves to
 * `null` when no session store is available on this platform (web / render
 * tests), when the app is not on `accountDataSource=backend` (fixtures demo
 * sessions must never hit the live API — a 401 would force-logout the user),
 * or when there is no usable backend JWT (PH-0.2 — stops /gototrack/settings
 * ingestion storms from the root background-prompt bridge).
 * GoGoTrack read-only screens fall back to defaults instead of crashing.
 * The client re-reads the session per request, so no refresh wiring.
 */
export function useGoGoTrackApi(enabled = true): GoGoTrackApi | null {
  const session = useMobileSessionSnapshot();
  const env = useMemo(() => getMobileEnv(), []);
  const hasBackendJwt =
    env.accountDataSource === "backend" &&
    hasUsableMobileSessionToken(session, "backend");
  const effectivelyEnabled = enabled && hasBackendJwt;
  const [api, setApi] = useState<GoGoTrackApi | null>(null);

  useEffect(() => {
    let active = true;
    if (!effectivelyEnabled) {
      setApi(null);
      return () => {
        active = false;
      };
    }

    void (async () => {
      try {
        if (env.accountDataSource !== "backend") {
          if (active) {
            setApi(null);
          }
          return;
        }

        const client = await getSharedMobileApiClient(env.apiUrl);
        if (active) {
          setApi(client ? createGoGoTrackApi(client) : null);
        }
      } catch {
        // Off-device / no session store: stay null (read-only UI).
        if (active) {
          setApi(null);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [effectivelyEnabled, env.accountDataSource, env.apiUrl]);

  return api;
}
