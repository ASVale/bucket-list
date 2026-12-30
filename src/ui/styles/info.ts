import type { FormId } from '@/core';
import { type StyleAccess } from '@/core/entitlements';
import { catalogue, type StyleInfo } from '@/forms/catalogue';
import { style as bedsideBooks } from '@/forms/bedside-books/info';
import { style as contourMap } from '@/forms/contour-map/info';
import { style as endCredits } from '@/forms/end-credits/info';
import { style as fellSkyline } from '@/forms/fell-skyline/info';
import { style as parcelPile } from '@/forms/parcel-pile/info';
import { style as scarfRail } from '@/forms/scarf-rail/info';
import { style as tableMap } from '@/forms/table-map/info';
import { style as tapeShelf } from '@/forms/tape-shelf/info';
import { style as theHob } from '@/forms/the-hob/info';
import { style as waterMap } from '@/forms/water-map/info';
import { style as worldMap } from '@/forms/world-map/info';

const info: Record<FormId, StyleInfo> = {
  'cinema-tickets': {
    becomes: 'Tonight’s ticket up front, the rest on a strip behind it.',
    ticking: 'Tear the stub off',
    picking: 'Riffle the strip and one ticket is drawn',
  },
  'chalkboard-menu': {
    becomes: 'A menu chalked up by hand, section by section.',
    ticking: 'Chalk a tick beside it',
    picking: 'Today’s special gets written on the board',
  },
  'departure-board': {
    becomes: 'Departures you still have to make, arrivals you have made.',
    ticking: 'The flaps clatter round to “Landed”',
    picking: 'Spin the board and see where it stops',
  },
  'sticker-album': {
    becomes: 'An album page with a numbered gap for every one you need.',
    ticking: 'Peel the sticker and stick it in',
    picking: 'Open a packet',
  },
  'beer-mats': {
    becomes: 'A bar top covered in mats, blank until you have been.',
    ticking: 'Flip the mat over',
    picking: '“Whose round?” sends a mat spinning',
  },
  'water-vials': {
    becomes: 'A shelf of little bottles, one for each water.',
    ticking: 'Hold to fill the vial',
    picking: 'A droplet falls on your next one',
  },
  'date-due-slip': {
    becomes: 'The slip from the back of a library book, in its pocket.',
    ticking: 'Press the date stamp onto its row',
    picking: 'The librarian pulls a card from the pocket',
  },
  'shadow-board': {
    becomes: 'A workshop pegboard with an outline painted for every job’s tool.',
    ticking: 'Hang the tool back on its outline',
    picking: 'The lamp swings and settles on one',
  },
  'fridge-pad': {
    becomes: 'The magnetic pad on the fridge door, ruled by aisle.',
    ticking: 'Strike it through in biro',
    picking: 'One line gets the highlighter, on lists you do once',
  },
  'tape-shelf': tapeShelf,
  'end-credits': endCredits,
  'the-hob': theHob,
  'world-map': worldMap,
  'scarf-rail': scarfRail,
  'fell-skyline': fellSkyline,
  'water-map': waterMap,
  'bedside-books': bedsideBooks,
  'table-map': tableMap,
  'contour-map': contourMap,
  'parcel-pile': parcelPile,
  plain: {
    becomes: 'A ruled index card. Also on the back of every other style.',
    ticking: 'Pencil a tick in the margin',
    picking: 'One line gets circled in pencil',
  },
};

export const styleInfo = (formId: FormId): StyleInfo => info[formId];

/** Every style that is built, dressed ones first. */
export const STYLE_IDS = Object.keys(catalogue) as FormId[];

/**
 * Styles that are not some topic's own form. None is built yet, so everything
 * in the picker is free. When one is, list it here as the topic's free `sample`
 * or a paid `extra`: it is still shown and can still be previewed, and only
 * choosing it asks for membership (see `useStyleGate`).
 */
const ACCESS: Partial<Record<FormId, StyleAccess>> = {};

export const styleAccess = (formId: FormId): StyleAccess => ACCESS[formId] ?? 'own';

/** The suggested style first, then the one in use, then the rest as listed. */
export function orderStyles(suggested: FormId | null, current: FormId | null): FormId[] {
  const first = [suggested, current].filter((id): id is FormId => id !== null);
  return [...new Set([...first, ...STYLE_IDS])];
}
