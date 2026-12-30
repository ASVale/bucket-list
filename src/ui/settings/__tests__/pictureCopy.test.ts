import { strFromU8, unzipSync } from 'fflate';

import { addVisit, createTracker, pictureFile, setPictures, tick, type Collection, type ItemPicture } from '@/core';

import { picturesToCopy, writeCopy } from '../data/pictureCopy';

const mockShelf = new Map<string, Uint8Array>();
jest.mock('@/services/pictures', () => ({ readPicture: async (id: string, part: string) => mockShelf.get(`${id}/${part}`) ?? null }));

const list: Collection = {
  id: 'l', title: 'L', kind: 'queue', formId: 'plain', ranked: true, wording: { done: 'done', todo: 'to do', noun: 'thing' },
  items: [{ id: 'a', title: 'The Anchor' }, { id: 'b', title: 'The Bell' }, { id: 'c', title: 'Neither' }],
};
const picture = (letter: string): ItemPicture => ({ id: letter.repeat(32), width: 9, height: 9, crop: { x: 0, y: 0, side: 1 }, addedAt: 'x' });

it('puts the data and every whole picture in one folder, by the names the data uses', async () => {
  const tracker = setPictures(setPictures(createTracker(list), 'a', [picture('a')]), 'b', [picture('b')]);
  const pictures = picturesToCopy({ l: list }, { l: tracker });
  expect(pictures.map(({ file }) => file)).toEqual([pictureFile('The Anchor', picture('a')), pictureFile('The Bell', picture('b'))]);
  mockShelf.set(`${'a'.repeat(32)}/whole`, new Uint8Array([1, 2, 3]));

  const chunks: Uint8Array[] = [];
  const missing = await writeCopy({ name: 'bucket-list-2026-12-29.json', text: '{"é":1}' }, pictures, async (chunk) => void chunks.push(chunk));
  // The Bell's has gone from the device: said, and not pretended.
  expect(missing).toBe(1);
  const inside = unzipSync(new Uint8Array(chunks.flatMap((chunk) => [...chunk])));
  expect(Object.keys(inside)).toEqual(['bucket-list-2026-12-29.json', 'pictures/the-anchor-aaaaaaaa.jpg']);
  expect(strFromU8(inside['bucket-list-2026-12-29.json']!)).toBe('{"é":1}');
  expect([...inside['pictures/the-anchor-aaaaaaaa.jpg']!]).toEqual([1, 2, 3]);
});

it('has the pictures of later visits in it too', () => {
  const been = addVisit(tick(createTracker(list), 'a', new Date('2026-01-01')), 'a', { id: 'v', at: '2026-02-01T12:00:00.000Z', picture: picture('d') });
  const tracker = setPictures(been, 'a', [picture('a')]);
  expect(picturesToCopy({ l: list }, { l: tracker }).map(({ file }) => file)).toEqual([
    pictureFile('The Anchor', picture('a')), pictureFile('The Anchor', picture('d')),
  ]);
});

it('stops if the copy cannot be written', async () => {
  await expect(writeCopy({ name: 'x.json', text: '{}' }, [], async () => { throw new Error('full'); })).rejects.toThrow('full');
});
