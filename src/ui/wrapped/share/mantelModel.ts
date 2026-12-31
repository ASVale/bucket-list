/**
 * What goes on the mantelpiece: the year's picture as plain data, worked out
 * from a `Wrapped` before anything is drawn. No Skia here, so the finale can
 * read it for the words a screen reader says while `mantel.ts` paints it.
 *
 * Titles, counts and scores only. A note is never read (the one stat that
 * carries one is passed over), nor a photograph, nor more of a name than the
 * first word of it.
 *
 * Every object on the shelf stands for one fact and sits over the brass plate
 * that says it. A year with fewer facts has fewer objects: nothing is put on
 * the shelf to fill it.
 */
import type { FormId } from '@/core';
import { kmText, MIN, monthName, num, scoreText, weekdayName, type Stat, type StatKind, type StatOf, type Wrapped } from '@/core/wrapped';

/** The most pairs of object and plate the shelf holds at a size that can be read. */
export const SHELF_HOLDS = 4;

/** An engraved plate: a figure over a label, or two lines of words. */
export interface Plate {
  style: 'figure' | 'words';
  top: string;
  bottom: string;
  /** Said if `bottom` cannot be lettered (a title in a script none of the faces has). */
  spare?: string;
}

interface Stands {
  plate: Plate;
  /** This object in words, for the picture's spoken label. */
  spoken: string;
}

export type Piece = Stands &
  (
    | { kind: 'tally'; total: number }
    | { kind: 'spines'; lists: number }
    | { kind: 'best'; on: 'fell' | 'book' | 'cup'; title: string; score: string }
    | { kind: 'run'; weeks: number }
    | { kind: 'apart'; km: number }
    | { kind: 'month'; month: number; count: number }
    | { kind: 'weekday'; top: string; bottom: string }
    /** A group's: a mug for each member. */
    | { kind: 'mugs'; members: number }
  );

/**
 * Words to letter instead when `over` or `under` holds a script none of the
 * faces has: only a group's sign needs them, whose name and list title are
 * what somebody typed.
 */
interface Spared {
  spare?: { over: string; under: string };
}

export type Sign = Spared & (
  /** "In 2026 you were a" over the made-up type. */
  | { kind: 'type'; over: string; name: string; under: string }
  /** The cover's own sign, for a year too short to be given a type. */
  | { kind: 'year'; over: string; big: string; under: string }
);

export interface MantelModel {
  /** "2026", or "the last twelve months". */
  label: string;
  sign: Sign;
  /** Left to right along the shelf. */
  pieces: Piece[];
  /** "Bucket List · 2026", and "kept by" a first name when one was given. */
  credit: string;
  /** The whole picture in sentences. */
  spoken: string;
}

const find = <K extends StatKind>(story: readonly Stat[], kind: K): StatOf<K> | undefined =>
  story.find((stat) => stat.kind === kind && !stat.private) as StatOf<K> | undefined;

/**
 * The lead-in each of the engine's types takes. They are not all nouns
 * ("Supper and a film"), so "you were a" cannot be put in front of every one.
 * A type not listed here gets a lead-in that suits anything.
 */
const NOUNS = new Set(['Fresh-air fiend', 'Explorer with a library card', 'Champion of the great indoors', 'Armchair mountaineer', 'All-rounder']);
const AS_THEY_ARE = new Set(['Out more than in', 'Good at a table', 'Happy on the sofa', 'One of a kind']);
const SAYINGS = new Set(['Walks for the lunch', 'Knife and fork first', 'Eats well, then walks it off', 'Supper and a film', 'Dinner in front of the telly']);

/** "In 2026 you were an", for the type it is given. */
export function leadIn(label: string, type: string): string {
  if (NOUNS.has(type)) return `In ${label} you were ${/^[aeiou]/i.test(type) ? 'an' : 'a'}`;
  if (AS_THEY_ARE.has(type) || type.startsWith('A bit of everything')) return `In ${label} you were`;
  if (SAYINGS.has(type)) return `In ${label} it was`;
  return `Your title for ${label}`;
}

/** The first word of a name, if it is short enough to engrave. Never a whole name. */
export function firstName(name: string | null | undefined): string | null {
  const first = (name ?? '').trim().split(/\s+/)[0] ?? '';
  const letters = [...first];
  return letters.length >= 1 && letters.length <= 16 ? first : null;
}

const FELLS: readonly FormId[] = ['fell-skyline', 'contour-map'];
const BOOKS: readonly FormId[] = ['bedside-books', 'date-due-slip'];

/** What the rosette is pinned to: the best thing's own kind of object where one is drawn, else a cup. */
function standOf({ story, summary }: Wrapped): 'fell' | 'book' | 'cup' {
  const { best } = summary;
  if (!best) return 'cup';
  const told = [find(story, 'best')?.data.best, find(story, 'scores')?.data.highest].find((thing) => thing?.title === best.title);
  const formId = told?.formId ?? summary.topLists.find(({ cast }) => cast.listTitle === best.listTitle)?.cast.formId;
  if (formId && FELLS.includes(formId)) return 'fell';
  if (formId && BOOKS.includes(formId)) return 'book';
  return 'cup';
}

