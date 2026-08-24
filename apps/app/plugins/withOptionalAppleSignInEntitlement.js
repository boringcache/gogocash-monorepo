const { withEntitlementsPlist } = require("expo/config-plugins");

/**
 * expo-apple-authentication's config plugin always writes
 * `com.apple.developer.applesignin` (changelog: "regardless of
 * ios.usesAppleSignIn"). Option B store IPAs must not carry that entitlement
 * while the App Store profile lacks the capability — otherwise Xcode signing
 * fails. This plugin runs after the vendor plugin and either keeps or strips
 * the key based on the Option A/B flag.
 *
 * @param {import("expo/config-plugins").ExpoConfig} config
 * @param {{ enabled: boolean }} props
 */
function withOptionalAppleSignInEntitlement(config, { enabled }) {
  return withEntitlementsPlist(config, (config) => {
    if (enabled) {
      config.modResults["com.apple.developer.applesignin"] = ["Default"];
    } else {
      delete config.modResults["com.apple.developer.applesignin"];
    }
    return config;
  });
}

module.exports = withOptionalAppleSignInEntitlement;
