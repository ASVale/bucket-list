// Node's own types are not in the app's TypeScript settings, so say what is used.
interface Entry { name: string; isDirectory(): boolean }
const fs = jest.requireActual<{
  readdirSync(folder: string, options: { withFileTypes: true }): Entry[];
  readFileSync(file: string, encoding: 'utf8'): string;
  existsSync(file: string): boolean;
}>('fs');
const path = jest.requireActual<{
  join(...parts: string[]): string;
  resolve(...parts: string[]): string;
  relative(from: string, to: string): string;
  dirname(file: string): string;
}>('path');
declare const __dirname: string;

/**
 * In a browser Skia is a large download that has to be complete before the
 * package is imported (see `engine.web.ts`). A screen that imports it directly,
 * at any depth, would break the first time it is opened there, and only there.
 */
const SRC = path.resolve(__dirname, '../../..');
const ENDINGS = ['.web.tsx', '.web.ts', '.tsx', '.ts', '/index.web.tsx', '/index.web.ts', '/index.tsx', '/index.ts'];
const STATIC_IMPORT = /^(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm;

const files = (folder: string): string[] =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : files(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });

/** The file an import means in a browser, or null for a package or data file. */
function resolve(from: string, target: string): string | null {
  if (!/^(@\/|\.)/.test(target)) return null;
  const base = target.startsWith('@/') ? path.join(SRC, target.slice(2)) : path.join(path.dirname(from), target);
  return ENDINGS.map((ending) => base + ending).find((file) => fs.existsSync(file)) ?? null;
}

const imports = new Map<string, { skia: boolean; files: string[] }>();
function importsOf(file: string) {
  let known = imports.get(file);
  if (!known) {
    const targets = [...fs.readFileSync(file, 'utf8').matchAll(STATIC_IMPORT)].map((match) => match[1]);
    known = {
      skia: targets.some((target) => target.startsWith('@shopify/react-native-skia')),
      files: targets.flatMap((target) => resolve(file, target) ?? []),
    };
    imports.set(file, known);
  }
  return known;
}

/** The chain of imports from a file to Skia, or null if there is none. */
function wayToSkia(start: string): string[] | null {
  const cameFrom = new Map<string, string | null>([[start, null]]);
  for (const file of cameFrom.keys()) {
    const { skia, files: next } = importsOf(file);
    if (skia) {
      const chain: string[] = [];
      for (let at: string | null | undefined = file; at; at = cameFrom.get(at)) chain.unshift(path.relative(SRC, at));
      return chain;
    }
    next.forEach((one) => cameFrom.has(one) || cameFrom.set(one, file));
  }
  return null;
}

it('finds Skia where it is used', () => {
  expect(wayToSkia(path.join(SRC, 'maps/ListMap.tsx'))).not.toBeNull();
  expect(wayToSkia(path.join(SRC, 'forms/cinema-tickets/index.tsx'))).not.toBeNull();
});

it('keeps Skia out of every screen, in a browser, until the engine is in', () => {
  const screens = files(path.join(SRC, 'app'));
  expect(screens.length).toBeGreaterThan(40);
  expect(screens.flatMap((file) => wayToSkia(file)?.join(' > ') ?? [])).toEqual([]);
});

it('waits for the engine wherever code that draws with it is fetched', () => {
  const careless = files(SRC).flatMap((file) =>
    [...fs.readFileSync(file, 'utf8').matchAll(/(withEngine\(\(\) => )?import\('((?:@\/|\.)[^']+)'\)/g)].flatMap(
      ([, waits, target]) => {
        const found = resolve(file, target);
        return !waits && found && wayToSkia(found) ? [`${path.relative(SRC, file)}: ${target}`] : [];
      },
    ),
  );
  expect(careless).toEqual([]);
});
