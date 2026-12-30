import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { View } from 'react-native';

import { DEFAULT_MAP_ID, loaderUrl, PAGE_SCRIPT, type PageConfig } from './pageScript';
import { encode, type ToPage } from './protocol';
import { useGoogleMap, type GoogleMapProps } from './useGoogleMap';

/**
 * Google's map in a browser: the Maps JavaScript API in the app's own page.
 * The same page script as the phone's web view runs here, and is spoken to in
 * the same messages, so the two cannot drift apart.
 *
 * What goes to Google: the request for its script (with the key, and this
 * site's address as the referrer), then the map tiles for wherever is looked
 * at, and whatever is typed into search. Nothing about the list.
 */
export type { GoogleMapProps } from './useGoogleMap';

interface PageWindow {
  google?: { maps?: { importLibrary?: unknown } };
  __tableMap?: {
    start(config: PageConfig & { element?: unknown }): Promise<void>;
    handle(text: string): void;
    stop(): void;
    fail(why: string): void;
  };
  __tableMapPost?: (text: string) => void;
  __tableMapLoaded?: () => void;
}

const page = () => window as unknown as PageWindow;

/** Put the page script into the document, once. */
function ensurePageScript(): void {
  if (page().__tableMap) return;
  const script = document.createElement('script');
  script.textContent = PAGE_SCRIPT;
  document.head.appendChild(script);
  script.remove();
}

/** Google's loader is fetched once for the life of the page, with one key. */
let loaded: { key: string; promise: Promise<void> } | null = null;

function loadGoogle(key: string): Promise<void> {
  if (loaded) {
    return loaded.key === key
      ? loaded.promise
      : Promise.reject(new Error('Google’s map was already loaded with another key. Reload the page to use the new one.'));
  }
  const promise = new Promise<void>((resolve, reject) => {
    if (typeof page().google?.maps?.importLibrary === 'function') {
      resolve();
      return;
    }
    const script = document.createElement('script');
    page().__tableMapLoaded = () => {
      delete page().__tableMapLoaded;
      resolve();
    };
    script.src = loaderUrl(key);
    script.async = true;
    script.onerror = () => {
      // It may be tried again: nothing of Google's has run.
      loaded = null;
      delete page().__tableMapLoaded;
      script.remove();
      reject(new Error('Google’s map could not be reached. Is there a connection?'));
    };
    document.head.appendChild(script);
  });
  promise.catch(() => {});
  loaded = { key, promise };
  return promise;
}

export default function GoogleMap(props: GoogleMapProps) {
  const { apiKey, width, height, children, mapId } = props;
  const holder = useRef<ComponentRef<typeof View>>(null);
  const send = useCallback((message: ToPage) => {
    try {
      page().__tableMap?.handle(encode(message));
    } catch {
      // The page script answers for itself; a throw here must not take the form down.
    }
  }, []);
  const { receive, fail } = useGoogleMap(props, send);

  // Where the map starts is read once: after that it is the person's to move.
  const home = useRef(props.home);

  useEffect(() => {
    let live = true;
    const hear = (text: string) => {
      if (live) receive(text);
    };
    page().__tableMapPost = hear;
    try {
      ensurePageScript();
    } catch {
      fail('The map could not be started in this browser.');
      return;
    }
    loadGoogle(apiKey).then(
      () => {
        if (!live) return;
        const element = holder.current as unknown;
        const { lat, lng, zoom } = home.current;
        void page().__tableMap?.start({ mapId: mapId ?? DEFAULT_MAP_ID, lat, lng, zoom, element });
      },
      (error: unknown) => {
        if (live) fail(error instanceof Error ? error.message : 'Google’s map could not be loaded.');
      },
    );
    return () => {
      live = false;
      try {
        page().__tableMap?.stop();
      } catch {
        // Already gone.
      }
      if (page().__tableMapPost === hear) delete page().__tableMapPost;
    };
  }, [apiKey, mapId, receive, fail]);

  return (
    <View style={{ width, height }}>
      <View ref={holder} style={{ width, height }} accessibilityLabel="Google’s map" />
      {children}
    </View>
  );
}
