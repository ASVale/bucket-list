/** Films, books, plays and music. */
import { decade } from '../lib.mjs';

/**
 * Winners of an award. Wikidata records a win on the work, on the person
 * ("for work"), or both; asking both ways fills the gaps each has alone.
 */
const winners = (awards, creator, extra = '', also = '') => `SELECT ?i ?iLabel ?won ?byLabel ?released ?minutes WHERE {
  ${awards
    .map((id) => `{ ?i p:P166 ?s . ?s ps:P166 wd:${id} . ?i wdt:P31 ?type . FILTER(?type != wd:Q5) }
  UNION { ?who p:P166 ?s . ?s ps:P166 wd:${id} ; pq:P1686 ?i . }`)
    .join('\n  UNION ')}${also && `\n  UNION { VALUES (?i ?won) { ${also} } }`}
  OPTIONAL { ?s pq:P585 ?won }
  OPTIONAL { ?i wdt:${creator} ?by }
  ${extra}
  $LABELS }`;

const FILM = `?i wdt:P31/wdt:P279* wd:Q11424 .
  OPTIONAL { ?i wdt:P577 ?released } OPTIONAL { ?i p:P2047/psn:P2047/wikibase:quantityAmount ?minutes }`;

/** Running time in minutes, if the recorded cuts agree. Normalised to seconds. */
function minutes(g) {
  const value = Math.round(g.number('minutes', 480) / 60);
  return value >= 60 && value <= 260 ? value : undefined;
}

const film = (g) => ({
  title: g.label,
  subtitle: g.names('byLabel'),
  facts: { year: g.year('released'), minutes: minutes(g) },
});

const book = (g) => ({
  title: g.label,
  subtitle: g.names('byLabel'),
  group: decade(g.year('won')),
  facts: { year: g.year('won') }, // the year of the prize, not of publication
});

const byYear = (a, b) => (a.facts?.year ?? 0) - (b.facts?.year ?? 0) || a.title.localeCompare(b.title, 'en');

const FILMS = { kind: 'set', formId: 'end-credits', wording: { done: 'watched', todo: 'to watch', noun: 'film' }, interests: ['films'] };
const BOOKS = { kind: 'set', formId: 'bedside-books', wording: { done: 'read', todo: 'to read', noun: 'book' }, interests: ['books'] };

