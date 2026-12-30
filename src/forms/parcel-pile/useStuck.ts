import { useCallback, useEffect, useRef, useState } from 'react';
import type { ViewInstance } from 'react-native';
import { Easing, useReducedMotion, withTiming } from 'react-native-reanimated';

import type { ItemId, ItemView } from '@/core';

import type { ListFormActions } from '../contract';
import { haptic } from '../shared/haptics';
import { SHAKE_MS, type PileMotion } from './motion';
import { groupOf } from './rows';

/**
 * "I'm stuck." The pile is shaken; all but one of them settle; that one is
 * pulled out. The host chooses from the whole list, so for one person's pile it
 * is asked again until it gives one of theirs, which keeps its promise not to
 * repeat itself until they have all come up.
 */
export function useStuck({ todo, ready, bring, motion, pick, nodeOf }: {
  todo: readonly ItemView[];
  /** Have its front painted. */
  ready(id: ItemId): void;
  bring(id: ItemId, from: ViewInstance | null): void;
  motion: PileMotion;
  pick: ListFormActions['pick'];
  nodeOf(id: ItemId): ViewInstance | null;
}) {
  const [picked, setPicked] = useState<ItemId | null>(null);
  const reduced = useReducedMotion();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => stop, [stop]);

  const { shake, pile, chosen } = motion;
  const shakeFor = useCallback(
    (whose: string | null) => {
      if (timers.current.length > 0) return;
      let found = pick('todo');
      for (let turn = 0; whose !== null && found && groupOf(found) !== whose && turn < todo.length * 2; turn++) found = pick('todo');
      if (!found || (whose !== null && groupOf(found) !== whose)) return void haptic.warned();
      const { id } = found;
      ready(id);
      const out = () => {
        timers.current = [];
        haptic.thud();
        setPicked(id);
        bring(id, nodeOf(id));
      };
      if (reduced) return void (timers.current = [setTimeout(out, 120)]);
      pile.set(whose);
      chosen.set(id);
      shake.set(0);
      shake.set(withTiming(1, { duration: SHAKE_MS, easing: Easing.linear }));
      const beats = [0, 0.1, 0.2, 0.32, 0.45, 0.64, 0.7, 0.76, 0.82, 0.88];
      timers.current = [...beats.map((at) => setTimeout(haptic.step, at * SHAKE_MS)), setTimeout(out, SHAKE_MS)];
    },
    [pick, todo, reduced, pile, chosen, shake, ready, bring, nodeOf],
  );
  /** Somebody is coming: let them lie. */
  const settle = useCallback(() => {
    stop();
    shake.set(0);
  }, [stop, shake]);
  return { shakeFor, settle, picked, forget: useCallback(() => setPicked(null), []) };
}
