/**
 * Builds the ready-made community lists in src/data/community from Wikidata.
 *
 *   node scripts/seed/run.mjs                 rebuild every list and the index
 *   node scripts/seed/run.mjs munros          rebuild one list (and the index)
 *   node scripts/seed/run.mjs --check         build and validate, write nothing
 *   node scripts/seed/run.mjs --verify        also compare with Wikipedia
 *   node scripts/seed/run.mjs --show          print every item with its Wikidata id
 *   node scripts/seed/run.mjs --fresh         ignore answers cached under 7 days
 *
 * Needs Node 22.18 or later (it imports a TypeScript file). No packages. See README.md.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { HERE, articleLinks, articleText, options, slug, sparql, things } from './lib.mjs';
import outdoors from './lists/outdoors.mjs';
import places from './lists/places.mjs';
import scienceSport from './lists/science-sport.mjs';
import works from './lists/works.mjs';

const OUT = path.join(HERE, '../../src/data/community');
const IDS = path.join(HERE, 'item-ids.json');
const definitions = [...places, ...outdoors, ...works, ...scienceSport];

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const wanted = args.filter((arg) => !arg.startsWith('--'));
const unknown = [
  ...wanted.filter((id) => !definitions.some((d) => d.id === id)),
  ...args.filter((arg) => arg.startsWith('--') && !['--check', '--verify', '--fresh', '--show'].includes(arg)),
];
if (unknown.length) {
  console.error(`Not known: ${unknown.join(', ')}\nLists: ${definitions.map((d) => d.id).join(', ')}`);
  process.exit(1);
}
options.fresh = flag('fresh');

/** Wikidata id to item id, for ever: a renamed item must keep people's ticks. */
const itemIds = existsSync(IDS) ? JSON.parse(readFileSync(IDS, 'utf8')) : {};

/** Drop undefined and NaN so the JSON has no empty fields. */
const lean = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, v]) => v !== undefined && !Number.isNaN(v) && v !== ''));

/** Coordinates of other Wikidata things, for `placeAt`. */
async function placesOf(qids) {
  const { rows } = await sparql(`SELECT ?i ?coord WHERE { VALUES ?i { ${qids.map((q) => `wd:${q}`).join(' ')} } ?i wdt:P625 ?coord }`);
  return new Map(things(rows).map((g) => [g.qid, g.coords()]));
}

