const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { KEY, PLIST_KEY } = require('./withAppleSignIn');

/** The iOS settings a real prebuild would write, including Expo's own defaults. */
function builtIos(bundleId) {
  const root = path.resolve(__dirname, '..');
  const out = execFileSync(
    process.execPath,
    [path.join(root, 'node_modules/expo/bin/cli'), 'config', '--type', 'introspect', '--json'],
    {
      cwd: root,
      env: { ...process.env, EATAPP_BUNDLE_ID: bundleId, EATAPP_SKIP_CONFIG_FETCH: '1' },
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 32 * 1024 * 1024,
    },
  );
  return JSON.parse(String(out)).ios;
}

test('an app that is not listed is built without any Apple sign-in setting', () => {
  const ios = builtIos('com.jaihoindia');
  assert.equal(KEY in (ios.entitlements || {}), false);
  assert.ok(ios.infoPlist.CFBundleDisplayName, 'expected the built Info.plist');
  assert.equal(PLIST_KEY in ios.infoPlist, false);
});

test('a listed app gets it', () => {
  assert.deepEqual(builtIos('com.goldencrust').entitlements[KEY], ['Default']);
});
