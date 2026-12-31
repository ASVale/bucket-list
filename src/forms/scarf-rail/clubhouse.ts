import type { SkTypeface } from '@shopify/react-native-skia';
import { createContext, useContext, useEffect } from 'react';
import { Easing, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { NavigationContext } from 'expo-router/react-navigation';

import type { Collection, ItemView } from '@/core';
import type { Artwork } from '@/services/lookup';

import type { PullFrom, PullOutHandle } from '../shared/PullOut';
import type { Metrics } from './metrics';
import type { Look } from './pattern';
import type { RailWords } from './wording';

/** What everything on the wall needs to know. */
export interface Clubhouse {
  m: Metrics;
  words: RailWords;
  /** What is knitted into each one's scarf. */
  lookOf(item: ItemView): Look;
  collection: Collection;
  /** The club's own badge, where one is known of. */
  badgeOf(item: ItemView): Artwork | undefined;
  /** The number on its hook. */
  hookOf(item: ItemView): number;
  /** For weaving names with. Null until it is in: wait, and do not weave a blank. */
  face: SkTypeface | null;
  /** 0 to 1 as a draught goes along the wall. 0 is still. */
  gust: SharedValue<number>;
  pull: PullOutHandle<ItemView>;
  /** A finger is on it: what it turns into had better be painted. */
  ready(item: ItemView): void;
  take(item: ItemView, from: PullFrom, as: 'scarf' | 'tag' | 'held'): void;
  /** Its tag has been held long enough: up goes the scarf. */
  hang(item: ItemView): void;
  /** On to the shortlist with it. */
  list(item: ItemView): void;
}

const Context = createContext<Clubhouse | null>(null);
export const ClubhouseProvider = Context.Provider;

export function useClubhouse(): Clubhouse {
  const room = useContext(Context);
  if (!room) throw new Error('useClubhouse needs a ClubhouseProvider');
  return room;
}

export const GUST_MS = 3000;

/**
 * Somebody has come in and left the door open: now and then everything on the
 * rails stirs, one after another. In between nothing moves, and it costs nothing.
 */
export function useGust(still: boolean): SharedValue<number> {
  const gust = useSharedValue(0);
  const navigation = useContext(NavigationContext);
  useEffect(() => {
    if (still) return;
    let timer: ReturnType<typeof setTimeout>;
    const blow = (wait: number) => {
      timer = setTimeout(() => {
        if (navigation?.isFocused() ?? true) {
          gust.set(0);
          gust.set(withTiming(1, { duration: GUST_MS, easing: Easing.linear }));
        }
        blow(9000 + Math.random() * 7000);
      }, wait);
    };
    blow(1400);
    return () => {
      clearTimeout(timer);
      gust.set(0);
    };
  }, [still, gust, navigation]);
  return gust;
}

/** How far something swings at this moment of the draught, in degrees. `along`: how far along the rail it is. */
export function swing(gust: number, along: number, most: number, late = 0): number {
  'worklet';
  if (gust <= 0 || gust >= 1) return 0;
  const own = Math.min(1, Math.max(0, gust * 1.25 - along * 0.2 - late * 0.05));
  return Math.sin(own * 17 - late) * Math.sin(own * Math.PI) * (1 - own * 0.5) * most;
}
