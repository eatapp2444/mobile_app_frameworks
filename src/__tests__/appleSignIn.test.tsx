import React from 'react';
import { ActivityIndicator, Alert, Platform } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockSignIn = jest.fn();
const mockExtra: Record<string, unknown> = { EATAPP_APPLE_SIGN_IN: true };
let mockProps: Record<string, any> = {};

jest.mock('expo-apple-authentication', () => ({
  signInAsync: (o: unknown) => mockSignIn(o),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));
// A getter: imports run before mockExtra is initialised.
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { extra: mockExtra };
    },
  },
}));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '6.1.0' }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../ConfigProvider', () => ({
  useConfig: () => ({ config: {} }),
  useTheme: () => ({ background: '#fff', primary: '#000', textSecondary: '#555' }),
}));
jest.mock('../TabActions', () => ({ useTabActions: () => ({ activateTab: jest.fn() }) }));
jest.mock('react-native-webview', () => {
  const ReactActual = require('react');
  const WebView = ReactActual.forwardRef((props: Record<string, any>, _ref: unknown) => {
    mockProps = props;
    return null;
  });
  WebView.displayName = 'WebView';
  return { __esModule: true, WebView };
});

import { UrlView } from '../HtmlView';
import { parseAppleSignInMessage, safeNextUrl, storefrontOrigin } from '../appleSignIn';

const ORIGIN = 'https://order.eatapp.com.au';
const PAGE = `${ORIGIN}/r/golden-crust`;
const DONE = `${ORIGIN}/r/golden-crust/account/handoff?token=t`;
const MESSAGE = JSON.stringify({ type: 'eatapp.apple-sign-in', request: 'signed', nonce: 'n0nce' });

const fetchMock = jest.fn();
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
const realFetch = global.fetch;
let tree: renderer.ReactTestRenderer | null = null;

function show(url = PAGE) {
  act(() => {
    tree = renderer.create(<UrlView url={url} />);
  });
}
async function send(url = PAGE, data = MESSAGE) {
  await act(async () => {
    await mockProps.onMessage({ nativeEvent: { url, data } });
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = 'ios';
  mockExtra.EATAPP_APPLE_SIGN_IN = true;
  global.fetch = fetchMock as unknown as typeof fetch;
  mockSignIn.mockResolvedValue({ identityToken: 'apple-token' });
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ url: DONE }) });
});
afterEach(() => {
  act(() => tree?.unmount());
  tree = null;
});
afterAll(() => {
  global.fetch = realFetch;
});

