/**
 * The week's three suggestions. Small, different from one another, and always
 * possible: each is drawn from what is really on the user's lists. Subjects
 * that need a plane or a season ticket are never set as a week's task, though
 * planning them (giving one a date) can be.
 */
import { flags } from '@/config/flags';

import { shortlistOf } from '../shortlist';
import { allItems } from '../tracker';
import type { Collection, CollectionId, Item, Tracker } from '../types';

import { weekIndex, zoneOffset, type TimeZone } from './calendar';
import { SMALLEST_LIST } from './points';
import { topicOf } from './topics';
import type { Quest, QuestKind, QuestProgress, RewardEvent, Topic } from './types';

export const QUESTS_A_WEEK = 3;

export interface QuestInput {
  /** Leave archived lists out. */
  collections: readonly Collection[];
  trackers: Readonly<Record<CollectionId, Tracker>>;
  /**
   * The same lists with only what the user did themselves (`ownTrackers`).
   * Leave out when it is all theirs.
   */
  own?: Readonly<Record<CollectionId, Tracker>>;
  now: Date;
  timeZone: TimeZone;
  /** Any text that stays the same for one user and differs between users. */
  seed: string;
}

/** Too much to ask of one week. */
const BIG_UNDERTAKINGS: readonly (Topic | null)[] = ['country', 'ground'];

