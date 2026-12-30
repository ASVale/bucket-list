import { isLoaded, loadAsync } from 'expo-font';
import { useEffect, useState } from 'react';

import { resolveFormId } from '@/forms/catalogue';

import { fontAssets, formFonts, objectFonts, type FontName } from './fonts';

/** Fonts that could not be loaded. The system font stands in for them. */
const failed = new Set<FontName>();

const has = (name: FontName) => isLoaded(name) || failed.has(name);

/**
 * Load some typefaces. Never rejects: a font that will not load must not keep
 * anyone from their list, so it is given up on and the system font is used.
 */
export async function loadFonts(names: readonly FontName[]): Promise<void> {
  await Promise.all(
    names
      .filter((name) => !has(name))
      .map((name) =>
        loadAsync({ [name]: fontAssets[name] }).catch(() => {
          failed.add(name);
        }),
      ),
  );
}

/** Loads the fonts and says when they can be used. True at once if they are in. */
export function useFontsReady(names: readonly FontName[]): boolean {
  const [ready, setReady] = useState<readonly FontName[] | null>(null);
  const now = names.every(has);
  useEffect(() => {
    if (now) return;
    let live = true;
    void loadFonts(names).then(() => live && setReady(names));
    return () => {
      live = false;
    };
  }, [names, now]);
  return now || ready === names;
}

/** Everything the form (front and back) is set in. */
export function useFormFonts(formId: string | null | undefined): boolean {
  return useFontsReady(formFonts[resolveFormId(formId)]);
}

const NONE: readonly FontName[] = [];

/** The lettering on one list's object, or on its spine in the rail. */
export function useObjectFonts(formId: string | null | undefined): boolean {
  return useFontsReady(objectFonts[resolveFormId(formId)] ?? NONE);
}
