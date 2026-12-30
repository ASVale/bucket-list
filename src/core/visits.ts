/**
 * Going back: a thing already done can be given another visit, with a day, a
 * comment and a picture. It is offered and never asked for.
 *
 * A visit is not another tick. Totals, the pace, streaks, badges, points and the
 * score all come from an entry's own `status`, `doneAt` and rating, and nothing
 * that works them out looks in here. The first time stays where it always was.
 */
import { isPicture } from './pictureShape';
import type { Entry, ItemId, Tracker, Visit } from './types';

export const VISIT_LIMITS = {
  perItem: 50,
  /** Characters, the same as a note. */
  note: 2000,
} as const;

const sound = (value: unknown): value is Visit => {
  const { id, at, note } = (value ?? {}) as Partial<Visit>;
  return (
    typeof id === 'string' && id !== '' && typeof at === 'string' && !Number.isNaN(Date.parse(at)) &&
    (note === undefined || typeof note === 'string')
  );
};

const arranged = new WeakMap<readonly Visit[], Visit[]>();
const NONE: Visit[] = [];

/**
 * The later visits on an entry, oldest first; two on one day stay in the order
 * they were written. Damaged ones are passed over, and so is a damaged picture.
 * The same entry always gives the same array, which rows on screen rely on.
 */
export function visitsOf(entry: Entry | undefined): Visit[] {
  const { visits } = entry ?? {};
  if (!Array.isArray(visits) || visits.length === 0) return NONE;
  let made = arranged.get(visits);
  if (!made) {
    made = visits
      .filter(sound)
      .map((visit) => (visit.picture === undefined || isPicture(visit.picture) ? visit : withoutPicture(visit)))
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
    arranged.set(visits, made);
  }
  return made;
}

export function withoutPicture({ picture: _gone, ...visit }: Visit): Visit {
  return visit;
}

/** Only what is worth keeping: a blank comment is none, and a long one is cut without splitting a symbol. */
function tidy({ id, at, note, picture }: Visit): Visit {
  const words = [...(note ?? '').trim()].slice(0, VISIT_LIMITS.note).join('').trimEnd();
  return { id, at, ...(words && { note: words }), ...(isPicture(picture) && { picture }) };
}

function withVisits(tracker: Tracker, entry: Entry, visits: Visit[]): Tracker {
  const { visits: _before, ...rest } = entry;
  const next: Entry = visits.length > 0 ? { ...rest, visits } : rest;
  return { ...tracker, entries: { ...tracker.entries, [entry.itemId]: next } };
}

/** Whether there is room for one more. Only a thing that is done can be gone back to. */
export const canVisit = (entry: Entry | undefined): boolean =>
  entry?.status === 'done' && visitsOf(entry).length < VISIT_LIMITS.perItem;

/** Write another visit down. Nothing changes if it is not done, there are too many, or the day makes no sense. */
export function addVisit(tracker: Tracker, itemId: ItemId, visit: Visit): Tracker {
  const entry = tracker.entries[itemId];
  const before = visitsOf(entry);
  if (!entry || !canVisit(entry) || !sound(visit) || before.some(({ id }) => id === visit.id)) return tracker;
  return withVisits(tracker, entry, [...before, tidy(visit)]);
}

/** Change a visit's day, comment or picture. `undefined` takes a comment or picture off. */
export function editVisit(tracker: Tracker, itemId: ItemId, visitId: string, change: Partial<Omit<Visit, 'id'>>): Tracker {
  const entry = tracker.entries[itemId];
  const before = visitsOf(entry);
  const old = before.find(({ id }) => id === visitId);
  if (!entry || !old) return tracker;
  const next = { ...old, ...change };
  if (!sound(next)) return tracker;
  return withVisits(tracker, entry, before.map((visit) => (visit === old ? tidy(next) : visit)));
}

/** Take one visit off, with its comment and picture. The thing itself stays done. */
export function removeVisit(tracker: Tracker, itemId: ItemId, visitId: string): Tracker {
  const entry = tracker.entries[itemId];
  const before = visitsOf(entry);
  if (!entry || !before.some(({ id }) => id === visitId)) return tracker;
  return withVisits(tracker, entry, before.filter(({ id }) => id !== visitId));
}
