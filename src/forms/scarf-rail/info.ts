import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 * Drawing: docs/mockups/options/grounds.html, option 2.
 */
export const info: FormInfo = {
  id: 'scarf-rail',
  name: 'Scarf rail',
  engine: 'rack',
  howToTick: 'To tick one off, hold its tag until the scarf goes up, or press the tag and then the green button.',
  statusBar: 'light',
  backdrop: '#5E1020',
  stage: { regular: 760 },
  drawnFor: 'grounds',
  tabs: true,
  topics: [
    'football', 'ground', 'grounds', 'stadium', 'stadiums', 'team', 'teams', 'club', 'clubs', 'league', 'footy',
    'rugby', 'cricket',
  ],
};

/**
 * Every face it is set in, beyond those of `src/forms/shared`. Anton: what is
 * woven into the wool and painted on the signs. Barlow Condensed: the printing
 * on tags, labels and enamel. Caveat: whatever somebody wrote by hand.
 * JetBrains Mono: hook and programme numbers.
 */
export const fonts: readonly FontName[] = [
  'Anton_400Regular', 'BarlowCondensed_500Medium', 'BarlowCondensed_600SemiBold', 'BarlowCondensed_700Bold',
  'Caveat_600SemiBold', 'Caveat_700Bold', 'JetBrainsMono_500Medium',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'A clubhouse rail, with a knitted scarf for every one you’ve done.',
  ticking: 'Hold its tag and the scarf unrolls down the wall',
  picking: 'The whole stand holds one aloft',
};
