/**
 * Runtime OneSignal gate from live CMS config.
 *
 * OneSignal MAU is billed per device that starts a session while the SDK is
 * initialised (opted-in or not). Skip `OneSignal.initialize` when the live
 * payload marks push off so billing can stop without a new build.
 *
 * Only `permissions.push.on === false` disables it. Missing / undefined
 * defaults to on so existing published apps keep current behaviour.
 * Build-time plugin / iOS NSE stays independent (`app.config.js`).
 */
export function isLivePushEnabled(
  config?: { permissions?: Record<string, any> | null } | null,
): boolean {
  return config?.permissions?.push?.on !== false;
}

/** True when the live config has an appId and has not switched push off. */
export function shouldInitializeOneSignal(
  appId: string | undefined | null,
  config?: { permissions?: Record<string, any> | null } | null,
): boolean {
  return Boolean(appId) && isLivePushEnabled(config);
}
