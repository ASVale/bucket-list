import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 * Drawing: docs/mockups/options/countries.html, option 3, for the colours.
 */
export const info: FormInfo = {
  id: 'world-map',
  name: 'Scratch map',
  engine: 'map',
  howToTick: 'To tick one off, press it on the map or in the list, then “Rub the leaf off”.',
  statusBar: 'light',
  backdrop: '#141F3B',
  stage: { regular: 760, edgeToEdge: true },
  tabs: true,
  drawnFor: 'countries',
  topics: [
    'country', 'countries', 'city', 'cities', 'travel', 'trip', 'trips', 'airport', 'airports', 'destination',
    'destinations', 'travels', 'holiday', 'holidays', 'abroad', 'islands', 'capitals', 'interrail',
  ],
};

/** Every face it is set in, beyond those of `src/forms/shared`. */
export const fonts: readonly FontName[] = [
  // The poster's own print: geometric capitals, as on the scratch map in the drawing (which used Josefin Sans).
  'Jost_500Medium', 'Jost_600SemiBold', 'Jost_700Bold',
  // Names on the land, narrow enough to fit a country.
  'SofiaSansCondensed_600SemiBold',
  // Figures: dates, counts, scores.
  'DMMono_500Medium',
  // Whatever is written on it by hand, in paint marker.
  'Caveat_600SemiBold', 'Caveat_700Bold',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'A scratch-off poster of the world to drag about, with your photographs pinned to it.',
  ticking: 'A coin rubs the gold leaf off',
  picking: 'The coin is tossed and comes down on one',
};