export default [
  {
    ...FILMS,
    id: 'best-picture-winners',
    title: 'Best Picture winners',
    description: 'Every film to win the Academy Award for Best Picture, from Wings onwards.',
    expected: 98,
    query: winners(['Q102427'], 'P57', FILM),
    corrections: { 'THE GODFATHER': 'The Godfather', 'Siân Héder': 'Siân Heder' },
    // Only the credited director. Wikidata also lists people who stood in for them.
    amend: {
      Q272036: { subtitle: 'William A. Wellman' }, // Wings
      Q2875: { subtitle: 'Victor Fleming' }, // Gone with the Wind
      Q696057: { subtitle: 'Michael Anderson' }, // Around the World in 80 Days
      Q577757: { subtitle: 'Vincente Minnelli' }, // Gigi
      Q125076: { subtitle: 'Danny Boyle' }, // Slumdog Millionaire
      Q817159: { facts: { year: 1949 } }, // All the King's Men opened in November 1949
    },
    order: byYear,
    item: film,
    check: { page: 'Academy Award for Best Picture', subtitle: false } // the page does not name directors,
  },
  {
    ...FILMS,
    id: 'palme-dor-winners',
    title: 'Palme d’Or winners',
    description: 'Every film to take the top prize at Cannes since the Palme was introduced in 1955.',
    expected: 79,
    query: winners(['Q179808'], 'P57', FILM),
    // Before 1955 the top prize was a "Grand Prix", often shared by many films.
    keep: (item) => item.facts.year >= 1955,
    exclude: { Q929647: 'Mask won Best Actress', Q27591008: 'The Image Book won a one-off special prize' },
    order: byYear,
    item: film,
    check: { page: "Palme d'Or" },
  },
  {
    ...FILMS,
    id: 'studio-ghibli-films',
    title: 'Studio Ghibli films',
    description: 'Every feature from Castle in the Sky onwards. Best with rain on the window.',
    expected: 22,
    query: `SELECT ?i ?iLabel ?byLabel ?released ?minutes WHERE {
  { ?i wdt:P179 wd:Q104830727 } UNION { ?i wdt:P272 wd:Q182950 . ?i wdt:P31/wdt:P279* wd:Q11424 }
  OPTIONAL { ?i wdt:P57 ?by }
  OPTIONAL { ?i wdt:P577 ?released } OPTIONAL { ?i p:P2047/psn:P2047/wikibase:quantityAmount ?minutes }
  $LABELS }`,
    keep: (item) => item.facts.year >= 1986 && item.facts.minutes,
    exclude: {
      Q1993223: 'The Story of Yanagawa’s Canals is a documentary',
      Q4025668: 'a documentary about Yasuo Ōtsuka',
      Q740339: 'Ocean Waves was made for television',
      Q1058469: 'Ghost in the Shell 2 only had help from the studio',
      Q19840623: 'The Red Turtle was a co-production by another studio',
    },
    order: byYear,
    item: film,
    check: { page: 'List of Studio Ghibli works', countPattern: /produced (\d+) feature films/ },
  },
  {
    ...FILMS,
    id: 'james-bond-films',
    title: 'James Bond films',
    description: 'All twenty-five from Eon Productions, Dr. No to No Time to Die.',
    expected: 25,
    query: `SELECT ?i ?iLabel ?byLabel ?released ?minutes WHERE {
  ?i wdt:P179 ?series . ?series rdfs:label ?name . FILTER(LANG(?name) = "en" && CONTAINS(LCASE(?name), "james bond"))
  ?i wdt:P31/wdt:P279* wd:Q11424 .
  OPTIONAL { ?i wdt:P57 ?by }
  OPTIONAL { ?i wdt:P577 ?released } OPTIONAL { ?i p:P2047/psn:P2047/wikibase:quantityAmount ?minutes }
  $LABELS }`,
    exclude: {
      Q594402: 'the 1954 Casino Royale was a television play',
      Q591272: 'the 1967 Casino Royale is not by Eon',
      Q180279: 'Never Say Never Again is not by Eon',
      Q4941284: 'a documentary',
    },
    order: byYear,
    item: film,
    check: { page: 'List of James Bond films' },
  },
  {
    ...FILMS,
    id: 'pixar-films',
    title: 'Pixar films',
    description: 'Every Pixar feature in order of release, starting with Toy Story.',
    expected: 31,
    query: `SELECT ?i ?iLabel ?byLabel ?released ?minutes WHERE {
  ?i wdt:P272 wd:Q127552 . ?i wdt:P31/wdt:P279* wd:Q11424 .
  OPTIONAL { ?i wdt:P57 ?by }
  OPTIONAL { ?i wdt:P577 ?released } OPTIONAL { ?i p:P2047/psn:P2047/wikibase:quantityAmount ?minutes }
  $LABELS }`,
    keep: (item) => item.facts.minutes && item.facts.year <= 2026, // no shorts, nothing unreleased
    exclude: {
      Q1703163: 'made by Disney Television Animation',
      Q3231050: 'not a Pixar film',
      Q1657080: 'Planes was made by Disneytoon Studios',
      Q108730501: 'a documentary',
    },
    order: byYear,
    item: film,
    check: { page: 'List of Pixar films' },
  },
  {
    ...BOOKS,
    id: 'booker-prize-winners',
    title: 'Booker Prize winners',
    description: 'Every winning novel since the first prize in 1969.',
    expected: 61,
    query: winners(['Q160082'], 'P50'),
    corrections: { 'Pet Barker': 'Pat Barker' },
    exclude: { Q4000425: 'Troubles won the one-off Lost Booker, given in 2010 for 1970' },
    order: byYear,
    item: book,
    check: { page: 'List of winners and nominated authors of the Booker Prize' },
  },
  {
    ...BOOKS,
    id: 'pulitzer-fiction-winners',
    title: 'Pulitzer Prize for Fiction winners',
    description: 'Every winner since 1918, including the years it was called the prize for the novel.',
    expected: 100,
    query: winners(['Q833633', 'Q1155483'], 'P50', '', '(wd:Q126009535 "2024-01-01")'), // Night Watch: win recorded without its book
    corrections: {
      'Thomas Sigismund Stribling': 'T. S. Stribling',
      'Caroline Pafford Miller': 'Caroline Miller',
      'Peter Matthew Hillsman Taylor': 'Peter Taylor',
      'Jeffrey Kent Eugenides': 'Jeffrey Eugenides',
    },
    order: byYear,
    item: book,
    check: { page: 'Pulitzer Prize for Fiction' },
  },
  {
    ...BOOKS,
    id: 'hugo-best-novels',
    title: 'Hugo Award best novels',
    description: 'Seventy-odd years of the best science fiction and fantasy, as voted for by fans.',
    expected: 75,
    query: winners(['Q255032'], 'P50'),
    corrections: { 'Three Body': 'The Three-Body Problem', 'Ursula Vernon': 'T. Kingfisher' },
    exclude: { Q11681262: 'All Clear is half of Blackout/All Clear', Q18366291: 'Blackout is half of Blackout/All Clear' },
    order: byYear,
    item: book,
    check: { page: 'Hugo Award for Best Novel' },
  },
  {
    ...BOOKS,
    id: 'discworld-novels',
    title: 'Discworld novels',
    description: 'All forty-one of Terry Pratchett’s Discworld novels, in order of publication.',
    expected: 41,
    query: `SELECT ?i ?iLabel ?number ?released WHERE {
  ?i p:P179 ?s . ?s ps:P179 wd:Q3257270 ; pq:P1545 ?number .
  OPTIONAL { ?i wdt:P577 ?released }
  $LABELS }`,
    order: (a, b) => a.facts.number - b.facts.number,
    item: (g) => ({ title: g.label, facts: { number: Number(g.one('number')), year: g.year('released') } }),
    check: { page: 'Discworld' },
  },
  {
    ...BOOKS,
    id: 'poirot-novels',
    title: 'Hercule Poirot novels',
    description: 'Every full-length Poirot mystery by Agatha Christie, from Styles to Curtain.',
    expected: 33,
    query: `SELECT ?i ?iLabel ?released ?formLabel WHERE {
  ?i wdt:P50 wd:Q35064 ; wdt:P674 wd:Q170534 ; wdt:P31 ?type .
  OPTIONAL { ?i wdt:P577 ?released } OPTIONAL { ?i wdt:P7937 ?form }
  $LABELS }`,
    filter: (row) => row.formLabel === 'novel',
    order: byYear,
    item: (g) => ({ title: g.label, facts: { year: g.year('released') } }),
    titles: { Q542293: 'The Murder on the Links' },
    check: { page: 'Hercule Poirot in literature' },
  },
  {
    id: 'shakespeare-plays',
    title: 'Shakespeare’s plays',
    description: 'See or read all of them, Henry VI to The Two Noble Kinsmen.',
    kind: 'set',
    formId: 'bedside-books',
    wording: { done: 'seen', todo: 'to see', noun: 'play' },
    interests: ['theatre', 'books'],
    expected: 38,
    query: `SELECT ?i ?iLabel ?genreLabel WHERE {
  ?i wdt:P50 wd:Q692 ; wdt:P31 wd:Q116476516 ; wikibase:sitelinks ?n . FILTER(?n > 25)
  OPTIONAL { ?i wdt:P136 ?genre }
  $LABELS }`,
    order: 'title',
    item: (g) => ({ title: g.label }),
    check: { page: "Shakespeare's plays" },
  },
];
