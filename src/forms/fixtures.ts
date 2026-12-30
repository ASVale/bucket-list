import { createTracker, hasShortlist, type Collection, type Item, type Tracker, type TrackerSeed } from '@/core';

/**
 * The lists every form is checked against (the "contract check"). They are
 * built from a real sample collection so the form's own artwork has facts to
 * dress, then bent into the awkward shapes a form must survive.
 *
 * See them at /dev/<formId>?fixture=<name> while the dev server runs.
 */
export const FIXTURES = ['sample', 'empty', 'one', 'none-done', 'all-done', 'long'] as const;
export type FixtureName = (typeof FIXTURES)[number];

export function isFixtureName(value: string | undefined): value is FixtureName {
  return FIXTURES.includes(value as FixtureName);
}

const LONG_TITLE = 'The Extraordinarily Long-Named Place That Nobody Could Fit On A Label';

/** A few on the shortlist of a ready-made set, from here and there. Other lists have none to choose. */
const someChosen = (list: Collection, todo: readonly Item[], count: number): TrackerSeed =>
  hasShortlist(list)
    ? { queueFirst: todo.filter((_, at) => at % Math.max(1, Math.floor(todo.length / count)) === 0).slice(0, count).map(({ id }) => id) }
    : {};

export function buildFixture(
  name: FixtureName,
  base: Collection,
  seed: TrackerSeed = {},
): { collection: Collection; tracker: Tracker } {
  const at = (index: number) => new Date(Date.UTC(2026, 0, 1 + index, 19, 30)).toISOString();

  switch (name) {
    case 'empty': {
      const collection = { ...base, items: [] };
      return { collection, tracker: createTracker(collection) };
    }
    case 'one': {
      const collection = { ...base, items: base.items.slice(0, 1) };
      return { collection, tracker: createTracker(collection) };
    }
    case 'none-done':
      return { collection: base, tracker: createTracker(base, someChosen(base, base.items, 5)) };
    case 'all-done':
      return {
        collection: base,
        tracker: createTracker(base, {
          done: base.items.map((item, index) => ({
            itemId: item.id,
            doneAt: at(index),
            sentiment: (['loved', 'liked', 'meh'] as const)[index % 3],
          })),
        }),
      };
    case 'long': {
      // 200 items: the real ones repeated, with every seventh stripped of its
      // facts, subtitle and group and every eleventh given an overlong title.
      const items: Item[] = [];
      for (let index = 0; items.length < 200 && base.items.length > 0; index++) {
        const source = base.items[index % base.items.length];
        let item: Item = { ...source, id: `${source.id}-${index}` };
        if (index % 7 === 3) item = { id: item.id, title: item.title };
        if (index % 11 === 5) item = { ...item, title: LONG_TITLE };
        items.push(item);
      }
      const collection = { ...base, items };
      return {
        collection,
        tracker: createTracker(collection, {
          ...someChosen(collection, items.filter((_, index) => index % 3 !== 0), 12),
          done: items
            .filter((_, index) => index % 3 === 0)
            .map((item, index) => ({
              itemId: item.id,
              doneAt: at(index),
              ...(index % 2 === 0 ? { sentiment: (['loved', 'liked', 'meh'] as const)[index % 3] } : {}),
            })),
        }),
      };
    }
    case 'sample':
    default:
      return { collection: base, tracker: createTracker(base, seed) };
  }
}
