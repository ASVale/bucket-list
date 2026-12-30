import type { ComponentType } from 'react';

export interface HomeStripProps {
  /** The width it has, margins already taken off. */
  width: number;
}

/**
 * The place at the top of the desk for the rewards strip: streak, level and
 * this week's three suggestions.
 *
 * HAND-OFF. Whoever builds it: export `HomeStrip`, taking `HomeStripProps`,
 * from `src/ui/rewards/HomeStrip.tsx`, and it appears here by itself; nothing
 * in this file needs to change (if the dev server does not notice the new file,
 * save this one). It should
 *  - bring its own bottom margin (16), and render null when it has nothing to say;
 *  - be drawn at once: do not wait for anything and then push the desk down;
 *  - use narrow selectors, since it stays mounted while other tabs are open.
 */
let Strip: ComponentType<HomeStripProps> | null = null;
try {
  // A `require` in a `try` is the one import Metro allows to be missing.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Strip = require('../rewards/HomeStrip').HomeStrip ?? null;
} catch {
  Strip = null;
}

export function RewardsSlot(props: HomeStripProps) {
  return Strip ? <Strip {...props} /> : null;
}
