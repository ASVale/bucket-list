/**
 * Every answer is untrusted: shapes are checked, text is cleaned and cut with the
 * app's own limits, and a picture is kept as a short code from which only an
 * address on an expected host can be made. The code has no full stop or "://" in
 * it, so a published list is not turned away for carrying a web address.
 */
import { cleanLine } from '@/core/social/text';

import type { Artwork, ArtworkSource } from './types';

/** As long as the store keeps a title, a subtitle or a fact (`TEXT_LIMITS`). */
const LONGEST = 120;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
export const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
export const recordOf = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {});

export const titleText = (value: unknown) => (typeof value === 'string' ? cleanLine(value, LONGEST) : '');
export const smallText = (value: unknown) => (typeof value === 'string' ? cleanLine(value, LONGEST) : '');

export function whole(value: unknown, least: number, most: number): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && Math.round(value) >= least && Math.round(value) <= most
    ? Math.round(value)
    : undefined;
}
export const yearOf = (value: unknown) => whole(value, 1450, new Date().getFullYear() + 2);
export const yearIn = (date: unknown) => (typeof date === 'string' ? yearOf(Number(/^\+?(\d{4})-/.exec(date)?.[1])) : undefined);

/** Facts with the ones not known left out. */
export function factsOf(facts: Record<string, string | number | undefined>): Record<string, string | number> {
  return Object.fromEntries(Object.entries(facts).filter((one): one is [string, string | number] => one[1] !== undefined));
}

export const TMDB_CREDIT = 'This product uses the TMDB API but is not endorsed or certified by TMDB.';
export const CREDITS: Record<Exclude<ArtworkSource, 'commons'>, string> = {
  tvmaze: 'Picture and details from TVmaze.com, CC BY-SA.',
  openlibrary: 'Cover from Open Library. It belongs to its publisher.',
  tmdb: TMDB_CREDIT,
  wikipedia: 'Poster from Wikipedia. It belongs to the film’s owners.',
  thesportsdb: 'Badge from TheSportsDB.com. It belongs to the club.',
};

/** TMDB lets nothing be kept longer than six months. */
export const TMDB_DAYS = 180;
export const today = () => Math.floor(Date.now() / 86_400_000);
/** The longest a fact may be on a published list. */
const LONGEST_CODE = 120;

const dots = (path: string) => path.replace(/~/g, '.');
const fit = (code: string) => (code.length <= LONGEST_CODE && readArt(code) ? code : undefined);

export function tvmazeArt(id: string, image: unknown) {
  const path = typeof image === 'string'
    ? /^https:\/\/static\.tvmaze\.com\/uploads\/images\/medium_portrait\/(\d+\/\d+)\.(jpg|png)$/.exec(image)
    : null;
  return path ? fit(`tvmaze:${id}:${path[1]}~${path[2]}`) : undefined;
}
export const openLibraryArt = (work: string, cover: unknown) => {
  const number = whole(cover, 1, 9_999_999_999);
  return number ? fit(`ol:${work}:${number}`) : undefined;
};
export function tmdbArt(id: string, poster: unknown) {
  const file = typeof poster === 'string' ? /^\/([A-Za-z0-9]+)\.(jpg|png)$/.exec(poster) : null;
  return file ? fit(`tmdb:${id}:${file[1]}~${file[2]}@${today()}`) : undefined;
}
export function wikipediaArt(page: string, thumbnail: unknown) {
  if (typeof thumbnail !== 'string' || thumbnail.includes('~')) return undefined;
  // Thumbnails are given from a host of their own, with tracking on the end.
  const at = /^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/(en|commons)\/(thumb\/)?([0-9a-f]\/[0-9a-f]{2})\/([^/?#]+)(?:\/(\d+)px-[^/?#]+)?(?:\?.*)?$/.exec(thumbnail);
  if (!at || Boolean(at[2]) !== Boolean(at[5])) return undefined;
  return fit(`wiki:${page}:${at[1]}/${at[3]}/${at[4].replace(/\./g, '~')}${at[5] ? `/${at[5]}` : ''}`);
}

/** The picture a code stands for, or undefined for anything else. */
export function readArt(code: unknown): Artwork | undefined {
  if (typeof code !== 'string' || code.length > LONGEST_CODE) return undefined;
  let at = /^tvmaze:(\d{1,9}):(\d{1,6}\/\d{1,9}~(?:jpg|png))$/.exec(code);
  if (at) {
    return {
      url: `https://static.tvmaze.com/uploads/images/medium_portrait/${dots(at[2])}`,
      credit: CREDITS.tvmaze,
      sourceUrl: `https://www.tvmaze.com/shows/${at[1]}`,
    };
  }
  at = /^ol:(OL\d{1,10}W):(\d{1,10})$/.exec(code);
  if (at) {
    return {
      url: `https://covers.openlibrary.org/b/id/${at[2]}-L.jpg`,
      credit: CREDITS.openlibrary,
      sourceUrl: `https://openlibrary.org/works/${at[1]}`,
    };
  }
  at = /^tmdb:(\d{1,9}):([A-Za-z0-9]{1,40}~(?:jpg|png))@(\d{4,6})$/.exec(code);
  if (at) {
    if (today() - Number(at[3]) > TMDB_DAYS) return undefined;
    return {
      url: `https://image.tmdb.org/t/p/w342/${dots(at[2])}`,
      credit: CREDITS.tmdb,
      sourceUrl: `https://www.themoviedb.org/movie/${at[1]}`,
    };
  }
  at = /^wiki:(\d{1,10}):(en|commons)\/([0-9a-f]\/[0-9a-f]{2})\/([A-Za-z0-9_%()',!~-]+)(?:\/(\d{2,4}))?$/.exec(code);
  if (at) {
    const file = dots(at[4]);
    const base = `https://upload.wikimedia.org/wikipedia/${at[2]}`;
    const png = /\.svg$/i.test(file) ? '.png' : '';
    return {
      url: at[5] ? `${base}/thumb/${at[3]}/${file}/${at[5]}px-${file}${png}` : `${base}/${at[3]}/${file}`,
      credit: CREDITS.wikipedia,
      sourceUrl: `https://en.wikipedia.org/?curid=${at[1]}`,
    };
  }
  return undefined;
}

const PICTURE_HOSTS = /^https:\/\/(static\.tvmaze\.com|covers\.openlibrary\.org|image\.tmdb\.org|upload\.wikimedia\.org|thumb\.wikimedia\.org|r2\.thesportsdb\.com|www\.thesportsdb\.com)\/[^\s<>"`\\]+$/;
export const isPictureAddress = (url: unknown): url is string => typeof url === 'string' && url.length <= 500 && PICTURE_HOSTS.test(url);
