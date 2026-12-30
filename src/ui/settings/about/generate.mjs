#!/usr/bin/env node
// Writes generated.ts beside this file: the packages the app is built from with
// their licences (read from node_modules) and where the ready-made lists came
// from (read from src/data/community). Run it from the project folder after
// adding a package or a list; a test fails until you do.
//
//   node src/ui/settings/about/generate.mjs
import fs from 'node:fs';
import path from 'node:path';

const read = (file) => fs.readFileSync(file, 'utf8').replace(/\r/g, '');
const json = (file) => JSON.parse(read(file));

const packages = Object.keys(json('package.json').dependencies)
  .sort()
  .map((name) => {
    const folder = path.join('node_modules', name);
    const { version, license } = json(path.join(folder, 'package.json'));
    const notices = fs
      .readdirSync(folder)
      .filter((file) => /^licen[cs]e/i.test(file))
      .flatMap((file) => read(path.join(folder, file)).split('\n'))
      .map((line) => line.trim())
      // "Copyright" followed by a year, a mark or a name; not the word in a clause.
      .filter((line) => /^copyright (\(c\)|\d{4})/i.test(line));
    return { name, version, licence: license, notices: [...new Set(notices)] };
  });

/** The words of a licence, from a package that carries it, without its own notice. */
const words = (file, from) => {
  const text = read(path.join('node_modules', file));
  return text.slice(text.indexOf(from)).trim();
};
const licences = {
  MIT: words('zustand/LICENSE', 'Permission is hereby granted'),
  ISC: words('topojson-client/LICENSE', 'Permission to use, copy'),
  'OFL-1.1': words('@expo-google-fonts/inter/LICENSE_FONT', 'SIL OPEN FONT LICENSE'),
  'Apache-2.0': words('@expo-google-fonts/permanent-marker/LICENSE_FONT', 'Apache License'),
};

const lists = fs
  .readdirSync('src/data/community')
  .filter((file) => file.endsWith('.json'))
  .sort()
  .map((file) => json(path.join('src/data/community', file)))
  .filter((list) => list.source)
  .map(({ title, items, source }) => ({
    title,
    items: items.length,
    source: source.name,
    url: source.url,
    licence: source.licence,
    retrieved: source.retrieved,
  }));

fs.writeFileSync(
  'src/ui/settings/about/generated.ts',
  `// Written by generate.mjs. Do not edit: run it again.

export interface PackageCredit {
  name: string;
  version: string;
  licence: string;
  notices: string[];
}

export interface ListSource {
  title: string;
  items: number;
  source: string;
  url: string;
  licence: string;
  /** YYYY-MM-DD */
  retrieved: string;
}

export const PACKAGES: PackageCredit[] = ${JSON.stringify(packages, null, 2)};

export const LICENCES: Record<string, string> = ${JSON.stringify(licences, null, 2)};

export const LIST_SOURCES: ListSource[] = ${JSON.stringify(lists, null, 2)};
`,
);
console.log(`${packages.length} packages, ${lists.length} lists`);
