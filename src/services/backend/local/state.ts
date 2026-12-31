/** What `LocalBackend` keeps on the device, and nothing else. */
import {
  isProfileVisibility,
  type Collection,
  type CollectionId,
  type Friendship,
  type ItemId,
  type SharedTick,
} from '@/core';

import type { Agreement, CommentTarget, MyProfile, ReportReason, ReportSubject } from '../types';

export interface PendingCode {
  /** SHA-256 of salt and code. The code itself is never stored. */
  hash: string;
  salt: string;
  expiresAt: number;
  triesLeft: number;
}

export interface StoredGroupList {
  /** The group's own list. On accounts from before 31 December 2026 it was whoever's list was shared: see `World.syncGroup`. */
  listId: CollectionId;
  /** The list it was made from, or itself. Missing on those accounts, until they are next looked at. */
  originId?: CollectionId;
  /** Only on lists from then: ticks by others from before this did not mean that everybody did it. */
  since?: string;
  addedBy: string;
  /** Kept so the group still has its items if the person deletes their copy. */
  snapshot?: Collection;
  ticks: Record<ItemId, SharedTick>;
  /** See `reconcileShared`. */
  inStep: ItemId[];
}

export interface StoredGroup {
  id: string;
  name: string;
  ownerId: string;
  members: { userId: string; joinedAt: string }[];
  invites: { userId: string; invitedBy: string; at: string }[];
  lists: StoredGroupList[];
}

export interface StoredComment {
  id: string;
  target: CommentTarget;
  /** What it was on, in words, for the export. */
  about: string;
  authorId: string;
  body: string;
  at: string;
}

/** Something a demo person will do later. See `behaviour.ts`. */
export type PlannedEvent = { id: string; dueAt: number } & (
  | { does: 'send-request'; personId: string }
  | { does: 'accept-request'; personId: string }
  | { does: 'accept-invite'; personId: string; groupId: string }
  | { does: 'reply'; personId: string; target: CommentTarget; about: string; body: string }
);

/** `privacyVersion` is not kept twice: it comes from `agreed`. */
export type StoredProfile = Omit<MyProfile, 'privacyVersion'>;

export interface Account {
  id: string;
  kind: 'account' | 'guest';
  /** Salted hash: finds the account again without keeping the address. */
  emailHash: string | null;
  /** Hash of the current session token; null when signed out. */
  tokenHash: string | null;
  profile: StoredProfile;
  /** Which wording was accepted, and when. Missing on accounts from before this was kept. */
  agreed?: Agreement | null;
  /** Links with demo people, by their id. */
  friendships: Record<string, Friendship>;
  /** Friend requests that were turned down, for `ASK_AGAIN_MS`. Missing on accounts from before this was kept. */
  turnedDown?: { requesterId: string; addresseeId: string; at: string }[];
  /** Friend requests of my own that I took back, for `ASK_AGAIN_AFTER_TAKING_BACK_MS`. Missing likewise. */
  tookBack?: { addresseeId: string; at: string }[];
  groups: StoredGroup[];
  /** Comments made since sign-up: the person's own and replies to them. */
  comments: StoredComment[];
  /** Ids of comments and community lists the person reported. */
  hidden: string[];
  reports: { subject: ReportSubject; reason: ReportReason; details: string; at: string }[];
  saved: Record<string, string>;
  published: {
    id: string;
    listId: CollectionId;
    description: string;
    interests: string[];
    publishedAt: string;
    collection: Collection;
  }[];
  badges: { badgeId: string; at: string }[];
  planned: PlannedEvent[];
  /** Has been given their first friends and groups. */
  welcomed: boolean;
}

export interface LocalState {
  version: 1;
  /** Mixed into every hash, so hashes from two devices cannot be matched. */
  deviceSalt: string;
  /** The demo data's "today": fixed, so nobody's history moves about. */
  demoEpoch: number;
  codes: Record<string, PendingCode>;
  /** Times of rate-limited actions, by action and subject. */
  uses: Record<string, number[]>;
  accounts: Account[];
}

