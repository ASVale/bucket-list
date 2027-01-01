/** "Give me everything" and "forget everything". */
import { ASK_AGAIN_AFTER_TAKING_BACK_MS, ASK_AGAIN_MS, hasShortlist, isCopy, isExamplePicture, pictureFile, toViews, visitsOf, type Entry, type ItemPicture, type RecipeDetails, type Telling } from '@/core';

import { WEB_NAMES as MAP_NAMES } from '@/forms/table-map/keyRules';
import { NO_CHOICES, readChoices as readMapChoices } from '@/forms/table-map/keyStore';
import { INDEX_KEY, isListKey } from '@/state/saving';

import type { DataExport, ExportedList, ReportSubject } from '../types';
import type { Engine } from './engine';
import type { OwnList } from './lists';
import { demoCommentAuthor } from './demoComments';
import { demoPerson } from './people';
import { INVITATION_KEY, KEY_PREFIX, SERVER_SESSION_KEY, STATE_KEY, WEB_SESSION_KEY } from './ports';
import type { Account } from './state';
import type { World } from './world';

type EraseHook = () => void | Promise<void>;
const eraseHooks = new Set<EraseHook>();

/**
 * Run something when the account is deleted, for anything in memory that would
 * otherwise be written back. Saved data itself needs no hook: every key starting
 * with "bucket-list" is removed. The app's stores are in `otherStores.ts`.
 * Returns an undo.
 */
export function onErase(hook: EraseHook): () => void {
  eraseHooks.add(hook);
  return () => eraseHooks.delete(hook);
}

/**
 * Clear what is kept outside the saved keys: painted artwork, which is a copy of what
 * the lists say. Every one is tried, and then a failure is passed on, because nobody
 * may be told that everything has gone when it has not.
 */
