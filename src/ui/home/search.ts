import { allItems, type Collection, type CollectionId, type Item, type Tracker } from '@/core';
import { visitsOf } from '@/core/visits';

/** One letter as it is compared: lower case, no accent, a straight apostrophe. */
const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();

/** Lower case without accents, so "amelie" finds "Amélie". */
export const plain = (text: string) => fold(text).trim();

export const wordsOf = (text: string) => plain(text).split(/\s+/).filter(Boolean);

/**
 * The facts a list shows in words, or as a year. Colours, sizes, codes and short
 * names for drawing with are not among them, and nor is anything not named here.
 */
const WORD_FACTS = ['year', 'author', 'director', 'cuisine', 'occasion', 'effort', 'pickedBy'] as const;

/** Whether a word in the text begins so: "ham" is in Hammersmith and not in Championship. */
function begins(text: string, word: string): boolean {
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
    if (at === 0 || !/[a-z0-9]/.test(text[at - 1])) return true;
  }
  return false;
}

/** Somewhere on a thing, besides its name, that words can be found. */
interface Place {
  /** What goes before the words when saying that this is what matched. */
  lead: string;
  text: string;
  against: string;
}

interface Row {
  item: Item;
  done: boolean;
  name: string;
  places: Place[];
  /** Name and every place, to rule most things out with one look. */
  all: string;
}

export interface ItemHit {
  item: Item;
  done: boolean;
  places: Place[];
  /** 0: the name starts with it. 1: the name has every word. 2: it is found elsewhere. */
  rank: 0 | 1 | 2;
}

export interface ListHits {
  collection: Collection;
  hits: ItemHit[];
}

export interface Found {
  lists: Collection[];
  groups: ListHits[];
  things: number;
  words: string[];
}

function prepare(collection: Collection, tracker: Tracker | undefined): Row[] {
  return (tracker ? allItems(collection, tracker) : collection.items).map((item) => {
    const places: Place[] = [];
    const add = (text: string | undefined, lead = '') => {
      if (text) places.push({ lead, text, against: fold(text) });
    };
    add(item.subtitle);
    add(item.group);
    item.tags?.forEach((tag) => add(tag));
    for (const key of WORD_FACTS) {
      const fact = item.facts?.[key];
      if (fact !== undefined) add(String(fact), key === 'pickedBy' ? 'picked by ' : '');
    }
    // Only what this list's own pages show: its entries, a group's list included.
    const entry = tracker?.entries[item.id];
    add(entry?.note, 'note: ');
    // Later visits are on the card only of a thing that is ticked, and never on a checklist.
    if (entry?.status === 'done' && collection.kind !== 'checklist') visitsOf(entry).forEach((visit) => add(visit.note, 'note: '));
    for (const { quantity, name } of item.details?.kind === 'recipe' ? item.details.ingredients : []) {
      // "For the sauce:" heads a part of the list and is not something in it.
      if (quantity || !name.endsWith(':')) add(name, 'ingredient: ');
    }
    const name = fold(item.title);
    return { item, done: entry?.status === 'done', name, places, all: [name, ...places.map((place) => place.against)].join('\n') };
  });
}

/** Each list's words made ready once, and made again only when the list or what is kept about it changes. */
const ready = new WeakMap<Collection, { tracker: Tracker | undefined; rows: Row[] }>();

function rowsOf(collection: Collection, tracker: Tracker | undefined): Row[] {
  let made = ready.get(collection);
  if (!made || made.tracker !== tracker) {
    made = { tracker, rows: prepare(collection, tracker) };
    ready.set(collection, made);
  }
  return made.rows;
}

/**
 * Look through every list at once, of both sorts: lists whose name has every word
 * typed, and things that have them all, in their name or in what else is on them.
 */
export function searchLists(
  text: string,
  collections: readonly Collection[],
  trackers: Readonly<Record<CollectionId, Tracker>>,
): Found {
  const wanted = plain(text);
  const words = wordsOf(text);
  if (words.length === 0) return { lists: [], groups: [], things: 0, words };
  const has = (against: string) => words.every((word) => against.includes(word));
  const lists = collections.filter(({ title }) => has(fold(title)));
  const groups: ListHits[] = [];
  let things = 0;
  for (const collection of collections) {
    const hits: ItemHit[] = [];
    for (const { item, done, name, places, all } of rowsOf(collection, trackers[collection.id])) {
      // Anywhere in the name; elsewhere only from the start of a word.
      if (!has(all) || !words.every((word) => name.includes(word) || places.some((place) => begins(place.against, word)))) continue;
      hits.push({ item, done, places, rank: name.startsWith(wanted) ? 0 : has(name) ? 1 : 2 });
    }
    if (hits.length === 0) continue;
    hits.sort((a, b) => a.rank - b.rank || Number(a.done) - Number(b.done));
    things += hits.length;
    groups.push({ collection, hits });
  }
  groups.sort((a, b) => a.hits[0].rank - b.hits[0].rank);
  return { lists, groups, things, words };
}

export interface Piece {
  text: string;
  marked: boolean;
}

/** The text cut where the words typed are in it, however its letters are accented. */
export function marked(text: string, words: readonly string[]): Piece[] {
  let folded = '';
  /** For each letter of `folded`, where in `text` it came from. */
  const from: number[] = [];
  let at = 0;
  for (const letter of text) {
    for (const one of fold(letter)) {
      folded += one;
      for (let i = 0; i < one.length; i += 1) from.push(at);
    }
    at += letter.length;
  }
  const on = new Array<boolean>(text.length).fill(false);
  for (const word of words) {
    for (let i = folded.indexOf(word); i >= 0; i = folded.indexOf(word, i + word.length)) {
      const end = from[i + word.length] ?? text.length;
      on.fill(true, from[i], end);
    }
  }
  const pieces: Piece[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const last = pieces[pieces.length - 1];
    if (last && last.marked === on[i]) last.text += text[i];
    else pieces.push({ text: text[i], marked: on[i] });
  }
  return pieces;
}

/** How much of a long note is kept before the word that was found in it. */
const BEFORE = 16;
const LONGEST = 80;

/** A stretch of a long text that starts just before the first word found in it. */
function stretch(text: string, words: readonly string[]): string {
  const line = text.replace(/\s+/g, ' ').trim();
  const first = marked(line, words);
  const at = first[0]?.marked ? 0 : first.length > 1 ? first[0].text.length : 0;
  const start = at > BEFORE ? line.lastIndexOf(' ', at - BEFORE) + 1 : 0;
  const cut = line.slice(start, start + LONGEST);
  return `${start > 0 ? '…' : ''}${cut}${start + LONGEST < line.length ? '…' : ''}`;
}

/** What to say matched, when it was not the name: nothing when it was. */
export function whyOf(hit: ItemHit, words: readonly string[]): string | null {
  if (hit.rank < 2) return null;
  const name = fold(hit.item.title);
  const said: Place[] = [];
  for (const word of words) {
    if (name.includes(word) || said.some((place) => begins(place.against, word))) continue;
    const place = hit.places.find((one) => begins(one.against, word));
    if (place) said.push(place);
  }
  return said.map(({ lead, text }) => `${lead}${stretch(text, words)}`).join(' · ') || null;
}
