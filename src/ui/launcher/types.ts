import type { SharedValue } from 'react-native-reanimated';

import type { Collection, ItemView, Stats } from '@/core';

/** What each miniature object is given to draw itself with. */
export interface MiniatureProps {
  collection: Collection;
  /** Null until saved progress has loaded; the space for it is kept. */
  stats: Stats | null;
  next: ItemView | null;
  /** The most recently done item, for objects that wear its colours. */
  latest: ItemView | null;
  /** The next few to do, soonest first, for objects with room to write them. */
  todo?: readonly ItemView[];
  /** Everything done, latest first, for objects that show where each one is. */
  done?: readonly ItemView[];
  /** The small version, for lists not used lately: title and count only. */
  compact?: boolean;
  width: number;
  height: number;
  /** 0 at rest, 1 held down. Each object answers it in its own way. */
  press: SharedValue<number>;
}
