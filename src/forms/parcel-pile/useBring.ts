import { useCallback, useEffect, useRef } from 'react';
import type { ViewInstance } from 'react-native';
import { withTiming } from 'react-native-reanimated';

import type { ItemId } from '@/core';

import type { PullFrom } from '../shared/PullOut';
import { paintFirst, type Sheet } from '../shared/sheets';
import type { PileMotion } from './motion';

/** After this it comes as it is: better a plain front than none. */
const PATIENCE_MS = 4000;

/**
 * Pulls one out once its front has been painted, so that it never turns round
 * blank. Until then it stands a little proud of its pile: it has been heard.
 */
export function useBring({ sheetsOf, take, motion }: {
  sheetsOf(id: ItemId): readonly Sheet[];
  take(id: ItemId, from?: PullFrom, options?: { tilt?: number }): void;
  motion: PileMotion;
}) {
  const { lift, coming } = motion;
  const letGo = useRef<(() => void) | null>(null);
  const waiting = useRef<(() => void) | null>(null);
  const latest = useRef(take);
  useEffect(() => {
    latest.current = take;
  }, [take]);

  /** Kept until another is wanted, so that they are still there when the front asks for them. */
  const ready = useCallback(
    (id: ItemId) => {
      const sheets = sheetsOf(id);
      const before = letGo.current;
      letGo.current = paintFirst(sheets);
      before?.();
      return sheets;
    },
    [sheetsOf],
  );

  const leave = useCallback(() => {
    waiting.current?.();
    waiting.current = null;
    lift.set(withTiming(0, { duration: 120 }));
  }, [lift]);

  const bring = useCallback(
    (id: ItemId, from: ViewInstance | null, tilt = 0) => {
      if (waiting.current) return;
      const sheets = ready(id);
      const go = () => {
        stop();
        waiting.current = null;
        lift.set(0);
        latest.current(id, from, { tilt });
      };
      const look = () => sheets.every(({ uri }) => uri) && go();
      const ears = sheets.map((sheet) => sheet.listen(look));
      const timer = setTimeout(go, PATIENCE_MS);
      const stop = () => {
        ears.forEach((off) => off());
        clearTimeout(timer);
      };
      if (sheets.every(({ uri }) => uri)) return go();
      waiting.current = stop;
      coming.set(id);
      lift.set(withTiming(1, { duration: 140 }));
    },
    [ready, lift, coming],
  );

  useEffect(
    () => () => {
      waiting.current?.();
      letGo.current?.();
    },
    [],
  );
  return { ready, bring, leave };
}
