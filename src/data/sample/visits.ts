/**
 * The times somebody went back, or watched it, or cooked it again: list, thing,
 * then each later visit, oldest first. The first time is the `done` entry in the
 * list's own file, as it always is. Those with a picture
 * have it from `pictures.ts`.
 */
import type { CollectionId, ItemId, Visit } from '@/core/types';

import { samplePicture } from './pictures';

const LATER: Record<CollectionId, Record<ItemId, Omit<Visit, 'id'>[]>> = {
  countries: {
    france: [
      { at: '2025-08-30T10:00:00.000Z', note: 'Brittany. Cider with everything, rain with most of it.' },
      { at: '2026-05-23T09:30:00.000Z', note: 'Lyon by train. Ate until we had to sit down.' },
    ],
    italy: [{ at: '2025-09-13T12:00:00.000Z', note: 'Puglia this time. Still thinking about the bread.' }],
  },
  pubs: {
    'the-harp': [{ at: '2026-09-25T18:15:00.000Z', note: 'Window seat gone. Stood outside, just as good.' }],
    'the-blackfriar': [{ at: '2025-11-21T19:00:00.000Z', note: 'Took Dad. He read every wall.' }],
  },
  grounds: {
    fulham: [{ at: '2026-10-24T14:00:00.000Z', note: 'Same walk, better pie.' }],
  },
  swims: {
    'english-channel': [
      { at: '2025-07-12T14:00:00.000Z', note: 'Durdle Door at last. Out through the arch and back.' },
      { at: '2026-09-05T06:30:00.000Z', note: 'Dover harbour at dawn. France was right there. Maybe one day.' },
    ],
  },
  films: {
    'spirited-away': [{ at: '2026-02-21T17:30:00.000Z', note: 'Rachel saw the train scene coming and still cried.' }],
  },
  recipes: {
    'dal-makhani': [
      { at: '2025-11-16T18:30:00.000Z', note: 'Double batch. Gone by Tuesday.' },
      { at: '2026-10-18T18:00:00.000Z', note: 'Four hours this time. Four is better.' },
    ],
  },
};

export const goneBackTo = (listId: CollectionId): boolean => listId in LATER;

/** Each with a name of its own, the same on every device, so that it can be changed or taken off. */
export const laterVisits = (listId: CollectionId, itemId: ItemId): Visit[] | undefined =>
  LATER[listId]?.[itemId]?.map((visit, at) => {
    const picture = samplePicture(listId, itemId, at + 1, visit.at);
    return { id: `example-${itemId}-${at + 2}`, ...visit, ...(picture && { picture }) };
  });
