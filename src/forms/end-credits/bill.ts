import type { ItemView } from '@/core';

import { dayMonth } from '../shared/dates';
import type { CreditsLayout } from './layout';
import { evenText, fitName, leading, linesIn, setAside, type Fitted } from './type';
import { lengthOf, type Band, type Wording } from './wording';

/** Tracking of a name, in ems. */
export const TRACK = 0.045;
const PAD = 11;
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
  | { kind: 'coming'; item: ItemView; no: number; name: Fitted; aside: string; asideSize: number; asideLines: number; role: string; standing: 'mine' | 'shortlisted' | 'rest' }
  | { kind: 'cast'; item: ItemView; name: Fitted; times: string; note: string; noteLines: number }
  | { kind: 'note'; title: string; text: string }
  | { kind: 'foot' }
);

export const asideLeading = (size: number) => Math.round(size * 1.32);
const headHeight = (layout: CreditsLayout, first: boolean) => Math.round((first ? 18 : 38) + 52 * layout.scale);

function dueText(item: ItemView): string {
  if (!item.dueOn) return '';
  return item.due === 'overdue' ? `was due ${dayMonth(item.dueOn)}` : `by ${dayMonth(item.dueOn)}`;
}

function nameOf(title: string, layout: CreditsLayout): Fitted {
  return fitName(title, layout.cols.right, Math.round(layout.type.name), 11, 6, TRACK);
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
  const add = (item: ItemView, no: number, standing: 'mine' | 'shortlisted' | 'rest') => {
    const name = nameOf(item.title, layout);
    const set = setAside([...words.aside(item), dueText(item)], layout.cols.right, layout.type.aside);
    const aside = set.text;
    const asideLines = Math.min(3, set.lines);
    const tall = PAD * 2 + name.lines * leading(name.size) + asideLines * asideLeading(layout.type.aside) + (asideLines ? 3 : 0);
    lines.push({
      // Two buttons one above the other stand at the left of a shortlisted one.
      kind: 'coming', key: item.id, item, no, name, aside, asideSize: set.size, asideLines, role: lengthOf(item), standing,
      height: Math.max(tall, standing === 'shortlisted' ? 96 : 60),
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
    add(item, no, options.apart ? 'shortlisted' : 'mine');
  });
  if (others.length) {
    head('rest', words.rest, !options.card && !queue.length);
    others.forEach((item, at) => add(item, shortlist.length + at + 1, 'rest'));
  }
  if (top && !queue.length && !others.length) lines.push({ kind: 'note', key: 'only', title: '', text: words.onlyOne, height: 74 });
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
  const noteWidth = noteRoom(layout);
  for (const band of BANDS) {
    const cast = done.filter((item) => (item.sentiment ?? 'none') === band)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));
    if (!cast.length) continue;
    const [title, aside] = words.billing[band];
    const first = lines.length === 1;
    lines.push({ kind: 'head', key: band, title, aside, first, height: headHeight(layout, first) });
    for (const item of cast) {
      const name = nameOf(item.title, layout);
      const been = 1 + (item.visits?.length ?? 0);
      const times = been > 1 ? words.times(been) : '';
      const note = item.note?.trim() ? `“${item.note.trim().replace(/\s+/g, ' ')}”` : '';
      const noteLines = note ? Math.min(4, linesIn(note, 'aside', layout.type.aside + 1, noteWidth)) : 0;
      lines.push({
        kind: 'cast', key: item.id, item, name, times, note: evenText(note, noteWidth, layout.type.aside + 1), noteLines,
        height: Math.max(46, 20 + name.lines * leading(name.size) + (times ? asideLeading(layout.type.aside) : 0))
          + (noteLines ? noteLines * asideLeading(layout.type.aside + 1) + 6 : 0) + (item.picture ? STILL.h + 14 : 0),
      });
    }
  }
  lines.push({ kind: 'foot', key: 'foot', height: 330 * layout.scale });
  return lines;
}

/** A quotation is set across both columns, to the middle of the screen. */
export const noteRoom = ({ roll, wide, cols }: CreditsLayout) => Math.min(roll.w - cols.pad * 2 - (wide ? 80 : 56), 420);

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