/** Text to an evenly spread number from 0 up to 1. (FNV-1a with a final mix.) */
function chance(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

type Family = 'do' | 'reflect' | 'wander';
type Draft = Pick<Quest, 'goal' | 'collectionId' | 'itemIds'>;

interface Candidate {
  kind: QuestKind;
  family: Family;
  /** How often it should come up next to others in its family. */
  weight: number;
  /** Every list (or section) it could be about; one is chosen. */
  drafts: Draft[];
}

function candidatesFor({ collections, trackers, own = trackers }: QuestInput): Candidate[] {
  const onList: Record<string, Draft[]> = {
    tick: [], next: [], section: [], finish: [], checklist: [], pick: [], date: [], add: [],
  };
  let easyLeft = 0;
  let unrated = 0;
  let unnoted = 0;

  for (const collection of collections) {
    const tracker = trackers[collection.id];
    if (!tracker) continue;
    const collectionId = collection.id;
    const items = allItems(collection, tracker);
    const left: Item[] = [];
    let undated = 0;
    /** Some of it is not the user's doing, so finishing it could not be either. */
    let others = false;
    for (const item of items) {
      const entry = tracker.entries[item.id];
      if (entry?.status !== 'done') {
        left.push(item);
        if (!entry?.due) undated += 1;
      } else if (own[collectionId]?.entries[item.id]?.status !== 'done') {
        others = true;
      } else if (collection.kind !== 'checklist') {
        if (!entry.sentiment) unrated += 1;
        if (!entry.note) unnoted += 1;
      }
    }
    if (collection.kind === 'checklist') {
      if (!others && items.length >= SMALLEST_LIST && left.length > 0) {
        onList.checklist.push({ goal: 1, collectionId });
      }
      continue;
    }
    // Only a list with no fixed contents can want more on it: nobody can add
    // two new ones to the world's countries, or to the stages of a trail.
    if (collection.kind === 'queue' || collection.kind === 'record') {
      onList.add.push({ goal: 2, collectionId });
    }
    if (flags.dueDates && undated > 0) onList.date.push({ goal: 1, collectionId });
    // A journey is done in its order, so there is nothing to leave to luck.
    if (left.length >= 2 && collection.kind !== 'journey') onList.pick.push({ goal: 1, collectionId });
    if (left.length === 0 || BIG_UNDERTAKINGS.includes(topicOf(collection))) continue;

    easyLeft += left.length;
    onList.tick.push({ goal: 1, collectionId });
    if (collection.ranked) {
      const leftIds = new Set(left.map((item) => item.id));
      const chosen = shortlistOf(collection, tracker);
      const queue = tracker.queue.filter((id) => leftIds.has(id));
      const next = queue.find((id) => chosen?.has(id)) ?? queue[0];
      if (next) onList.next.push({ goal: 1, collectionId, itemIds: [next] });
    }
    if (others || collection.kind === 'record') continue;
    if (items.length > SMALLEST_LIST && left.length <= 3) {
      onList.finish.push({ goal: left.length, collectionId, itemIds: left.map(({ id }) => id) });
      continue;
    }
    const sections = new Map<string, { size: number; left: string[] }>();
    for (const { group } of items) {
      if (group) sections.set(group, { size: (sections.get(group)?.size ?? 0) + 1, left: [] });
    }
    for (const { id, group } of left) if (group) sections.get(group)!.left.push(id);
    for (const { size, left: ids } of sections.values()) {
      if (size > SMALLEST_LIST && ids.length >= 1 && ids.length <= 2) {
        onList.section.push({ goal: ids.length, collectionId, itemIds: ids });
      }
    }
  }

  const all: Candidate[] = [
    { kind: 'finish-list', family: 'do', weight: 4, drafts: onList.finish },
    { kind: 'finish-section', family: 'do', weight: 3, drafts: onList.section },
    { kind: 'tick-from-list', family: 'do', weight: 3, drafts: onList.tick },
    { kind: 'tick-next-up', family: 'do', weight: 2, drafts: onList.next },
    { kind: 'tick-any', family: 'do', weight: 1, drafts: easyLeft >= 3 ? [{ goal: 3 }] : [] },
    {
      kind: 'tick-two-lists',
      family: 'do',
      weight: 2,
      drafts: onList.tick.length >= 2 ? [{ goal: 2 }] : [],
    },
    { kind: 'finish-checklist', family: 'do', weight: 1, drafts: onList.checklist },
    { kind: 'rate', family: 'reflect', weight: 1, drafts: unrated >= 2 ? [{ goal: 2 }] : [] },
    { kind: 'note', family: 'reflect', weight: 1, drafts: unnoted >= 1 ? [{ goal: 1 }] : [] },
    { kind: 'pick', family: 'wander', weight: 4, drafts: onList.pick },
    { kind: 'set-date', family: 'wander', weight: 2, drafts: onList.date },
    // With nothing to add to, "write down three things" still works: make a list.
    {
      kind: 'add-items',
      family: 'wander',
      weight: 2,
      drafts: onList.add.length > 0 ? onList.add : [{ goal: 3 }],
    },
    { kind: 'create-list', family: 'wander', weight: 1, drafts: [{ goal: 1 }] },
    { kind: 'save-list', family: 'wander', weight: 1, drafts: [{ goal: 1 }] },
  ];
  return all.filter(({ drafts }) => drafts.length > 0);
}

/**
 * Three quests for the week `now` is in: something to do, something to look
 * back on and something a little different, as far as the user's lists allow.
 *
 * The same lists, seed and week always give the same three. Lists change during
 * a week, though, so make them once and keep them (the store does).
 */
export function weeklyQuests(input: QuestInput): Quest[] {
  const week = weekIndex(input.now.getTime(), zoneOffset(input.timeZone));
  const salt = `${input.seed}|${week}`;
  const candidates = candidatesFor(input)
    // Weighted shuffle: a higher weight pulls the draw towards 1.
    .map((candidate) => ({
      candidate,
      draw: Math.pow(chance(`${salt}|${candidate.kind}`), 1 / candidate.weight),
    }))
    .sort((a, b) => b.draw - a.draw)
    .map(({ candidate }) => candidate);

  const usedLists = new Set<CollectionId>();
  const chosen: Candidate[] = [];
  for (const family of ['do', 'reflect', 'wander'] as const) {
    const first = candidates.find((candidate) => candidate.family === family);
    if (first) chosen.push(first);
  }
  for (const candidate of candidates) {
    if (chosen.length >= QUESTS_A_WEEK) break;
    if (!chosen.includes(candidate)) chosen.push(candidate);
  }

  return chosen.map(({ kind, drafts }) => {
    const shuffled = drafts
      .map((draft, index) => ({
        draft,
        draw: chance(`${salt}|${kind}|${draft.collectionId}|${index}`),
      }))
      .sort((a, b) => b.draw - a.draw)
      .map(({ draft }) => draft);
    const draft =
      shuffled.find(({ collectionId }) => !collectionId || !usedLists.has(collectionId)) ??
      shuffled[0];
    if (draft.collectionId) usedLists.add(draft.collectionId);
    return { id: `${week}-${kind}`, week, kind, ...draft };
  });
}

/** How far along a quest is, read from the log's events for its week. */
export function questProgress(
  quest: Quest,
  events: readonly RewardEvent[],
  timeZone: TimeZone,
): QuestProgress {
  const offset = zoneOffset(timeZone);
  const wanted = quest.itemIds && new Set(quest.itemIds);
  /** What counts towards the goal. A set, so nothing counts twice. */
  const found = new Set<string>();
  const key = (event: { collectionId: string; itemId?: string }) =>
    `${event.collectionId}/${event.itemId ?? ''}`;

  for (const event of events) {
    if (weekIndex(event.at, offset) !== quest.week) continue;
    if (quest.collectionId && 'collectionId' in event && event.collectionId !== quest.collectionId) {
      continue;
    }
    switch (event.type) {
      case 'ticked':
      case 'unticked': {
        const isTickQuest = quest.kind.startsWith('tick-') || quest.kind === 'finish-list' || quest.kind === 'finish-section';
        if (!isTickQuest || event.repeat || (wanted && !wanted.has(event.itemId))) break;
        if (event.type === 'ticked') found.add(key(event));
        else found.delete(key(event));
        break;
      }
      case 'completed-list':
        if (quest.kind === 'finish-checklist' && event.repeat) found.add(event.collectionId);
        break;
      case 'rated':
        if (quest.kind === 'rate') found.add(key(event));
        break;
      case 'noted':
        if (quest.kind === 'note') found.add(key(event));
        break;
      case 'took-randomiser-pick':
        if (quest.kind === 'pick') found.add(key(event));
        break;
      case 'set-due-date':
        if (quest.kind === 'set-date') found.add(key(event));
        break;
      case 'added-item':
        if (quest.kind === 'add-items') found.add(key(event));
        break;
      case 'created-list':
        if (quest.kind === 'create-list') found.add(event.collectionId);
        break;
      case 'saved-community-list':
        if (quest.kind === 'save-list') found.add(event.collectionId);
        break;
      default:
        break;
    }
  }
  const reached =
    quest.kind === 'tick-two-lists'
      ? new Set([...found].map((id) => id.slice(0, id.indexOf('/')))).size
      : found.size;
  const value = Math.min(reached, quest.goal);
  return { value, goal: quest.goal, done: value >= quest.goal };
}

const NUMBERS = ['no', 'one', 'two', 'three'];

/**
 * A quest as a sentence, in the words of the list it is about. `lists` is where
 * to look its list up; a list that has gone reads as "a list".
 */
export function questText(
  { kind, goal, collectionId, itemIds }: Quest,
  collections: readonly Collection[],
  trackers: Readonly<Record<CollectionId, Tracker>>,
): string {
  const collection = collections.find(({ id }) => id === collectionId);
  const tracker = collectionId ? trackers[collectionId] : undefined;
  const list = collection?.title ?? 'a list';
  const noun = collection?.wording.noun || 'thing';
  const count = NUMBERS[goal] ?? String(goal);
  const item =
    collection &&
    (tracker ? allItems(collection, tracker) : collection.items).find(
      ({ id }) => id === itemIds?.[0],
    );
  switch (kind) {
    case 'tick-from-list':
      return `Tick one ${noun} off ${list}.`;
    case 'tick-next-up':
      return `Do what’s next on ${list}${item ? `: ${item.title}` : ''}.`;
    case 'tick-any':
      return `Tick off any ${count} things.`;
    case 'tick-two-lists':
      return 'Tick something off two different lists.';
    case 'finish-section':
      return `Finish ${item?.group ?? 'a section'} on ${list}: ${count} to go.`;
    case 'finish-list':
      return `Finish ${list}: ${count} to go.`;
    case 'finish-checklist':
      return `Clear ${list} completely.`;
    case 'rate':
      return `Say how ${count} things were.`;
    case 'note':
      return 'Write a line about something you’ve done.';
    case 'pick':
      return `Let the randomiser choose from ${list}, and take its pick.`;
    case 'set-date':
      return `Put a date on something from ${list}.`;
    case 'add-items':
      return collection
        ? `Add ${count} new ones to ${list}.`
        : `Write down ${count} things you fancy doing.`;
    case 'create-list':
      return 'Start a list you haven’t got yet.';
    case 'save-list':
      return 'Borrow a list from the community.';
  }
}
