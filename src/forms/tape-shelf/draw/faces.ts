import { ArchivoNarrow_700Bold } from '@expo-google-fonts/archivo-narrow/700Bold';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { PermanentMarker_400Regular } from '@expo-google-fonts/permanent-marker/400Regular';
import type { SkTypeface } from '@shopify/react-native-skia';
import { useLayoutEffect, useMemo } from 'react';

import { useSharedTypeface } from '../../shared/typeface';
import type { Hand } from '../look';
import { C } from '../palette';
import { lettersReady } from './warm';
import type { Pen } from './writing';

/** The faces that are drawn with, not typed: both people's writing, and the printer's. */
export interface Faces {
  marker: SkTypeface;
  biro: SkTypeface;
  print: SkTypeface;
}

/** Null until all three are in. */
export function useFaces(): Faces | null {
  const marker = useSharedTypeface(PermanentMarker_400Regular);
  const biro = useSharedTypeface(Caveat_700Bold);
  const print = useSharedTypeface(ArchivoNarrow_700Bold);
  const faces = useMemo(() => (marker && biro && print ? { marker, biro, print } : null), [marker, biro, print]);
  useLayoutEffect(() => {
    if (faces) lettersReady(faces);
  }, [faces]);
  return faces;
}

/** Each person's pen. Caveat is small for its size, so it is written larger. */
export function penOf(faces: Faces, hand: Hand, size: number, pencil = false): Pen {
  return {
    face: faces[hand],
    hand,
    colour: pencil ? C.pencil : hand === 'biro' ? C.biro : C.marker,
    size: hand === 'biro' ? size * 1.36 : size,
  };
}
