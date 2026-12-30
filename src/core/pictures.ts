/**
 * The person's own pictures of things on their lists. Only what is written down
 * about one is here: its name and shape. The picture itself is a file on the
 * device (`src/services/pictures`), found by an id that says nothing.
 */
import { isExamplePicture, isPicture, PICTURE_LIMITS } from './pictureShape';
import type { CollectionId, Entry, ItemId, ItemPicture, PictureCrop, PictureId, Tracker } from './types';
import { visitsOf, withoutPicture } from './visits';

export { EXAMPLE_PICTURE, isExamplePicture, isPicture, isPictureId, PICTURE_LIMITS } from './pictureShape';


/** The pictures on an entry, first the one that is printed. Damaged ones are passed over. */
export const picturesOf = (entry: Entry | undefined): ItemPicture[] =>
  Array.isArray(entry?.pictures) ? entry.pictures.filter(isPicture) : [];

/** Change the pictures of any item, done or not. None at all takes them off. */
export function setPictures(tracker: Tracker, itemId: ItemId, pictures: readonly ItemPicture[]): Tracker {
  const { pictures: before, ...rest } = tracker.entries[itemId] ?? { itemId, status: 'todo' as const };
  const kept = pictures.filter(isPicture).slice(0, PICTURE_LIMITS.perItem);
  if (kept.length === 0 && !before) return tracker;
  const entry: Entry = kept.length > 0 ? { ...rest, pictures: kept } : rest;
  return { ...tracker, entries: { ...tracker.entries, [itemId]: entry } };
}

/** Note that a picture was suggested as this was ticked, so that it never is again. */
export function setPictureOffered(tracker: Tracker, itemId: ItemId): Tracker {
  const entry: Entry = tracker.entries[itemId] ?? { itemId, status: 'todo' };
  if (entry.pictureOffered) return tracker;
  return { ...tracker, entries: { ...tracker.entries, [itemId]: { ...entry, pictureOffered: true } } };
}

/** What stays with an item whatever happens to its tick: its pictures, and the visits, which show again if it is ticked again. */
export const picturePart = ({ pictures, pictureOffered, visits }: Entry): Pick<Entry, 'pictures' | 'pictureOffered' | 'visits'> => ({
  ...(pictures && { pictures }),
  ...(visits && { visits }),
  ...(pictureOffered && { pictureOffered }),
});

/** Take every picture of the person's off everything. The files are deleted separately, and what came with an example stays. */
export function withoutPictures(trackers: Record<CollectionId, Tracker>): Record<CollectionId, Tracker> {
  return Object.fromEntries(
    Object.entries(trackers).map(([id, tracker]) => {
      if (!Object.values(tracker.entries).some((entry) => ownPicturesOf(entry).length > 0)) return [id, tracker];
      const cameWithIt = (picture: ItemPicture | undefined) => !!picture && isExamplePicture(picture.id);
      const entries = Object.entries(tracker.entries).map(([itemId, entry]) => {
        if (ownPicturesOf(entry).length === 0) return [itemId, entry];
        const { pictures: _gone, ...rest } = entry;
        const left = picturesOf(entry).filter(cameWithIt);
        const visits = entry.visits && visitsOf(entry).map((visit) => (cameWithIt(visit.picture) ? visit : withoutPicture(visit)));
        return [itemId, { ...rest, ...(left.length > 0 && { pictures: left }), ...(visits && { visits }) }];
      });
      return [id, { ...tracker, entries: Object.fromEntries(entries) as Tracker['entries'] }];
    }),
  );
}

/** Every picture an entry has: its own, and any from later visits. */
export const allPicturesOf = (entry: Entry | undefined): ItemPicture[] => [
  ...picturesOf(entry),
  ...visitsOf(entry).flatMap(({ picture }) => picture ?? []),
];

