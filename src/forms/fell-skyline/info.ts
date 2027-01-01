import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 * Drawing: docs/mockups/options/parks.html, option 5, for the mood.
 */
export const info: FormInfo = {
  id: 'fell-skyline',
  name: 'Skyline of the fells',
  engine: 'skyline',
  howToTick: 'To tick one off, press it, then hold its picture, or press the first button under the picture.',
  tabs: true,
  statusBar: 'dark',
  backdrop: '#86A9B5',
  stage: { regular: 760, edgeToEdge: true },
  drawnFor: 'fells',
  topics: [
    'fell', 'fells', 'mountain', 'mountains', 'hill', 'hills', 'peak', 'peaks', 'summit', 'summits', 'wainwright', 'wainwrights',
    'munro', 'munros', 'walk', 'walks', 'walking', 'hike', 'hikes', 'hiking', 'trail', 'trails',
  ],
};

/** Every face it is set in, beyond those of `src/forms/shared`. */
export const fonts: readonly FontName[] = [
  'DMSerifDisplay_400Regular', 'SofiaSansCondensed_600SemiBold', 'SofiaSansCondensed_700Bold', 'LibreFranklin_500Medium',
  'LibreFranklin_500Medium_Italic', 'DMMono_500Medium', 'Caveat_500Medium', 'Caveat_600SemiBold', 'Caveat_700Bold',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'The skyline of the hills themselves, to fly along.',
  ticking: 'The cloud lifts and a cairn goes up',
  picking: 'A sunbeam stops on one of them',
};
