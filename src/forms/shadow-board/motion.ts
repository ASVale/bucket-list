import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import type { ItemId } from '@/core';

/** How long the lamp swings before it settles on its choice. */
export const SWING_MS = 1750;
/** How long a hung tool rocks on its hooks. */
export const ROCK_MS = 640;
/** How long everything else on the board trembles after it lands. */
export const KNOCK_MS = 1000;

/** What every slot on the board listens to. All of it lives on the UI thread. */
export interface BoardMotion {
  scrollY: SharedValue<number>;
  /** 0–1, for ever, while a late tag needs something to sway to. */
  sway: SharedValue<number>;
  /** 0–1 after a tool lands, and where on the board that was. */
  knock: SharedValue<number>;
  knockX: SharedValue<number>;
  knockY: SharedValue<number>;
  /** The outline that is lit up, and how brightly. */
  litId: SharedValue<ItemId | null>;
  lit: SharedValue<number>;
}

export const MotionContext = createContext<BoardMotion | null>(null);

export function useBoardMotion(): BoardMotion {
  const motion = useContext(MotionContext);
  if (!motion) throw new Error('A slot was drawn off the board');
  return motion;
}

/**
 * Worklet. Degrees a thing hanging on the board is thrown by a tool landing at
 * `far` points away, `t` of the way through the tremble.
 */
export function trembleAt(t: number, far: number, most: number): number {
  'worklet';
  if (t <= 0 || t >= 1) return 0;
  // The knock takes a moment to travel along the board.
  const late = Math.max(0, t - far / 2600);
  return most * Math.exp(-far / 150) * Math.exp(-4 * late) * Math.sin(late * 30) * (1 - t);
}

/** Worklet. Degrees a tool is off true, `t` of the way through its rocking. */
export function rockAt(t: number, from: number): number {
  'worklet';
  return from * Math.exp(-3.6 * t) * Math.cos(t * Math.PI * 4.6) * (1 - t);
}
