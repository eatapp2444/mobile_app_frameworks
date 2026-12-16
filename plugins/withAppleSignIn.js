/**
 * Decides, per app, whether the build carries the Sign in with Apple
 * entitlement.
 *
 * Expo adds that entitlement to EVERY app as soon as expo-apple-authentication
 * is installed, whether or not its plugin is listed. One repo builds every
 * venue app, so without the removal below, any app not set up at Apple would
 * stop signing. Plugins from app.config.js are applied before Expo's defaults
 * and their mods run after them, so this has the last word.
 */
const { withEntitlementsPlist } = require('expo/config-plugins');

const KEY = 'com.apple.developer.applesignin';

function applyAppleSignIn(entitlements, enabled) {
  if (enabled) entitlements[KEY] = ['Default'];
  else delete entitlements[KEY];
  return entitlements;
}

module.exports = function withAppleSignIn(config, props) {
  return withEntitlementsPlist(config, (cfg) => {
    cfg.modResults = applyAppleSignIn(cfg.modResults, !!(props && props.enabled));
    return cfg;
  });
};
module.exports.applyAppleSignIn = applyAppleSignIn;
module.exports.KEY = KEY;
