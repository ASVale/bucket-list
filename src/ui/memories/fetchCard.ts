import type { ComponentType } from 'react';

import { resolveFormId } from '@/forms/catalogue';
import { font, objectFonts } from '@/theme/fonts';
import { loadFonts } from '@/theme/loading';

import type { MemoryCardProps } from './MemoryCard';

/**
 * What draws a memory from a list in this form, fetched only once there is one.
 * Its lettering comes with it: the card is as tall as its words, so they must not
 * change under it. Null if the code will not come: then there is no card today.
 */
export async function fetchCard(formId: string | null | undefined): Promise<ComponentType<MemoryCardProps> | null> {
  const [Card] = await Promise.all([
    import('./MemoryCard').then(
      (module) => module.default,
      () => null,
    ),
    loadFonts([font.caveat.bold, font.inter.regular, ...(objectFonts[resolveFormId(formId)] ?? [])]),
  ]);
  return Card;
}
