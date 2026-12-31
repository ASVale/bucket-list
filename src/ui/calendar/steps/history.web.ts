import { useEffect, useMemo, useRef } from 'react';

import type { StepHistory } from './history';

export type { StepHistory };

/** Under the router's own marks in the browser's history, which it takes no notice of. */
const MARK = 'calendar';
const marked = (): number => {
  const depth: unknown = (window.history.state as Record<string, unknown> | null)?.[MARK];
  return typeof depth === 'number' ? depth : 0;
};

/**
 * In a browser each step is a place in its history at the same address, so that
 * its Back undoes one at a time and then leaves the calendar as it would have.
 * Going to an item's page and back passes over them: they are where they were.
 */
export function useStepHistory(depth: number, gone: (left: number) => void): StepHistory {
  const now = useRef(depth);
  useEffect(() => {
    now.current = depth;
  }, [depth]);
  useEffect(() => {
    const onPop = () => gone(marked());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [gone]);
  return useMemo(() => ({
    onto: (to) => window.history.pushState({ ...(window.history.state as object | null), [MARK]: to }, ''),
    back: (by) => {
      // Opened with something open already, or after a reload: there is no place to go back to.
      if (marked() === now.current && marked() >= by) window.history.go(-by);
      else gone(Math.max(0, now.current - by));
    },
  }), [gone]);
}
