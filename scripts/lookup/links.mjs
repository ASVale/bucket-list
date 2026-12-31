#!/usr/bin/env node
// Works out ahead where the artwork of the example lists is, so they show it at
// once. ADDRESSES ONLY: no image is downloaded or saved. Writes
// src/data/artworkLinks/*.json, keeping what is there already; delete an entry
// (or the file's contents) to have it looked for again. Slow on purpose.
//
//   node scripts/lookup/links.mjs [films tv books grounds pubs]
//
// With EXPO_PUBLIC_TMDB_KEY set, films come from TMDB and are redone after five
// months.
import fs from 'node:fs';

import { load } from './load.mjs';

const net = await load('services/lookup/net');
net.setManners({
  headers: { 'User-Agent': 'ListAppLookup/1.0' },
  spacing: {
    'api.tvmaze.com': 600, 'openlibrary.org': 1200, 'api.themoviedb.org': 300, 'en.wikipedia.org': 1300,
    'www.wikidata.org': 1300, 'commons.wikimedia.org': 1300, 'www.thesportsdb.com': 4000,
  },
});
const engine = await load('services/lookup/engine');
const { findClub } = await load('services/lookup/clubs');
const { findPub } = await load('services/lookup/pubs');
const { today } = await load('services/lookup/clean');

const bySearch = (topic) => async (item) => {
  const found = await engine.confident(topic, item.title, {
    year: item.facts?.year,
    by: topic === 'series' ? undefined : item.subtitle,
  });
  if (!found?.artwork) return null;
  const { source } = found.ref;
  return { ...found.artwork, source, ...(source === 'tmdb' && { fetched: today() }) };
};

const SETS = {
  films: { hosts: ['en.wikipedia.org'], find: bySearch('film') },
  tv: { hosts: ['api.tvmaze.com'], find: bySearch('series') },
  books: { hosts: ['openlibrary.org'], find: bySearch('book') },
  grounds: { hosts: ['www.thesportsdb.com'], find: (item) => findClub(item.title) },
  pubs: {
    hosts: ['en.wikipedia.org', 'commons.wikimedia.org'],
    find: (item) => findPub(item.title, item.subtitle ?? '', item.lat, item.lng),
  },
};

const asked = process.argv.slice(2);
for (const [name, { hosts, find }] of Object.entries(SETS)) {
  if (asked.length && !asked.includes(name)) continue;
  const file = `src/data/artworkLinks/${name}.json`;
  const links = JSON.parse(fs.readFileSync(file, 'utf8'));
  const { collection } = await load(`data/sample/${name}`);
  const missing = [];
  let refusals = 0;
  for (const item of collection.items) {
    const kept = links[item.id];
    if (kept && !(kept.source === 'tmdb' && today() - kept.fetched > 150)) continue;
    const link = await find(item);
    const refused = hosts.find(net.isResting);
    if (!link && refused) {
      refusals += 1;
      if (refusals > 3) {
        console.log(`${name}: ${refused} keeps refusing; stopped`);
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 65_000));
    }
    if (link) {
      refusals = 0;
      links[item.id] = { title: item.title, ...link };
      fs.writeFileSync(file, `${JSON.stringify(links, null, 1)}\n`);
    } else missing.push(item.title);
  }
  const have = collection.items.filter((item) => links[item.id]).length;
  console.log(`${name}: ${have} of ${collection.items.length}; none for: ${missing.join(', ') || '-'}`);
}
