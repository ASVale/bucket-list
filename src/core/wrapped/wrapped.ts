/** Wrapped itself: read the lists, make every stat there is, choose the story. */
import { choose } from './choose';
import { gather, type Gathered } from './gather';
import { FULL_FROM, allStats, busiestOf, monthsOf, runOf } from './stats';
import type { Stat, StatKind, StatOf, Summary, Tier, Wrapped, WrappedInput } from './types';
import { summaryLines, type Voice } from './words';

const find = <K extends StatKind>(stats: readonly Stat[], kind: K): StatOf<K> | undefined =>
  stats.find((stat): stat is Extract<Stat, { kind: K }> => stat.kind === kind) as StatOf<K> | undefined;

/** The finale. Made from counts, titles and scores: a note never comes near it. */
function summarise(g: Gathered, stats: readonly Stat[]): Summary {
  const total = g.ticks.length;
  const grew = g.lists
    .filter(({ inPeriod }) => inPeriod.length > 0)
    .sort((a, b) => b.inPeriod.length - a.inPeriod.length || (a.collection.id < b.collection.id ? -1 : 1));
  const best = (find(stats, 'scores')?.data.highest ?? find(stats, 'best')?.data.best) || null;
  const summary: Omit<Summary, 'lines'> = {
    label: g.period.label,
    total,
    lists: grew.length,
    empty: total === 0,
    topLists: grew.slice(0, 3).map(({ cast, inPeriod }) => ({ cast, count: inPeriod.length })),
    best: best ? { title: best.title, listTitle: best.listTitle, score: best.score! } : null,
    type: find(stats, 'type')?.data.name ?? null,
    // One thing in one month is not a busiest month.
    busiestMonth: total >= FULL_FROM ? busiestOf(monthsOf(g)) : null,
    longestStreak: runOf(g).longest,
    furthestKm: find(stats, 'furthest-apart')?.data.km ?? null,
  };
  return { ...summary, lines: summaryLines(summary) };
}

export function wrapped(input: WrappedInput): Wrapped {
  const g = gather(input);
  const voice: Voice = { period: input.period, offset: g.offset };
  const total = g.ticks.length;
  const tier: Tier = total === 0 ? 'empty' : total < FULL_FROM ? 'thin' : 'full';
  const stats = allStats(g, voice, input.unlocks);
  const { story, candidates } = choose(stats, tier, input.limit);
  return { period: input.period, tier, total, story, candidates, summary: summarise(g, stats) };
}
