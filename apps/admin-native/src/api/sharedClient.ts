/**
 * Module-level memo over client construction. Resolving the secure store is
 * expensive on native (dynamic import + an isAvailableAsync bridge round trip),
 * and the client itself is a thin accessor — token freshness comes from
 * re-reading the store per request, so caching the client is safe.
 */
import { Platform } from "react-native";

import { resolveAdminSessionStore } from "@admin/auth/adminSessionStore";
import { resolveApiBaseUrl } from "@admin/config/adminAppConfig";
import { type AdminApiClient, createAdminApiClient } from "./client";

let clientPromise: Promise<AdminApiClient> | null = null;

export function getSharedAdminApiClient(): Promise<AdminApiClient> {
  if (!clientPromise) {
    clientPromise = (async () => {
      const store = await resolveAdminSessionStore({
        // Platform.OS, never `typeof window` — React Native defines window.
        platformOS: Platform.OS,
        loadSecureStore: () => import("expo-secure-store"),
      });
      return createAdminApiClient({ baseUrl: resolveApiBaseUrl(), store });
    })();
  }
  return clientPromise;
}

export function resetSharedAdminApiClientForTests(): void {
  clientPromise = null;
}
