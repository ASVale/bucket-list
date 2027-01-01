/** Science, stargazing and sport. */
import { capitalise } from '../lib.mjs';

export default [
  {
    id: 'chemical-elements',
    title: 'The chemical elements',
    description: 'All 118, hydrogen to oganesson. See, hold or handle what you safely can.',
    kind: 'set',
    formId: 'water-vials',
    wording: { done: 'seen', todo: 'to see', noun: 'element' },
    interests: ['nature', 'history'],
    expected: 118,
    query: `SELECT ?i ?iLabel ?number ?symbol WHERE {
  ?i wdt:P31 wd:Q11344 ; wdt:P1086 ?number ; wdt:P246 ?symbol . FILTER(?number <= 118)
  $LABELS }`,
    order: (a, b) => a.facts.number - b.facts.number,
    item: (g) => ({ title: capitalise(g.label), facts: { number: g.number('number'), short: g.one('symbol') } }),
    check: { page: 'List of chemical elements', countPattern: /(\d+) (?:chemical )?elements/ },
  },
  {
    id: 'messier-objects',
    title: 'Galaxies, nebulae and star clusters',
    description: 'The 110 on Charles Messier’s list. A small telescope will find them all.',
    kind: 'set',
    formId: 'sticker-album',
    wording: { done: 'seen', todo: 'to find', noun: 'object' },
    interests: ['nature'],
    expected: 110,
    query: `SELECT ?i ?iLabel ?m ?constellationLabel WHERE {
  ?i p:P528 ?s . ?s pq:P972 wd:Q14530 ; ps:P528 ?m . FILTER(REGEX(?m, "^M ?[0-9]+$"))
  OPTIONAL { ?i wdt:P59 ?constellation }
  $LABELS }`,
    key: (row) => row.m.replace(' ', ''),
    order: (a, b) => a.facts.number - b.facts.number,
    item: (g) => {
      const number = Number(g.all('m')[0].slice(1));
      const name = /^(Messier |M ?)\d+$/.test(g.label) ? '' : ` ${g.label}`;
      return { title: `M${number}${name}`, subtitle: g.one('constellationLabel'), facts: { number, short: `M${number}` } };
    },
    check: { page: 'Messier object', countPattern: /(\d+) (?:astronomical )?objects/ },
  },
  {
    id: 'constellations',
    title: 'The 88 constellations',
    description: 'Every constellation in the sky. You will need to cross the equator.',
    kind: 'set',
    formId: 'sticker-album',
    wording: { done: 'spotted', todo: 'to spot', noun: 'constellation' },
    interests: ['nature'],
    expected: 88,
    query: `SELECT ?i ?iLabel ?abbreviation WHERE {
  { ?i wdt:P31 wd:Q8928 } UNION { VALUES ?i { wd:Q8849 wd:Q10584 } } # Cancer and Aries are classed only as zodiac signs
  ?i wdt:P1813 ?abbreviation .
  $LABELS }`,
    exclude: { Q4158896: 'Pomum is a former constellation' },
    order: 'title',
    item: (g) => ({ title: g.label, facts: { short: g.one('abbreviation') } }),
    check: { page: 'IAU designated constellations', countPattern: /(\d+) (?:official |modern )?constellations/ },
  },
  {
    id: 'f1-circuits-2026',
    title: 'Formula One circuits 2026',
    description: 'Every track that held a Grand Prix in the 2026 season, Sepang’s one-off return included.',
    kind: 'set',
    formId: 'world-map',
    wording: { done: 'been', todo: 'to visit', noun: 'circuit' },
    interests: ['sport', 'travel'],
    expected: 23,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord ?raceLabel WHERE {
  ?season rdfs:label "2026 Formula One World Championship"@en .
  ?race wdt:P361|wdt:P3450|wdt:P5138 ?season ; wdt:P276 ?i .
  ?i wdt:P31/wdt:P279* wd:Q2338524 .
  OPTIONAL { ?i wdt:P625 ?coord }
  $LABELS }`,
    order: 'title',
    item: (g) => ({ title: g.label, subtitle: g.one('raceLabel')?.replace(/^2026 /, ''), ...g.coords() }),
    check: { page: '2026 Formula One World Championship' },
  },
  {
    id: 'marathon-majors',
    title: 'Big city marathons',
    description: 'The World Marathon Majors, from Boston to Tokyo.',
    kind: 'set',
    formId: 'scarf-rail',
    wording: { done: 'run', todo: 'to run', noun: 'marathon' },
    interests: ['sport', 'cities'],
    expected: 8,
    query: `SELECT ?i ?iLabel WHERE {
  { ?i wdt:P361 ?majors . ?majors rdfs:label "World Marathon Majors"@en . ?i wdt:P31 ?t }
  UNION { VALUES ?i { wd:Q19730276 } } # Cape Town joined in June 2026
  $LABELS }`,
    order: 'title',
    item: (g) => ({ title: g.label }),
    check: { page: 'World Marathon Majors' },
  },
];
