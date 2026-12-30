import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import type { ItemId } from '@/core';

/** A finger resting this long starts to lift the mat. */
export const HOLD_STARTS_MS = 150;
/** Let go before this and it was only a slow tap. */
export const TAP_ENDS_MS = 260;
/** How long the edge of the mat takes to come up; about 0.55 s in all. */
export const LIFT_MS = 400;
/** Steps in "whose round?" and when, 0–1, each one is reached. */
export const RIFFLE_STEPS = 10;
export const RIFFLE_MS = 1150;
const GAPS = [1, 1, 1.05, 1.15, 1.35, 1.65, 2.1, 2.7, 3.5, 3.2];
const WHOLE = GAPS.reduce((sum, gap) => sum + gap, 0);
export const RIFFLE_AT = GAPS.map(
  (_, index) => GAPS.slice(0, index).reduce((sum, gap) => sum + gap, 0) / WHOLE,
);

/** What every mat on the bar listens to. */
export interface BarMotion {
  /** 0–1: how far the mat in the hand has been lifted by its edge. */
  lift: SharedValue<number>;
  /** 0–1: the knock through the bar when a mat lands, and where it landed. */
  knock: SharedValue<number>;
  knockX: SharedValue<number>;
  knockY: SharedValue<number>;
  /** 0–1 through the riffle, and the mats it passes over. */
  riffle: SharedValue<number>;
  riffleIds: SharedValue<ItemId[]>;
}

export const BarMotionContext = createContext<BarMotion | null>(null);

export function useBarMotion(): BarMotion {
  const motion = useContext(BarMotionContext);
  if (!motion) throw new Error('useBarMotion needs a BarMotionContext');
  return motion;
}
