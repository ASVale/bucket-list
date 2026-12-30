/** The drawings the examples come with: which things have one, and that none is ever taken for the person's own. */
import {
  allPicturesOf, asExample, claim, createTracker, isExamplePicture, isPicture, ownPicturesOf, picturesDropped, picturesIn, setPictures, visitsOf,
  withoutPictures, type ItemPicture,
} from '@/core';
import { readPicture } from '@/services/pictures';
import { picturesToCopy } from '@/ui/settings/data/pictureCopy';

import { sampleCollections, sampleSeeds } from '..';
import { DRAWN, examplePictureId } from '../pictures';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/services/pictures/shelf', () => ({
  read: () => {
    throw new Error('The shelf was asked for an example');
  },
}));
jest.mock('@/services/pictures/bundled', () => ({ readBundled: async () => new Uint8Array([0xff, 0xd8]) }));

const lists = Object.fromEntries(sampleCollections.map((list) => [list.id, list]));
const trackers = Object.fromEntries(sampleCollections.map((list) => [list.id, asExample(createTracker(list, sampleSeeds[list.id]))]));
const shipped = Object.values(trackers).flatMap((tracker) => Object.values(tracker.entries).flatMap(allPicturesOf));
const mine: ItemPicture = { id: 'c0ffee00'.repeat(4), width: 1280, height: 960, crop: { x: 0, y: 0, side: 1 }, addedAt: '2026-12-29T12:00:00.000Z' };

it('uses every drawing once, and each is a file of the app', async () => {
  expect(shipped.map(({ id }) => id).sort()).toEqual(DRAWN.map(examplePictureId).sort());
  expect(shipped.every((picture) => isPicture(picture) && isExamplePicture(picture.id))).toBe(true);
  for (const drawn of DRAWN) {
    expect(await readPicture(examplePictureId(drawn), 'small')).toHaveLength(2);
  }
});

it('never changes what an id stands for, because lists already saved have them', () => {
  expect(DRAWN.slice(0, 12)).toEqual(['shutters', 'harbour', 'square', 'fjord', 'tarts', 'pub-window', 'pub-table', 'dal', 'stand', 'beach', 'tarn', 'book']);
  expect(examplePictureId('shutters')).toBe('6578616d706c65000000000000000001');
  expect(examplePictureId('book')).toBe('6578616d706c65000000000000000012');
});

it('gives each of the three times in France its own', () => {
  const { france } = trackers.countries!.entries;
  expect(allPicturesOf(france).map(({ id }) => id)).toEqual((['shutters', 'harbour', 'square'] as const).map(examplePictureId));
  expect(visitsOf(france).every(({ picture }) => picture)).toBe(true);
});

it('is not the person’s: not kept, counted, copied out or taken off with theirs', () => {
  expect(picturesIn(trackers)).toEqual(new Set());
  expect(picturesToCopy(lists, trackers)).toEqual([]);
  expect(picturesDropped(trackers, {})).toEqual([]);
  expect(withoutPictures(trackers)).toEqual(trackers);
});

it('stays the app’s when the person takes over the entry it is on', () => {
  const before = trackers.countries!;
  const after = claim(before, { ...before, entries: { ...before.entries, france: { ...before.entries.france!, note: 'Mine now' } } });
  expect(after.entries.france!.from).toBeUndefined();
  expect(ownPicturesOf(after.entries.france)).toEqual([]);
});

it('goes when theirs takes its place, and theirs goes without the others', () => {
  const swapped = { ...trackers, countries: setPictures(trackers.countries!, 'france', [mine]) };
  expect(picturesIn(swapped)).toEqual(new Set([mine.id]));
  const bare = withoutPictures(swapped).countries!.entries;
  expect(allPicturesOf(bare.france).map(({ id }) => id)).toEqual((['harbour', 'square'] as const).map(examplePictureId));
  expect(bare.norway).toEqual(trackers.countries!.entries.norway);
});