/** The person's own among them: not one that came with an example, whoever's the entry is by now. */
export const ownPicturesOf = (entry: Entry | undefined): ItemPicture[] =>
  allPicturesOf(entry).filter(({ id }) => !isExamplePicture(id));

/** Every picture of the person's that something still has. */
export function picturesIn(trackers: Record<CollectionId, Tracker>): Set<PictureId> {
  const ids = new Set<PictureId>();
  for (const tracker of Object.values(trackers)) {
    for (const entry of Object.values(tracker?.entries ?? {})) for (const { id } of ownPicturesOf(entry)) ids.add(id);
  }
  return ids;
}

/** Pictures something had before and nothing has now. Cheap when no list with pictures changed. */
export function picturesDropped(
  before: Record<CollectionId, Tracker>,
  after: Record<CollectionId, Tracker>,
): PictureId[] {
  if (before === after) return [];
  const changed: Record<CollectionId, Tracker> = {};
  for (const [id, tracker] of Object.entries(before)) {
    if (tracker.entries !== after[id]?.entries) changed[id] = tracker;
  }
  const had = picturesIn(changed);
  if (had.size === 0) return [];
  const has = picturesIn(after);
  return [...had].filter((id) => !has.has(id));
}

/**
 * What a picture is called in a copy of the person's data: something they can
 * recognise, and an end that is never the same twice.
 */
export function pictureFile(title: string, { id }: Pick<ItemPicture, 'id'>): string {
  const name = title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `pictures/${name.slice(0, 40).replace(/^-+|-+$/g, '') || 'picture'}-${id.slice(0, 8)}.jpg`;
}

// --- Cropping -------------------------------------------------------------------

/** Closest in, as a share of the shorter side: any less would print as a blur. */
export const TIGHTEST = 0.25;

/**
 * Where to start: as much as fits. A picture lying down is taken from the
 * middle. One standing up is taken from a little above it, because a sign over a
 * door, a stand and a plate held out are all seldom at the very foot.
 */
export function startCrop(width: number, height: number): PictureCrop {
  if (width >= height) return { x: (1 - height / width) / 2, y: 0, side: 1 };
  return { x: 0, y: (1 - width / height) * 0.38, side: 1 };
}

/**
 * Kept inside the picture, and no closer than prints well. These three are also
 * called while a finger is down, on the thread that draws.
 */
export function fitCrop({ x, y, side }: PictureCrop, width: number, height: number): PictureCrop {
  'worklet';
  const short = Math.min(width, height);
  const kept = Math.min(1, Math.max(TIGHTEST, side));
  const clamp = (at: number, whole: number) => Math.min(Math.max(0, at), Math.max(0, 1 - (kept * short) / whole));
  return { x: clamp(x, width), y: clamp(y, height), side: kept };
}

/** Closer (over 1) or further away, about its own middle. */
export function zoomCrop(crop: PictureCrop, by: number, width: number, height: number): PictureCrop {
  'worklet';
  const short = Math.min(width, height);
  const side = Math.min(1, Math.max(TIGHTEST, crop.side / by));
  const shift = ((crop.side - side) * short) / 2;
  return fitCrop({ x: crop.x + shift / width, y: crop.y + shift / height, side }, width, height);
}

/** Moved by so many of its own widths. */
export function moveCrop(crop: PictureCrop, across: number, down: number, width: number, height: number): PictureCrop {
  'worklet';
  const size = crop.side * Math.min(width, height);
  return fitCrop({ ...crop, x: crop.x + (across * size) / width, y: crop.y + (down * size) / height }, width, height);
}

/** The same in whole pixels, always square and always inside. */
export function cropPixels(crop: PictureCrop, width: number, height: number) {
  const { x, y, side } = fitCrop(crop, width, height);
  const size = Math.max(1, Math.floor(side * Math.min(width, height)));
  return {
    originX: Math.min(Math.round(x * width), width - size),
    originY: Math.min(Math.round(y * height), height - size),
    width: size,
    height: size,
  };
}
