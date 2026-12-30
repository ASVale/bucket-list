import { useCallback, useEffect, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

import { whenStill } from '../shared/turns';
import type { Wait } from './Laid';

/** Painted beyond the foot of the page, in pages, once it moves. */
const AHEAD = 1.5;
/** How long a list lies still before the next page is made ready. */
const IDLE_MS = 2500;

/**
 * What is painted, by how far down the page it is. At first only what can be
 * seen; once that is finished and nobody is waiting, the next page, a little at
 * a time; and from then on a page and a half ahead of the finger.
 */
export function useReached(page: string, height: number) {
  const [at, setAt] = useState({ page, pages: 1, idle: false });
  // Another tab is another page, and starts at its top.
  const { pages, idle } = at.page === page ? at : { pages: 1, idle: false };
  const reach = useCallback((to: number, resting: boolean) => {
    setAt((was) => {
      const now = was.page === page ? was : { page, pages: 1, idle: false };
      const next = { page, pages: Math.max(now.pages, to), idle: now.idle || resting };
      return now === was && next.pages === was.pages && next.idle === was.idle ? was : next;
    });
  }, [page]);
  useEffect(() => {
    // Still, and then still for a good while longer.
    let stop = whenStill(() => {
      stop = whenStill(() => reach(1, true), IDLE_MS);
    }, IDLE_MS / 2);
    return () => stop();
  }, [reach]);
  const onScroll = useCallback(({ nativeEvent: { contentOffset: { y } } }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (y > 0) reach(Math.ceil((y / Math.max(1, height) + 1 + AHEAD) * 2) / 2, false);
  }, [reach, height]);
  const waitAt = useCallback((offset: number): Wait => (
    offset < pages * height ? false : idle && offset < 2 * height ? 'idle' : 'yet'
  ), [pages, idle, height]);
  return { waitAt, onScroll };
}
