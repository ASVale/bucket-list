/** Hills, parks and long walks. */
const NP = / National Park( and Preserve)?$/;

/** The height, to within a metre, appears somewhere on the page. */
function heightOnPage({ title, facts }, text) {
  if (!facts) return [`no agreed height: ${title}`];
  const m = facts.heightM ?? facts.elevation;
  const forms = [m - 1, m, m + 1].flatMap((n) => [String(n), n.toLocaleString('en-GB')]);
  return forms.some((form) => new RegExp(`(^|[^\\d,.])${form}(?![\\d,])`).test(text)) ? [] : [`height not on the page: ${title} ${m} m`];
}

/**
 * Wikidata marks only one hill as a Wainwright (P8450 is Q2540701), so the 214
 * are named by id. Which items they are was settled by matching Wikidata's
 * hills against the names and positions in Wikipedia's "List of Wainwrights";
 * every fact about them comes from Wikidata. The list is closed: the books are
 * finished. Which book a fell is in is not recorded, so there is no group.
 */
const WAINWRIGHTS = `
wd:Q427283 wd:Q463145 wd:Q571662 wd:Q599892 wd:Q898852 wd:Q1051296 wd:Q1146222 wd:Q1393223
wd:Q1502223 wd:Q1544269 wd:Q1554359 wd:Q1578792 wd:Q1587106 wd:Q1617866 wd:Q1630654 wd:Q1710017
wd:Q2292191 wd:Q2351670 wd:Q3640895 wd:Q3784701 wd:Q3785531 wd:Q3881521 wd:Q3960688 wd:Q4476111
wd:Q4731605 wd:Q4763401 wd:Q4787758 wd:Q4792916 wd:Q4794845 wd:Q4797719 wd:Q4849338 wd:Q4856943
wd:Q4860483 wd:Q4863859 wd:Q4866362 wd:Q4878972 wd:Q4914510 wd:Q4916487 wd:Q4916505 wd:Q4920755
wd:Q4924383 wd:Q4925709 wd:Q4925984 wd:Q4942583 wd:Q4951412 wd:Q4955293 wd:Q4957164 wd:Q4968084
wd:Q4972705 wd:Q4975251 wd:Q4982997 wd:Q4999614 wd:Q5019563 wd:Q5040809 wd:Q5046490 wd:Q5050033
wd:Q5051616 wd:Q5054664 wd:Q5055207 wd:Q5135800 wd:Q5142312 wd:Q5180590 wd:Q5180593 wd:Q5210476
wd:Q5287724 wd:Q5289375 wd:Q5302396 wd:Q5302606 wd:Q5325053 wd:Q5442444 wd:Q5458482 wd:Q5506236
wd:Q5528033 wd:Q5559361 wd:Q5566677 wd:Q5569278 wd:Q5590005 wd:Q5595648 wd:Q5597404 wd:Q5598167
wd:Q5598437 wd:Q5598794 wd:Q5598918 wd:Q5598935 wd:Q5598977 wd:Q5599015 wd:Q5599075 wd:Q5599559
wd:Q5599865 wd:Q5599926 wd:Q5602450 wd:Q5602567 wd:Q5608142 wd:Q5608158 wd:Q5608186 wd:Q5609151
wd:Q5609620 wd:Q5642994 wd:Q5665875 wd:Q5674240 wd:Q5675307 wd:Q5675312 wd:Q5686220 wd:Q5687267
wd:Q5743511 wd:Q5755259 wd:Q5755591 wd:Q5756116 wd:Q5756296 wd:Q5757096 wd:Q5757152 wd:Q5757320
wd:Q5766230 wd:Q5883369 wd:Q5899843 wd:Q5999112 wd:Q6392054 wd:Q6415426 wd:Q6423088 wd:Q6423107
wd:Q6487143 wd:Q6496961 wd:Q6553690 wd:Q6553899 wd:Q6553901 wd:Q6650264 wd:Q6650900 wd:Q6663387
wd:Q6666672 wd:Q6673242 wd:Q6674053 wd:Q6674817 wd:Q6678860 wd:Q6686237 wd:Q6692862 wd:Q6735387
wd:Q6758612 wd:Q6803508 wd:Q6813053 wd:Q6841306 wd:Q6956689 wd:Q7112053 wd:Q7155851 wd:Q7193627
wd:Q7193630 wd:Q7200218 wd:Q7285083 wd:Q7290050 wd:Q7293388 wd:Q7296398 wd:Q7304724 wd:Q7304725
wd:Q7304998 wd:Q7316036 wd:Q7352976 wd:Q7369808 wd:Q7370012 wd:Q7400126 wd:Q7403796 wd:Q7405013
wd:Q7430216 wd:Q7434211 wd:Q7441966 wd:Q7441981 wd:Q7441993 wd:Q7448811 wd:Q7453372 wd:Q7453396
wd:Q7492731 wd:Q7498035 wd:Q7535057 wd:Q7540465 wd:Q7565073 wd:Q7569554 wd:Q7595497 wd:Q7602094
wd:Q7605671 wd:Q7605685 wd:Q7605918 wd:Q7618864 wd:Q7629297 wd:Q7658811 wd:Q7686370 wd:Q7686371
wd:Q7744884 wd:Q7752998 wd:Q7796479 wd:Q7798871 wd:Q7846638 wd:Q7879207 wd:Q7967285 wd:Q7968079
wd:Q7974780 wd:Q7990068 wd:Q7990103 wd:Q7993664 wd:Q7993675 wd:Q7995391 wd:Q7996253 wd:Q8053335
wd:Q8054541 wd:Q8519475 wd:Q8520428 wd:Q8521449 wd:Q8522424 wd:Q8522795 wd:Q8523008 wd:Q8523085
wd:Q8523259 wd:Q8523286 wd:Q8523556 wd:Q8524249 wd:Q8524368 wd:Q20667830
`.trim().replace(/\n/g, ' ');

