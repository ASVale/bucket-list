import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 * Drawing: docs/mockups/options/recipes.html, option 4.
 */
export const info: FormInfo = {
  id: 'the-hob',
  name: 'The hob',
  engine: 'rows',
  howToTick: 'To tick one off, press the round button beside it, or turn the big knob to off.',
  statusBar: 'dark',
  backdrop: '#DDE6D8',
  stage: { regular: 760 },
  tabs: true,
  drawnFor: 'recipes',
  topics: [
    'recipe', 'recipes', 'meal', 'meals', 'cook', 'dinner', 'dinners', 'food', 'dish', 'dishes', 'kitchen', 'bake',
    'bakes', 'baking', 'cooking', 'cake', 'cakes', 'curries', 'supper', 'suppers',
  ],
};

/** Every face it is set in, beyond those of `src/forms/shared`. What each is for: `Words.tsx`. */
export const fonts: readonly FontName[] = [
  'Fraunces_600SemiBold', 'Fraunces_600SemiBold_Italic', 'SofiaSansCondensed_600SemiBold', 'SofiaSansCondensed_700Bold',
  'Jost_600SemiBold', 'GochiHand_400Regular', 'PatrickHand_400Regular', 'Anton_400Regular',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'One long hob: what’s next on the lit ring, the rest below in order.',
  ticking: 'Turn off the ring and plate it up',
  picking: 'Strike a match and a ring lights',
};
