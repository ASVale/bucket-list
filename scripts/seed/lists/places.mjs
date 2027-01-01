/** Countries, cities, landmarks. Definition fields are described in ../README.md. */
import { collection as appCountries } from '../../../src/data/sample/countries.ts';
import { capitalise } from '../lib.mjs';

/** The app's own country names, board names and continents, by ISO code. */
const appCountry = new Map(appCountries.items.map((item) => [item.facts.iso2, item]));
const EUROPE = appCountries.items.filter((item) => item.group === 'Europe').map((item) => item.facts.iso2);

/**
 * A country's capital. Where Wikidata gives several, the one nearest the city
 * the app's own country list already uses, so the two always agree.
 */
function capital(g, app) {
  return g.rows
    .map((row) => {
      const [, lng, lat] = /Point\((\S+) (\S+)\)/.exec(row.coord).map(Number);
      return { name: row.capitalLabel, lat, lng, far: Math.hypot(lat - app.lat, lng - app.lng) };
    })
    .sort((a, b) => a.far - b.far)[0];
}

const TUBE_SUFFIX = /( tube| underground| railway)? station$/i;

/** The Anglican cathedrals of the UK outside England, by diocese. */
const NOT_ENGLAND = /Roman Catholic|Bermuda|St Helena|Europe|Westminster|Ireland|Monmouth|Llandaff|David|Asaph|Bangor|Swansea|Clogher|Derry|Down|Armagh|Edinburgh|Moray|Aberdeen|Argyll|St Andrews|Brechin|Glasgow/;

/**
 * Wikipedia's tables give each site's UNESCO number after its year ("2017 1529;"),
 * so the two sets of numbers can be compared exactly, whatever the sites are called.
 */
