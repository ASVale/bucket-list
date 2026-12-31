import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 * Drawing: none was chosen. Its colours and its mood (half in the water, half
 * out) are from docs/mockups/options/swims.html, option 5, the one Alex liked best.
 */
export const info: FormInfo = {
  id: 'water-map',
  name: 'Chart of the waters',
  engine: 'map',
  howToTick: 'To tick one off, hold it on the map until it fills, or press it and hold the ring on its card.',
  statusBar: 'dark',
  backdrop: '#D8D5D2',
  stage: { regular: 760, edgeToEdge: true },
  tabs: true,
  drawnFor: 'swims',
  topics: [
    'swim', 'swims', 'swum', 'lake', 'lakes', 'river', 'rivers', 'sea', 'beach', 'beaches', 'water', 'waters',
    'lido', 'lidos', 'swimming', 'loch', 'lochs', 'tarn', 'tarns',
  ],
};

/** Every face it is set in, beyond those of `src/forms/shared`. */
export const fonts: readonly FontName[] = [
  // The lettering of a sea chart: upright capitals for oceans, italic for every other water, heavier once swum.
  'CormorantGaramond_700Bold', 'CormorantGaramond_600SemiBold_Italic', 'CormorantGaramond_700Bold_Italic',
  // Small capitals for everything the chart is told rather than shows: dates, sizes, counts, buttons.
  'BarlowCondensed_500Medium', 'BarlowCondensed_600SemiBold', 'BarlowCondensed_700Bold',
  // What you wrote about a swim, in your own hand.
  'Caveat_600SemiBold',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'A stone chart of the world’s waters, every one a dry hollow until you have been in, with the list in the water underneath.',
  ticking: 'Hold the ring and the water floods in',
  picking: 'You go under and come up somewhere else',
};
