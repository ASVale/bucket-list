/**
 * Which stats make the story, and in what order. No chance is involved: the
 * same lists always give the same story, whatever order they arrive in.
 *
 * One person's story and a group's are chosen the same way, each by its own
 * rules: see `chooseBy`.
 */
import type { Act, Candidate, Stat, StatKind, Tier } from './types';
import { REASON } from './words';

/** The order the story is told in. */
export const ACTS: readonly Act[] = ['opening', 'when', 'what', 'where', 'best', 'you', 'next'];

/** The most stats each part of the story may hold. */
export const ROOM: Record<Act, number> = { opening: 1, when: 2, what: 3, where: 3, best: 2, you: 2, next: 2 };

/** Stats that say the same thing: only the stronger of each set is told. */
const SAME: readonly (readonly StatKind[])[] = [
  ['months', 'seasons'],
  ['scores', 'best'],
  ['notes', 'own-words'],
  ['roll-call', 'first-last'],
];

/** All a short year is told with. */
const THIN: readonly StatKind[] = ['opening', 'roll-call', 'best', 'next'];

export const DEFAULT_LIMIT = 12;

/** What the choosing needs to know of a stat. */
export interface Choosable<K extends string = string> {
  id: string;
  kind: K;
  act: Act;
  score: number;
  headline: string;
}

/** What makes one kind of story different from another. */
export interface Rules<K extends string> {
  /** The kinds that are always first and always last. */
  opening: K;
  next: K;
  /** Stats that say the same thing: only the stronger of each set is told. */
  same: readonly (readonly K[])[];
  /** All a short story is told with. */
  thin: readonly K[];
  room: Record<Act, number>;
}

export interface Chosen<S> {
  story: S[];
  candidates: { stat: S; chosen: boolean; reason: string }[];
}

/** Most striking first; equal scores in the order of their ids. */
const byScore = (a: Choosable, b: Choosable) => b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function chooseBy<K extends string, S extends Choosable<K>>(
  stats: readonly S[], tier: Tier, limit: number, rules: Rules<K>,
): Chosen<S> {
  const ranked = [...stats].sort(byScore);
  const room = Math.max(0, Math.floor(limit));
  const chosen = new Map<S, string>();
  const dropped = new Map<S, string>();
  const used: Record<Act, number> = { opening: 0, when: 0, what: 0, where: 0, best: 0, you: 0, next: 0 };
  const take = (stat: S, reason: string) => {
    chosen.set(stat, reason);
    used[stat.act] += 1;
  };

  // The two fixed ends first, so that nothing can take their places.
  const opening = ranked.find(({ kind }) => kind === rules.opening);
  const next = ranked.find(({ kind }) => kind === rules.next);
  if (opening && tier !== 'empty' && room >= 1) take(opening, REASON.opening);
  if (next && chosen.size < room) take(next, REASON.next);

  for (const stat of ranked) {
    if (chosen.has(stat)) continue;
    const told = [...chosen.keys()];
    const same = rules.same.find((kinds) => kinds.includes(stat.kind));
    const rival = told.find((one) => one.kind !== stat.kind && same?.includes(one.kind));
    if (tier === 'empty') dropped.set(stat, REASON.empty);
    else if (tier === 'thin' && !rules.thin.includes(stat.kind)) dropped.set(stat, REASON.thin);
    else if (told.some((one) => one.kind === stat.kind)) dropped.set(stat, REASON.kind);
    else if (rival) dropped.set(stat, REASON.clash(rival.headline));
    else if (used[stat.act] >= rules.room[stat.act]) dropped.set(stat, REASON.act(stat.act));
    else if (chosen.size >= room) dropped.set(stat, REASON.limit);
    else take(stat, REASON.chosen);
  }

  const last = (stat: S) => (stat.kind === rules.next ? 1 : 0);
  const story = [...chosen.keys()].sort(
    (a, b) => ACTS.indexOf(a.act) - ACTS.indexOf(b.act) || last(a) - last(b) || byScore(a, b),
  );
  return {
    story,
    candidates: ranked.map((stat) => ({ stat, chosen: chosen.has(stat), reason: chosen.get(stat) ?? dropped.get(stat) ?? REASON.limit })),
  };
}

/** One person's story. */
export function choose(stats: readonly Stat[], tier: Tier, limit = DEFAULT_LIMIT): { story: Stat[]; candidates: Candidate[] } {
  return chooseBy<StatKind, Stat>(stats, tier, limit, { opening: 'opening', next: 'next', same: SAME, thin: THIN, room: ROOM });
}
