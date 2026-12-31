import type { SharedValue } from 'react-native-reanimated';

import type { Collection, ItemView, Stats } from '@/core';

/**
 * What each miniature object is given to draw itself with. It says the list's name and nothing else: what is
 * done, and what is left, only colours the picture.
 */
export interface MiniatureProps {
  collection: Collection;
  /** Null until saved progress has loaded; the space for it is kept. */
  stats: Stats | null;
  next: ItemView | null;
  /** The most recently done item, for objects that wear its colours. */
  latest: ItemView | null;
  /** The next few to do, for objects that show where they are. */
  todo?: readonly ItemView[];
  /** Everything done, latest first, for objects that show where each one is. */
  done?: readonly ItemView[];
  /** A group's copy of a list: in the second of the design's own colours, to be told from your own of the same name. */
  ours?: boolean;
  /** Makes no difference any more: there is one drawing of each, at any size. */
  compact?: boolean;
  width: number;
  height: number;
  /** 0 at rest, 1 held down. Each object answers it in its own way. */
  press: SharedValue<number>;
}