export default [
  {
    id: 'munros',
    title: 'The Munros',
    description: 'All 282 Scottish mountains over 3,000 feet, highest first. Most people take years.',
    kind: 'set',
    formId: 'fell-skyline',
    wording: { done: 'climbed', todo: 'to climb', noun: 'Munro' },
    interests: ['walking', 'nature'],
    expected: 282,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord ?elevation ?areaLabel WHERE {
  ?i wdt:P8450 wd:Q1320721 .
  OPTIONAL { ?i wdt:P625 ?coord }
  OPTIONAL { ?i p:P2044/psn:P2044/wikibase:quantityAmount ?elevation }
  OPTIONAL { ?i wdt:P131 ?area . ?area wdt:P31 wd:Q15060255 }
  $LABELS }`,
    order: (a, b) => (b.facts.heightM ?? 0) - (a.facts.heightM ?? 0) || a.title.localeCompare(b.title, 'en'),
    titles: {
      Q24678004: "Bidein a' Ghlas Thuill", // misspelt "Bidean"
      Q20598746: 'Stob Daimh',
      Q5202308: 'Càrn nan Gobhar (Loch Mullardoch)', Q5202309: 'Càrn nan Gobhar (Strathfarrar)',
    },
    item: (g) => {
      const height = g.number('elevation', 6); // two hills have none on record
      const heightM = height && Math.round(height);
      // Several hills share a name: height and council area tell them apart.
      const where = [heightM && `${heightM.toLocaleString('en-GB')} m`, g.names('areaLabel')].filter(Boolean).join(', ');
      return { title: g.label, subtitle: where, facts: { heightM }, ...g.coords() };
    },
    check: { page: 'List of Munro mountains', countPattern: /there were (\d+) Scottish Munros/, subtitle: false, also: heightOnPage },
  },
  {
    id: 'wainwrights',
    title: 'The Wainwrights',
    description: 'The 214 Lake District fells in Alfred Wainwright’s Pictorial Guides, highest first.',
    kind: 'set',
    formId: 'fell-skyline',
    wording: { done: 'climbed', todo: 'to climb', noun: 'fell' },
    interests: ['walking', 'nature'],
    expected: 214,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord ?elevation ?prominence WHERE {
  VALUES ?i { ${WAINWRIGHTS} }
  OPTIONAL { ?i wdt:P625 ?coord }
  OPTIONAL { ?i p:P2044/psn:P2044/wikibase:quantityAmount ?elevation }
  OPTIONAL { ?i p:P2660/psn:P2660/wikibase:quantityAmount ?prominence }
  $LABELS }`,
    order: (a, b) => (b.facts.heightM ?? 0) - (a.facts.heightM ?? 0) || a.title.localeCompare(b.title, 'en'),
    item: (g) => {
      const height = g.number('elevation', 6);
      const prominence = g.number('prominence', 6); // recorded for under half
      const heightM = height && Math.round(height);
      return {
        title: g.label,
        subtitle: heightM && `${heightM} m`, // several fells share a name
        facts: { heightM, prominenceM: prominence && Math.round(prominence) },
        ...g.coords(),
      };
    },
    check: {
      page: 'List of Wainwrights',
      countPattern: /There are (\d+) Wainwrights/,
      subtitle: false,
      also: heightOnPage,
    },
  },
  {
    id: 'us-national-parks',
    title: 'US national parks',
    description: 'All the places with “National Park” on the sign, Acadia to Zion.',
    kind: 'set',
    formId: 'world-map',
    wording: { done: 'visited', todo: 'to visit', noun: 'park' },
    interests: ['nature', 'walking', 'travel'],
    expected: 64,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord ?stateLabel WHERE {
  ?i p:P31 ?s . ?s ps:P31 wd:Q34918903 . FILTER NOT EXISTS { ?s pq:P582 [] }
  OPTIONAL { ?i wdt:P625 ?coord }
  OPTIONAL { ?i wdt:P131/wdt:P131? ?state . ?state wdt:P31 wd:Q35657 }
  $LABELS }`,
    // Parks run jointly with a preserve have an item for the pair and one for
    // the park alone; one of each is wanted.
    merge: (g) => g.label.replace(NP, '').replace(/^National Park of /, ''),
    pickBy: (g) => (/Preserve$/.test(g.label) ? 1 : 0),
    placeAt: { Q131274238: 'Q7011245' }, // the point is recorded on the park and preserve
    order: 'title',
    item: (g) => ({
      title: g.label.replace(NP, '').replace(/^National Park of /, ''),
      subtitle: g.names('stateLabel'),
      ...g.coords(),
    }),
    check: { page: 'List of national parks of the United States', countPattern: /has (\d+) national parks/ },
  },
  {
    id: 'uk-national-parks',
    title: 'UK national parks',
    description: 'All fifteen, from the Cairngorms to the South Downs.',
    kind: 'set',
    formId: 'contour-map',
    wording: { done: 'visited', todo: 'to visit', noun: 'park' },
    interests: ['walking', 'nature'],
    expected: 15,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord ?type WHERE {
  { VALUES ?type { wd:Q485098 wd:Q3997444 } ?i wdt:P31 ?type } UNION { ?i wdt:P31 wd:Q46169 ; wdt:P17 wd:Q145 . }
  OPTIONAL { ?i wdt:P625 ?coord }
  $LABELS }`,
    exclude: { Q54976435: 'in the British Virgin Islands', Q59771785: 'on Ascension Island', Q277755: 'the forest; the park is Q14524921' },
    titles: { Q20888920: 'Eryri (Snowdonia)', Q15052206: 'Bannau Brycheiniog (Brecon Beacons)' },
    order: 'title',
    item: (g) => ({ title: g.label.replace(NP, ''), ...g.coords() }),
    check: { page: 'National parks of the United Kingdom', countPattern: /there are (\d+) national parks/ },
  },
  {
    id: 'seven-summits',
    title: 'The Seven Summits',
    description: 'The highest mountain on each continent, by the Messner list, with Puncak Jaya for Oceania.',
    kind: 'set',
    formId: 'fell-skyline',
    wording: { done: 'climbed', todo: 'to climb', noun: 'summit' },
    interests: ['walking', 'travel'],
    expected: 7,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord ?elevation WHERE {
  ?i wdt:P361 wd:Q208126 .
  OPTIONAL { ?i wdt:P625 ?coord } OPTIONAL { ?i p:P2044/psn:P2044/wikibase:quantityAmount ?elevation }
  $LABELS }`,
    exclude: {
      Q1394606: 'Kibo is the summit cone of Kilimanjaro, which is listed',
      Q163758: 'Vinson Massif contains Mount Vinson, which is listed',
      Q178167: 'Kosciuszko is on the Bass list; this is the Messner list',
      Q583: 'Mont Blanc is only an alternative to Elbrus',
    },
    order: (a, b) => b.facts.heightM - a.facts.heightM,
    item: (g) => ({ title: g.label, facts: { heightM: g.number('elevation', 60) }, ...g.coords() }),
    check: { page: 'Seven Summits', also: heightOnPage },
  },
  {
    id: 'eight-thousanders',
    title: 'Peaks over 8,000 metres',
    description: 'All fourteen, Everest to Shishapangma. Seeing one from a tea house counts too.',
    kind: 'set',
    formId: 'fell-skyline',
    wording: { done: 'seen', todo: 'to see', noun: 'mountain' },
    interests: ['walking', 'travel', 'nature'],
    expected: 14,
    coords: 'required',
    query: `SELECT ?i ?iLabel ?coord ?elevation WHERE {
  ?i wdt:P8450 wd:Q185552 .
  OPTIONAL { ?i wdt:P625 ?coord } OPTIONAL { ?i p:P2044/psn:P2044/wikibase:quantityAmount ?elevation }
  $LABELS }`,
    order: (a, b) => b.facts.elevation - a.facts.elevation,
    // Not `heightM`, which the yearly round-up takes for a height somebody climbed: these are to be seen.
    item: (g) => ({ title: g.label, facts: { elevation: g.number('elevation', 40) }, ...g.coords() }),
    check: { page: 'Eight-thousander', also: heightOnPage },
  },
  {
    id: 'national-trails',
    title: 'National Trails',
    description: 'The long-distance paths of England and Wales, marked with an acorn. Coast paths included.',
    kind: 'set',
    formId: 'fell-skyline',
    wording: { done: 'walked', todo: 'to walk', noun: 'trail' },
    interests: ['walking', 'nature'],
    expected: 17,
    query: `SELECT ?i ?iLabel WHERE { VALUES ?p { wdt:P31 wdt:P1435 } ?i ?p wd:Q16000417 . $LABELS }`,
    exclude: { Q13605587: 'the Carmarthenshire Coast Path is part of the Wales Coast Path, not a National Trail' },
    order: 'title',
    item: (g) => ({ title: g.label }),
    check: { page: 'National Trails' },
  },
];
