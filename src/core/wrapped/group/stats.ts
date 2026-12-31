/**
 * Every stat a group's Wrapped can make. Like one person's, each maker returns
 * nothing when there is too little to go on: the least each needs is in
 * `GROUP_MIN`.
 *
 * Not here, on purpose, because a group's list has one tick for each thing and
 * nothing else (see `types.ts`):
 * - who liked what, the closest pair in taste, the biggest disagreement: a
 *   group's list holds no ratings. Each member's scores are their own.
 * - the thing most of you did: a thing is ticked once for the whole group, so
 *   it is never done by two members.
 * - who was there together: a tick has a maker and a day, not a company. Two
 *   members ticking on the same day is told as that and no more (`same-day`).
 * - who did least, or who did nothing: it could be worked out, and is not said.
 */
import { weekOfDay } from '../../rewards/calendar';
import { weeksOf, type Tick } from '../gather';
import { FULL_FROM, MILESTONES, MIN, allStats, rank, runOf } from '../stats';
import type { Act, Cast, Stat } from '../types';
import type { Said } from '../words';

import { byName, type GroupGathered } from './gather';
import type { GroupOnlyKind, GroupStat, GroupStatData, GroupStatOf, MemberRef, SharedKind } from './types';
import { sayGroup, type Teller } from './words';

/** The least each of the group's own stats needs before it is made at all. */
export const GROUP_MIN = {
  /** Anything that sets members side by side: two of them ticked something. */
  voices: 2,
  /** A member's own list: two ticks on it, and more than on any other of theirs. */
  cornerTicks: 2,
  /** Each to their own: two members with a list of their own, and not all the same list. */
  corners: 2,
  /** Who opened and closed the year, and lists begun: a full year. */
  openersTicks: FULL_FROM,
  begunTicks: FULL_FROM,
  /** A story with one member in it is kept to five stats. */
  quietLimit: 5,
} as const;

/** One person's stats that are as true of a group's lists, and are told in the same words. */
export const SHARED: readonly SharedKind[] = [
  'months', 'fullest-day', 'weekday', 'seasons', 'comeback', 'top-list', 'finished', 'water-share', 'continents',
  'summits', 'divisions', 'cuisines', 'screen-time', 'pages', 'year-span', 'records', 'pace', 'type',
];

function stat<K extends GroupOnlyKind>(kind: K, act: Act, score: number, data: GroupStatData[K], said: Said, cast?: Cast): GroupStat {
  const made: GroupStatOf<K> = { id: cast ? `${kind}:${cast.collectionId}` : kind, kind, act, score, ...said, data, ...(cast ? { cast } : {}) };
  return made as unknown as GroupStat;
}

const find = <K extends Stat['kind']>(stats: readonly Stat[], kind: K) =>
  stats.find((one): one is Extract<Stat, { kind: K }> => one.kind === kind);

type Maker = (gg: GroupGathered, teller: Teller, solo: readonly Stat[]) => GroupStat[];

const opening: Maker = (gg, teller) => {
  const { g } = gg;
  const total = g.ticks.length;
  if (total === 0) return [];
  const data: GroupStatData['group-opening'] = {
    total,
    lists: g.lists.filter(({ inPeriod }) => inPeriod.length > 0).length,
    members: gg.members.length,
    voices: gg.voices.length,
    activeWeeks: weeksOf(g.ticks).size,
    before: g.previous > 0 ? g.previous : null,
    only: gg.voices.length === 1 && gg.unnamed === 0 ? gg.voices[0] : null,
  };
  return [stat('group-opening', 'opening', 1, data, (total < FULL_FROM ? sayGroup.openingThin : sayGroup['group-opening'])(data, teller))];
};

const rollCall: Maker = (gg, teller) => {
  const { ticks } = gg.g;
  if (ticks.length === 0 || ticks.length >= FULL_FROM) return [];
  const data = { things: ticks.map(gg.credit) };
  return [stat('group-roll-call', 'what', 0.9, data, sayGroup['group-roll-call'](data, teller))];
};

