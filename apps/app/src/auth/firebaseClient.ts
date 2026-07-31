import { getApps, initializeApp } from "firebase/app";
import type { FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  getAuth,
  setPersistence,
  signOut,
} from "firebase/auth";
import type { Auth } from "firebase/auth";
import { Platform } from "react-native";

// Mirrors the web's src/lib/firebaseClient.ts for the Expo app. Config comes from the
// EXPO_PUBLIC_FIREBASE_* env (inlined by Metro at bundle time) with an expo-constants
// extra fallback — the same resolution order as src/config/env.ts. These are Firebase
// *client* values (they ship in every bundle), not secrets.
type FirebaseClientConfig = {
  apiKey: string;
  appId: string;
  authDomain: string;
  projectId: string;
};

const SAME_ORIGIN_FIREBASE_AUTH_HOSTS = new Set([
  "app.gogocash.co",
  "app-staging.gogocash.co",
  "preview.gogocash.co",
]);

/**
 * Firebase redirect auth stores its pending result in an iframe under
 * `authDomain`. Safari partitions that storage when the helper is on
 * `*.firebaseapp.com`, so account selection succeeds but `getRedirectResult`
 * returns null. Hosted GoGoCash origins proxy `/__/auth/*` to Firebase through
 * nginx, letting the SDK keep redirect state first-party.
 */
export function resolveFirebaseAuthDomain(
  configuredAuthDomain: string,
  currentHostname: string = getCurrentWebHostname(),
): string {
  const normalizedHostname = currentHostname.trim().toLowerCase();
  return SAME_ORIGIN_FIREBASE_AUTH_HOSTS.has(normalizedHostname)
    ? normalizedHostname
    : configuredAuthDomain;
}

function getCurrentWebHostname(): string {
  if (
    Platform.OS !== "web" ||
    typeof window === "undefined" ||
    typeof window.location?.hostname !== "string"
  ) {
    return "";
  }

  return window.location.hostname;
}

function readExtra(key: string): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Constants = require("expo-constants").default as {
      expoConfig?: { extra?: Record<string, unknown> };
    };
    const value = Constants?.expoConfig?.extra?.[key];
    return typeof value === "string" ? value : "";
  } catch {
    return "";
  }
}

export function getFirebaseClientConfig(): FirebaseClientConfig {
  const configuredAuthDomain =
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    readExtra("firebaseAuthDomain");

  return {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || readExtra("firebaseApiKey"),
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || readExtra("firebaseAppId"),
    authDomain: resolveFirebaseAuthDomain(configuredAuthDomain),
    projectId:
      process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || readExtra("firebaseProjectId"),
  };
}

export function isFirebaseConfigured(): boolean {
  const config = getFirebaseClientConfig();
  return Boolean(config.apiKey && config.appId && config.projectId && config.authDomain);
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

function getClientApp(): FirebaseApp {
  if (cachedApp) {
    return cachedApp;
  }
  const existing = getApps()[0];
  if (existing) {
    cachedApp = existing;
    return existing;
  }
  const config = getFirebaseClientConfig();
  if (!config.apiKey) {
    throw new Error(
      "Firebase is not configured — set the EXPO_PUBLIC_FIREBASE_* env values."
    );
  }
  cachedApp = initializeApp(config);
  return cachedApp;
}

// Web keeps the auto-refreshing ID token alive across reloads via local persistence
// (parity with the web client). Native uses the SDK's default in-memory persistence
// for now — the backend JWT in the SecureStore session carries signed-in state there.
export function getClientAuth(): Auth {
  if (cachedAuth) {
    return cachedAuth;
  }
  const auth = getAuth(getClientApp());
  if (Platform.OS === "web") {
    void setPersistence(auth, browserLocalPersistence).catch(() => {
      // Persistence is best-effort (e.g. private browsing); auth still works in-memory.
    });
  }
  cachedAuth = auth;
  return cachedAuth;
}

// Fresh auto-refreshing Firebase ID token for API calls — the web's axios interceptor
// prefers this over the (never-refreshed) backend JWT; the mobile client will too.
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  try {
    const user = getClientAuth().currentUser;
    if (!user) {
      return null;
    }
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

// Sign out of the Firebase client. SECURITY (prod-readiness F5): on web,
// browserLocalPersistence keeps the Firebase user — and an auto-refreshing ID
// token the API client prefers over the backend JWT — alive across app logout.
// Logout must call this so a lingering credential can't outlive the session
// (e.g. a different account logging in on a shared browser would otherwise send
// the previous user's Firebase token). Best-effort and a no-op when Firebase is
// not configured; the caller clears the ID-token cache separately (that module
// imports this one, so keep this cache-free to avoid a cycle).
export async function signOutFirebaseClient(): Promise<void> {
  if (!isFirebaseConfigured()) {
    return;
  }
  try {
    await signOut(getClientAuth());
  } catch {
    // Sign-out is best-effort; never block logout on it.
  }
}
