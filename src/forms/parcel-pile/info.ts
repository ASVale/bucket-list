import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 * Drawing: docs/mockups/options/gifts.html, option 1.
 */
export const info: FormInfo = {
  id: 'parcel-pile',
  name: 'Parcel pile',
  engine: 'board',
  howToTick: 'To tick one off, pull the paper across it, or press it and then the big button.',
  statusBar: 'light',
  backdrop: '#3F5B52',
  stage: { regular: 760 },
  tabs: true,
  drawnFor: 'gifts',
  topics: [
    'gift', 'gifts', 'present', 'presents', 'christmas', 'birthday', 'birthdays',
  ],
};

/**
 * Every face it is set in, beyond those of `src/forms/shared`: the sign over the
 * cupboard, felt-tip on brown paper, pencil, and what is printed on stamps and
 * gummed labels.
 */
export const fonts: readonly FontName[] = [
  'Fraunces_600SemiBold_Italic', 'Fraunces_700Bold', 'GochiHand_400Regular', 'PatrickHand_400Regular',
  'BarlowCondensed_600SemiBold', 'BarlowCondensed_700Bold',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'A cupboard of brown-paper parcels, a pile for each person.',
  ticking: 'Pull their paper round it',
  picking: 'The pile gets a shake',
};
