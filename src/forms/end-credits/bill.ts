import type { ItemView } from '@/core';

import { dayMonth } from '../shared/dates';
import type { CreditsLayout } from './layout';
import { lookOf, type Look } from './looks';
import { evenText, fitName, linesIn, type Fitted } from './type';
import type { Band, Wording } from './wording';

/** The black between one card and the next. */
export const GAP = 6;
/** At the right of a card: where it is ticked, or its score. */
export const CUE = 52;
/** Beside that on a list with a shortlist: on the bill, or off it. */
export const BILLED = 50;
/** A still from the evening, in the proportions of the picture house. */
export const STILL = { w: 166, h: 90 };

/**
 * The roll as lines whose heights are known before any of them is drawn. That is
 * what lets 200 of them be windowed, and lets the strip land on the right one.
 */
export type RollLine = { key: string; height: number } & (
  | { kind: 'card' }
  | { kind: 'end' }
  | { kind: 'head'; title: string; aside: string; first: boolean }
  | { kind: 'coming'; item: ItemView; look: Look; name: Fitted; due: string; standing: 'mine' | 'shortlisted' | 'rest' }
  | { kind: 'cast'; item: ItemView; look: Look; name: Fitted; note: string; noteLines: number }
  | { kind: 'note'; title: string; text: string }
  | { kind: 'foot' }
);

export const asideLeading = (size: number) => Math.round(size * 1.32);
/** Larger than usual, the line that says how to tick wraps once more than there is room for. */
const headHeight = (layout: CreditsLayout, first: boolean) => Math.round((first ? 18 : 38) + 52 * layout.scale + (layout.scale > 1 ? asideLeading(layout.type.aside) : 0));

/** The one thing said under a name still to come, and only when a day was set. */
export function dueText(item: ItemView): string {
  if (!item.dueOn) return '';
  return item.due === 'overdue' ? `was due ${dayMonth(item.dueOn)}` : `by ${dayMonth(item.dueOn)}`;
}

/** Room for a name on a card of the roll. */
export const nameRoom = ({ frame }: CreditsLayout, billed: boolean) => frame.w - frame.inset - CUE - (billed ? BILLED : 0);

function nameOf(item: ItemView, look: Look, layout: CreditsLayout, billed = false): Fitted {
  return fitName(item.title, nameRoom(layout, billed), layout.type.name, 14 * layout.scale, 6, look.face);
}

export interface BillOptions {
  /** Height of tonight's card when it is the first thing in the roll. */
  card: number | null;
  /** The list keeps a shortlist apart from the rest. */
  apart: boolean;
}

export const REEL = 20;

export function comingLines(shortlist: readonly ItemView[], rest: readonly ItemView[], top: ItemView | null, layout: CreditsLayout, words: Wording, options: BillOptions): RollLine[] {
  const lines: RollLine[] = options.card ? [{ kind: 'card', key: 'card', height: options.card }] : [];
  const head = (key: string, [title, aside]: readonly [string, string], first: boolean) =>
    void lines.push({ kind: 'head', key, title, aside, first, height: headHeight(layout, first) });
  // No card has the colour of the one above it, tonight's included.
  let above = top ? lookOf(top) : undefined;
  const add = (item: ItemView, standing: 'mine' | 'shortlisted' | 'rest') => {
    const look = lookOf(item, above, standing !== 'rest');
    above = look;
    const name = nameOf(item, look, layout, standing !== 'mine');
    const due = dueText(item);
    lines.push({
      kind: 'coming', key: item.id, item, look, name, due, standing,
      height: Math.max(layout.frame.h, name.lines * name.lead + 24 + (due ? asideLeading(layout.type.aside) : 0)) + GAP,
    });
  };
  const queue = shortlist.filter((item) => item.id !== top?.id);
  const others = rest.filter((item) => item.id !== top?.id);
  const topIsMine = shortlist.length > queue.length;
  const long = queue.length > REEL + 5;
  queue.forEach((item, at) => {
    const no = at + (topIsMine ? 2 : 1);
    if (at === 0) head('coming', words.coming, !options.card);
    else if (long && (no - 1) % REEL === 0) head(`reel-${no}`, words.reel((no - 1) / REEL + 1, no, Math.min(no + REEL - 1, shortlist.length)), false);
    add(item, options.apart ? 'shortlisted' : 'mine');
  });
  if (others.length) {
    // With nothing billed, this is the first heading, and says how to tick.
    head('rest', queue.length ? words.rest : [words.rest[0], words.howToTick], !options.card && !queue.length);
    others.forEach((item) => add(item, 'rest'));
  }
  if (top && !queue.length && !others.length) lines.push({ kind: 'note', key: 'only', title: '', text: `${words.onlyOne} ${words.howToTick}`, height: 110 });
  // With nothing to come, the card at the top says all there is to say.
  if (top) lines.push({ kind: 'foot', key: 'foot', height: 250 * layout.scale });
  return lines;
}

