import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { installedNativeVersion } from './appVersion';

/**
 * Native Sign in with Apple for the ordering web view. The rules live here;
 * the sheet itself is in useNativeAppleSignIn.ts. Server half and design:
 * eatapp-ordering, docs/DESIGN-native-apple-sign-in.md.
 */

/**
 * The ONLY sites that may open the Apple sheet or receive its token. Exact
 * https origins, fixed in the build: never read this list from the CMS config.
 */
export const STOREFRONT_ORIGINS: readonly string[] = ['https://order.eatapp.com.au'];

/** Keep in step with eatapp-ordering src/lib/account/apple-native-client.ts. */
const MESSAGE_TYPE = 'eatapp.apple-sign-in';

export const COMPLETE_PATH = '/api/account/oauth/apple/native/complete';

/** True only in an iOS build made for an app in appleSignInApps.js. */
export function nativeAppleEnabled(): boolean {
  return Platform.OS === 'ios' && Constants.expoConfig?.extra?.EATAPP_APPLE_SIGN_IN === true;
}

/**
 * Added to the iOS web view's user agent so the storefront knows it is in the
 * app, and whether the Apple sheet will answer it. `url` is the page the view
 * opens on: anywhere off the list the bridge stays silent, so don't offer it. Android is already
 * recognised by its own web view marker.
 */
export function storefrontUserAgentSuffix(url: string): string | undefined {
  if (Platform.OS !== 'ios') return undefined;
  const app = `EatAppApp/${installedNativeVersion() ?? '0'}`;
  return nativeAppleEnabled() && storefrontOrigin(url) ? `${app} AppleSignIn/1` : app;
}

/** The allowlisted origin of `url`, or null. */
export function storefrontOrigin(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    const origin = `https://${u.host}`;
    return STOREFRONT_ORIGINS.includes(origin) ? origin : null;
  } catch {
    return null;
  }
}

export type AppleSignInRequest = { request: string; nonce: string };

export function parseAppleSignInMessage(data: unknown): AppleSignInRequest | null {
  if (typeof data !== 'string') return null;
  try {
    const m = JSON.parse(data);
    if (m?.type !== MESSAGE_TYPE) return null;
    if (typeof m.request !== 'string' || typeof m.nonce !== 'string') return null;
    return m.request && m.nonce ? { request: m.request, nonce: m.nonce } : null;
  } catch {
    return null;
  }
}

/** The server may only send the web view back to the site that asked. */
export function safeNextUrl(url: unknown, origin: string): string | null {
  return storefrontOrigin(url) === origin ? (url as string) : null;
}
