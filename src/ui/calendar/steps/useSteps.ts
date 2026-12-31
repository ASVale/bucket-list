import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { Step } from '@/core/calendar';

import { useStepHistory } from './history';

export interface Steps {
  steps: readonly Step[];
  /** Open something over what is there. */
  open: (step: Step) => void;
  /** Something else in the place of the last one: the next day, or the next thing. */
  swap: (step: Step) => void;
  /** Undo the last. */
  back: () => void;
  /** Undo them all, and then do this. */
  close: (then?: () => void) => void;
}

/** What is open over the calendar, one on another: a day, then a thing in it. Back undoes one at a time. */
export function useSteps(start: readonly Step[] = []): Steps {
  const [{ taken, depth }, set] = useState({ taken: start, depth: start.length });
  const after = useRef<(() => void) | null>(null);
  // Steps gone back over are kept, for a browser's Forward.
  const gone = useCallback((left: number) => set((was) => (left === was.depth ? was : { ...was, depth: Math.min(left, was.taken.length) })), []);
  const { onto, back } = useStepHistory(depth, gone);

  useEffect(() => {
    if (depth > 0) return;
    after.current?.();
    after.current = null;
  }, [depth]);

  const steps = useMemo(() => taken.slice(0, depth), [taken, depth]);
  return useMemo<Steps>(() => ({
    steps,
    open: (step) => {
      set({ taken: [...taken.slice(0, depth), step], depth: depth + 1 });
      onto(depth + 1);
    },
    swap: (step) => set({ taken: [...taken.slice(0, depth - 1), step], depth }),
    back: () => {
      if (depth > 0) back(1);
    },
    close: (then) => {
      if (depth === 0) then?.();
      else {
        after.current = then ?? null;
        back(depth);
      }
    },
  }), [steps, taken, depth, onto, back]);
}
