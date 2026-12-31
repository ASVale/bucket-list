import { collection as books } from '@/data/sample/books';
import { collection as films } from '@/data/sample/films';
import { collection as grounds } from '@/data/sample/grounds';
import { collection as tv } from '@/data/sample/tv';

import { isPictureAddress } from '../clean';
import { artworkFor, useLookupSetting } from '../index';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

test.each([films, tv, books, grounds])('the links worked out for $title are on known hosts and are found', (list) => {
  const found = list.items.flatMap((item) => artworkFor(list, item) ?? []);
  expect(found.length).toBeGreaterThan(0);
  expect(found.every(({ url, credit, sourceUrl }) => isPictureAddress(url) && credit && sourceUrl.startsWith('https://'))).toBe(true);
});

test('a renamed thing, and the person’s switch off, show none', () => {
  const [first] = films.items;
  expect(artworkFor(films, first)).toBeDefined();
  expect(artworkFor(films, { ...first, title: 'Something else' })).toBeUndefined();
  useLookupSetting.setState({ on: false });
  expect(artworkFor(films, first)).toBeUndefined();
  useLookupSetting.setState({ on: true });
});
