/** `npm run artwork`, run for real in a folder of its own. */
import { sampleCollections } from '../../sample';
import { artworkFor } from '..';
import { ARTWORK } from '../generated';

interface Fs {
  mkdtempSync(prefix: string): string;
  mkdirSync(path: string, options: { recursive: true }): void;
  cpSync(from: string, to: string, options?: { recursive: true }): void;
  readFileSync(path: string, encoding: 'utf8'): string;
  writeFileSync(path: string, text: string): void;
  rmSync(path: string, options: { recursive: true; force: true }): void;
  readdirSync(path: string): string[];
}
const fs = jest.requireActual<Fs>('fs');
const { tmpdir } = jest.requireActual<{ tmpdir(): string }>('os');
const { spawnSync } = jest.requireActual<{ spawnSync(command: string, args: string[], options: object): { stdout: string; status: number; stderr: string } }>('child_process');

let root: string;
const run = () => {
  const code = `import('./scripts/artwork/index.mjs').then(({ run }) => { if (!run(${JSON.stringify(root)})) process.exitCode = 1; })`;
  return spawnSync('node', ['-e', code], { encoding: 'utf8', cwd: '.' });
};
const generated = () => fs.readFileSync(`${root}/src/data/artwork/generated.ts`, 'utf8');

beforeEach(() => {
  root = fs.mkdtempSync(`${tmpdir()}/artwork-`).replace(/\\/g, '/');
  for (const folder of ['src/data/sample', 'src/data/artwork', 'assets/licensed/crests', 'assets/licensed/pub-signs']) fs.mkdirSync(`${root}/${folder}`, { recursive: true });
  for (const file of ['src/data/sample/grounds.ts', 'src/data/sample/pubs.ts', 'assets/licensed/README.md']) fs.cpSync(file, `${root}/${file}`);
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

it('is shipped empty, and an empty folder gives exactly what is shipped', () => {
  expect(ARTWORK).toEqual({ crests: {}, 'pub-signs': {} });
  expect(artworkFor('crests', 'arsenal')).toBeUndefined();
  expect(artworkFor('crests', 'constructor')).toBeUndefined();
  expect(fs.readdirSync('assets/licensed/crests')).toEqual(['.gitkeep']);
  const { status, stdout } = run();
  expect(stdout).toContain('crests: 0 of 92 have artwork.');
  expect(status).toBe(0);
  const plain = (text: string) => text.replace(/\r\n/g, '\n');
  expect(generated()).toBe(plain(fs.readFileSync('src/data/artwork/generated.ts', 'utf8')));
  // The names in the README are up to date with the lists.
  expect(fs.readFileSync(`${root}/assets/licensed/README.md`, 'utf8')).toBe(plain(fs.readFileSync('assets/licensed/README.md', 'utf8')));
});

it('bundles what is for something on the list, and says what is not', () => {
  const put = (path: string) => fs.writeFileSync(`${root}/assets/licensed/${path}`, 'x');
  ['crests/arsenal.png', 'crests/arsenal.webp', 'crests/not-a-club.png', 'crests/fulham.svg', 'pub-signs/the-harp.jpg'].forEach(put);
  const { status, stdout } = run();
  expect(status).toBe(1);
  expect(stdout).toContain('crests: 1 of 92');
  expect(stdout).toContain('nothing on the list is called "not-a-club"');
  expect(stdout).toContain('fulham.svg: not a picture this can use');
  expect(stdout).toContain('arsenal.webp: arsenal.png is already used');
  expect(generated()).toContain("'arsenal': require('../../../assets/licensed/crests/arsenal.png')");
  expect(generated()).toContain("'the-harp': require('../../../assets/licensed/pub-signs/the-harp.jpg')");
  expect(generated()).not.toMatch(/not-a-club|fulham/);
});

it('lists every key there is', () => {
  const readme = fs.readFileSync('assets/licensed/README.md', 'utf8');
  for (const id of ['grounds', 'pubs']) {
    for (const item of sampleCollections.find((list) => list.id === id)!.items) expect(readme).toContain(`- \`${item.id}\`: ${item.title}`);
  }
});
