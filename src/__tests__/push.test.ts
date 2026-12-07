import { isLivePushEnabled, shouldInitializeOneSignal } from '../push';

describe('isLivePushEnabled', () => {
  it('defaults to on when config or permissions.push.on is missing', () => {
    expect(isLivePushEnabled(undefined)).toBe(true);
    expect(isLivePushEnabled(null)).toBe(true);
    expect(isLivePushEnabled({})).toBe(true);
    expect(isLivePushEnabled({ permissions: {} })).toBe(true);
    expect(isLivePushEnabled({ permissions: { push: {} } })).toBe(true);
    expect(isLivePushEnabled({ permissions: { push: { on: true } } })).toBe(true);
  });

  it('turns off only when permissions.push.on is strictly false', () => {
    expect(isLivePushEnabled({ permissions: { push: { on: false } } })).toBe(false);
  });

  it('ignores unrelated permission keys and non-object push flags', () => {
    expect(isLivePushEnabled({ permissions: { camera: { on: false } } })).toBe(true);
    expect(isLivePushEnabled({ permissions: { push: true } })).toBe(true);
  });
});

describe('shouldInitializeOneSignal', () => {
  const appId = 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx';

  it('skips init when there is no appId', () => {
    expect(shouldInitializeOneSignal(undefined, { permissions: { push: { on: true } } })).toBe(
      false,
    );
    expect(shouldInitializeOneSignal('', { permissions: { push: { on: true } } })).toBe(false);
  });

  it('inits when an appId is set and push is not explicitly off', () => {
    expect(shouldInitializeOneSignal(appId, undefined)).toBe(true);
    expect(shouldInitializeOneSignal(appId, {})).toBe(true);
    expect(shouldInitializeOneSignal(appId, { permissions: { push: { on: true } } })).toBe(true);
  });

  it('skips init when live config marks push off, even with an appId', () => {
    expect(shouldInitializeOneSignal(appId, { permissions: { push: { on: false } } })).toBe(false);
  });
});
