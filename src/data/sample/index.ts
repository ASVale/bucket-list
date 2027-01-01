import type { TrackerSeed } from '@/core/tracker';
import type { Collection, CollectionId } from '@/core/types';

import * as books from './books';
import * as countries from './countries';
import * as diy from './diy';
import * as fells from './fells';
import * as films from './films';
import * as gifts from './gifts';
import * as grounds from './grounds';
import * as parks from './parks';
import { comesWithPictures, samplePicture } from './pictures';
import * as pubs from './pubs';
import * as recipes from './recipes';
import * as restaurants from './restaurants';
import * as shopping from './shopping';
import * as swims from './swims';
import * as tv from './tv';
import { goneBackTo, laterVisits } from './visits';

const samples = [
  films, recipes, countries, grounds, pubs, swims,
  books, shopping, diy, restaurants, tv, parks, fells, gifts,
];

export const sampleCollections: Collection[] = samples.map((sample) => sample.collection);

/**
 * What an example was called before 1 January 2027. The server keeps the name a list had
 * when it was last sent, so one that was never renamed would come back with the old one.
 */
const FORMERLY: Record<CollectionId, string> = {
  films: 'Films with Rachel', recipes: 'Our kitchen', grounds: 'The 92',
  swims: 'Waters of the world', books: 'Books to read', tv: 'Series to watch',
};

/** The name of an example as it is now, where `title` is only what it used to ship with. */
export const sampleTitle = (id: CollectionId, title: string): string =>
  (title === FORMERLY[id] && sampleCollections.find((one) => one.id === id)?.title) || title;

export const sampleSeeds: Record<CollectionId, TrackerSeed> = Object.fromEntries(
  samples.map(({ collection: { id }, seed }: { collection: Collection; seed: TrackerSeed }) => [
    id,
    // The others as they are: copying one would fix its dates, which are worked out when asked for.
    goneBackTo(id) || comesWithPictures(id)
      ? {
          ...seed,
          done: seed.done?.map((done) => ({
            ...done, picture: samplePicture(id, done.itemId, 0, done.doneAt), visits: laterVisits(id, done.itemId),
          })),
        }
      : seed,
  ]),
);