function sameNumbers(found, raw) {
  const table = raw.split(/Tentative list \[/)[0];
  const theirs = new Set([...table.matchAll(/(?:19|20)\d\d (\d{1,4})(?:bis|ter|quater|quinquies|sexies|rev)*\s*[;,:]/gi)].map((m) => m[1]));
  const ours = new Map(found.map((g) => [String(parseInt(g.all('ref')[0], 10)), g.label]));
  return [
    ...[...theirs].filter((n) => !ours.has(n)).map((n) => `site ${n} is on the page but not in the list`),
    ...[...ours].filter(([n]) => !theirs.has(n)).map(([n, name]) => `site ${n} (${name}) is not on the page`),
  ];
}

const unesco = ({ id, place, short = place, qid, expected, countPattern, pick, exclude, titles, page, placeAt }) => ({
  id,
  title: `World Heritage Sites in ${short}`,
  description: `Every UNESCO World Heritage Site in ${place}, including those shared with a neighbour.`,
  kind: 'set',
  formId: 'world-map',
  wording: { done: 'visited', todo: 'to visit', noun: 'site' },
  interests: ['travel', 'history'],
  expected,
  coords: 'required',
  query: `SELECT ?i ?iLabel ?ref ?coord WHERE {
  ?i wdt:P17 wd:${qid} ; wdt:P757 ?ref .
  OPTIONAL { ?i wdt:P625 ?coord }
  $LABELS }`,
  // "370bis" is a revision of 370; "1133-001" is only one part of a site.
  filter: (row) => /^\d+[a-z]*$/i.test(row.ref),
  merge: (g) => String(parseInt(g.all('ref')[0], 10)),
  pick,
  exclude,
  titles,
  placeAt,
  order: 'title',
  pickBy: (g) => g.label.length,
  item: (g) => ({ title: capitalise(g.label), ...g.coords() }),
  check: { page: page ?? `List of World Heritage Sites in ${place}`, countPattern, whole: sameNumbers },
});

export default [
  {
    id: 'un-member-states',
    title: 'Every country in the UN',
    description: 'All 193 members of the United Nations, one at a time.',
    kind: 'set',
    formId: 'world-map',
    wording: { done: 'been', todo: 'to visit', noun: 'country' },
    interests: ['travel'],
    expected: 193,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?iso ?capitalLabel ?coord WHERE {
  { ?i p:P463 ?m . ?m ps:P463 wd:Q1065 . FILTER NOT EXISTS { ?m wikibase:rank wikibase:DeprecatedRank } FILTER NOT EXISTS { ?m pq:P582 [] } }
  UNION { VALUES ?i { wd:Q35 } } # Denmark: the seat is recorded on the Kingdom of Denmark, which has no ISO code
  ?i wdt:P297 ?iso ; wdt:P36 ?capital . ?capital wdt:P625 ?coord .
  $LABELS }`,
    key: (row) => row.iso,
    corrections: { 'City of Brussels': 'Brussels' },
    order: ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'],
    item: (g) => {
      const iso2 = g.one('iso');
      const app = appCountry.get(iso2);
      if (!app) throw new Error(`${g.label} (${iso2}) is not in src/data/sample/countries.ts`);
      const { name, lat, lng } = capital(g, app);
      return { title: app.title, subtitle: name, group: app.group, facts: { iso2, board: app.facts.board }, lat, lng };
    },
    check: { page: 'Member states of the United Nations', countPattern: /(\d+) (?:sovereign states|member states|members)/, subtitle: false },
  },
  {
    id: 'capitals-of-europe',
    title: 'Capitals of Europe',
    description: 'A weekend in every European capital, from Reykjavík to Nicosia.',
    kind: 'set',
    formId: 'world-map',
    wording: { done: 'been', todo: 'to visit', noun: 'capital' },
    interests: ['travel', 'cities'],
    expected: 45,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?iso ?capitalLabel ?coord WHERE {
  VALUES ?iso { ${EUROPE.map((iso) => `"${iso}"`).join(' ')} }
  ?i wdt:P297 ?iso ; wdt:P36 ?capital . ?capital wdt:P625 ?coord .
  $LABELS }`,
    key: (row) => row.iso,
    corrections: { 'City of Brussels': 'Brussels' },
    order: 'title',
    item: (g) => {
      const iso2 = g.one('iso');
      const app = appCountry.get(iso2);
      const { name, lat, lng } = capital(g, app);
      return { title: name, subtitle: app.title, facts: { iso2 }, lat, lng };
    },
    check: { page: 'List of national capitals', links: false },
  },
  {
    id: 'us-states',
    title: 'All fifty US states',
    description: 'Every state, with its capital. A long drive, or a lot of short ones.',
    kind: 'set',
    formId: 'world-map',
    wording: { done: 'been', todo: 'to visit', noun: 'state' },
    interests: ['travel'],
    expected: 50,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?iso ?capitalLabel ?coord WHERE {
  ?i wdt:P31 wd:Q35657 ; wdt:P300 ?iso ; wdt:P36 ?capital ; wdt:P625 ?coord .
  $LABELS }`,
    order: 'title',
    item: (g) => ({
      title: g.label.replace(/ \(.*\)$/, ''),
      subtitle: g.one('capitalLabel'),
      facts: { short: g.one('iso').slice(3) },
      ...g.coords(),
    }),
    check: { page: 'List of states and territories of the United States', countPattern: /(\d+|fifty) states/i },
  },
  unesco({
    id: 'world-heritage-uk', place: 'the United Kingdom', short: 'the UK', qid: 'Q145', expected: 35,
    countPattern: /There are (\d+) World Heritage Sites/,
    exclude: { Q2021552: 'Liverpool was taken off the list in 2021' },
    titles: {
      Q4147903: "Hadrian's Wall and the Antonine Wall",
      Q4986623: 'City of Bath',
      Q837627: 'Castles and Town Walls of King Edward in Gwynedd',
      Q10344038: 'Palace of Westminster and Westminster Abbey',
      Q7865260: 'Town of St George and Related Fortifications, Bermuda',
      Q128009257: 'Gracehill, Moravian Church Settlements',
      Q16064866: 'City of Bath, Great Spa Towns of Europe',
    },
    placeAt: { Q16064866: 'Q22889' }, // the item's own point is Spa, in Belgium
  }),
  unesco({ id: 'world-heritage-italy', place: 'Italy', qid: 'Q38', expected: 62, countPattern: /Italy has (\d+) listed/,
    exclude: { Q3661719: 'the Bourbon cavalry barracks in Naples, one building of site 726' },
    titles: {
      Q3678423: 'City of Verona',
      Q20963672: 'Arab-Norman Palermo and the Cathedral Churches of Cefalù and Monreale',
      Q499242: 'Mount Etna',
      Q3485435: 'Monte San Giorgio',
      Q750245: 'Piazza dei Miracoli, Pisa',
      Q598892: 'Botanical Garden, Padua',
      Q1238775: 'Domus de Janas, Sardinia',
      Q18448486: 'Historic Centre of Rome',
      Q16962666: 'Royal Palace at Caserta',
      Q65016468: 'Cilento and Vallo di Diano National Park, with Paestum and Velia',
      Q127466372: 'Condominio theatres of Central Italy',
      Q129503044: 'Via Appia, Regina Viarum',
      Q32797097: 'Venetian Works of Defence',
      Q65029145: 'The Prosecco Hills of Conegliano and Valdobbiadene',
    },
    placeAt: {
      Q18448486: 'Q220', // Rome
      Q129503044: 'Q189417', // the Appian Way itself
      Q127466372: 'Q3982289', // ten theatres: Teatro dell'Aquila, Fermo
      Q156011: 'Q55425407', // beech forests in many countries: Foresta Umbra
      Q16064866: 'Q49605', // spa towns in seven countries: Montecatini Terme
      Q4580: 'Q112019', // pile dwellings in six countries: Sirmione, Lake Garda
      Q2962401: 'Q40868', // shared with Switzerland: Tirano
    },
  }),
  unesco({ id: 'world-heritage-france', place: 'France', qid: 'Q142', expected: 56, countPattern: /Out of (\d+) properties/,
    pick: { 1603: 'Q140814404' },
    exclude: { Q205367: 'Chambord is now part of the Loire Valley site' },
    titles: {
      Q3411434: 'Pyrénées – Mont Perdu',
      Q2944797: 'Le Havre, the city rebuilt by Auguste Perret',
      Q55523908: 'Strasbourg, Grande-Île and Neustadt',
      Q15726441: 'Great Saltworks of Salins-les-Bains and Royal Saltworks of Arc-et-Senans',
      Q2962473: 'Routes of Santiago de Compostela in France',
      Q677659: 'Maison Carrée, Nîmes',
      Q2249113: 'Bordeaux, Port of the Moon',
    },
    placeAt: {
      Q140814404: 'Q3457508', // the nature reserve on the same islands
      Q131531231: 'Q8399', // Vieux Lyon
      Q140698900: 'Q944597', // several castles: Peyrepertuse
      Q64685453: 'Q1861419', // cemeteries and memorials along the front: Thiepval
      Q55619850: 'Q940746', // buildings in seven countries: Villa Savoye
      Q156011: 'Q3297525', // beech forests in many countries: Massane
      Q16064866: 'Q93351', // spa towns in seven countries: Vichy
      Q4580: 'Q50189', // pile dwellings in six countries: Annecy
      Q750675: 'Q1996107', // shared with Belgium: Lille
    },
  }),
  unesco({ id: 'world-heritage-spain', place: 'Spain', qid: 'Q29', expected: 50, countPattern: /Spain has (\d+) sites/,
    titles: {
      Q3411434: 'Pyrénées – Monte Perdido',
      Q588009: 'Llotja de la Seda, Valencia',
      Q921745: 'Works of Antoni Gaudí, Barcelona',
      Q55495511: 'Risco Caído and the Sacred Mountains of Gran Canaria',
    },
    placeAt: {
      Q156011: 'Q539730', // beech forests in many countries: Hayedo de Montejo
      Q3370031: 'Q465085', // shared with Slovenia: Almadén
      Q552106: 'Q2717874', // shared with Portugal: Siega Verde
      Q921745: 'Q2548808', // seven buildings: Sagrada Família
    },
  }),
  unesco({ id: 'world-heritage-japan', place: 'Japan', qid: 'Q17', expected: 27, countPattern: /There are (\d+) sites/,
    titles: { Q16482294: 'Mount Fuji' },
    placeAt: { Q55619850: 'Q1362629' }, // buildings in seven countries: the museum in Tokyo
  }),
  unesco({ id: 'world-heritage-greece', place: 'Greece', qid: 'Q41', expected: 21, countPattern: /Greece has (\d+) properties/,
    titles: { Q17132271: 'Monastery of Saint John and Cave of the Apocalypse, Patmos' },
  }),
  {
    id: 'seven-ancient-wonders',
    title: 'Seven wonders of the ancient world',
    description: 'One still stands. For the other six, stand where they stood.',
    kind: 'set',
    formId: 'world-map',
    wording: { done: 'visited', todo: 'to visit', noun: 'wonder' },
    interests: ['history', 'travel'],
    expected: 7,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord WHERE { ?i wdt:P361 wd:Q489772 ; wdt:P625 [] . OPTIONAL { ?i wdt:P625 ?coord } $LABELS }`,
    order: 'title',
    item: (g) => ({ title: g.label, ...g.coords() }),
    check: { page: 'Seven Wonders of the Ancient World' },
  },
  {
    id: 'tube-stations',
    title: 'Every London Underground station',
    description: 'All the stations on the Tube map’s eleven Underground lines. Mind the gap.',
    kind: 'set',
    formId: 'departure-board',
    wording: { done: 'visited', todo: 'to visit', noun: 'station' },
    interests: ['cities', 'travel'],
    expected: 272,
    coords: 'required',
    // Heathrow Terminal 4 style closures ("temporarily closed") stay in.
    query: `SELECT ?i ?iLabel ?coord WHERE {
  { ?i wdt:P31 wd:Q14562709 } UNION { VALUES ?i { wd:Q801616 } } # Wimbledon is classed as a railway station only
  VALUES ?state { wd:Q55654238 wd:Q55653430 } ?i wdt:P5817 ?state .
  OPTIONAL { ?i wdt:P625 ?coord }
  $LABELS }`,
    order: 'title',
    item: (g) => ({ title: g.label.replace(TUBE_SUFFIX, '').replaceAll('’', "'"), ...g.coords() }),
    exclude: { Q2676712: 'Hatch End is an Overground station' },
    // Six stations share three names; the lines tell them apart.
    titles: {
      Q1284426: 'Edgware Road (Circle, District and Hammersmith & City)',
      Q1347608: 'Edgware Road (Bakerloo)',
      Q1762419: 'Hammersmith (Circle and Hammersmith & City)',
      Q7486929: 'Hammersmith (District and Piccadilly)',
      Q29378866: 'Paddington (Circle and Hammersmith & City)',
      Q3360320: 'Paddington (Bakerloo, Circle and District)',
    },
    check: { page: 'List of London Underground stations', countPattern: /serving (\d+) stations/ },
  },
  {
    id: 'cathedrals-of-england',
    title: 'Anglican cathedrals of England',
    description: 'Every Church of England cathedral, from Truro to Newcastle. Evensong recommended.',
    kind: 'set',
    formId: 'world-map',
    wording: { done: 'visited', todo: 'to visit', noun: 'cathedral' },
    interests: ['history', 'cities'],
    expected: 42,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord ?dioceseLabel WHERE {
  { ?i wdt:P31 wd:Q56242250 ; wdt:P17 wd:Q145 } UNION { VALUES ?i { wd:Q252575 } } # York Minster is classed otherwise
  ?i wdt:P708 ?diocese .
  OPTIONAL { ?i wdt:P625 ?coord }
  $LABELS }`,
    filter: (row) => !NOT_ENGLAND.test(row.dioceseLabel),
    order: 'title',
    item: (g) => ({ title: g.label, subtitle: g.one('dioceseLabel')?.replace('Anglican ', ''), ...g.coords() }),
    check: { page: 'List of cathedrals in England', subtitle: false },
  },
  {
    id: 'counties-of-ireland',
    title: 'The 32 counties of Ireland',
    description: 'All thirty-two traditional counties of the island, north and south.',
    kind: 'set',
    formId: 'world-map',
    wording: { done: 'been', todo: 'to visit', noun: 'county' },
    interests: ['travel'],
    expected: 32,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord WHERE {
  { VALUES ?type { wd:Q179872 wd:Q1317848 } ?i wdt:P31 ?type } UNION { VALUES ?i { wd:Q173500 } } # Dublin is only a former county
  OPTIONAL { ?i wdt:P625 ?coord }
  $LABELS }`,
    exclude: {
      Q1052110: 'Coleraine was never a separate traditional county',
      Q4169280: 'Dublin City is part of County Dublin',
      Q538417: 'Dún Laoghaire–Rathdown is a modern part of County Dublin',
      Q520000: 'Fingal is a modern part of County Dublin',
      Q822865: 'South Dublin is a modern part of County Dublin',
      Q1076424: 'North Tipperary was part of County Tipperary',
      Q1076415: 'the South Riding was part of County Tipperary',
    },
    order: 'title',
    item: (g) => ({ title: g.label.replace(/^County /, ''), ...g.coords() }),
    check: { page: 'Counties of Ireland' },
  },
  {
    id: 'olympic-host-cities',
    title: 'Summer Olympic host cities',
    description: 'Every city that has staged a Summer Games, Athens 1896 onwards.',
    kind: 'set',
    formId: 'world-map',
    wording: { done: 'been', todo: 'to visit', noun: 'city' },
    interests: ['sport', 'cities', 'travel'],
    expected: 23,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord ?date ?game WHERE {
  { ?games wdt:P31|wdt:P3450|wdt:P361|wdt:P179 wd:Q159821 ; wdt:P585|wdt:P580 ?date ; wdt:P276|wdt:P276/wdt:P131 ?i ; rdfs:label ?game .
  FILTER(LANG(?game) = "en" && REGEX(?game, "^[0-9]{4} Summer Olympics$"))
  ?i wdt:P31/wdt:P279* wd:Q515 }
  UNION { VALUES (?i ?game) { (wd:Q65 "1932 Summer Olympics") (wd:Q65 "1984 Summer Olympics") } } # venues only, no city, on record
  ?i wdt:P625 ?coord .
  $LABELS }`,
    // The 1916, 1940 and 1944 Games were cancelled; later ones are still to come.
    keep: (item) => item.facts.year <= 2026,
    order: (a, b) => a.facts.year - b.facts.year,
    item: (g) => {
      const years = [...new Set(g.all('game').map((name) => Number(name.slice(0, 4))))].filter((y) => ![1916, 1940, 1944].includes(y));
      return { title: g.label, subtitle: years.join(', '), facts: { year: years[0] }, ...g.coords() };
    },
    check: { page: 'List of Olympic Games host cities', subtitle: false },
  },
];