/** Someone's own profile, as they are given it. */
export function myProfile({ profile, agreed }: Account): MyProfile {
  return { ...profile, privacyVersion: agreed?.privacyVersion ?? null };
}

/** What is kept under exactly this key. `record[key]` also finds "constructor". */
export function ownValue<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

// --- Reading it back ------------------------------------------------------------------

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number => Number.isFinite(value);
const isDate = (value: unknown): value is string => isText(value) && Number.isFinite(Date.parse(value));
const has = (value: Raw, ...keys: string[]) => keys.every((key) => isText(value[key]));

/** The entries of a list that are as they should be. A list that is not one is empty. */
const those = <T>(value: unknown, isSound: (one: Raw) => boolean): T[] =>
  (Array.isArray(value) ? value.filter((one) => isRecord(one) && isSound(one)) : []) as T[];
const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter(isText) : []);
const entriesOf = <T>(value: unknown, isSound: (one: unknown) => boolean): Record<string, T> =>
  Object.fromEntries(
    Object.entries(isRecord(value) ? value : {}).filter(([, one]) => isSound(one)),
  ) as Record<string, T>;

function isTarget(value: unknown): boolean {
  if (!isRecord(value) || !isText(value.listId)) return false;
  if (value.on === 'community-list') return true;
  return value.on === 'item' && isText(value.itemId) && (isText(value.groupId) || isText(value.owner));
}

function isCollection(value: unknown): boolean {
  return (
    isRecord(value) && has(value, 'id', 'title', 'kind', 'formId') &&
    isRecord(value.wording) && has(value.wording, 'done', 'todo', 'noun') &&
    Array.isArray(value.items) && value.items.every((item) => isRecord(item) && has(item, 'id', 'title'))
  );
}

function isPlanned(event: Raw): boolean {
  if (!has(event, 'id', 'personId') || !isNumber(event.dueAt)) return false;
  switch (event.does) {
    case 'send-request':
    case 'accept-request':
      return true;
    case 'accept-invite':
      return isText(event.groupId);
    case 'reply':
      return isTarget(event.target) && has(event, 'about', 'body');
    default:
      return false;
  }
}

/** A block outlives damage to the rest of its record: it is there for safety. */
function repairLinks(value: unknown, myId: string): Account['friendships'] {
  const links = entriesOf<Raw>(value, isRecord);
  for (const [id, link] of Object.entries(links)) {
    const sound = has(link, 'requesterId', 'addresseeId') && isDate(link.createdAt);
    if (link.status === 'blocked') {
      const blockedBy = texts(link.blockedBy);
      links[id] = {
        ...link,
        requesterId: isText(link.requesterId) ? link.requesterId : myId,
        addresseeId: isText(link.addresseeId) ? link.addresseeId : id,
        createdAt: isDate(link.createdAt) ? link.createdAt : new Date(0).toISOString(),
        blockedBy: blockedBy.length > 0 ? blockedBy : [myId],
      };
    } else if (!sound || (link.status !== 'pending' && link.status !== 'accepted')) {
      delete links[id];
    }
  }
  return links as unknown as Account['friendships'];
}

function repairGroup(group: Raw): StoredGroup {
  const lists = those<StoredGroupList>(group.lists, (list) => has(list, 'listId', 'addedBy'));
  return {
    ...(group as unknown as StoredGroup),
    members: those(group.members, (one) => isText(one.userId) && isDate(one.joinedAt)),
    invites: those(group.invites, (one) => has(one, 'userId', 'invitedBy') && isDate(one.at)),
    lists: lists.map(({ snapshot, originId, since, ...list }) => ({
      ...list,
      ...(isText(originId) && originId ? { originId } : {}),
      ...(isDate(since) ? { since } : {}),
      ...(isCollection(snapshot) ? { snapshot } : {}),
      ticks: entriesOf(list.ticks, (tick) => isRecord(tick) && isText(tick.by) && isDate(tick.at)),
      inStep: texts(list.inStep),
    })),
  };
}

