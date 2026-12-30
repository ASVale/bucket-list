import { Skia, type SkPath } from '@shopify/react-native-skia';

import { numberSpot, rings, strand } from './decode';
import file from './sheet.json';

/** A nest of contours, about its own middle. Made by `bake/bake.mjs`. */
export interface Nest {
  /** Its middle on the sheet. */
  c: [number, number];
  /** Half its width and height. */
  size: [number, number];
  /** Its highest ground, from its middle. */
  top: [number, number];
  edge: string[];
  /** Metres, and the lines at that height, lowest first. */
  rings: [level: number, lines: string[]][];
  waters: string[];
  rivers: string[];
}

interface SheetFile {
  britain: string[];
  others: string[];
  shores: string[][];
  lochs: string[];
  rivers: [weight: number, line: string][];
  marches: string[];
  border: string[];
  nests: Record<string, Nest>;
  hills: Nest[];
}

export const sheet = file as unknown as SheetFile;

// There is one sheet and it never changes, so its lines are made once, each when it is first wanted, and kept:
// the whole sheet shows only a few of each park's, and one that was printed last time needs none of the sea's.
const path = (d: string): SkPath => Skia.Path.MakeFromSVGString(d || 'M0 0') ?? Skia.Path.MakeFromSVGString('M0 0')!;

function once<T>(make: () => T): () => T {
  let made: { of: T } | null = null;
  return () => (made ??= { of: make() }).of;
}

export const ground = {
  britain: once(() => path(rings(sheet.britain))),
  others: once(() => path(rings(sheet.others))),
  shores: once(() => sheet.shores.map((lines) => path(rings(lines)))),
  lochs: once(() => path(rings(sheet.lochs))),
  rivers: once(() => path(sheet.rivers.map(([, line]) => strand(line)).join(''))),
  marches: once(() => path([...sheet.marches, ...sheet.border].map(strand).join(''))),
};

/** Every fourth line is a bold one, as on a walker's map. */
export const isBold = (index: number) => index % 4 === 2;

function lay(nest: Nest) {
  const lines = nest.rings.map(([level, of], i) => ({ level, d: once(() => rings(of)), bold: isBold(i), of }));
  const step = Math.max(1, Math.round(lines.length / 4));
  const some = lines.filter((_, i) => i % step === Math.min(step - 1, lines.length - 1));
  const joined = (of: typeof lines) => path(of.map(({ d }) => d()).join(''));
  return {
    edge: once(() => path(rings(nest.edge))),
    bands: once(() => lines.map(({ level, d }) => ({ level, path: path(d()) }))),
    /** All the fine lines as one, and all the bold ones. */
    fine: once(() => joined(lines.filter(({ bold }) => !bold))),
    bold: once(() => joined(lines.filter(({ bold }) => bold))),
    /** For the whole sheet, where a park is the size of a thumbnail: a few bands, and their lines as one. */
    few: {
      bands: once(() => some.map(({ level, d }) => ({ level, path: path(d()) }))),
      lines: once(() => joined(some)),
    },
    waters: once(() => (nest.waters.length > 0 ? path(rings(nest.waters)) : null)),
    rivers: once(() => (nest.rivers.length > 0 ? path(nest.rivers.map(strand).join('')) : null)),
    numbers: once(() => {
      const room = Math.max(...nest.size) * 0.12;
      return lines.flatMap(({ level, bold, of }) => {
        const spot = bold && level > 5 ? numberSpot(of, room) : null;
        return spot ? [{ ...spot, level }] : [];
      });
    }),
  };
}

const laid = new Map<Nest, ReturnType<typeof lay>>();
export function nestPaths(nest: Nest) {
  let paths = laid.get(nest);
  if (!paths) laid.set(nest, (paths = lay(nest)));
  return paths;
}
