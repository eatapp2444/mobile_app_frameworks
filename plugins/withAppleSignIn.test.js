const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { KEY } = require('./withAppleSignIn');

/** The entitlements a real prebuild would write, including Expo's own defaults. */
function builtEntitlements(bundleId) {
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
  return JSON.parse(String(out)).ios.entitlements || {};
}

test('an app that is not listed never gets the Apple entitlement', () => {
  assert.equal(KEY in builtEntitlements('com.jaihoindia'), false);
});

test('a listed app gets it', () => {
  assert.deepEqual(builtEntitlements('com.goldencrust')[KEY], ['Default']);
});