function repairProfile(value: unknown, id: string): StoredProfile {
  const raw = isRecord(value) ? value : {};
  const textOr = <T>(field: unknown, otherwise: T) => (isText(field) ? field : otherwise);
  return {
    ...raw,
    id,
    username: textOr(raw.username, null),
    displayName: textOr(raw.displayName, ''),
    avatarId: textOr(raw.avatarId, null),
    titleId: textOr(raw.titleId, null),
    bio: textOr(raw.bio, ''),
    interests: texts(raw.interests),
    createdAt: isDate(raw.createdAt) ? raw.createdAt : new Date(0).toISOString(),
    ageConfirmedAt: isDate(raw.ageConfirmedAt) ? raw.ageConfirmedAt : null,
    // Anything unknown goes back to private.
    profileVisibility: isProfileVisibility(raw.profileVisibility) ? raw.profileVisibility : 'private',
    shareActivity: raw.shareActivity === true,
  };
}

/**
 * Put right what is missing or damaged, keeping everything that is sound. Null
 * when it cannot be told whose account it is.
 */
function repairAccount(raw: unknown): Account | null {
  if (!isRecord(raw) || !isText(raw.id) || !raw.id) return null;
  const { id, kind } = raw;
  if (kind !== 'account' && kind !== 'guest') return null;
  const { agreed } = raw;
  const isAgreement = isRecord(agreed) && has(agreed, 'privacyVersion', 'at') &&
    (agreed.termsVersion === null || isText(agreed.termsVersion));
  return {
    id,
    kind,
    emailHash: isText(raw.emailHash) ? raw.emailHash : null,
    tokenHash: isText(raw.tokenHash) ? raw.tokenHash : null,
    agreed: isAgreement ? (agreed as unknown as Agreement) : null,
    profile: repairProfile(raw.profile, id),
    friendships: repairLinks(raw.friendships, id),
    turnedDown: those(raw.turnedDown, (one) => has(one, 'requesterId', 'addresseeId') && isDate(one.at)),
    tookBack: those(raw.tookBack, (one) => has(one, 'addresseeId') && isDate(one.at)),
    groups: those<Raw>(raw.groups, (group) => has(group, 'id', 'name', 'ownerId')).map(repairGroup),
    comments: those(raw.comments, (one) =>
      has(one, 'id', 'authorId', 'body', 'about') && isDate(one.at) && isTarget(one.target)),
    hidden: texts(raw.hidden),
    reports: those(raw.reports, (one) =>
      has(one, 'reason', 'details', 'at') && isRecord(one.subject) && has(one.subject, 'type', 'id')),
    saved: entriesOf(raw.saved, isText),
    published: those<Raw & Account['published'][number]>(raw.published, (one) =>
      has(one, 'id', 'listId', 'description') && isDate(one.publishedAt) && isCollection(one.collection),
    ).map((one) => ({ ...one, interests: texts(one.interests) })),
    badges: those(raw.badges, (one) => isText(one.badgeId) && isDate(one.at)),
    planned: those(raw.planned, isPlanned),
    welcomed: raw.welcomed === true,
  };
}

/**
 * Read saved state. Every account is checked and repaired, so that one damaged
 * part cannot stop the rest from working or from being deleted. State that is
 * unreadable, or from another version, is dropped.
 */
export function parseState(saved: string | null, now: number): LocalState | null {
  if (!saved) return null;
  try {
    const state: unknown = JSON.parse(saved);
    // Without its salt no account could be signed in to again.
    if (!isRecord(state) || state.version !== 1 || !Array.isArray(state.accounts)) return null;
    if (!isText(state.deviceSalt) || !state.deviceSalt) return null;
    return {
      version: 1,
      deviceSalt: state.deviceSalt,
      demoEpoch: isNumber(state.demoEpoch) ? state.demoEpoch : now,
      codes: entriesOf(state.codes, (code) =>
        isRecord(code) && has(code, 'hash', 'salt') && isNumber(code.expiresAt) && isNumber(code.triesLeft)),
      uses: entriesOf(state.uses, (times) => Array.isArray(times) && times.every(isNumber)),
      accounts: state.accounts.flatMap((account) => repairAccount(account) ?? []),
    };
  } catch {
    return null;
  }
}
