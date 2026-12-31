import type { Href } from 'expo-router';

/** The parts of settings, top to bottom. */
export type SectionId = 'account' | 'notifications' | 'privacy' | 'lists' | 'membership' | 'about' | 'developer';

export const LABELS: Record<SectionId, string> = {
  account: 'Account',
  notifications: 'Notifications',
  privacy: 'Privacy',
  lists: 'Lists',
  membership: 'Membership',
  about: 'About',
  developer: 'Developer',
};

/** Test switches and the demo inbox: never in a release build, whatever its backend. */
export const showDeveloper = __DEV__;

/** Pages inside a part rather than on the menu. */
const FILED: Record<string, SectionId> = {
  export: 'privacy',
  pictures: 'privacy',
  'delete-account': 'privacy',
  'privacy-policy': 'privacy',
  terms: 'about',
  licences: 'about',
  sources: 'about',
};

/** Which part a settings page is in, from the last part of its address. */
export function sectionOf(page: string | undefined): SectionId {
  if (page && page in LABELS) return page as SectionId;
  return FILED[page ?? ''] ?? 'account';
}

/** Membership is its own screen, outside settings. */
export const pathOf = (section: SectionId) =>
  (section === 'membership' ? '/premium' : `/settings/${section}`) as Href;
