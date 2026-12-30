/**
 * What each tier can do, from `docs/monetisation.md` section 2. The test for
 * charging: "does it stop someone inviting, joining or finishing a list?" If
 * so it is free.
 */
import type { Entitlements, Tier } from './types';

const EVERYONE: readonly Tier[] = ['free', 'full-set', 'for-two'];
const MEMBERS: readonly Tier[] = ['full-set', 'for-two'];

const GRANTS = {
  /** As many lists and items as you like. Never capped. */
  'lists.unlimited': EVERYONE,
  /** The form that belongs to each topic: tickets, mats, vials. */
  'styles.own': EVERYONE,
  /** One extra style per topic, to try. */
  'styles.sample': EVERYONE,
  /** Every extra style. */
  'styles.all': MEMBERS,
  /** Early use of new forms. */
  'styles.early': MEMBERS,
  /** Playing with colours, wording and materials. */
  'studio.preview': EVERYONE,
  /** Keeping what you made and using it on a list. */
  'studio.save': MEMBERS,
  /** Sharing, groups, joining, comments. */
  sharing: EVERYONE,
  /** Groups above the free size. */
  'groups.large': MEMBERS,
  /** Fill-in regions and pins. */
  'maps.basic': EVERYONE,
  /** Extra map styles and the poster file. */
  'maps.styles': MEMBERS,
  /** Totals and progress. */
  'stats.totals': EVERYONE,
  /** All-time trends and comparisons. */
  'stats.trends': MEMBERS,
  /** The full year summary and its picture to share. */
  'year.summary': EVERYONE,
  /** The year book layout, past years and the print file. */
  'year.book': MEMBERS,
  /** Due dates, and one reminder for each. */
  'reminders.one': EVERYONE,
  /** Several, repeating or custom-timed reminders. */
  'reminders.custom': MEMBERS,
  /** Everything you have recorded, as data. Also a privacy commitment. */
  'export.data': EVERYONE,
  /** A designed PDF. */
  'export.pdf': MEMBERS,
  /** All app icons, papers and pens. A few are free. */
  'desk.all': MEMBERS,
  /** Titles, avatars, badges and levels: earned by everyone, sold to no one. */
  'rewards.earned': EVERYONE,
} as const satisfies Record<string, readonly Tier[]>;

export type Capability = keyof typeof GRANTS;

export const CAPABILITIES = Object.keys(GRANTS) as Capability[];

/** True if this person may use the capability. */
export function can(entitlements: Pick<Entitlements, 'tier'>, capability: Capability): boolean {
  return (GRANTS[capability] as readonly Tier[]).includes(entitlements.tier);
}

export function isFree(capability: Capability): boolean {
  return can({ tier: 'free' }, capability);
}

export function isMember(entitlements: Pick<Entitlements, 'tier'>): boolean {
  return entitlements.tier !== 'free';
}

/** Members never see an advertisement of any kind, house notices included. */
export function mayShowAds(entitlements: Pick<Entitlements, 'tier'>): boolean {
  return !isMember(entitlements);
}

/** Proposed in `docs/monetisation.md`; not enforced anywhere yet. */
export function groupSizeLimit(entitlements: Pick<Entitlements, 'tier'>): number {
  return can(entitlements, 'groups.large') ? 50 : 12;
}

/** `own` is the topic's form, `sample` its free extra, `extra` all the rest. */
export type StyleAccess = 'own' | 'sample' | 'extra';

/** May this person put a list into this style? */
export function canChooseStyle(entitlements: Pick<Entitlements, 'tier'>, style: StyleAccess): boolean {
  return style === 'own'
    ? can(entitlements, 'styles.own')
    : style === 'sample'
      ? can(entitlements, 'styles.sample')
      : can(entitlements, 'styles.all');
}

/**
 * Is a list drawn in this style, for everyone who opens it? One member on a
 * shared list is enough, so nobody meets a paywall inside a friend's list.
 * `people` is everyone on the list, the viewer included.
 */
export function listWearsStyle(people: readonly Pick<Entitlements, 'tier'>[], style: StyleAccess): boolean {
  return people.some((person) => canChooseStyle(person, style));
}