/** How many each named member ticked in the period, in the order of their names. */
function countsOf(gg: GroupGathered): { member: MemberRef; count: number }[] {
  const counts = new Map<string, number>();
  for (const tick of gg.g.ticks) {
    const id = gg.by(tick)?.id;
    if (id !== undefined) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return gg.voices.map((member) => ({ member, count: counts.get(member.id) ?? 0 }));
}

const tally: Maker = (gg, teller) => {
  if (gg.voices.length < GROUP_MIN.voices) return [];
  const counts = countsOf(gg);
  const total = gg.g.ticks.length;
  const data: GroupStatData['tally'] = { counts, unnamed: gg.unnamed, total };
  // Who ticked what is what a group opens its year to see: it is nearly always told.
  return [stat('tally', 'you', rank(0.95, 0.9), data, sayGroup.tally(data, teller))];
};

const sameDay: Maker = (gg, teller) => {
  if (gg.voices.length < GROUP_MIN.voices) return [];
  const days = new Map<number, Tick[]>();
  for (const tick of gg.g.ticks) days.set(tick.day, [...(days.get(tick.day) ?? []), tick]);
  const shared = [...days]
    .map(([day, ticks]) => {
      const ids = new Set(ticks.map((tick) => gg.by(tick)?.id).filter((id) => id !== undefined));
      return { day, ticks, members: gg.members.filter(({ id }) => ids.has(id)) };
    })
    .filter(({ members }) => members.length >= 2)
    .sort((a, b) => b.members.length - a.members.length || b.ticks.length - a.ticks.length || a.day - b.day);
  if (shared.length === 0) return [];
  const [best] = shared;
  const data: GroupStatData['same-day'] = { days: shared.length, day: best.day, members: best.members, things: best.ticks.map(gg.credit) };
  return [stat('same-day', 'when', rank(0.85, (best.members.length - 1) / 3 + shared.length / 10), data, sayGroup['same-day'](data, teller))];
};

const corners: Maker = (gg, teller) => {
  if (gg.voices.length < GROUP_MIN.voices) return [];
  const found = gg.voices.flatMap((member) => {
    const mine = gg.g.lists
      .map((list) => ({ list, count: list.inPeriod.filter((tick) => gg.by(tick)?.id === member.id).length }))
      .filter(({ count }) => count > 0)
      .sort((a, b) => b.count - a.count);
    const [top, second] = mine;
    // A list is somebody's own only when it is clearly theirs: a tie names nothing.
    if (!top || top.count < GROUP_MIN.cornerTicks || top.count === second?.count) return [];
    return [{ member, list: top.list.cast, count: top.count, of: mine.reduce((sum, { count }) => sum + count, 0) }];
  });
  if (found.length < GROUP_MIN.corners || new Set(found.map(({ list }) => list.collectionId)).size < 2) return [];
  const data = { corners: [...found].sort((a, b) => byName(a.member, b.member)) };
  return [stat('corners', 'you', rank(0.8, found.length / 4), data, sayGroup.corners(data, teller))];
};

const openers: Maker = (gg, teller) => {
  const { ticks, period } = gg.g;
  if (ticks.length < GROUP_MIN.openersTicks) return [];
  const data = { first: gg.credit(ticks[0]), last: gg.credit(ticks[ticks.length - 1]), open: !period.closed };
  const two = data.first.by && data.last.by && data.first.by.id !== data.last.by.id;
  return [stat('openers', 'when', rank(0.65, two ? 0.8 : 0.5), data, sayGroup.openers(data, teller))];
};

const begun: Maker = (gg, teller) => {
  const { g } = gg;
  if (g.ticks.length < GROUP_MIN.begunTicks) return [];
  const lists = g.lists
    .filter(({ before, inPeriod }) => before === 0 && inPeriod.length > 0)
    .sort((a, b) => b.inPeriod.length - a.inPeriod.length || (a.collection.id < b.collection.id ? -1 : 1))
    .map(({ cast, inPeriod }) => ({ cast, first: gg.credit(inPeriod[0]), added: inPeriod.length }));
  if (lists.length === 0) return [];
  const all = lists.length === g.lists.filter(({ ticks }) => ticks.some(({ day }) => day <= g.period.to)).length;
  const data = { lists };
  const strength = (Math.min(lists.length, 4) / 4) * (all ? 0.4 : 1);
  return [stat('begun', 'what', rank(0.6, strength), data, sayGroup.begun(data, teller), lists.length === 1 ? lists[0].cast : undefined)];
};

const relay: Maker = (gg, teller, solo) => {
  // The run itself is counted as one person's is; who kept it going is the group's part.
  const run = find(solo, 'streak');
  if (!run || run.data.longest < MIN.streakWeeks) return [];
  const { first, last } = runOf(gg.g);
  const ids = new Set(
    gg.g.ticks.filter(({ day }) => weekOfDay(day) >= first && weekOfDay(day) <= last).map((tick) => gg.by(tick)?.id),
  );
  const members = gg.members.filter(({ id }) => ids.has(id));
  const data: GroupStatData['relay'] = { ...run.data, members };
  const strength = (run.data.longest - 2) / 10 + (members.length > 1 ? 0.2 : 0);
  return [stat('relay', 'when', rank(0.75, strength), data, sayGroup.relay(data, teller))];
};

const reach: Maker = (gg, teller, solo) => {
  const far = find(solo, 'furthest-apart');
  if (!far) return [];
  const maker = ({ collectionId, itemId }: { collectionId: string; itemId: string }) => {
    const tick = gg.g.ticks.find(({ ref }) => ref.collectionId === collectionId && ref.itemId === itemId);
    return tick ? gg.by(tick) : null;
  };
  const data: GroupStatData['reach'] = { ...far.data, aBy: maker(far.data.a), bBy: maker(far.data.b) };
  return [stat('reach', 'where', far.score, data, sayGroup.reach(data, teller))];
};

const milestone: Maker = (gg, teller) => {
  const { g } = gg;
  const inside = (day: number) => day >= g.period.from && day <= g.period.to;
  const nth = [...MILESTONES].reverse().find((n) => g.ever[n - 1] && inside(g.ever[n - 1].day));
  if (!nth) return [];
  const tick = g.ever[nth - 1];
  const data: GroupStatData['group-milestone'] = {
    nth, thing: tick.ref, ever: g.ever.filter(({ day }) => day <= g.period.to).length, by: gg.by(tick),
  };
  return [stat('group-milestone', 'best', rank(0.7, Math.log10(nth) / 3), data, sayGroup['group-milestone'](data, teller))];
};

/**
 * What nobody has ticked. A group keeps no order of its own for what to do
 * next (each member's is their own), so it is the first thing still to do in
 * each list's own order, the lists most used in the period first.
 */
const next: Maker = (gg, teller) => {
  const { g } = gg;
  const waiting = [...g.lists]
    .sort((a, b) => b.inPeriod.length - a.inPeriod.length || (a.collection.id < b.collection.id ? -1 : 1))
    .flatMap(({ cast, items, tracker }) => {
      const todo = items.filter(({ id }) => tracker.entries[id]?.status !== 'done');
      return todo.length > 0 ? [{ cast, itemId: todo[0].id, title: todo[0].title, left: todo.length }] : [];
    });
  if (waiting.length === 0) return [];
  const { year, closed, to } = g.period;
  const data: GroupStatData['group-next'] = {
    next: waiting.slice(0, 5),
    ...(year !== undefined && (closed || to - g.today <= 45) ? { year: year + 1 } : {}),
  };
  return [stat('group-next', 'next', 0.9, data, (g.ticks.length === 0 ? sayGroup.nextEmpty : sayGroup['group-next'])(data, teller))];
};

const MAKERS: readonly Maker[] = [opening, rollCall, tally, sameDay, corners, openers, begun, relay, reach, milestone, next];

/** Every stat there is enough to make, in no particular order. */
export function allGroupStats(gg: GroupGathered, teller: Teller): GroupStat[] {
  // A group's lists carry no ratings, notes, pictures or visits, so the solo stats about those make nothing here.
  const solo = allStats(gg.g, teller.voice);
  const shared = solo.filter((one): one is Extract<Stat, { kind: SharedKind }> => (SHARED as readonly string[]).includes(one.kind));
  return [...shared, ...MAKERS.flatMap((make) => make(gg, teller, solo))];
}
