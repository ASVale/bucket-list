import { useCallback, useMemo, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

import { ink } from '../palette';
import { mayLoad, PAGE_BASE_URL } from './navigation';
import { DEFAULT_MAP_ID, pageHtml } from './pageScript';
import { encode, type ToPage } from './protocol';
import { useGoogleMap, type GoogleMapProps } from './useGoogleMap';

/**
 * Google's map on a phone: the Maps JavaScript API in a web view, which is the
 * only way to show Google's map in Expo Go on an iPhone. The page is ours
 * (`pageHtml`), given to the web view as text; the same page script as the web
 * build runs in it and is spoken to in the same messages.
 *
 * Built from Google's, Expo's and the web view's documentation and tested as
 * far as the page script and its messages go. It has not been seen running:
 * there was no key. See README.md.
 */
export type { GoogleMapProps } from './useGoogleMap';

/** Turn the page's content policy off, to find out whether it is what stops the map. */
const NO_POLICY = false;

export default function GoogleMap(props: GoogleMapProps) {
  const { apiKey, width, height, children, mapId } = props;
  const view = useRef<WebView<object>>(null);

  const send = useCallback((message: ToPage) => {
    // JSON inside JSON: the message arrives in the page as a string, exactly as the page script expects.
    view.current?.injectJavaScript(`window.__tableMap&&window.__tableMap.handle(${JSON.stringify(encode(message))});true;`);
  }, []);
  const { receive, fail } = useGoogleMap(props, send);

  // Where the map starts is read once: after that it is the person's to move, and the page is not built again.
  const [home] = useState(props.home);
  const source = useMemo(() => {
    const { lat, lng, zoom } = home;
    return {
      html: pageHtml({ apiKey, mapId: mapId ?? DEFAULT_MAP_ID, lat, lng, zoom }, { noPolicy: NO_POLICY, background: ink.mat }),
      baseUrl: PAGE_BASE_URL,
    };
  }, [apiKey, mapId, home]);

  const onShouldStart = useCallback((request: ShouldStartLoadRequest) => {
    const verdict = mayLoad(request);
    // A frame inside the map that tries to go elsewhere is simply stopped; only the page itself being sent away opens the browser.
    if (verdict === 'browser' && request.isTopFrame !== false) {
      Linking.openURL(request.url).catch(() => {});
    }
    return verdict === 'load';
  }, []);

  return (
    <View style={{ width, height, backgroundColor: ink.mat }}>
      {/* `<object>`: the library's own types take the props to be nothing at all when left to themselves. */}
      <WebView<object>
        ref={view}
        source={source}
        style={{ width, height, backgroundColor: ink.mat }}
        // Every request to go anywhere is put to `mayLoad`. With a shorter list the web view itself
        // would hand whatever is not on it to the phone to open, without asking.
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={onShouldStart}
        onMessage={(event) => receive(event.nativeEvent.data)}
        onError={() => fail('The page for Google’s map could not be opened.')}
        onHttpError={() => fail('Google’s map could not be reached.')}
        onContentProcessDidTerminate={() => fail('The map ran out of room and was closed. Open the list again to bring it back.')}
        onRenderProcessGone={() => fail('The map ran out of room and was closed. Open the list again to bring it back.')}
        javaScriptEnabled
        domStorageEnabled
        // Nothing is kept between visits, and nothing of the person's other browsing is shared with the page.
        incognito
        sharedCookiesEnabled={false}
        thirdPartyCookiesEnabled={false}
        geolocationEnabled={false}
        allowFileAccess={false}
        javaScriptCanOpenWindowsAutomatically={false}
        setSupportMultipleWindows={false}
        allowsLinkPreview={false}
        allowsBackForwardNavigationGestures={false}
        dataDetectorTypes="none"
        bounces={false}
        scrollEnabled={false}
        overScrollMode="never"
        setBuiltInZoomControls={false}
        textZoom={100}
        contentInsetAdjustmentBehavior="never"
        accessibilityLabel="Google’s map"
      />
      {children}
    </View>
  );
}
