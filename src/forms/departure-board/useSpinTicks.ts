import { useEffect } from 'react';

import { haptic } from '../shared/haptics';
import { SPIN_MS } from './scene';

const TICKS = 14;

/** The clatter under the finger: ticks that slow down with the flaps. */
export function useSpinTicks(spinning: boolean, roll: number, reduced: boolean) {
  useEffect(() => {
    if (!spinning || reduced) return;
    const timers = Array.from({ length: TICKS }, (_, index) =>
      setTimeout(haptic.step, SPIN_MS * (1 - Math.pow(1 - index / TICKS, 1 / 1.55))),
    );
    return () => timers.forEach(clearTimeout);
  }, [spinning, roll, reduced]);
}
