/**
 * `npm run artwork`: bundle whatever artwork is in assets/licensed.
 *
 * Writes src/data/artwork/generated.ts (which the app reads) and the list of
 * expected names in assets/licensed/README.md. It reads the disk and nothing
 * else: no artwork is ever fetched. Run it again after adding or removing a file.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import ts from 'typescript';

/** Folder, the list it is for, and what it is printed on. */
export const KINDS = [
  { folder: 'crests', sample: 'grounds', what: 'club sticker' },
  { folder: 'pub-signs', sample: 'pubs', what: 'beer mat' },
];
const ENDINGS = ['png', 'jpg', 'jpeg', 'webp'];
/** Bundled into the app, so each one makes everybody's download larger. */
const HEAVY = 500_000;
const IGNORED = new Set(['.gitkeep', '.DS_Store', 'Thumbs.db', 'desktop.ini']);

/** The items of one of the example lists: its file has nothing in it but data. */
export function itemsOf(root, sample) {
  const source = readFileSync(join(root, 'src/data/sample', `${sample}.ts`), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const module = { exports: {} };
  new Function('module', 'exports', 'require', outputText)(module, module.exports, (name) => {
    throw new Error(`${sample}.ts now needs ${name}: teach scripts/artwork about it.`);
  });
  return module.exports.collection.items.map(({ id, title }) => ({ id, title }));
}

/** Sort files into those that are for an item and those that are not. */
export function match(files, items) {
  const known = new Set(items.map(({ id }) => id));
  const used = new Map();
  const problems = [];
  for (const file of [...files].sort()) {
    if (IGNORED.has(file)) continue;
    const dot = file.lastIndexOf('.');
    const [key, ending] = dot > 0 ? [file.slice(0, dot), file.slice(dot + 1)] : [file, ''];
    if (!ENDINGS.includes(ending)) problems.push(`${file}: not a picture this can use (${ENDINGS.join(', ')}, in small letters)`);
    else if (!known.has(key)) problems.push(`${file}: nothing on the list is called "${key}"`);
    else if (used.has(key)) problems.push(`${file}: ${used.get(key)} is already used for "${key}"`);
    else used.set(key, file);
  }
  return { used, problems };
}

/** What the app reads. With no files it is the same as it has always been. */
export function indexSource(byFolder) {
  const block = ({ folder, used }) => {
    const name = /^[a-z]+$/.test(folder) ? folder : `'${folder}'`;
    if (used.size === 0) return `  ${name}: {},\n`;
    const lines = [...used].map(([key, file]) => `    '${key}': require('../../../assets/licensed/${folder}/${file}'),\n`).join('');
    return `  ${name}: {\n${lines}  },\n`;
  };
  const any = byFolder.some(({ used }) => used.size > 0);
  return `// Made by \`npm run artwork\` from what is in assets/licensed. Do not edit by hand.
${any ? '/* eslint-disable @typescript-eslint/no-require-imports */\n' : ''}import type { ArtworkIndex } from './types';

export const ARTWORK: ArtworkIndex = {
${byFolder.map(block).join('')}};
`;
}

const START = '<!-- names: made by `npm run artwork` -->';
const END = '<!-- /names -->';
export function withNames(readme, byFolder) {
  const [before, rest] = [readme.split(START)[0], readme.split(END)[1]];
  if (rest === undefined) throw new Error('The README has lost the markers round its list of names.');
  const lists = byFolder
    .map(({ folder, what, items }) => `### ${folder}/ (${items.length}, one for each ${what})\n\n${items.map(({ id, title }) => `- \`${id}\`: ${title}`).join('\n')}\n`)
    .join('\n');
  return `${before}${START}\n\n${lists}\n${END}${rest}`;
}

export function run(root, say = console.log) {
  const home = join(root, 'assets/licensed');
  const byFolder = KINDS.map(({ folder, sample, what }) => {
    const at = join(home, folder);
    const items = itemsOf(root, sample);
    return { folder, what, items, at, ...match(existsSync(at) ? readdirSync(at) : [], items) };
  });
  writeFileSync(join(root, 'src/data/artwork/generated.ts'), indexSource(byFolder));
  const readme = join(home, 'README.md');
  writeFileSync(readme, withNames(readFileSync(readme, 'utf8').replace(/\r\n/g, '\n'), byFolder));
  for (const { folder, used, items, problems, at } of byFolder) {
    say(`${folder}: ${used.size} of ${items.length} have artwork.`);
    for (const problem of problems) say(`  Not used. ${problem}`);
    for (const file of used.values()) {
      const { size } = statSync(join(at, file));
      if (size > HEAVY) say(`  ${file} is ${Math.round(size / 1000)} kB. Under ${HEAVY / 1000} kB is plenty: 600 pixels across is as large as it is ever drawn.`);
    }
  }
  return byFolder.every(({ problems }) => problems.length === 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(fileURLToPath(import.meta.url), '../../..');
  if (!run(root)) process.exitCode = 1;
}
