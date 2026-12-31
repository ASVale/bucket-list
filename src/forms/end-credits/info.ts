import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 * Drawing: docs/mockups/options/films.html, option 4.
 */
export const info: FormInfo = {
  id: 'end-credits',
  name: 'The credits',
  engine: 'rows',
  howToTick: 'To tick one off, press the ring beside its name, or hold the big card at the top.',
  statusBar: 'light',
  backdrop: '#0C0B09',
  stage: { regular: 760, edgeToEdge: true },
  tabs: true,
  drawnFor: 'films',
  topics: [
    'film', 'films', 'movie', 'movies', 'cinema', 'watch', 'watchlist', 'documentary', 'documentaries',
  ],
};

/** Every face it is set in, beyond those of `src/forms/shared`. */
export const fonts: readonly FontName[] = [
  'Cinzel_500Medium', 'Cinzel_700Bold', 'BodoniModa_600SemiBold_Italic', 'PinyonScript_400Regular',
  // The names, each on a card of its own (`NAMES` in `type.ts`, with two of those above).
  'Anton_400Regular', 'DMSerifDisplay_400Regular', 'Jost_700Bold', 'YesevaOne_400Regular', 'CourierPrime_700Bold', 'Outfit_800ExtraBold',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'The credits of a film, which roll only under your finger.',
  ticking: '“The End” writes itself and the name rises to join the cast',
  picking: 'The screen goes black, then one last scene',
};
