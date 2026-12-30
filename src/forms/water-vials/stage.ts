import type { SharedValue } from 'react-native-reanimated';

import type { Look } from './look';

/** What is being carried across the rack, above the shelves. */
export interface Carried {
  look: Look;
  /** The move it belongs to; `progress` runs from `key - 1` to `key`. */
  key: number;
  from: number;
  to: number;
  wasFilled: boolean;
  isFilled: boolean;
}

/**
 * Every value that moves, shared by the shelves, the carried vial and the
 * gestures. Exactly one vial can be pouring, one carried and one picked at a
 * time, which is why these are single values and not one set per vial.
 */
export interface Stage {
  /** Seconds. Stands still when nobody is touching the rack. */
  clock: SharedValue<number>;
  /** Slope every surface leans to: phone tilt, plus slosh from scrolling. */
  slosh: SharedValue<number>;
  /** Ripple height in points. */
  chop: SharedValue<number>;
  /** 0–1: how much the water sways of its own accord. */
  calm: SharedValue<number>;
  scrollY: SharedValue<number>;
  viewHeight: SharedValue<number>;

  /** The vial being filled, from the first drop until it is back in the rack. */
  pouringId: SharedValue<string | null>;
  /** 0–1 of that vial's own level. */
  pour: SharedValue<number>;
  bubbles: SharedValue<number>;
  cork: SharedValue<number>;
  corkY: SharedValue<number>;

  carried: SharedValue<Carried | null>;
  /** Whole numbers are rest; see `Carried.key`. Never goes back to 0. */
  progress: SharedValue<number>;

  pickedId: SharedValue<string | null>;
  lift: SharedValue<number>;
}
