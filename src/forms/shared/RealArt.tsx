/**
 * The real poster, cover or badge of a thing on a list, straight from the
 * service that has it. Its box is always `width` by `height`: the fallback
 * stands in it until the picture has arrived, and stays if it never does.
 */
import { createElement, memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Dimensions, Image, Platform, StyleSheet, View, type ViewInstance } from 'react-native';

import { flags } from '@/config/flags';
import type { Collection, Item } from '@/core/types';
import { artworkFor, useLookupSetting, type Artwork } from '@/services/lookup';

type Of = Pick<Collection, 'title' | 'wording' | 'formId'>;
type One = Pick<Item, 'id' | 'title' | 'facts'>;

/** The picture there is to show, watching the person's switch. Nothing until their choice is read. */
function useArt(collection: Of, item: One): Artwork | undefined {
  const allowed = useLookupSetting((s) => s.on && s.hydrated);
  return flags.realArtwork && allowed ? artworkFor(collection, item) : undefined;
}

/** Whether there is a real picture to show for it. It may still fail to arrive. */
export function useHasArt(collection: Of, item: One): boolean {
  return useArt(collection, item) !== undefined;
}

/** How long a picture is waited for. */
const PATIENCE_MS = 8000;
/** How far off the screen one starts to be fetched. */
const NEAR = 200;

/** True from the first time the box is on the screen or close to it. */
function useNear(box: { current: ViewInstance | null }, wanted: boolean): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!wanted || near) return;
    const node = box.current as unknown;
    if (Platform.OS === 'web' && typeof IntersectionObserver === 'function' && node) {
      const watch = new IntersectionObserver(
        (seen) => seen.some((one) => one.isIntersecting) && setNear(true),
        { rootMargin: `${NEAR}px` },
      );
      watch.observe(node as Element);
      return () => watch.disconnect();
    }
    const look = () => {
      const view = box.current;
      if (!view?.measureInWindow) return setNear(true);
      view.measureInWindow((x, y, w, h) => {
        const screen = Dimensions.get('window');
        if (x < screen.width + NEAR && x + w > -NEAR && y < screen.height + NEAR && y + h > -NEAR) setNear(true);
      });
    };
    const first = setTimeout(look, 0);
    const again = setInterval(look, 500);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [box, wanted, near]);
  return near;
}

export interface RealArtProps {
  collection: Of;
  item: One;
  width: number;
  height: number;
  fit: 'cover' | 'contain';
  /** What is there without the picture. */
  fallback: ReactNode;
}

export const RealArt = memo(function RealArt({ collection, item, width, height, fit, fallback }: RealArtProps) {
  const url = useArt(collection, item)?.url;
  const box = useRef<ViewInstance>(null);
  const near = useNear(box, url !== undefined);
  /** The address that has arrived, and the one given up on. */
  const [arrived, setArrived] = useState<string>();
  const [lost, setLost] = useState<string>();
  const loaded = url !== undefined && arrived === url;
  const asking = url !== undefined && near && lost !== url;

  useEffect(() => {
    if (!asking || loaded) return;
    const timer = setTimeout(() => setLost(url), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [asking, loaded, url]);

  return (
    <View ref={box} collapsable={false} style={{ width, height }}>
      <View style={[StyleSheet.absoluteFill, styles.under, loaded && styles.unseen]}>{fallback}</View>
      {!asking ? null : Platform.OS === 'web' ? (
        createElement('img', {
          key: url,
          src: url,
          alt: '',
          'aria-hidden': true,
          draggable: false,
          // After the list and its own artwork, and never holding up a frame.
          decoding: 'async',
          fetchPriority: 'low',
          referrerPolicy: 'no-referrer',
          onLoad: () => setArrived(url),
          onError: () => setLost(url),
          style: { position: 'absolute', left: 0, top: 0, width, height, objectFit: fit, opacity: loaded ? 1 : 0, userSelect: 'none', WebkitTouchCallout: 'none' },
        })
      ) : (
        <Image
          key={url}
          source={{ uri: url }}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          fadeDuration={0}
          resizeMode={fit}
          onLoad={() => setArrived(url)}
          onError={() => setLost(url)}
          style={[styles.picture, { width, height, opacity: loaded ? 1 : 0 }]}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  under: { alignItems: 'center', justifyContent: 'center' },
  unseen: { opacity: 0 },
  picture: { position: 'absolute', left: 0, top: 0 },
});
