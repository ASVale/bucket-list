/** Which badges appear on a profile. One rule, for the invented people and the real one. */
import { badgeById, BADGES, isThankYou } from '@/core/rewards/catalogue';
import type { Rarity } from '@/core/rewards/types';

import type { ProfileBadge } from '../types';

const SHOWN = 4;
const RARITY: Record<Rarity, number> = { common: 0, uncommon: 1, scarce: 2, rare: 3 };
const catalogue = new Map(BADGES.map((badge) => [badge.id, badge]));

/** Whether other people may see a badge. A thank-you for shared lists is the owner's alone. */
export function isPublicBadge(badgeId: string): boolean {
  const known = badgeById(badgeId);
  return !known || !isThankYou(known.measure);
}

/**
 * The best few, rarest first. Hidden badges are left out: seeing one on a
 * profile would give the surprise away. So are private ones.
 */
export function bestBadges(earned: readonly ProfileBadge[]): ProfileBadge[] {
  return earned
    .flatMap((badge) => {
      const known = catalogue.get(badge.badgeId);
      const tier = known?.tiers[badge.tier - 1];
      return known && tier && !known.hidden && isPublicBadge(badge.badgeId) ? [{ badge, rarity: RARITY[tier.rarity] }] : [];
    })
    .sort((a, b) => b.rarity - a.rarity || b.badge.tier - a.badge.tier)
    .slice(0, SHOWN)
    .map(({ badge }) => badge);
}
