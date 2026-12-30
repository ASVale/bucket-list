/**
 * The pictures some of the examples come with. They are drawings made for the
 * app by `scripts/examples/draw.mjs`: not photographs, and nobody's. The files are
 * in `assets/examples` and are part of the app, so nothing is written on the
 * device for one. Its id says that it is an example (`isExamplePicture`), and
 * wherever the person's own pictures are counted, copied out or removed, it is not one.
 */
import { EXAMPLE_PICTURE } from '@/core/pictureShape';
import type { CollectionId, ItemId, ItemPicture, PictureId } from '@/core/types';

/** The place in this list is in saved lists for good: add to the end, and never move or take one out. */
export const DRAWN = [
  'shutters', 'harbour', 'square', 'fjord', 'tarts', 'pub-window', 'pub-table', 'dal', 'stand', 'beach', 'tarn', 'book',
] as const;
export type Drawn = (typeof DRAWN)[number];

export const examplePictureId = (drawn: Drawn): PictureId =>
  `${EXAMPLE_PICTURE}${String(DRAWN.indexOf(drawn) + 1).padStart(2, '0')}`;

/** Pixels each way, as they are drawn. */
const SIDE = 720;

/** List, thing, then the picture from the first time and from each later visit, in the order they are in `visits.ts`. */
const HAS: Record<CollectionId, Record<ItemId, readonly [first: Drawn, ...later: Drawn[]]>> = {
  countries: { france: ['shutters', 'harbour', 'square'], norway: ['fjord'], portugal: ['tarts'] },
  pubs: { 'the-harp': ['pub-window'], 'the-george': ['pub-table'] },
  recipes: { 'dal-makhani': ['dal'] },
  grounds: { portsmouth: ['stand'] },
  swims: { 'aegean-sea': ['beach'] },
  fells: { haystacks: ['tarn'] },
  books: { 'the-great-gatsby': ['book'] },
};

export const comesWithPictures = (listId: CollectionId): boolean => listId in HAS;

/** The picture from one time: 0 is the first, 1 the visit after it. */
export function samplePicture(listId: CollectionId, itemId: ItemId, time: number, addedAt: string): ItemPicture | undefined {
  const drawn = HAS[listId]?.[itemId]?.[time];
  return drawn && { id: examplePictureId(drawn), width: SIDE, height: SIDE, crop: { x: 0, y: 0, side: 1 }, addedAt };
}
