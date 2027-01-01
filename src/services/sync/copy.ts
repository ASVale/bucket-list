/**
 * The lists on this device as they were just before they first met an account, in case
 * joining the two did something that was not wanted. It stays on the device, goes with
 * everything else that is erased, and is let go after a month.
 */
import { emptyRatings, positionOf, reconcile, type CollectionId } from '@/core';
import { COPY_KEYS } from '@/state/saving/keys';
import type { Port } from '@/state/saving/port';
import { MOST_IN_VALUE } from '@/state/saving/records';

import { CallError } from './engine';
import { oneOf } from './record';
import type { Lists, One } from './types';

const KEEP_MS = 30 * 86_400_000;
/** Written last, so that a copy cut short is not taken for a whole one. */
const ABOUT = `${COPY_KEYS}about`;

interface About {
  who: string;
  /** Milliseconds. */
  at: number;
  parts: number;
  /** The lists that something had been done with, in the order they were in. */
  used: CollectionId[];
}

/** In parts that any device can read back. Never cut inside a word, as pictures are looked for by name in what is saved. */
export function inParts(text: string, most = MOST_IN_VALUE): string[] {
  const parts: string[] = [];
  for (let from = 0; from < text.length; ) {
    let to = Math.min(from + most, text.length);
    if (to < text.length) {
      const brace = text.lastIndexOf('}', to - 1);
      if (brace > from) to = brace + 1;
    }
    parts.push(text.slice(from, to));
    from = to;
  }
  return parts;
}

export function createCopies(port: Port, now: () => number = Date.now) {
  const keys = async () => (await port.keys()).filter((key) => key.startsWith(COPY_KEYS));
  const readAbout = async (): Promise<About | null> => {
    if (!(await keys()).includes(ABOUT)) return null;
    try {
      const about = JSON.parse((await port.read([ABOUT]))[0] ?? 'null') as About | null;
      return about && typeof about.who === 'string' && Array.isArray(about.used) ? about : null;
    } catch {
      return null;
    }
  };
  const drop = async () => port.remove(await keys());

  return {
    /** Rejects unless all of it is there to be read again. */
    async keep(who: string, { lists, trackers, meta, order }: Lists, used: CollectionId[]): Promise<void> {
      const parts = inParts(JSON.stringify({ lists, trackers, meta, order }));
      const about: About = { who, at: now(), parts: parts.length, used };
      try {
        await drop();
        const written = parts.map((text, at): [string, string] => [`${COPY_KEYS}${at}`, text]);
        for (const [key, text] of written) await port.write(key, text);
        await port.write(ABOUT, JSON.stringify(about));
        const back = await port.read(written.map(([key]) => key));
        if (back.some((text, at) => text !== written[at]![1])) throw new Error('Not all of it arrived');
      } catch {
        await drop().catch(() => {});
        throw new CallError('failed', 'no-copy');
      }
    },
    /** When the copy was made, and of how many lists; null if this person has none. Lets go of one that is old, or somebody else's. */
    async look(who: string): Promise<{ at: number; lists: number } | null> {
      const about = await readAbout();
      if (about?.who === who && now() - about.at < KEEP_MS) return { at: about.at, lists: about.used.length };
      if ((await keys()).length > 0) await drop();
      return null;
    },
    async read(who: string): Promise<One[]> {
      const about = await readAbout();
      if (about?.who !== who) return [];
      const parts = await port.read(Array.from({ length: about.parts }, (_, at) => `${COPY_KEYS}${at}`));
      if (parts.some((part) => part === null)) throw new Error('Part of the copy is missing');
      const lists = JSON.parse(parts.join('')) as Lists;
      return about.used.flatMap((id) => oneOf(lists, id) ?? []);
    },
    drop,
  };
}

/** One of the copy's as another list beside what is there now: the person's own, seen by nobody else, and without what was only an example's. */
export function asAnother({ list, tracker, meta }: One, id: CollectionId, addedAt: string): One {
  const entries = Object.fromEntries(Object.entries(tracker.entries).filter(([, entry]) => entry.from !== 'example').map(([item, { passedOn: _counted, viaGroup: _group, ...entry }]) => [item, entry]));
  const ratings = emptyRatings();
  for (const band of ['loved', 'liked', 'meh'] as const) ratings[band] = tracker.ratings[band].filter((item) => entries[item]?.status === 'done');
  const suffix = ' (from before)';
  const title = [...list.title].slice(0, 60 - suffix.length).join('').trimEnd() + suffix;
  const items = list.items.map(({ lat, lng, ...item }) => ({ ...item, ...positionOf({ lat, lng }) }));
  const next = { ...list, id, title, items };
  return {
    list: next,
    tracker: reconcile(next, { ...tracker, collectionId: id, entries, ratings }),
    meta: { origin: 'own', visibility: 'private', archived: false, fixed: meta.fixed, addedAt, ...(meta.originId && { originId: meta.originId }) },
  };
}