export async function runEraseHooks(): Promise<void> {
  const failures: unknown[] = [];
  for (const hook of eraseHooks) {
    try {
      await hook();
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length > 0) throw failures[0];
}

async function ourKeys(engine: Engine): Promise<string[]> {
  return (await engine.options.storage.getAllKeys()).filter((key) => key.startsWith(KEY_PREFIX));
}

/**
 * Leave the device as if the app had just been installed. With `evenIfDamaged`,
 * a store that cannot be reset does not stop what is saved from being removed, and
 * neither does something kept elsewhere that will not go: that is reported at the end.
 */
export async function eraseEverything(engine: Engine, { evenIfDamaged = false } = {}): Promise<void> {
  const { lists, storage, session } = engine.options;
  let left: { error: unknown } | null = null;
  // Stores first: resetting one saves its empty state, which then goes too.
  for (const reset of [() => lists.erase(), () => engine.options.resetOtherStores()]) {
    try {
      await reset();
    } catch (error) {
      if (!evenIfDamaged) throw error;
    }
  }
  try {
    await runEraseHooks();
  } catch (error) {
    if (!evenIfDamaged) throw error;
    left = { error };
  }
  for (let pass = 0; pass < 3; pass++) {
    const keys = await ourKeys(engine);
    if (keys.length === 0 && pass > 0) break;
    for (const key of keys) await storage.removeItem(key);
  }
  if ((await ourKeys(engine)).length > 0) throw new Error('Some data could not be erased');
  // The session goes last, so that if anything above failed it can be retried.
  await session.clear();
  engine.reset();
  if (left) throw left.error;
}

/** Only their own: a drawing that came with an example is the app's, and there is no file of it to send. */
const exportPicture = (title: string, picture: ItemPicture | undefined) =>
  picture && !isExamplePicture(picture.id) ? { picture: { file: pictureFile(title, picture), addedAt: picture.addedAt } } : {};
const withoutKind = ({ kind: _kind, ...recipe }: RecipeDetails) => recipe;

function exportVisits(title: string, entry: Entry | undefined): Pick<ExportedList['items'][number], 'visits'> {
  const visits = visitsOf(entry).map(({ at, note, picture }) => ({
    at,
    ...(note ? { comment: note } : {}),
    ...exportPicture(title, picture),
  }));
  return visits.length > 0 ? { visits } : {};
}

function exportMarks(entry: Entry | undefined): Pick<ExportedList['items'][number], 'keptFromGroups' | 'copied'> {
  const named = (is: (field: Telling) => boolean) => [...(is('note') ? ['note' as const] : []), ...(is('sentiment') ? ['rating' as const] : [])];
  const keptFromGroups = named((field) => entry?.held?.[field] !== undefined);
  const copied = named((field) => isCopy(entry, field));
  return { ...(keptFromGroups.length > 0 && { keptFromGroups }), ...(copied.length > 0 && { copied }) };
}

export function exportList(own: OwnList): ExportedList {
  const typedIn = new Set(own.tracker.customItems.map((item) => item.id));
  const shortlistedAt = new Map(Object.entries((hasShortlist(own.collection) && own.tracker.shortlistedAt) || {}));
  return {
    title: own.collection.title,
    visibility: own.visibility,
    ...(typeof own.tracker.lookBack === 'boolean' ? { onYourCalendar: own.tracker.lookBack } : {}),
    items: toViews(own.collection, own.tracker).map((view) => ({
      title: view.title,
      status: view.status === 'done' ? 'done' : 'to do',
      ...(view.doneAt ? { doneAt: view.doneAt } : {}),
      ...(view.sentiment ? { howWasIt: view.sentiment } : {}),
      ...(view.note ? { note: view.note } : {}),
      ...exportMarks(own.tracker.entries[view.id]),
      ...exportPicture(view.title, view.picture),
      // From the entry and not the view, so that any kept from before a tick was undone are there too.
      ...exportVisits(view.title, own.tracker.entries[view.id]),
      ...(view.shortlisted && hasShortlist(own.collection) ? { onShortlist: true as const } : {}),
      ...(shortlistedAt.has(view.id) ? { shortlistedAt: shortlistedAt.get(view.id) } : {}),
      ...(view.details ? { recipe: withoutKind(view.details) } : {}),
      ...(typedIn.has(view.id) ? { addedByYou: true as const } : {}),
      ...(own.tracker.entries[view.id]?.from === 'example' ? { fromExample: true as const } : {}),
      ...(own.tracker.entries[view.id]?.viaGroup ? { fromYourGroup: true as const } : {}),
    })),
  };
}

/** Held, but not exported. Shown to the person as it is, so in plain words. */
export const OMITTED: DataExport['omitted'] = [
  {
    what: 'The token that keeps you signed in',
    why: 'Anyone who had it could sign in as you.',
  },
  {
    what: 'A Google Maps key, if you added one to show Google’s map',
    why: 'It is a key to your Google account’s allowance of maps, not something about you. Anyone who had it could use that allowance up.',
  },
  {
    what: 'Scrambled copies of your email address, sign-in token and sign-in code, and the random value used to scramble them',
    why: 'They are there for security, and publishing them would weaken it. Your email address is given in full.',
  },
  {
    what: 'The words of comments and replies by other people, including any you reported',
    why: 'They belong to the people who wrote them.',
  },
  {
    what: 'When other people joined your groups, and invitations between other people',
    why: 'That is about them, not you.',
  },
  {
    what: 'Other accounts that have signed in on this device',
    why: 'Each person can download their own after signing in.',
  },
  {
    what: 'Reminders already planned with your phone',
    why: 'They are made from your lists and reminder choices, which are both here.',
  },
  {
    what: 'What the invented people in this demo will do next',
    why: 'It is part of the demo, not something you told us.',
  },
];

/** Whatever else is kept here, by key, without the secrets. */
export async function storedOnDevice({ storage, lists }: Pick<Engine['options'], 'storage' | 'lists'>): Promise<Record<string, unknown>> {
  const stored: Record<string, unknown> = {};
  for (const key of (await storage.getAllKeys()).filter((one) => one.startsWith(KEY_PREFIX))) {
    // The first is written out in readable form elsewhere; the others keep somebody signed in.
    if (key === STATE_KEY || key === WEB_SESSION_KEY || key.startsWith(SERVER_SESSION_KEY)) continue;
    // Whoever has it can use it: it is for one person.
    if (key === INVITATION_KEY) continue;
    // A Google Maps key (in a browser it is kept here; on a phone, in the keychain): never exported.
    if (key === MAP_NAMES.key) continue;
    // In many pieces, some of them out of reach from here: see below.
    if (isListKey(key)) continue;
    const value = await storage.getItem(key);
    if (value === null) continue;
    try {
      stored[key] = JSON.parse(value);
    } catch {
      stored[key] = value;
    }
  }
  // Which map was chosen for a list of places: on a phone it is in the keychain, beside the key.
  const mapChoices = await readMapChoices();
  if (!(MAP_NAMES.choices in stored) && JSON.stringify(mapChoices) !== JSON.stringify(NO_CHOICES)) {
    stored[MAP_NAMES.choices] = mapChoices;
  }
  const storedLists = await lists.stored();
  if (storedLists) stored[INDEX_KEY] = storedLists;
  return stored;
}

export async function exportEverything(engine: Engine, world: World, me: Account): Promise<DataExport> {
  const session = engine.session!;
  const { ageConfirmedAt, createdAt, ...profile } = me.profile;
  const username = (id: string) => (id === me.id ? (profile.username ?? 'you') : (demoPerson(id)?.username ?? 'someone'));
  const links = Object.entries(me.friendships);
  const iso = (at: number) => new Date(at).toISOString();
  const inWords = ({ type, id }: ReportSubject): string => {
    if (type === 'user') return username(id);
    if (type === 'community-list') return world.entry(id)?.title ?? id;
    const author = me.comments.find((one) => one.id === id)?.authorId ?? demoCommentAuthor(id);
    return author ? `A comment by ${username(author)}` : 'A comment';
  };
  const pendingCode = me.emailHash ? engine.data.codes[me.emailHash] : undefined;

  const otherStoredData = await storedOnDevice(engine.options);

  const groups = await Promise.all(
    me.groups.map(async (group) => {
      const member = group.members.some((one) => one.userId === me.id);
      const role: DataExport['groups'][number]['role'] = !member
        ? 'invited'
        : group.ownerId === me.id ? 'owner' : 'member';
      return {
        name: group.name,
        role,
        joinedAt: group.members.find((one) => one.userId === me.id)?.joinedAt ?? null,
        members: member ? group.members.map((one) => username(one.userId)) : [],
        invitations: group.invites
          .filter((one) => one.userId === me.id || one.invitedBy === me.id)
          .map((one) => ({ to: username(one.userId), from: username(one.invitedBy), at: one.at })),
        lists: !member ? [] : await Promise.all(
          group.lists.map(async (list) => {
            const collection = await world.resolve(list.listId, list);
            const titles = new Map(collection?.items.map((item) => [item.id, item.title]));
            return {
              title: collection?.title ?? '',
              addedBy: username(list.addedBy),
              yourOwnList: world.linkedTo(list.listId)?.collection.title ?? null,
              items: collection?.items.map((item) => item.title) ?? [],
              ticks: Object.entries(list.ticks).map(([itemId, tick]) => ({
                item: titles.get(itemId) ?? itemId,
                by: username(tick.by),
                at: tick.at,
              })),
            };
          }),
        ),
      };
    }),
  );

  return {
    app: 'Bucket List',
    schemaVersion: 1,
    exportedAt: engine.iso(),
    about:
      'Everything Bucket List holds about you, apart from what is listed under "omitted" with the reason. Times are in UTC.',
    omitted: OMITTED,
    account: {
      kind: me.kind,
      email: session.email,
      createdAt,
      ageConfirmedAt,
      agreed: me.agreed ?? null,
      signedInSince: session.startedAt,
      pendingCode: pendingCode
        ? { expiresAt: iso(pendingCode.expiresAt), triesLeft: pendingCode.triesLeft }
        : null,
    },
    profile,
    lists: engine.options.lists.all().map(exportList),
    friends: links
      .filter(([, link]) => link.status === 'accepted')
      .map(([id, link]) => ({
        username: username(id),
        displayName: demoPerson(id)?.displayName ?? '',
        since: link.acceptedAt ?? link.createdAt,
      })),
    friendRequests: links
      .filter(([, link]) => link.status === 'pending')
      .map(([id, link]) => ({
        direction: link.requesterId === me.id ? 'sent' : 'received',
        username: username(id),
        at: link.createdAt,
      })),
    friendRequestsTurnedDown: (me.turnedDown ?? [])
      .filter((one) => one.addresseeId === me.id && Date.parse(one.at) > engine.now() - ASK_AGAIN_MS)
      .map((one) => ({ username: username(one.requesterId), at: one.at })),
    friendRequestsTakenBack: (me.tookBack ?? [])
      .filter((one) => Date.parse(one.at) > engine.now() - ASK_AGAIN_AFTER_TAKING_BACK_MS)
      .map((one) => ({ username: username(one.addresseeId), at: one.at })),
    blocked: links
      .filter(([, link]) => link.blockedBy?.includes(me.id))
      .map(([id, link]) => ({ username: username(id), since: link.createdAt })),
    groups,
    comments: me.comments
      .filter((comment) => comment.authorId === me.id)
      .map(({ about, body, at }) => ({ on: about, body, at })),
    reports: me.reports.map(({ subject, reason, details, at }) => ({
      about: subject.type,
      what: inWords(subject),
      id: subject.id,
      reason,
      details,
      at,
    })),
    hiddenFromYou: me.hidden.map((id) => ({
      what: inWords({ type: world.entry(id) ? 'community-list' : 'comment', id }),
      id,
    })),
    savedCommunityLists: Object.entries(me.saved).map(([id, savedAt]) => ({
      title: world.entry(id)?.title ?? id,
      savedAt,
    })),
    publishedLists: me.published.map((list) => ({
      title: list.collection.title,
      description: list.description,
      interests: list.interests,
      publishedAt: list.publishedAt,
      items: list.collection.items,
    })),
    badgesShared: me.badges,
    rewards: engine.options.rewards(),
    limitedActions: Object.entries(engine.data.uses).flatMap(([key, times]) => {
      const [action = '', subject] = key.split(':');
      const you = subject === me.id || (me.emailHash !== null && subject === me.emailHash);
      if (!you && subject !== 'device') return [];
      return [{ action, countedFor: you ? 'you' : 'this device', at: times.map(iso) } as const];
    }),
    otherStoredData,
  };
}
