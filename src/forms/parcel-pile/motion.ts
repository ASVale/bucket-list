import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import type { ItemId } from '@/core';

/** The paper pulled the rest of the way, the ribbon run round, the bow set on it, and a moment to look. */
export const FOLD_MS = 420;
export const RIBBON_MS = 300;
export const BOW_AT = FOLD_MS + RIBBON_MS - 40;
export const WRAP_MS = BOW_AT + 620;
/** How long a pile is shaken for before one of them is pulled out. */
export const SHAKE_MS = 1450;

/** What every parcel listens to. */
export interface PileMotion {
  /** 0 to 1 through a shake. 0 when nothing is shaking. */
  shake: SharedValue<number>;
  /** The pile being shaken; null for all of them. */
  pile: SharedValue<string | null>;
  /** The one that goes on rattling after the rest have stopped. */
  chosen: SharedValue<ItemId | null>;
  /** 0 to 1 through a shake of the head: `refused` will not be touched while the parcels are disguised. */
  no: SharedValue<number>;
  refused: SharedValue<ItemId | null>;
  /** 0 to 1: `coming` has been pressed and is about to be pulled out. */
  lift: SharedValue<number>;
  coming: SharedValue<ItemId | null>;
}

export const MotionContext = createContext<PileMotion | null>(null);

export function usePileMotion(): PileMotion {
  const motion = useContext(MotionContext);
  if (!motion) throw new Error('A parcel was drawn outside the cupboard');
  return motion;
}

/** Worklet. How far to one side, in points, `t` of the way through saying no. */
export function noAt(t: number): number {
  'worklet';
  return t <= 0 || t >= 1 ? 0 : 7 * (1 - t) * Math.sin(t * Math.PI * 6);
}

/** Worklet. How hard a parcel is shaking, `t` of the way through: the others settle, the chosen one gets worse. */
export function shakeAt(t: number, chosen: boolean): number {
  'worklet';
  if (t <= 0 || t >= 1) return 0;
  const into = Math.min(1, t / 0.12);
  if (!chosen) return into * Math.max(0, 1 - t / 0.62);
  return t < 0.5 ? into : t < 0.62 ? 0.12 : 1.7 * Math.min(1, (1 - t) / 0.1);
}