async function build(def) {
  const errors = [];
  const warnings = [];
  const { rows, retrieved } = await sparql(def.query);
  for (const [wrong, right] of Object.entries(def.corrections ?? {})) {
    let used = false;
    for (const row of rows) for (const name of Object.keys(row)) if (row[name] === wrong) [row[name], used] = [right, true];
    if (!used) warnings.push(`correction "${wrong}" is no longer needed`);
  }
  let found = things(def.filter ? rows.filter(def.filter) : rows, def.key);

  const seen = new Set(found.map((g) => g.qid));
  for (const [qid, why] of Object.entries(def.exclude ?? {})) {
    if (!seen.has(qid)) warnings.push(`exclude ${qid} (${why}) no longer matches anything`);
  }
  found = found.filter((g) => !def.exclude?.[g.qid]);

  if (def.merge) {
    const groups = Map.groupBy(found, def.merge);
    found = [...groups].map(([key, group]) => {
      if (group.length === 1) return group[0];
      const pick = def.pick?.[key];
      const chosen = pick
        ? group.find((g) => g.qid === pick)
        : def.pickBy && group.toSorted((a, b) => def.pickBy(b) - def.pickBy(a))[0];
      if (!chosen) errors.push(`choose one for ${key}: ${group.map((g) => `${g.qid} ${g.label}`).join(' | ')}`);
      return chosen ?? group[0];
    });
  }

  let items = found.map((g) => {
    if (/^Q\d+$/.test(g.rows[0].iLabel ?? '') && !def.titles?.[g.qid]) {
      errors.push(`${g.qid} has no English name`);
    }
    if (def.titles?.[g.qid]) for (const row of g.rows) row.iLabel = def.titles[g.qid];
    const item = def.item(g);
    const { facts: betterFacts, ...better } = def.amend?.[g.qid] ?? {};
    Object.assign(item, better, betterFacts && { facts: { ...item.facts, ...betterFacts } });
    for (const note of g.notes) warnings.push(`${item.title} (${g.qid}): ${note}`);
    return { qid: g.qid, ...item };
  });
  if (def.keep) items = items.filter(def.keep);
  for (const qid of Object.keys(def.titles ?? {})) {
    if (!items.some((item) => item.qid === qid)) warnings.push(`title for ${qid} no longer matches anything`);
  }

  const byTitle = (a, b) => (a.title ?? '').localeCompare(b.title ?? '', 'en');
  if (def.order === 'title') items.sort(byTitle);
  else if (Array.isArray(def.order)) items.sort((a, b) => def.order.indexOf(a.group) - def.order.indexOf(b.group) || byTitle(a, b));
  else items.sort(def.order);

  // Item ids: the one already given to this Wikidata id, else made from the title.
  const known = { ...itemIds[def.id] };
  const taken = new Set(Object.values(known));
  for (const item of items) {
    if (known[item.qid]) continue;
    const plain = slug(item.title ?? item.qid);
    known[item.qid] = taken.has(plain) ? `${plain}-${item.qid.toLowerCase()}` : plain;
    taken.add(known[item.qid]);
  }
  for (const [qid, id] of Object.entries(known)) {
    if (!items.some((item) => item.qid === qid)) warnings.push(`"${id}" (${qid}) was in this list before and is gone`);
  }

  if (def.placeAt) {
    const at = await placesOf(Object.values(def.placeAt));
    for (const [qid, other] of Object.entries(def.placeAt)) {
      const item = items.find((i) => i.qid === qid);
      if (!item || !at.get(other)) errors.push(`placeAt ${qid} -> ${other} does not resolve`);
      else Object.assign(item, at.get(other));
    }
  }

  const qids = items.map((item) => item.qid);
  items = items.map(({ qid, title, subtitle, group, facts, lat, lng }) =>
    lean({
      id: known[qid], title, subtitle, group,
      facts: facts && Object.keys(lean(facts)).length ? lean(facts) : undefined,
      lat: lat && Math.round(lat * 1e4) / 1e4, lng: lng && Math.round(lng * 1e4) / 1e4,
    }),
  );

  if (items.length !== def.expected) errors.push(`expected ${def.expected} items, got ${items.length}`);
  for (const item of items) {
    if (!item.title || item.title.length > 120) errors.push(`bad title: ${JSON.stringify(item)}`);
    if (def.coords === 'required' && (item.lat === undefined || item.lng === undefined)) errors.push(`no coordinates: ${item.title}`);
  }
  const twins = items.filter((a, i) => items.some((b, j) => i !== j && a.title === b.title && a.subtitle === b.subtitle));
  if (twins.length && !def.sameNames) errors.push(`same name: ${twins.map((t) => t.id).join(', ')}`);

  const collection = {
    id: def.id, title: def.title, description: def.description, kind: def.kind, formId: def.formId, ranked: false,
    wording: def.wording, interests: def.interests,
    source: {
      name: 'Wikidata', url: 'https://www.wikidata.org/', licence: 'CC0 1.0', retrieved,
      query: def.query.replace('$LABELS', '').replace(/ #.*$/gm, '').replace(/\s+/g, ' ').trim(),
    },
    itemCount: items.length, items,
  };
  return { collection, found, qids, known, errors, warnings };
}

/** Lower-case, no accents, no punctuation: how names are compared. */
const plainText = (text) => ` ${slug(text).replaceAll('-', ' ')} `;

/** Is every name on the Wikipedia page, and does its count still match ours? */
async function verify(def, { collection, found, qids }) {
  const { page, countPattern, subtitle = true, links = true, whole } = def.check;
  const raw = await articleText(page);
  const text = plainText(raw);
  const linked = links ? await articleLinks(page) : new Map();
  const problems = [];
  if (countPattern) {
    const said = countPattern.exec(raw)?.[1];
    const words = { fifty: 50 };
    if (said === undefined) problems.push('the count sentence was not found on the page');
    else if ((words[said.toLowerCase()] ?? Number(said)) !== def.expected) problems.push(`the page says ${said}`);
  }
  if (whole) problems.push(...whole(found, raw));
  collection.items.forEach((item, index) => {
    if (!linked.has(qids[index]) && !text.includes(plainText(item.title))) problems.push(`not on the page: ${item.title} (${qids[index]})`);
    if (subtitle && item.subtitle) {
      for (const name of item.subtitle.split(/, | and /)) {
        if (!text.includes(plainText(name))) problems.push(`subtitle not on the page: ${item.title} / ${name}`);
      }
    }
    if (def.check.also) problems.push(...def.check.also(item, raw));
  });
  return problems;
}

/** One item per line: small on disk, readable in a diff. */
function toJson({ items, ...head }) {
  const top = JSON.stringify(head, null, 2).slice(0, -2);
  return `${top},\n  "items": [\n${items.map((item) => `    ${JSON.stringify(item)}`).join(',\n')}\n  ]\n}\n`;
}

function writeIndex() {
  const lists = definitions
    .map((def) => path.join(OUT, `${def.id}.json`))
    .filter(existsSync)
    .map((file) => JSON.parse(readFileSync(file, 'utf8')));
  const entries = lists.map(({ id, title, description, kind, formId, wording, itemCount, interests, source }) => {
    const { query, ...shown } = source;
    const head = JSON.stringify({ id, title, description, kind, formId, wording, itemCount, interests, source: shown }, null, 2)
      .slice(2, -2)
      .replace(/^( *)"(\w+)":/gm, '$1$2:');
    return `  {\n${head.replace(/^/gm, '  ')},\n    load: async () => (await import('./${id}.json')).default as Collection,\n  },`;
  });
  writeFileSync(
    path.join(OUT, 'index.ts'),
    `// Generated by scripts/seed/run.mjs. Do not edit: run \`node scripts/seed/run.mjs\`.
import type { Collection, FormId, ListKind, Wording } from '@/core/types';

export interface CommunityListEntry {
  id: string;
  title: string;
  description: string;
  kind: ListKind;
  formId: FormId;
  wording: Wording;
  itemCount: number;
  /** Ids from \`INTERESTS\` in src/core/social. */
  interests: string[];
  /** Where the facts came from. The query is in the list's own file. */
  source: { name: string; url: string; licence: string; retrieved: string };
  /** The list itself, fetched only when asked for. */
  load: () => Promise<Collection>;
}

export const communityLists: CommunityListEntry[] = [
${entries.join('\n')}
];
`,
  );
}

let failed = 0;
for (const def of definitions.filter((d) => !wanted.length || wanted.includes(d.id))) {
  try {
    const result = await build(def);
    if (flag('verify')) result.warnings.push(...(await verify(def, result)).map((p) => `[wikipedia] ${p}`));
    const ok = result.errors.length === 0;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${def.id}: ${result.collection.itemCount} items, retrieved ${result.collection.source.retrieved}`);
    if (flag('show')) {
      result.collection.items.forEach(({ id, title, subtitle, group, facts, lat, lng }, i) =>
        console.log(`     ${result.qids[i]} ${[title, subtitle, group, JSON.stringify(facts), lat === undefined ? '-' : `${lat},${lng}`, id].join(' | ')}`),
      );
    }
    for (const line of result.errors) console.log(`     error: ${line}`);
    for (const line of result.warnings) console.log(`     note:  ${line}`);
    if (!ok) failed += 1;
    else if (!flag('check')) {
      itemIds[def.id] = result.known;
      writeFileSync(path.join(OUT, `${def.id}.json`), toJson(result.collection));
    }
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${def.id}: ${error.message}`);
  }
}

if (!flag('check')) {
  writeFileSync(IDS, `${JSON.stringify(itemIds, null, 1)}\n`);
  writeIndex();
}
if (failed) {
  console.error(`${failed} list(s) failed and were not written; the previous files are untouched.`);
  process.exit(1);
}
