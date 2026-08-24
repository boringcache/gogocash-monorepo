import Constants from "expo-constants";
import { useEffect, useState } from "react";
import { Platform } from "react-native";

/**
 * Whether this binary was built with the Sign In with Apple entitlement
 * (`ios.usesAppleSignIn` / `extra.appleSignInEntitlementEnabled`).
 *
 * `expo-apple-authentication`'s `isAvailableAsync()` only answers "does this OS
 * support Apple Sign In?" — not "does this IPA have the entitlement?". Option B
 * store builds ship with the entitlement off so signing succeeds while Apple
 * Developer enrollment is pending; without this compile-time gate, the probe
 * would default-advertise Apple+Google and risk Guideline 4.8 (Google alone).
 */
export function isAppleSignInEntitlementEnabled(): boolean {
  const extra = Constants.expoConfig?.extra as
    | { appleSignInEntitlementEnabled?: unknown }
    | undefined;
  return extra?.appleSignInEntitlementEnabled === true;
}

/**
 * Whether this binary can offer Sign in with Apple, for gating what the sign-in
 * screen advertises.
 *
 * Defaults to `true` on iOS only when the entitlement is compiled in, and flips
 * false on a PROVEN probe failure. App Review Guideline 4.8 *requires* the
 * button when third-party login is offered; the `version` bump that ships the
 * native module guarantees it is in the binary when the entitlement is on, so
 * a button that blinks out on a healthy launch is the worse error by a distance.
 *
 * Never true off iOS: `expo-apple-authentication` has no Android implementation,
 * and Apple's own guidance is not to show the button where it cannot be honoured.
 * The import is dynamic so the module is never pulled into the web or Android
 * bundle just to answer "no".
 */
export function useNativeAppleSignInAvailable(): boolean {
  const entitlementOn = isAppleSignInEntitlementEnabled();
  const [available, setAvailable] = useState(
    Platform.OS === "ios" && entitlementOn,
  );

  useEffect(() => {
    if (Platform.OS !== "ios" || !entitlementOn) {
      setAvailable(false);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const AppleAuthentication = await import("expo-apple-authentication");
        const supported = await AppleAuthentication.isAvailableAsync();
        if (active) {
          setAvailable(supported);
        }
      } catch {
        // Module missing from the binary, or the check itself threw: that is a
        // proven failure, so stop advertising the button.
        if (active) {
          setAvailable(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [entitlementOn]);

  return available;
}