describe('who may ask', () => {
  it('accepts only the exact storefront origin', () => {
    expect(storefrontOrigin(PAGE)).toBe(ORIGIN);
    for (const bad of [
      'http://order.eatapp.com.au/r/x',
      'https://order.eatapp.com.au.evil.com/',
      'https://evil.com/?https://order.eatapp.com.au',
      'https://order.eatapp.com.au@evil.com/',
      'https://user:pw@order.eatapp.com.au/',
      'https://order.eatapp.com.au:8443/',
      'https://js.stripe.com/v3',
      'about:srcdoc',
      '',
      undefined,
    ]) {
      expect(storefrontOrigin(bad)).toBeNull();
    }
  });

  it('ignores messages that are not ours', () => {
    for (const bad of ['x', '{}', '{"type":"eatapp","url":"eatapp://open"}', '{"type":"eatapp.apple-sign-in"}', 'null', 7]) {
      expect(parseAppleSignInMessage(bad)).toBeNull();
    }
  });

  it('only returns to the site that asked', () => {
    expect(safeNextUrl(DONE, ORIGIN)).toBe(DONE);
    expect(safeNextUrl('https://evil.com/', ORIGIN)).toBeNull();
    expect(safeNextUrl('javascript:alert(1)', ORIGIN)).toBeNull();
  });

  it('a foreign page or embedded frame never opens the sheet', async () => {
    show();
    await send('https://js.stripe.com/v3/frame');
    await send('https://goldencrust.com.au/');
    expect(mockSignIn).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('the sign-in', () => {
  it('shows the sheet with our nonce, swaps the token, and opens the result in place', async () => {
    show();
    await send();
    expect(mockSignIn).toHaveBeenCalledWith({ requestedScopes: [1], nonce: 'n0nce' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${ORIGIN}/api/account/oauth/apple/native/complete`);
    expect(JSON.parse(init.body)).toEqual({ request: 'signed', identityToken: 'apple-token' });
    expect(mockProps.source).toEqual({ uri: DONE });
    expect(alert).not.toHaveBeenCalled();
  });

  it('cancelling leaves the diner where they were, and they can try again', async () => {
    show();
    mockSignIn.mockRejectedValueOnce({ code: 'ERR_REQUEST_CANCELED' });
    await send();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
    expect(mockProps.source).toEqual({ uri: PAGE });
    await send();
    expect(mockProps.source).toEqual({ uri: DONE });
  });

  it('a second message while the sheet is up is ignored', async () => {
    show();
    let finish: (v: unknown) => void = () => {};
    mockSignIn.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await act(async () => {
      const first = mockProps.onMessage({ nativeEvent: { url: PAGE, data: MESSAGE } });
      await mockProps.onMessage({ nativeEvent: { url: PAGE, data: MESSAGE } });
      finish({ identityToken: 'apple-token' });
      await first;
    });
    expect(mockSignIn).toHaveBeenCalledTimes(1);
  });

  it('covers the page while the token is checked, then uncovers it', async () => {
    show();
    act(() => mockProps.onLoadEnd());
    const spinners = () => tree!.root.findAllByType(ActivityIndicator).length;
    expect(spinners()).toBe(0);
    let answer: (v: unknown) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    let sent: Promise<void> = Promise.resolve();
    await act(async () => {
      sent = mockProps.onMessage({ nativeEvent: { url: PAGE, data: MESSAGE } });
    });
    expect(spinners()).toBe(1);
    await act(async () => {
      answer({ ok: false });
      await sent;
    });
    expect(spinners()).toBe(0);
  });

  it('gives up on a dead connection', async () => {
    jest.useFakeTimers();
    try {
      show();
      fetchMock.mockImplementationOnce(
        (_url: string, init: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            init.signal.addEventListener('abort', () => reject(new Error('aborted')));
          }),
      );
      let sent: Promise<void> = Promise.resolve();
      await act(async () => {
        sent = mockProps.onMessage({ nativeEvent: { url: PAGE, data: MESSAGE } });
      });
      await act(async () => {
        jest.advanceTimersByTime(15_001);
        await sent;
      });
      expect(alert).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('stays quiet if the screen was closed meanwhile', async () => {
    show();
    let answer: (v: unknown) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    let sent: Promise<void> = Promise.resolve();
    await act(async () => {
      sent = mockProps.onMessage({ nativeEvent: { url: PAGE, data: MESSAGE } });
    });
    act(() => tree!.unmount());
    tree = null;
    answer({ ok: false });
    await sent;
    expect(alert).not.toHaveBeenCalled();
  });

  it('never reopens a used sign-in link when the view moves away and back', async () => {
    show();
    await send();
    expect(mockProps.source).toEqual({ uri: DONE });
    act(() => tree!.update(<UrlView url={`${ORIGIN}/r/other`} />));
    act(() => tree!.update(<UrlView url={PAGE} />));
    expect(mockProps.source).toEqual({ uri: PAGE });
  });

  it.each([
    ['the server refuses the token', () => fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: 'x' }) })],
    ['the network fails', () => fetchMock.mockRejectedValue(new Error('offline'))],
    ['the server points elsewhere', () => fetchMock.mockResolvedValue({ ok: true, json: async () => ({ url: 'https://evil.com/' }) })],
    ['Apple gives no token', () => mockSignIn.mockResolvedValue({ identityToken: null })],
    ['Apple errors', () => mockSignIn.mockRejectedValue({ code: 'ERR_REQUEST_FAILED' })],
  ])('says so and stays put when %s', async (_name, arrange) => {
    arrange();
    show();
    await send();
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockProps.source).toEqual({ uri: PAGE });
  });
});

describe('what the storefront is told', () => {
  it('a listed iPhone app announces native sign-in', () => {
    show();
    expect(mockProps.applicationNameForUserAgent).toBe('EatAppApp/6.1.0 AppleSignIn/1');
  });

  it('does not offer it on a site the bridge would ignore', () => {
    show('https://eatapp-ordering.vercel.app/r/golden-crust');
    expect(mockProps.applicationNameForUserAgent).toBe('EatAppApp/6.1.0');
  });

  it('an unlisted app has no bridge and does not announce it', () => {
    mockExtra.EATAPP_APPLE_SIGN_IN = false;
    show();
    expect(mockProps.applicationNameForUserAgent).toBe('EatAppApp/6.1.0');
    expect(mockProps.onMessage).toBeUndefined();
  });

  it('Android is unchanged', () => {
    Platform.OS = 'android';
    show();
    expect(mockProps.applicationNameForUserAgent).toBeUndefined();
    expect(mockProps.onMessage).toBeUndefined();
  });
});
