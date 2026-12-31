/**
 * The year's picture, made once when it is asked for and kept while the
 * finale is on screen: the bytes that are saved or sent, and an address for
 * showing those same bytes, so that what is saved is what was seen.
 *
 * Nothing here imports Skia. The painting is fetched through `withEngine`,
 * which in a browser waits for the drawing engine first.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { withEngine } from '@/forms/shared/engine';

import type { MantelModel } from './mantelModel';

/** 4 to 5: the picture's width over its height. The same as `PICTURE` in `mantel.ts`, which cannot be imported here. */
export const PICTURE_SHAPE = 1080 / 1350;

export type YearPicture =
  /** Not asked for yet. */
  | { state: 'idle' }
  | { state: 'making' }
  | { state: 'ready'; png: Uint8Array<ArrayBuffer>; uri: string }
  | { state: 'failed' };

/** Somewhere an `Image` can read the bytes from, and how to give it back. */
function shown(png: Uint8Array<ArrayBuffer>): { uri: string; free(): void } {
  if (Platform.OS === 'web') {
    const uri = URL.createObjectURL(new Blob([png], { type: 'image/png' }));
    return { uri, free: () => URL.revokeObjectURL(uri) };
  }
  // On a phone the bytes go to the image as text: no file is written until the person saves or sends.
  let binary = '';
  const STEP = 0x8000;
  for (let at = 0; at < png.length; at += STEP) binary += String.fromCharCode(...png.subarray(at, at + STEP));
  return { uri: `data:image/png;base64,${btoa(binary)}`, free: () => {} };
}

/**
 * `wanted` false: nothing is made (the card is waiting behind another). When
 * it turns true the picture is made, once, `after` milliseconds later: the
 * painting takes a moment and must not land on the frames of a card arriving.
 * `again` is for after a failure.
 */
export function useYearPicture(model: MantelModel | null, wanted: boolean, after = 60): YearPicture & { again(): void } {
  const [picture, setPicture] = useState<YearPicture>({ state: 'idle' });
  const [attempt, setAttempt] = useState(0);
  const held = useRef<{ free(): void } | null>(null);
  const made = useRef<{ model: MantelModel; attempt: number } | null>(null);

  useEffect(() => {
    if (!wanted || !model) return;
    // Turned back to: the picture already made for this year is still the picture.
    if (made.current?.model === model && made.current.attempt === attempt) return;
    let live = true;
    setPicture({ state: 'making' });
    const start = setTimeout(() => {
      withEngine(() => import('./makePicture'))
        .then(({ yearPicture }) => yearPicture(model))
        .then((png) => {
          if (!live) return;
          const place = shown(png);
          held.current?.free();
          held.current = place;
          made.current = { model, attempt };
          setPicture({ state: 'ready', png, uri: place.uri });
        })
        .catch(() => {
          if (live) setPicture({ state: 'failed' });
        });
    }, Math.max(60, after));
    return () => {
      live = false;
      clearTimeout(start);
    };
  }, [model, wanted, attempt, after]);

  // When the screen goes, so does the picture.
  useEffect(
    () => () => {
      held.current?.free();
      held.current = null;
    },
    [],
  );

  const again = useCallback(() => setAttempt((now) => now + 1), []);
  return { ...picture, again };
}
