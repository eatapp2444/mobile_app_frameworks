/**
 * Bundle ids whose iOS builds include native Sign in with Apple (Face ID).
 *
 * BEFORE adding an app here, in Apple Developer: tick "Sign In with Apple" on
 * its identifier (grouped with the website's primary App ID) and create a new
 * provisioning profile. The CMS switches off Expo's automatic capability sync,
 * so a build for a listed app without that setup fails to sign.
 * The ordering server must also list it, in APPLE_NATIVE_BUNDLE_IDS.
 */
module.exports = ['com.goldencrust'];
