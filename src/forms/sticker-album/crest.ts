import { createContext } from 'react';

import type { ItemView } from '@/core';

import { hash, numberOf } from './palette';

/**
 * Whether the album is of football: shields on the stickers and a pitch printed
 * on the pages. Any other album has medals, lettered with what each thing goes
 * by ("Orion" is "Ori"), or with its number.
 */
export const FootballContext = createContext(true);

/** A medal, in the 40 x 46 box of the shield it stands in for. */
export const MEDAL = 'M20 3.5 A19.5 19.5 0 0 1 20 42.5 A19.5 19.5 0 0 1 20 3.5 Z';

/** The medals' colours, face and rim, for things with none of their own. */
const MEDALS: [string, string][] = [
  ['#1D2B53', '#E9B949'], ['#8C2F39', '#F0D9A8'], ['#2F5D50', '#E8DDB5'], ['#5A3E85', '#E7C7E0'],
  ['#1F6F8B', '#F2D0A4'], ['#A5502A', '#F6E3B4'], ['#3B4A6B', '#9FD0D6'], ['#7A2E5D', '#F4C77B'],
];
export const medalOf = (id: string): [string, string] => MEDALS[hash(id) % MEDALS.length];

/** What a medal is lettered with, and the name printed under it, which does not say the same again. */
export function medalWords(item: ItemView, position: number): { letters: string; name: string } {
  const short = String(item.facts?.short ?? '').trim();
  const letters = short && short.length <= 5 ? short : numberOf(item, position);
  const rest = item.title.startsWith(`${letters} `) ? item.title.slice(letters.length + 1) : item.title;
  return { letters, name: rest === letters ? item.subtitle || rest : rest };
}
