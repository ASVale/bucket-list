import type { SharedValue } from 'react-native-reanimated';

import type { Spot } from './menu';

/** How long a finger rests on a list before it comes away. Long enough not to be a slow tap, or a scroll about to start. */
export const HOLD_MS = 350;
/** A finger that has gone no further than this has not moved. */
export const STILL = 8;

/** What can be done with the lists of a page by hand. See `useCarry.ts`. */
export interface Carry {
  /** Where the finger is, in the window. */
  finger: SharedValue<Spot>;
  /** Picks a list up, from where it was taken hold of. */
  lift: (id: string, from: Spot) => void;
  /** Lets go of it where it is. */
  drop: (at: Spot) => void;
  /** Lets go of it, and everything is as it was. */
  putBack: () => void;
}

export interface GripProps {
  id: string;
  carry: Carry;
  /** Held and let go of again without being moved. */
  onHeld: (at: Spot) => void;
}
