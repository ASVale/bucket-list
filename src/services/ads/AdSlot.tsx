import { flags } from '@/config/flags';

import type { AdPlacement } from './policy';

export interface AdSlotProps {
  placement: AdPlacement;
  /** How many results or feed entries are above this slot. */
  itemsBefore: number;
  /** When this person started (`createdAt` on their profile). Unknown: no ad. */
  usingSince: string | null | undefined;
}

/**
 * A place an advertisement could go. It is nothing at all, not even a gap,
 * unless `flags.ads` is on, the person is not a member, and the placement
 * policy allows it.
 */
export function AdSlot(props: AdSlotProps) {
  if (!flags.ads) return null;
  // Loaded only here, so while the switch is off no ad code runs at all.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { default: OpenSlot } = require('./OpenSlot') as typeof import('./OpenSlot');
  return <OpenSlot {...props} />;
}
