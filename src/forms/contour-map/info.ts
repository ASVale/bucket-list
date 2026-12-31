import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 * Drawing: docs/mockups/options/parks.html, option 1.
 */
export const info: FormInfo = {
  id: 'contour-map',
  name: 'Colour in the contours',
  engine: 'map',
  howToTick: 'To tick one off, hold it on the map until it fills with colour, or press its name and “Colour it in”.',
  statusBar: 'dark',
  backdrop: '#F4EBD6',
  stage: { regular: 860 },
  tabs: true,
  drawnFor: 'parks',
  topics: [
    'park', 'parks',
  ],
};

/** Every face it is set in, beyond those of `src/forms/shared`. */
export const fonts: readonly FontName[] = [
  'IMFellEnglish_400Regular', 'IMFellEnglish_400Regular_Italic', 'IMFellEnglishSC_400Regular', 'Caveat_600SemiBold', 'ReenieBeanie_400Regular',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'A contour map, uncoloured where you have still to go.',
  ticking: 'Colour in its contours',
  picking: 'A pencil ring goes round one',
};
