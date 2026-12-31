import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 * Drawing: docs/mockups/options/tv.html, option 1.
 */
export const info: FormInfo = {
  id: 'tape-shelf',
  name: 'Tapes by the telly',
  engine: 'rack',
  howToTick: 'To tick one off, press it and snap its tab off. The yellow note does it for the one in the machine.',
  statusBar: 'light',
  backdrop: '#2A190E',
  stage: { regular: 760 },
  tabs: true,
  drawnFor: 'tv',
  topics: [
    'tv', 'telly', 'television', 'series', 'show', 'shows', 'sitcom', 'sitcoms', 'boxset', 'boxsets', 'anime',
  ],
};

/** Every face it is set in, beyond those of `src/forms/shared`. */
export const fonts: readonly FontName[] = [
  // The two people who write the labels.
  'PermanentMarker_400Regular', 'Caveat_700Bold', 'Caveat_600SemiBold',
  // What is printed: on labels, sleeves, embossed tape and keys.
  'ArchivoNarrow_500Medium', 'ArchivoNarrow_700Bold',
  // The machine's read-out, and what it puts on the telly.
  'ShareTechMono_400Regular', 'VT323_400Regular',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'A pile of hand-labelled video tapes under the telly, spines out.',
  ticking: 'Snap the little tab off the tape and slide it into its sleeve',
  picking: 'A hand goes down the pile and pulls one out',
};
