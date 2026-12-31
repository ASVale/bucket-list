import { useEffect } from 'react';
import { BackHandler } from 'react-native';

export interface StepHistory {
  /** Another step was taken: there are `depth` now. */
  onto: (depth: number) => void;
  /** Go back by so many. `gone` takes them off. */
  back: (by: number) => void;
}

/** What Back does while something is open over the calendar. On a phone, Android's own. */
export function useStepHistory(depth: number, gone: (left: number) => void): StepHistory {
  useEffect(() => {
    if (depth === 0) return;
    const heard = BackHandler.addEventListener('hardwareBackPress', () => {
      gone(depth - 1);
      return true;
    });
    return () => heard.remove();
  }, [depth, gone]);
  return { onto: () => {}, back: (by) => gone(Math.max(0, depth - by)) };
}
