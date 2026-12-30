import type { ComponentType } from 'react';

/**
 * Where an unlocked badge, title or level is presented, over everything else.
 *
 * HAND-OFF. `CeremonyHost`, from `src/ui/rewards/Ceremony.tsx`, appears here by
 * itself once that file exists (save this one if the dev server does not
 * notice). It draws nothing until something unlocks, and waits while a sheet or
 * onboarding is open.
 */
let Host: ComponentType | null = null;
try {
  // A `require` in a `try` is the one import Metro allows to be missing.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Host = require('../rewards/Ceremony').CeremonyHost ?? null;
} catch {
  Host = null;
}

export function CeremonySlot() {
  return Host ? <Host /> : null;
}
