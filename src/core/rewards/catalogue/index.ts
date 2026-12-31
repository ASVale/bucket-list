import { flags } from '@/config/flags';

import type { Award, AvatarUnlock, Badge, Measure, Title, UnlockRule } from '../types';

import { AVATARS } from './avatars';
import { AWARDS } from './awards';
import { BADGES as EVERY_BADGE } from './badges';
import { TITLES } from './titles';

export { AVATARS, DEFAULT_AVATAR } from './avatars';
export { AWARDS } from './awards';
export { DEFAULT_TITLE, TITLES } from './titles';

const byId = <T extends { id: string }>(list: readonly T[]) =>
  new Map(list.map((entry) => [entry.id, entry]));

/** The badges there are to earn. Those for being on time wait while due dates are off. */
export const BADGES: readonly Badge[] = flags.dueDates ? EVERY_BADGE : EVERY_BADGE.filter(({ family }) => family !== 'dates');

const badges = byId(EVERY_BADGE);
const awards = byId(AWARDS);
const titles = byId(TITLES);
const avatars = byId(AVATARS);

export const badgeById = (id: string): Badge | undefined => badges.get(id);
export const awardById = (id: string): Award | undefined => awards.get(id);
export const titleById = (id: string): Title | undefined => titles.get(id);
export const avatarById = (id: string): AvatarUnlock | undefined => avatars.get(id);

/**
 * Whether something is earned by other people taking copies of your lists.
 * There is no popularity here: these are a private thank-you, so say no
 * numbers about them and never show them to anyone else.
 */
export const isThankYou = (measure: Measure): boolean =>
  'total' in measure && measure.total === 'saved-by-others';

/** A tier's instruction with its number filled in: "Visit 25 countries." */
export function howTo(badge: Badge, tier: number): string {
  const { goal, how } = badge.tiers[tier - 1];
  return (how ?? badge.how).replace('{n}', String(goal));
}

/** "Well Stamped II"; just the name for a badge with one tier. */
export function badgeName(badge: Badge, tier: number): string {
  return badge.tiers.length > 1 ? `${badge.name} ${badge.tiers[tier - 1].label}` : badge.name;
}

/**
 * How a title or avatar is come by, for a locked one's caption. A badge that is
 * a surprise is not given away.
 */
export function ruleText(rule: UnlockRule): string {
  switch (rule.by) {
    case 'free':
      return 'Yours from the start.';
    case 'level':
      return `Reach level ${rule.level}.`;
    case 'badge': {
      const badge = badges.get(rule.badgeId);
      if (!badge) return '';
      return badge.hidden ? 'Comes with a surprise.' : howTo(badge, rule.tier);
    }
    case 'award':
      return awards.get(rule.awardId)?.how ?? '';
  }
}
