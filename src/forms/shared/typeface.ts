import { loadData, Skia, type SkTypeface } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';

/** What importing a font file gives: a number on a phone, an address on the web. */
type Source = number | string;

/**
 * Typefaces for drawing with, each read once and kept for the life of the app.
 * Skia's own `useTypeface` and `useFont` read the file again (about 100 KB) for
 * every component that mounts, and never give it back. Never dispose of one:
 * it is shared.
 */
const faces = new Map<Source, Promise<SkTypeface | null>>();

function load(source: Source): Promise<SkTypeface | null> {
  let face = faces.get(source);
  if (!face) {
    face = loadData(source, (data) => Skia.Typeface.MakeFreeTypeFaceFromData(data)).catch(() => {
      // Not kept, so that the next to ask tries again.
      faces.delete(source);
      return null;
    });
    faces.set(source, face);
  }
  return face;
}

/** The same shared typeface for code that is not a component: a picture painted off screen. Null if it could not be read. */
export const sharedTypeface = (source: Source): Promise<SkTypeface | null> => load(source);

/** Null while it loads, or if it could not be. */
export function useSharedTypeface(source: Source): SkTypeface | null {
  const [loaded, setLoaded] = useState<{ source: Source; face: SkTypeface | null } | null>(null);
  useEffect(() => {
    let wanted = true;
    void load(source).then((face) => {
      if (wanted) setLoaded({ source, face });
    });
    return () => {
      wanted = false;
    };
  }, [source]);
  return loaded?.source === source ? loaded.face : null;
}

/** A font in a shared typeface: a few dozen bytes, so left to the collector. */
export function useSharedFont(source: Source, size: number) {
  const face = useSharedTypeface(source);
  return useMemo(() => (face ? Skia.Font(face, size) : null), [face, size]);
}
