import type { Collection, FormId, ItemView } from '@/core';

export interface ItemObjectProps {
  collection: Collection;
  item: ItemView;
  width: number;
  height: number;
  /** Too small for the small print: name and little else. */
  small: boolean;
  /** Leave out the paper's grain. Each one is a canvas, and a browser allows only sixteen on a page. */
  plain: boolean;
}

/** What an object needs that is drawn from the thing alone: a friend's list has no more to give. */
export type DressedItemProps = Pick<ItemObjectProps, 'item' | 'width' | 'height' | 'small'>;

/** Under this width an object is drawn in its small version. */
export const SMALL_UNDER = 235;

/** Height as a share of width: [full size, small]. */
const RATIO: Partial<Record<FormId, [number, number]>> = {
  'cinema-tickets': [0.6, 0.72],
  'chalkboard-menu': [0.76, 0.86],
  'departure-board': [0.58, 0.68],
  'sticker-album': [1.26, 1.18],
  'beer-mats': [1, 1],
  'water-vials': [0.98, 1.04],
  'end-credits': [0.62, 0.72],
  'the-hob': [0.84, 0.92],
  'world-map': [0.7, 0.78],
  'scarf-rail': [0.52, 0.62],
  'water-map': [0.86, 0.94],
  'bedside-books': [1.42, 1.34],
  'table-map': [0.86, 0.92],
  'tape-shelf': [0.6, 0.64],
  'contour-map': [0.84, 0.92],
  'fell-skyline': [0.72, 0.78],
  'parcel-pile': [0.72, 0.8],
};
const CARD: [number, number] = [0.66, 0.78];

/** How much of the room each takes: a ticket is long, a beer mat is not. */
const SHARE: Partial<Record<FormId, number>> = {
  'sticker-album': 0.74,
  'beer-mats': 0.84,
  'water-vials': 0.88,
  'the-hob': 0.9,
  'water-map': 0.9,
  'bedside-books': 0.7,
  'table-map': 0.92,
  'contour-map': 0.92,
};

export interface Size {
  width: number;
  height: number;
}

/** The size to draw a list's object at, to sit well in a space. */
export function sizeIn(formId: FormId, room: Size): Size {
  const [full, small] = RATIO[formId] ?? CARD;
  const width = room.width * (room.width >= SMALL_UNDER * 1.2 ? (SHARE[formId] ?? 1) : 1);
  const ratio = width < SMALL_UNDER ? small : full;
  const fitted = Math.min(width, room.height / ratio);
  return { width: Math.round(fitted), height: Math.round(fitted * ratio) };
}
