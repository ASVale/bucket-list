import type { ItemView } from '@/core';

import { isHex, lightness, mix } from './palette';
import { seededFrom } from './seed';

/** Whose writing it is: `marker` is the owner of the list, `biro` whoever they share it with. */
export type Hand = 'marker' | 'biro';

/** Everything about one tape that is the same on its spine, its face and its sleeve. */
export interface Look {
  /** Which of the four printed labels came in the packet. */
  label: 0 | 1 | 2 | 3;
  /** The colour printed on the label and the card of the sleeve. */
  accent: string;
  card: string;
  /** Which of the three mouldings the shell is. */
  shell: 0 | 1 | 2;
  /** Which of the four printed sleeves. */
  sleeve: 0 | 1 | 2 | 3;
  hand: Hand;
  /** "E-180": minutes of tape. */
  length: string;
  /** Which of the two sheets of wear is laid over it. */
  veil: 0 | 1;
  /** How far across the shelf it was put down, -1 to 1, and how crooked, in degrees. */
  dx: number;
  tilt: number;
}

/** Colours to fall back on: those the makers of blank tapes printed their labels in. */
const PACKET = ['#C8402F', '#2E5E8E', '#2F7D5B', '#C98A1E', '#7A4A86', '#3E7F8C'];

export const minutesOf = (look: Pick<Look, 'length'>): number => Number(look.length.slice(2));

/** The more there is of it, the longer the tape it needed. Not known: the ordinary one. */
export function lengthOf(seasons: unknown): string {
  if (typeof seasons !== 'number' || !(seasons > 0)) return 'E-180';
  return seasons <= 1 ? 'E-120' : seasons <= 4 ? 'E-180' : 'E-240';
}

/**
 * How much of the tape has gone over to the right-hand reel, 0 to 1. A thing to
 * do is wound back to the start. One that is done has run to the end, and nobody
 * ever rewinds it. In between only where the list says how far they have got.
 */
export function woundOf({ status, facts }: Pick<ItemView, 'status' | 'facts'>): number {
  if (status === 'done') return 1;
  const [seen, all] = [facts?.seasonsSeen, facts?.seasons];
  if (typeof seen !== 'number' || typeof all !== 'number' || !(all > 0)) return 0;
  return Math.min(1, Math.max(0, seen / all));
}

const cache = new Map<string, Look>();

export function lookOf(item: Pick<ItemView, 'id' | 'facts'>, shared: boolean): Look {
  const given = item.facts?.colour;
  const key = `${item.id}/${given}/${item.facts?.seasons}/${shared}`;
  const known = cache.get(key);
  if (known) return known;
  const random = seededFrom(`tape ${item.id}`);
  const pick = (most: number) => Math.floor(random() * most);
  const packet = PACKET[pick(PACKET.length)];
  const own = isHex(given) ? given : packet;
  // Printer's ink on cream paper has to show, and card is never black.
  const light = lightness(own);
  const accent = light > 0.62 ? mix(own, '#3A2A10', 0.3) : light < 0.2 ? mix(own, '#7C8FA8', 0.32) : own;
  const card = light > 0.6 ? mix(own, '#6B5A3A', 0.2) : light < 0.36 ? mix(own, '#A79F8E', 0.34) : mix(own, '#8D8676', 0.16);
  const look: Look = {
    label: pick(4) as Look['label'],
    accent,
    card,
    shell: pick(3) as Look['shell'],
    sleeve: pick(4) as Look['sleeve'],
    hand: shared && random() < 0.46 ? 'biro' : 'marker',
    length: lengthOf(item.facts?.seasons),
    veil: pick(2) as Look['veil'],
    dx: random() * 2 - 1,
    tilt: (random() * 2 - 1) * 0.55,
  };
  if (cache.size > 600) cache.clear();
  cache.set(key, look);
  return look;
}
