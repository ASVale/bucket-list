import { objectFonts } from '@/theme/fonts';
import { loadFonts } from '@/theme/loading';

/**
 * The lettering on every style's object, some 400 KB in a browser. Fetched only
 * when the catalogue opens, each object is there first and its name follows, one
 * after another. Call it when a list is begun, a step or two before.
 */
export function fetchStyleLettering(): void {
  void loadFonts([...new Set(Object.values(objectFonts).flat())]);
}
