import * as AppleAuthentication from 'expo-apple-authentication';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import type { WebViewMessageEvent } from 'react-native-webview';
import {
  COMPLETE_PATH,
  nativeAppleEnabled,
  parseAppleSignInMessage,
  safeNextUrl,
  storefrontOrigin,
} from './appleSignIn';

const TIMEOUT_MS = 15_000;

/** Swap Apple's token for the page that finishes the sign-in. Null = failed. */
async function exchange(origin: string, request: string, identityToken: string) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(origin + COMPLETE_PATH, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ request, identityToken }),
      signal: abort.signal,
    });
    // A refusal carries a url too: the sign-in page with a message on it.
    const body = await res.json();
    return safeNextUrl(body?.url, origin);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Shows Apple's sheet when OUR storefront asks for it, then hands `open` the
 * page that signs the diner in. `onMessage` is undefined in builds without
 * native sign-in, so the bridge does not exist there at all.
 */
export function useNativeAppleSignIn(open: (url: string) => void) {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const onMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      // On iOS this is the address of the FRAME that sent the message, so an
      // embedded third-party page is refused even inside our storefront.
      const origin = storefrontOrigin(event.nativeEvent.url);
      const message = parseAppleSignInMessage(event.nativeEvent.data);
      if (!origin || !message || running.current) return;
      running.current = true;
      let next: string | null = null;
      try {
        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
          nonce: message.nonce,
        });
        if (mounted.current) setBusy(true);
        if (credential.identityToken) {
          next = await exchange(origin, message.request, credential.identityToken);
        }
      } catch (e) {
        // The diner closed the sheet: leave them where they were.
        if ((e as { code?: string })?.code === 'ERR_REQUEST_CANCELED') return;
      } finally {
        running.current = false;
        if (mounted.current) setBusy(false);
      }
      if (!mounted.current) return;
      if (next) open(next);
      else Alert.alert('Sign in with Apple', "We couldn't sign you in. Please try again, or use your email.");
    },
    [open],
  );

  return { busy, onMessage: nativeAppleEnabled() ? onMessage : undefined };
}
