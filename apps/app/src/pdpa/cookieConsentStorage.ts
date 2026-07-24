import { Platform } from "react-native";

import { webCookieConsentBanner } from "@mobile/design/webDesignParity";

const STORAGE_KEY = webCookieConsentBanner.dismissedStorageKey;
const DISMISSED_VALUE = "1";
// prod-readiness F13: stable per-install id so an anonymous (pre-login) consent
// choice can be recorded server-side and correlated over time.
const CONSENT_ID_KEY = "pdpa_consent_id_v1";

function generateConsentId(): string {
  const rand = () => Math.random().toString(36).slice(2);
  return `c_${Date.now().toString(36)}_${rand()}${rand()}`;
}

export function readCookieConsentDismissedSync(): boolean {
  try {
    if (Platform.OS === "web") {
      const raw = globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
      return raw === DISMISSED_VALUE;
    }
    return false;
  } catch {
    return false;
  }
}

export async function readCookieConsentDismissed(): Promise<boolean> {
  try {
    if (Platform.OS === "web") {
      const raw = globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
      return raw === DISMISSED_VALUE;
    }
    const secureStore = await import("expo-secure-store");
    const raw = (await secureStore.getItemAsync?.(STORAGE_KEY)) ?? null;
    return raw === DISMISSED_VALUE;
  } catch {
    return false;
  }
}

export async function writeCookieConsentDismissed(): Promise<void> {
  try {
    if (Platform.OS === "web") {
      globalThis.localStorage?.setItem(STORAGE_KEY, DISMISSED_VALUE);
      return;
    }
    const secureStore = await import("expo-secure-store");
    await secureStore.setItemAsync?.(STORAGE_KEY, DISMISSED_VALUE);
  } catch {
    // Non-fatal: dismissal won't persist beyond this session.
  }
}

// Read the stable consent id, generating + persisting one on first use.
export async function getOrCreateConsentId(): Promise<string> {
  try {
    if (Platform.OS === "web") {
      const existing = globalThis.localStorage?.getItem(CONSENT_ID_KEY) ?? null;
      if (existing) {
        return existing;
      }
      const id = generateConsentId();
      globalThis.localStorage?.setItem(CONSENT_ID_KEY, id);
      return id;
    }
    const secureStore = await import("expo-secure-store");
    const existing = (await secureStore.getItemAsync?.(CONSENT_ID_KEY)) ?? null;
    if (existing) {
      return existing;
    }
    const id = generateConsentId();
    await secureStore.setItemAsync?.(CONSENT_ID_KEY, id);
    return id;
  } catch {
    // Best-effort: a non-persisted id still lets this session's consent record.
    return generateConsentId();
  }
}
