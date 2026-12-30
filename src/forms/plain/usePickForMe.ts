import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { candidatesFor, type ItemId, type ItemView, type PickPool } from '@/core';
import { haptic } from '@/forms/shared/haptics';

export interface PickState {
  pool: PickPool | null;
  phase: 'choosing' | 'shuffling' | 'picked';
  /** The title showing on the slip while names go past, then the pick. */
  title: string;
  id: ItemId | null;
}

const CHOOSING: PickState = { pool: null, phase: 'choosing', title: '', id: null };

/** Milliseconds each name stays up: quick at first, then slowing to a stop. */
const BEATS = [60, 60, 70, 85, 105, 135, 175, 230, 300];

interface PickForMeOptions {
  items: ItemView[];
  pick: (pool?: PickPool) => ItemView | null;
  /** The pick is known: bring its row on screen while the names go past. */
  onChosen: (id: ItemId) => void;
  /** The names have stopped: circle it. */
  onLanded: (id: ItemId) => void;
}

export function usePickForMe({ items, pick, onChosen, onLanded }: PickForMeOptions) {
  const reduced = useReducedMotion();
  const [state, setState] = useState<PickState>(CHOOSING);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const reset = useCallback(() => {
    stop();
    setState(CHOOSING);
  }, [stop]);

  const roll = (pool: PickPool) => {
    stop();
    const chosen = pick(pool);
    if (!chosen) return;
    onChosen(chosen.id);

    const land = () => {
      haptic.thud();
      setState({ pool, phase: 'picked', title: chosen.title, id: chosen.id });
      onLanded(chosen.id);
      AccessibilityInfo.announceForAccessibility?.(`Picked ${chosen.title}`);
    };
    const others = candidatesFor(items, { pool }).filter((item) => item.id !== chosen.id);
    if (reduced || others.length === 0) {
      setState({ pool, phase: 'shuffling', title: '', id: null });
      timer.current = setTimeout(land, 200);
      return;
    }

    let at = Math.floor(Math.random() * others.length);
    const stride = 1 + Math.floor(others.length / 7);
    const beat = (index: number) => {
      if (index === BEATS.length) return land();
      haptic.step();
      at = (at + stride) % others.length;
      setState({ pool, phase: 'shuffling', title: others[at].title, id: null });
      timer.current = setTimeout(() => beat(index + 1), BEATS[index]);
    };
    beat(0);
  };

  return { state, roll, reset };
}
