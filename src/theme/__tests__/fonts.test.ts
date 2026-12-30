import type { FormId } from '@/core';

import { font, fontAssets, formFonts, objectFonts, startFonts, stationeryFonts } from '../fonts';

// Node's own types are not part of this project.
declare const __dirname: string;
const { existsSync, readdirSync, readFileSync, statSync } = jest.requireActual('node:fs');
const { join } = jest.requireActual('node:path');

const FORMS = join(__dirname, '../../forms');
const MINIATURES = join(__dirname, '../../ui/launcher/miniatures');

function fontsIn(path: string): string[] {
  if (statSync(path).isDirectory()) {
    return readdirSync(path)
      .filter((name: string) => name !== '__tests__')
      .flatMap((name: string) => fontsIn(join(path, name)));
  }
  const uses = readFileSync(path, 'utf8').matchAll(/\bfont\.(\w+)\.(\w+)/g);
  return [...uses].map(([, family, weight]) => (font as any)[family]?.[weight]);
}

describe('font groups', () => {
  it.each(Object.keys(formFonts) as FormId[])('%s loads every font its code uses', (id) => {
    const folder = join(FORMS, id);
    if (!existsSync(folder)) return;
    const used = [...new Set([...fontsIn(folder), ...fontsIn(join(FORMS, 'shared'))])];
    expect(used.filter((name: string) => !formFonts[id].includes(name as any))).toEqual([]);
  });

  it('gives every object the lettering it wears', () => {
    const loaded = new Set<string>([...startFonts, ...Object.values(objectFonts).flat()]);
    expect(fontsIn(MINIATURES).filter((name: string) => !loaded.has(name))).toEqual([]);
  });

  it('only names fonts that exist, and keeps the start small', () => {
    const all = [...startFonts, ...stationeryFonts, ...Object.values(formFonts).flat()];
    expect(all.filter((name: string) => !(name in fontAssets))).toEqual([]);
    expect(startFonts.length).toBeLessThanOrEqual(4);
  });
});
