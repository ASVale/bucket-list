/** A group's Wrapped itself: read the group's lists, make every stat there is, choose the story. */
import { DEFAULT_LIMIT, chooseBy, type Rules } from '../choose';
import { FULL_FROM, busiestOf, monthsOf, runOf } from '../stats';
import type { Act, Tier } from '../types';

import { gatherGroup, type GroupGathered } from './gather';
import { GROUP_MIN, allGroupStats } from './stats';
import type { GroupStat, GroupStatKind, GroupSummary, GroupWrapped, GroupWrappedInput } from './types';
import { groupSummaryLines, type Teller } from './words';

/** A group's story has more room for when things happened and for who, and a little less for where. */
export const GROUP_ROOM: Record<Act, number> = { opening: 1, when: 3, what: 3, where: 2, best: 2, you: 3, next: 2 };

const RULES: Rules<GroupStatKind> = {
  opening: 'group-opening',
  next: 'group-next',
  same: [
    ['months', 'seasons'],
    // The day with the most on it, and the day more than one of you ticked, are often the same day.
    ['fullest-day', 'same-day'],
  ],
  thin: ['group-opening', 'group-roll-call', 'group-next'],
  room: GROUP_ROOM,
};

const find = <K extends GroupStatKind>(stats: readonly GroupStat[], kind: K) =>
  stats.find((one): one is Extract<GroupStat, { kind: K }> => one.kind === kind);

/** The finale. Counts and list titles: no member's name comes near it. */
function summarise(input: GroupWrappedInput, gg: GroupGathered, stats: readonly GroupStat[]): GroupSummary {
  const { g } = gg;
  const total = g.ticks.length;
  const grew = g.lists
    .filter(({ inPeriod }) => inPeriod.length > 0)
    .sort((a, b) => b.inPeriod.length - a.inPeriod.length || (a.collection.id < b.collection.id ? -1 : 1));
  const summary: Omit<GroupSummary, 'lines'> = {
    name: input.group.name,
    label: g.period.label,
    total,
    lists: grew.length,
    empty: total === 0,
    members: gg.members.length,
    voices: gg.voices.length,
    topLists: grew.slice(0, 3).map(({ cast, inPeriod }) => ({ cast, count: inPeriod.length })),
    type: find(stats, 'type')?.data.name ?? null,
    // One thing in one month is not a busiest month.
    busiestMonth: total >= FULL_FROM ? busiestOf(monthsOf(g)) : null,
    longestStreak: runOf(g).longest,
    furthestKm: find(stats, 'reach')?.data.km ?? null,
  };
  return { ...summary, lines: groupSummaryLines(summary) };
}

export function groupWrapped(input: GroupWrappedInput): GroupWrapped {
  const gg = gatherGroup(input);
  const total = gg.g.ticks.length;
  const tier: Tier = total === 0 ? 'empty' : total < FULL_FROM ? 'thin' : 'full';
  const quiet = gg.voices.length < GROUP_MIN.voices;
  const teller: Teller = {
    voice: { period: input.period, offset: gg.g.offset },
    groupName: input.group.name,
    quiet,
    ...(input.me !== undefined && gg.members.some(({ id }) => id === input.me) ? { me: input.me } : {}),
  };
  const stats = allGroupStats(gg, teller);
  const limit = input.limit ?? DEFAULT_LIMIT;
  const { story, candidates } = chooseBy<GroupStatKind, GroupStat>(stats, tier, quiet ? Math.min(limit, GROUP_MIN.quietLimit) : limit, RULES);
  return {
    period: input.period,
    group: { id: input.group.id, name: input.group.name },
    tier,
    total,
    members: gg.members,
    voices: gg.voices.length,
    story,
    candidates,
    credits: gg.credits,
    summary: summarise(input, gg, stats),
  };
}
