/**
 * Who may see what. This is the single source of truth: the on-device backend
 * calls these functions, and the database's row-level security must give the
 * same answers. Screens never decide visibility themselves.
 */
import type { Visibility } from '../types';

/**
 * How the viewer stands to the owner. `blocked` means either of them has
 * blocked the other.
 */
export type Relationship = 'self' | 'friend' | 'stranger' | 'blocked';

/** Who may see a person's bio, interests, lists and activity. */
export type ProfileVisibility = 'private' | 'friends' | 'public';

/** Who may see a list and progress on it. A new one starts as `public`: see `showNewList` in `src/state/social.ts`. */
export type ListVisibility = Visibility;

const PROFILE_VISIBILITIES: Record<ProfileVisibility, true> = { private: true, friends: true, public: true };
const LIST_VISIBILITIES: Record<ListVisibility, true> = { private: true, groups: true, friends: true, group: true, public: true };

/** For values from outside the type checker: saved data, or a service. */
export const isProfileVisibility = (value: unknown): value is ProfileVisibility =>
  typeof value === 'string' && Object.hasOwn(PROFILE_VISIBILITIES, value);
export const isListVisibility = (value: unknown): value is ListVisibility =>
  typeof value === 'string' && Object.hasOwn(LIST_VISIBILITIES, value);

export interface PrivacyChoices {
  profileVisibility: ProfileVisibility;
  shareActivity: boolean;
}

/** What a new account starts with. Sharing is always an explicit choice. */
export const DEFAULT_PRIVACY: PrivacyChoices = {
  profileVisibility: 'private',
  shareActivity: false,
};

export interface Viewer {
  relationship: Relationship;
  /** The viewer belongs to the group the list is shared with. */
  inGroup?: boolean;
}

/**
 * The name card: username, display name, avatar and title. Anyone can see it
 * (it labels comments and requests) unless one has blocked the other.
 */
export function canSeeCard(viewer: Viewer): boolean {
  return viewer.relationship !== 'blocked';
}

/**
 * The rest of the profile, and everything below: what is allowed is named, so
 * that an unknown setting shows nothing. Bio, interests, friends in common, lists.
 */
export function canSeeProfile(viewer: Viewer, owner: PrivacyChoices): boolean {
  switch (viewer.relationship) {
    case 'self':
      return true;
    case 'blocked':
      return false;
    case 'friend':
      return owner.profileVisibility === 'friends' || owner.profileVisibility === 'public';
    case 'stranger':
      return owner.profileVisibility === 'public';
  }
}

/**
 * Should the person turn up in a search by the start of a name, or in
 * suggestions? A private profile is only found by typing its exact username.
 */
export function canBeDiscovered(viewer: Viewer, owner: PrivacyChoices): boolean {
  const { profileVisibility } = owner;
  return canSeeCard(viewer) && (profileVisibility === 'friends' || profileVisibility === 'public');
}

/**
 * A person's list and their progress on it. The list's own setting decides:
 * sharing a list with friends is a choice in itself, whatever the profile says.
 * Notes are not part of what friends or the public are shown. A group is told of a
 * person's own list only through its own: see `canTellGroups` and `told.ts`.
 */
export function canSeeTracker(viewer: Viewer, visibility: ListVisibility): boolean {
  if (viewer.relationship === 'self') return true;
  if (viewer.relationship === 'blocked') return false;
  switch (visibility) {
    case 'private':
    case 'groups':
      return false;
    case 'friends':
      return viewer.relationship === 'friend';
    case 'group':
      return viewer.inGroup === true;
    case 'public':
      return true;
    default:
      return false;
  }
}

/**
 * Whether the groups whose lists are linked to this one are told what is done on it, when,
 * how it was and what its owner wrote. Only what is named, so an unknown setting tells nothing.
 */
export const canTellGroups = (visibility: ListVisibility | undefined): boolean =>
  visibility === 'groups' || visibility === 'friends' || visibility === 'public';

/** Whether anybody can open the list itself, other than the person whose it is. */
export const isOpenToOthers = (visibility: ListVisibility | undefined): boolean =>
  visibility === 'friends' || visibility === 'group' || visibility === 'public';

/** A group, its members and its lists are visible to its members only. */
export function canSeeGroup(isMember: boolean): boolean {
  return isMember;
}

/**
 * One line of someone's activity. They must share activity, let this viewer see
 * their profile, and (if it is about a list) let them see that list.
 */
export function canSeeActivity(
  viewer: Viewer,
  owner: PrivacyChoices,
  listVisibility?: ListVisibility,
): boolean {
  if (viewer.relationship === 'self') return true;
  if (owner.shareActivity !== true || !canSeeProfile(viewer, owner)) return false;
  return listVisibility === undefined || canSeeTracker(viewer, listVisibility);
}

/** A comment: the thing it is on must be visible, and its author not blocked. */
export function canSeeComment(author: Viewer, canSeeTarget: boolean): boolean {
  return canSeeTarget && author.relationship !== 'blocked';
}
