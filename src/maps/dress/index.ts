import type { FormId } from '@/core';

import { beerMats } from './beerMats';
import { departureBoard } from './departureBoard';
import { scratchMap } from './scratchMap';
import { stationery } from './stationery';
import { stickerAlbum } from './stickerAlbum';
import { bedsideBooks, contourMap, endCredits, fellSkyline, parcelPile, scarfRail, tableMap, tailored, tapeShelf, theHob, waterMap } from './tailored';
import type { MapDress } from './types';
import { waterVials } from './waterVials';

export type { DressWords, MapDress } from './types';

const byForm: Partial<Record<FormId, MapDress>> = {
  'departure-board': departureBoard,
  'sticker-album': stickerAlbum,
  'beer-mats': beerMats,
  'water-vials': waterVials,
  'world-map': scratchMap,
  'end-credits': endCredits,
  'the-hob': theHob,
  'scarf-rail': scarfRail,
  'bedside-books': bedsideBooks,
  'tape-shelf': tapeShelf,
  'parcel-pile': parcelPile,
  'contour-map': contourMap,
  'fell-skyline': fellSkyline,
  'table-map': tableMap,
  'water-map': waterMap,
};

/** The dress for a list's form. Forms with no map of their own get the stationery one. */
export function dressFor(formId: string | null | undefined): MapDress {
  return (formId && byForm[formId as FormId]) || stationery;
}

export const allDresses: readonly MapDress[] = [departureBoard, stickerAlbum, beerMats, waterVials, scratchMap, ...tailored, stationery];
