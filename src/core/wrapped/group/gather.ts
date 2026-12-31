/**
 * A group's lists, read once, in the same shape one person's are: each tick the
 * group made becomes a thing done on a list, so that everything the solo stats
 * know how to count can be counted here too. Who made each tick is kept beside.
 *
 * What is passed over, always: lists that belong to another group; lists that
 * do not sound like ones to look back on (nobody's own switch is asked: a
 * group's story is the same for all of them); a tick on a thing the list no longer has; a tick with no date that can
 * be read. A tick by somebody who is not a member who has joined (they left,
 * are blocked, or were only invited) is counted, and nobody is named for it.
 */
import type { Collection, CollectionId, Entry, ItemId, Tracker } from '../../types';
import { gather, type Gathered, type Tick } from '../gather';

import { creditKey, type Credit, type GroupWrappedInput, type MemberRef } from './types';

export interface GroupGathered {
  g: Gathered;
  /** Members who have joined, in the order of their names. */
  members: MemberRef[];
  /** Who ticked it, if they can be named. */
  by(tick: Tick): MemberRef | null;
  credit(tick: Tick): Credit;
  credits: Record<string, string>;
  /** Named members who ticked something in the period, in the order of their names. */
  voices: MemberRef[];
  /** Ticks in the period by nobody who can be named. */
  unnamed: number;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name.trim();
const key = (text: string) => text.toLowerCase();

/** By name, and by id where two names are the same: never by where the device is. */
export const byName = (a: MemberRef, b: MemberRef) =>
  key(a.name) < key(b.name) ? -1 : key(a.name) > key(b.name) ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

/** Members who have joined, each under the shortest name that tells them apart. */
export function membersOf(input: Pick<GroupWrappedInput, 'members'>): MemberRef[] {
  const joined = new Map<string, string>();
  for (const { person, role } of input.members) {
    if (role !== 'invited' && !joined.has(person.id)) joined.set(person.id, person.displayName);
  }
  const firsts = new Map<string, number>();
  for (const name of joined.values()) firsts.set(key(firstName(name)), (firsts.get(key(firstName(name))) ?? 0) + 1);
  return [...joined]
    .map(([id, name]) => ({ id, name: (firsts.get(key(firstName(name))) ?? 0) > 1 ? name.trim() : firstName(name) }))
    .sort(byName);
}

export function gatherGroup(input: GroupWrappedInput): GroupGathered {
  const members = membersOf(input);
  const known = new Map(members.map((member) => [member.id, member]));
  const collections: Collection[] = [];
  const trackers: Record<CollectionId, Tracker> = {};
  const makers = new Map<string, MemberRef>();

  for (const { groupId, list, ticks } of input.lists) {
    if (groupId !== input.group.id || Object.hasOwn(trackers, list.id)) continue;
    const entries = Object.create(null) as Record<ItemId, Entry>;
    for (const { id } of list.items) {
      const tick = Object.hasOwn(ticks, id) ? ticks[id] : undefined;
      if (!tick || typeof tick.at !== 'string') continue;
      // The tick and its day, and nothing else: a group's list holds no more.
      entries[id] = { itemId: id, status: 'done', doneAt: tick.at };
      const maker = tick.by ? known.get(tick.by.id) : undefined;
      if (maker) makers.set(creditKey(list.id, id), maker);
    }
    collections.push({ ...list, ranked: false });
    trackers[list.id] = {
      collectionId: list.id,
      entries,
      queue: list.items.map(({ id }) => id).filter((id) => !entries[id]),
      ratings: { loved: [], liked: [], meh: [] },
      customItems: [],
    };
  }

  const g = gather({ period: input.period, collections, trackers, now: input.now, timeZone: input.timeZone });
  const by = ({ ref }: Tick) => makers.get(creditKey(ref.collectionId, ref.itemId)) ?? null;
  const ticked = new Set(g.ticks.map((tick) => by(tick)?.id));
  // Only what was really counted is credited: a tick that could not be read is in neither.
  const credits: Record<string, string> = {};
  for (const tick of g.ever) {
    const maker = by(tick);
    if (maker) credits[creditKey(tick.ref.collectionId, tick.ref.itemId)] = maker.id;
  }
  return {
    g,
    members,
    by,
    credit: (tick) => ({ thing: tick.ref, by: by(tick) }),
    credits,
    voices: members.filter(({ id }) => ticked.has(id)),
    unnamed: g.ticks.filter((tick) => by(tick) === null).length,
  };
}
