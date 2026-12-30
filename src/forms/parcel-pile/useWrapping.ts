import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import type { ItemId } from '@/core';

import { haptic } from '../shared/haptics';
import { WRAP_MS } from './motion';

/**
 * Wrapping one where it lies. The host hears of it once the bow is on; it then
 * stays in the pile, wrapped, until the person looks at something else, so that
 * nothing jumps from under their finger.
 */
export function useWrapping(tick: (id: ItemId) => void) {
  const [wrapping, setWrapping] = useState<ItemId | null>(null);
  const [justWrapped, setJustWrapped] = useState<ReadonlyMap<ItemId, number>>(() => new Map());
  const reduced = useReducedMotion();
  const going = useRef<{ id: ItemId; timer: ReturnType<typeof setTimeout> } | null>(null);
  const latest = useRef(tick);
  useEffect(() => {
    latest.current = tick;
  }, [tick]);

  const finish = useCallback(() => {
    const now = going.current;
    if (!now) return;
    going.current = null;
    clearTimeout(now.timer);
    setWrapping(null);
    latest.current(now.id);
  }, []);
  // Leaving in the middle does not lose it.
  useEffect(() => finish, [finish]);

  const wrap = useCallback(
    (id: ItemId, place: number) => {
      finish();
      haptic.tap();
      setWrapping(id);
      setJustWrapped((now) => new Map(now).set(id, place));
      going.current = { id, timer: setTimeout(finish, reduced ? 260 : WRAP_MS) };
    },
    [finish, reduced],
  );
  const tidy = useCallback(() => {
    finish();
    setJustWrapped(new Map());
  }, [finish]);
  /** Not wrapped after all, if the bow is not on yet. */
  const cancel = useCallback(() => {
    const now = going.current;
    if (!now) return;
    going.current = null;
    clearTimeout(now.timer);
    setWrapping(null);
    setJustWrapped((all) => new Map([...all].filter(([id]) => id !== now.id)));
  }, []);
  return { wrapping, justWrapped, wrap, tidy, cancel };
}