/** A headline of the engine's, set on two lines of a plate. */
function inTwo(headline: string): [string, string] {
  const words = headline.split(' ');
  if (words.length < 2) return [headline, ''];
  let best = 1;
  for (let at = 1; at < words.length; at++) {
    const lopsided = (cut: number) => Math.abs(words.slice(0, cut).join(' ').length - words.slice(cut).join(' ').length);
    if (lopsided(at) < lopsided(best)) best = at;
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

function weekdayPiece(stat: StatOf<'weekday'>): Piece {
  const { mode, weekday, count, total } = stat.data;
  const [top, bottom] = inTwo(stat.headline);
  const mat =
    mode === 'day' ? { top: `${weekdayName(weekday ?? 0).slice(0, 3)}.`, bottom: 'sort' }
    : mode === 'weekend' ? { top: 'Sat.', bottom: '& Sun.' }
    : { top: 'Mon.', bottom: 'to Fri.' };
  return {
    kind: 'weekday',
    ...mat,
    plate: { style: 'words', top, bottom },
    spoken: `a beer mat for ${stat.headline.toLowerCase()}: ${num(count)} of ${num(total)}`,
  };
}

/** The objects that say the same thing for one person's year and for a group's. */
export const stand = {
  tally: (total: number): Piece => ({
    kind: 'tally',
    total,
    plate: { style: 'figure', top: num(total), bottom: total === 1 ? 'thing done' : 'things done' },
    spoken: `a framed tally of ${num(total)} ${total === 1 ? 'thing' : 'things'} done`,
  }),
  spines: (lists: number): Piece => ({
    kind: 'spines',
    lists,
    plate: { style: 'figure', top: num(lists), bottom: 'lists' },
    spoken: `a row of ${num(lists)} books between brass ends, one for each list`,
  }),
  run: (weeks: number): Piece => ({
    kind: 'run',
    weeks,
    plate: { style: 'figure', top: num(weeks), bottom: 'weeks running' },
    spoken: `a date-due slip stamped for ${num(weeks)} weeks running`,
  }),
  apart: (km: number): Piece => ({
    kind: 'apart',
    km,
    plate: { style: 'figure', top: kmText(km).replace(/ km$/, ''), bottom: 'km apart' },
    spoken: `a small framed map with a thread between the two things furthest apart, ${kmText(km)}`,
  }),
  month: (which: number, count: number): Piece => ({
    kind: 'month',
    month: which,
    count,
    plate: { style: 'words', top: monthName(which), bottom: 'busiest month' },
    spoken: `a desk calendar open at ${monthName(which)}, the busiest month, with ${num(count)}`,
  }),
};

/** The same mantelpiece for the sample's made-up year: it says so in the picture itself. */
export const asSample = (model: MantelModel, name: string): MantelModel => ({
  ...model,
  credit: `A sample · ${name}’s year is made up`,
  spoken: `Sample. A picture of ${name}’s ${model.label} as a mantelpiece. The year is made up.`,
});

/** The mantelpiece for a year. Null for an empty one: there is no picture of nothing. */
export function mantelOf(wrapped: Wrapped, name?: string | null): MantelModel | null {
  const { summary, story, period } = wrapped;
  if (summary.empty || wrapped.tier === 'empty' || summary.total < 1) return null;
  const { label, total, lists, best, type } = summary;

  const pieces: Piece[] = [stand.tally(total)];
  if (lists >= 2) pieces.push(stand.spines(lists));
  if (best) {
    const score = scoreText(best.score);
    const on = standOf(wrapped);
    pieces.push({
      kind: 'best',
      on,
      title: best.title,
      score,
      plate: { style: 'words', top: 'Best', bottom: `${best.title} · ${score}`, spare: `Scored ${score}` },
      spoken: `${on === 'fell' ? 'a fell' : on === 'book' ? 'a book' : 'a brass cup'} with a rosette for the best of it: ${best.title}, ${score} out of 10`,
    });
  }

  // What is left of the shelf goes first to what the story told, in the order it told it, then to what the summary holds.
  const { run, apart, month } = stand;
  const more: Piece[] = [];
  const has = (kind: Piece['kind']) => more.some((piece) => piece.kind === kind);
  for (const stat of story) {
    if (stat.private) continue;
    if (stat.kind === 'streak' && !has('run')) more.push(run(stat.data.longest));
    else if (stat.kind === 'furthest-apart' && !has('apart')) more.push(apart(stat.data.km));
    else if (stat.kind === 'months' && stat.data.busiest && !has('month')) more.push(month(stat.data.busiest.month, stat.data.busiest.count));
    else if (stat.kind === 'weekday' && !has('weekday')) more.push(weekdayPiece(stat));
  }
  if (!has('run') && summary.longestStreak >= MIN.streakWeeks) more.push(run(summary.longestStreak));
  if (!has('apart') && summary.furthestKm !== null && summary.furthestKm >= 1) more.push(apart(summary.furthestKm));
  if (!has('month') && summary.busiestMonth) more.push(month(summary.busiestMonth.month, summary.busiestMonth.count));
  pieces.push(...more.slice(0, Math.max(0, SHELF_HOLDS - pieces.length)));

  const sign: Sign = type
    ? { kind: 'type', over: leadIn(label, type), name: type, under: 'going by the mix of your lists' }
    : { kind: 'year', over: 'The lap of honour', big: period.year === undefined ? label : String(period.year), under: 'everything you did, taking a bow' };
  const kept = firstName(name);
  const credit = `Bucket List · ${label}${kept ? ` · kept by ${kept}` : ''}`;

  const read = sign.kind === 'type' ? `${sign.over} ${sign.name}` : `${sign.over}, ${sign.big}`;
  const shelf = pieces.map((piece) => piece.spoken);
  const spoken = [
    `A picture of your ${label} as a mantelpiece.`,
    `A framed sign on the wall reads: ${read}.`,
    `On the shelf, each over its own brass plate: ${shelf.join('; ')}.`,
    `Underneath it says Bucket List, ${label}.`,
  ].join(' ');

  return { label, sign, pieces, credit, spoken };
}
