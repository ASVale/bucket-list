/**
 * A made-up diary, to try the card without asking Letterboxd for anything.
 * Development only: see `filmSource`. It goes through the real reader.
 */
import { addDays, dateIn } from '@/core';
import { parseFeed } from '@/core/letterboxd';

import type { FilmSource, Trouble } from './source';

export type Pretend = 'films' | Trouble;
export const PRETENDS: readonly Pretend[] = ['films', 'unknown', 'closed', 'busy', 'offline', 'changed'];

const FILMS: [title: string, year: number, stars: string][] = [
  ['Paddington 2', 2017, '5.0'], ['The Third Man', 1949, '4.5'], ['Local Hero', 1983, '4.0'], ['Cats', 2019, '0.5'],
];

function xml(): string {
  const today = dateIn(new Date());
  const items = FILMS.map(([title, year, stars], at) =>
    `<item><guid>letterboxd-watch-${at + 1}</guid><letterboxd:watchedDate>${addDays(today, -at)}</letterboxd:watchedDate>` +
    `<letterboxd:filmTitle>${title}</letterboxd:filmTitle><letterboxd:filmYear>${year}</letterboxd:filmYear>` +
    `<letterboxd:memberRating>${stars}</letterboxd:memberRating></item>`);
  return `<rss><channel>${items.join('')}</channel></rss>`;
}

export const pretendSource = (what: Pretend): FilmSource => ({
  works: true,
  async latest() {
    await new Promise((resolve) => setTimeout(resolve, 700));
    return what === 'films' ? { ok: true, lines: parseFeed(xml(), dateIn(new Date())) } : { ok: false, trouble: what };
  },
});