const BANDS: readonly Band[] = ['loved', 'liked', 'meh', 'none'];

/** Those who have been, billed by how they went down; within a billing, best first and then latest. */
export function castLines(done: readonly ItemView[], layout: CreditsLayout, words: Wording): RollLine[] {
  if (!done.length) {
    const [title, text] = words.noCast;
    return [{ kind: 'note', key: 'nobody', title, text, height: 190 * layout.scale }];
  }
  const lines: RollLine[] = [{ kind: 'end', key: 'the-end', height: Math.round((layout.wide ? 118 : 92) * layout.scale) }];
  let above: Look | undefined;
  for (const band of BANDS) {
    const cast = done.filter((item) => (item.sentiment ?? 'none') === band)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));
    if (!cast.length) continue;
    const [title, aside] = words.billing[band];
    const first = lines.length === 1;
    lines.push({ kind: 'head', key: band, title, aside, first, height: headHeight(layout, first) });
    for (const item of cast) {
      const look = lookOf(item, above);
      above = look;
      const name = nameOf(item, look, layout);
      const said = item.note?.trim() ? `“${item.note.trim().replace(/\s+/g, ' ')}”` : '';
      const [size, room] = [layout.type.aside + 1, noteRoom(layout, Boolean(item.picture))];
      const noteLines = said ? Math.min(4, linesIn(said, 'italic', size, room)) : 0;
      const under = Math.max(noteLines * asideLeading(size), item.picture ? STILL.h : 0);
      const tall = name.lines * name.lead;
      lines.push({
        kind: 'cast', key: item.id, item, look, name, note: evenText(said, room, size), noteLines,
        height: (under ? 13 + tall + 9 + under + 15 : Math.max(layout.frame.h, tall + 24)) + GAP,
      });
    }
  }
  lines.push({ kind: 'foot', key: 'foot', height: 330 * layout.scale });
  return lines;
}

/** A quotation goes under the name, or beside the still if there is one. */
export const noteRoom = ({ frame }: CreditsLayout, still: boolean) => Math.min(frame.w - frame.inset * 2 - (still ? STILL.w + 14 : 0), 440);

export function offsetsOf(lines: readonly RollLine[], lead: number): number[] {
  let at = lead;
  return lines.map(({ height }) => {
    const here = at;
    at += height;
    return here;
  });
}

export interface Mark {
  /** "P", or "26" for a year. */
  key: string;
  /** Where its lines are in the roll. */
  at: number[];
}

/**
 * What the strip down the edge can jump to. Neither roll is in that order (one is
 * a queue, the other goes by verdict), so a mark lights all that answer to it
 * and steps from one to the next.
 */
export function marksOf(lines: readonly RollLine[], by: 'letter' | 'year'): Mark[] {
  const found = new Map<string, number[]>();
  lines.forEach((line, at) => {
    if (line.kind !== 'coming' && line.kind !== 'cast') return;
    const key = by === 'letter' ? letterOf(line.item.title) : (line.item.doneAt ?? '').slice(0, 4);
    if (key) found.set(key, [...(found.get(key) ?? []), at]);
  });
  const marks = [...found].map(([key, at]) => ({ key, at }));
  return marks.sort((a, b) => (by === 'year' ? b.key.localeCompare(a.key) : (a.key === '#' ? 1 : 0) - (b.key === '#' ? 1 : 0) || a.key.localeCompare(b.key)));
}

/** "The Holdovers" is under H, as in any listings page. */
export function letterOf(title: string): string {
  const plain = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/^[^A-Z0-9]+/, '').replace(/^(THE|AN|A) (?=[A-Z0-9])/, '');
  return /^[A-Z]/.test(plain) ? plain[0] : '#';
}
