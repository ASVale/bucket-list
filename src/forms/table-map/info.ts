import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 *
 * The dress: a paper placemat printed with a map of London, on a walnut table.
 * Every place is a place setting seen from above; the list under the map is the
 * menu card; a place's own card is a waiter's guest check. No drawing was
 * chosen for this list ("needs to be a map, not any of these"), so there is no
 * mockup to compare it with.
 */
export const info: FormInfo = {
  id: 'table-map',
  name: 'Map of tables',
  engine: 'map',
  howToTick: 'To tick one off, press its pin or its name, then the solid button on its page.',
  statusBar: 'light',
  backdrop: '#4E372A',
  stage: { regular: 760, edgeToEdge: true },
  tabs: true,
  drawnFor: 'restaurants',
  topics: [
    'restaurant', 'restaurants', 'cafe', 'cafes', 'café', 'cafés', 'brunch', 'eat', 'eating', 'takeaway',
    'takeaways',
  ],
};

/**
 * Every face it is set in, beyond those of `src/forms/shared`.
 *  - DM Serif Display: the fat serif of a bistro's menu heads, and the mat's title.
 *  - Cormorant Garamond italic: what a dish is described in, and the names of parks and the river.
 *  - Sofia Sans Condensed: map lettering, the printed labels of a guest check, the letters on a plate.
 *  - Reenie Beanie: everything written by hand, in biro.
 */
export const fonts: readonly FontName[] = [
  'DMSerifDisplay_400Regular', 'CormorantGaramond_600SemiBold_Italic', 'CormorantGaramond_700Bold',
  'CormorantGaramond_700Bold_Italic', 'SofiaSansCondensed_500Medium', 'SofiaSansCondensed_600SemiBold',
  'SofiaSansCondensed_700Bold', 'ReenieBeanie_400Regular',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'A paper placemat printed with a map: a place setting wherever there is somewhere to go, to sort by area, by kind or by your own tags.',
  ticking: 'Knife and fork are laid together on the plate',
  picking: 'Ring the bell and the map goes round the tables, then stops at one',
};
