import type { FontName } from '@/theme/fonts';

import type { FormInfo, StyleInfo } from '../catalogue';

/**
 * This form's entry in the shared tables (the catalogue, `formFonts`, the style
 * picker), kept here so that it can be changed without touching them. It is
 * read as the app starts: import types only.
 * Drawing: docs/mockups/options/books.html, options 2 and 3.
 */
export const info: FormInfo = {
  id: 'bedside-books',
  name: 'Bedside books',
  engine: 'rack',
  howToTick: 'To tick one off, slide it off the top of the pile, or press it and then the big button.',
  statusBar: 'light',
  tabs: true,
  backdrop: '#131F25',
  stage: { regular: 760 },
  drawnFor: 'books',
  topics: [
    'book', 'books', 'read', 'reads', 'reading', 'novel', 'novels', 'library', 'author', 'authors', 'paperback',
    'paperbacks', 'biography', 'biographies', 'poetry', 'memoirs',
  ],
};

/**
 * Every face it is set in, beyond those of `src/forms/shared`: a shelf wants a
 * range of them. About 1.2 MB together, so the two Cormorants (over 1 MB by
 * themselves) are left to the forms that need them.
 */
export const fonts: readonly FontName[] = [
  'Jost_500Medium', 'Jost_600SemiBold', 'Jost_700Bold', 'PlayfairDisplay_700Bold', 'LibreBaskerville_400Regular_Italic',
  'DMSerifDisplay_400Regular', 'Oswald_600SemiBold', 'BodoniModa_600SemiBold_Italic', 'Cinzel_700Bold',
  'IMFellEnglishSC_400Regular', 'Caveat_700Bold',
];

/** How it behaves, for the style picker. */
export const style: StyleInfo = {
  becomes: 'A stack by the bed to read, and a shelf of the ones you have.',
  ticking: 'It goes from the stack to the shelf',
  picking: 'One slides out of the stack',
};
