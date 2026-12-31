/**
 * Finding the real film, series or book for what somebody types, and the
 * picture for a thing on a list. Only the title (with the year or author where
 * that helps) is ever sent: never a note, a list's name or anything about the
 * person. Nothing here throws; offline, it finds nothing.
 */
import { flags } from '@/config/flags';
import { topicOf } from '@/core/rewards/topics';
import type { Collection, Item } from '@/core/types';
import books from '@/data/artworkLinks/books.json';
import films from '@/data/artworkLinks/films.json';
import grounds from '@/data/artworkLinks/grounds.json';
import pubs from '@/data/artworkLinks/pubs.json';
import tv from '@/data/artworkLinks/tv.json';

import { forgetLookups as forgetAnswers, keep, recall } from './cache';
import { isPictureAddress, readArt, smallText, titleText, TMDB_DAYS, today } from './clean';
import * as engine from './engine';
import { plain, sameTitle } from './match';
import { useLookupSetting } from './setting';
import { tmdbKey } from './tmdb';
import type { Artwork, Details, Known, LookupTopic, Match } from './types';

export { useLookupSetting } from './setting';
export type { Artwork, Details, Known, LookupTopic, Match } from './types';

/** Time without typing before anything is asked. */
export const TYPING_MS = 250;
const LEAST_LETTERS = 3;

const allowed = () => {
  const { on, hydrated } = useLookupSetting.getState();
  return flags.realArtwork && on && hydrated;
};

/**
 * What may be sent out is narrower than what a list's badges go by: a noun that
 * names films, series or books, or a noun that says nothing with a title or a
 * design that plainly does. In any doubt, nothing is looked up.
 */
const KINDS: { topic: LookupTopic; nouns: RegExp; title: RegExp; form: string[] }[] = [
  { topic: 'film', nouns: /^(films?|movies?)$/, title: /\b(films|movies)\b/, form: ['cinema-tickets', 'end-credits'] },
  { topic: 'series', nouns: /^((tv )?series|tv shows?|sitcoms?|box ?sets?)$/, title: /\b(tv series|tv shows|sitcoms|box ?sets)\b/, form: ['tape-shelf'] },
  { topic: 'book', nouns: /^(books?|novels?|reads?)$/, title: /\b(books|novels)\b/, form: ['bedside-books'] },
];
const SAYS_NOTHING = /^(|things?|items?|ones?|entry|entries)$/;

/** The topic to look up for a list, or null: not films, series or books, or looking up is off. */
export function lookupTopicOf(collection: Pick<Collection, 'title' | 'wording' | 'formId'>): LookupTopic | null {
  if (!allowed()) return null;
  const noun = collection.wording.noun.trim().toLowerCase();
  const named = KINDS.find(({ nouns }) => nouns.test(noun));
  if (named || !SAYS_NOTHING.test(noun)) return named?.topic ?? null;
  const title = collection.title.toLowerCase();
  const titled = KINDS.filter((kind) => kind.title.test(title));
  if (titled.length) return titled.length === 1 ? titled[0].topic : null;
  return KINDS.find(({ form }) => form.includes(collection.formId))?.topic ?? null;
}

/** Given up on when the switch is turned off, or everything is being forgotten. */
let going = new AbortController();
function stopAll() {
  going.abort();
  going = new AbortController();
  latest?.abort();
}
useLookupSetting.subscribe(({ on }) => {
  if (!on) stopAll();
});

/** Aborted when the caller gives up or everything is stopped. */
function until(signal?: AbortSignal): AbortSignal {
  const mine = new AbortController();
  const stop = () => mine.abort();
  going.signal.addEventListener('abort', stop);
  signal?.addEventListener('abort', stop);
  if (signal?.aborted) stop();
  return mine.signal;
}

/** Forgets what was typed and looked up: for erasing, deleting and signing out. */
export async function forgetLookups(): Promise<void> {
  stopAll();
  await forgetAnswers();
}

let latest: AbortController | null = null;

/**
 * Up to six of what may be meant. Call it on every change of the text: it waits
 * for a pause, and a newer call gives up the one before, which answers `[]`.
 */
export async function suggest(topic: LookupTopic, text: string, signal?: AbortSignal): Promise<Match[]> {
  latest?.abort();
  const mine = (latest = new AbortController());
  signal?.addEventListener('abort', () => mine.abort());
  const asked = titleText(text);
  if (!allowed() || signal?.aborted || asked.length < LEAST_LETTERS) return [];
  const key = `${topic}|${topic === 'film' && tmdbKey() ? 'tmdb|' : ''}${asked.toLowerCase()}`;
  const kept = await recall(key);
  if (kept) return mine.signal.aborted ? [] : kept;
  await new Promise((resolve) => setTimeout(resolve, TYPING_MS));
  if (mine.signal.aborted) return [];
  const found = await engine.search(topic, asked, mine.signal);
  if (mine.signal.aborted) return [];
  await keep(key, found);
  return found;
}

/** Everything known of one of them (running time, director, seasons). The match itself if nothing more can be had. */
export async function details(match: Match, signal?: AbortSignal): Promise<Details> {
  if (!allowed()) return match;
  const stop = until(signal);
  const full = await engine.complete(match, stop);
  return stop.aborted ? match : full;
}

/** For a thing added without picking: the one it surely is, or null. */
export async function matchOne(topic: LookupTopic, title: string, facts: Known = {}, signal?: AbortSignal): Promise<Details | null> {
  const asked = titleText(title);
  if (!allowed() || !asked) return null;
  const year = typeof facts.year === 'number' ? facts.year : undefined;
  const by = smallText(facts.by) || undefined;
  const stop = until(signal);
  const found = await engine.confident(topic, asked, { year, by }, stop);
  const full = found && (await engine.complete(found, stop));
  return stop.aborted ? null : full;
}

interface Link { title: string; url: string; source: string; sourceUrl: string; credit: string; fetched?: number }
const SHIPPED: Partial<Record<string, Record<string, Link>>> = {
  film: films as Record<string, Link>,
  series: tv as Record<string, Link>,
  book: books as Record<string, Link>,
  ground: grounds as Record<string, Link>,
  pub: pubs as Record<string, Link>,
};

/**
 * The picture for a thing on a list: the one saved with it, or the one worked
 * out ahead for an example list. Undefined with the flag or the person's switch
 * off, since showing it asks its service for it. Show `credit` where it is shown,
 * and have the screen watch `useLookupSetting((s) => s.on)`.
 */
export function artworkFor(
  collection: Pick<Collection, 'title' | 'wording' | 'formId'>,
  item: Pick<Item, 'id' | 'title' | 'facts'>,
): Artwork | undefined {
  if (!flags.realArtwork || !useLookupSetting.getState().on) return undefined;
  const saved = readArt(item.facts?.art);
  if (saved) return saved;
  const links = SHIPPED[topicOf(collection) ?? ''];
  if (!links || !Object.hasOwn(links, item.id)) return undefined;
  const link = links[item.id];
  // Renamed, it may be another thing altogether.
  if (!sameTitle(link.title, item.title) && plain(link.title) !== plain(item.title)) return undefined;
  if (link.source === 'tmdb' && today() - (link.fetched ?? 0) > TMDB_DAYS) return undefined;
  return isPictureAddress(link.url) ? { url: link.url, credit: link.credit, sourceUrl: link.sourceUrl } : undefined;
}
