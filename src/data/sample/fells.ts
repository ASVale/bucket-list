import type { TrackerSeed } from '@/core/tracker';
import type { Collection, Item } from '@/core/types';

import wainwrights from '../community/wainwrights.json';

// The 214 Wainwrights, as built from Wikidata by scripts/seed.
// `facts.prominenceM` is missing for most fells. The ticks and notes below are
// made up.
//
// Eagle Crag and Wansfell have no height in Wikidata. Theirs are read from OS
// Terrain 50 (data of 29 May 2026) by scripts/terrain, marked by
// `facts.heightFrom`, and may be a few metres low. Wikidata gives Outerside
// 596 m, which the same map shows to be about 30 m too high (it reads 566): its
// height here is the 568 m in Wikipedia's "List of Wainwrights", read on
// 30 December 2026, and is marked in the same way. Every other height is
// Wikidata's. See scripts/terrain/README.md.
// Contains OS data © Crown copyright and database right 2026.
//
// `group`, the Pictorial Guide a fell is in, is not from Wikidata, which does not
// record it. It is the plain fact in the "Wainwrights by book" section of
// Wikipedia's "List of Wainwrights", read on 30 December 2026. The books are
// finished, so it cannot change.

const BOOKS: Record<string, string> = {
  'Eastern Fells': `
    dollywaggon-pike high-hartsop-dodd glenridding-dodd hartsop-above-how nethermost-pike
    little-hart-crag little-mell-fell stybarrow-dodd birkhouse-moor sheffield-pike great-mell-fell
    gowbarrow-fell st-sunday-crag watsons-dodd arnison-crag stone-arthur catstye-cam seat-sandal
    clough-head middle-dodd fairfield white-side great-dodd red-screes great-rigg heron-pike
    hart-crag dove-crag hart-side high-pike-q5756116 low-pike nab-scar raise birks helvellyn`,
  'Far Eastern Fells': `
    thornthwaite-crag troutbeck-tongue mardale-ill-bell angletarn-pikes rampsgill-head
    stony-cove-pike shipman-knotts kentmere-pike bonscale-pike selside-pike hartsop-dodd arthurs-pike
    steel-knotts loadpot-hill kidsty-pike harter-fell hallin-fell brock-crags wether-hill high-raise
    branstree place-fell sour-howes the-knott froswick gray-crag rest-dodd
    tarn-crag-far-eastern-fells grey-crag beda-fell wansfell ill-bell sallows the-nab yoke
    high-street`,
  'Central Fells': `
    harrison-stickle thunacar-knott pike-of-stickle bleaberry-fell sergeants-crag loughrigg-fell
    sergeant-man armboth-fell gibson-knott grange-fell high-raise-q3785531 steel-fell eagle-crag
    raven-crag silver-how walla-crag great-crag ullscarf pavey-ark high-seat blea-rigg calf-crag
    high-tove helm-crag high-rigg tarn-crag-easedale loft-crag`,
  'Southern Fells': `
    old-man-of-coniston seathwaite-fell rosthwaite-fell crinkle-crags lingmoor-fell scafell-pike
    rossett-pike illgill-head allen-crags slight-side great-carrs harter-fell-q1554359 glaramara
    wetherlam hard-knott green-crag black-fell holme-fell grey-friar great-end lingmell swirl-how
    brim-fell cold-pike whin-rigg sca-fell bowfell esk-pike dow-crag pike-of-blisco`,
  'Northern Fells': `
    mungrisdale-common skiddaw-little-man bannerdale-crags longlands-fell lonscale-fell bowscale-fell
    great-sca-fell great-cockup souther-fell carrock-fell blencathra great-calva ullock-pike
    bakestall carl-side long-side high-pike brae-fell meal-fell latrigg binsey knott dodd skiddaw`,
  'North Western Fells': `
    rannerdale-knotts grisedale-pike whiteless-pike hopegill-head hindscarth causey-pike maiden-moor
    graystones whinlatter castle-crag scar-crags knott-rigg lords-seat broom-fell whiteside outerside
    dale-head robinson ard-crags catbells ling-fell sale-fell wandope high-spy barrow sail barf
    grasmoor crag-hill`,
  'Western Fells': `
    fleetwith-pike starling-dodd burnbank-fell great-gable green-gable grey-knotts great-borne
    middle-fell buckbarrow fellbarrow scoat-fell high-stile brandreth seatallan base-brown haystacks
    blake-fell gavel-fell mellbreak yewbarrow kirk-fell high-crag lank-rigg crag-fell red-pike
    steeple haycock red-pike-q7304725 caw-fell hen-comb low-fell pillar grike`,
};

const bookOf = new Map(Object.entries(BOOKS).flatMap(([book, ids]) => ids.trim().split(/\s+/).map((id) => [id, book])));

/** Heights that are not Wikidata's, and where each is from. */
const OTHER_HEIGHTS: Record<string, [metres: number, from: string]> = {
  'eagle-crag': [521, 'OS Terrain 50'],
  wansfell: [483, 'OS Terrain 50'],
  outerside: [568, 'Wikipedia'],
};

const items = (wainwrights.items as Item[]).map((item): Item => {
  const [heightM, heightFrom] = OTHER_HEIGHTS[item.id] ?? [];
  return {
    ...item,
    group: bookOf.get(item.id),
    ...(heightM && heightFrom && { subtitle: `${heightM} m`, facts: { ...item.facts, heightM, heightFrom } }),
  };
});

export const collection: Collection = {
  id: 'fells',
  title: 'Lake District peaks',
  kind: 'set',
  formId: 'fell-skyline',
  ranked: false,
  wording: { done: 'climbed', todo: 'to climb', noun: 'fell' },
  items,
};

export const seed: TrackerSeed = {
  done: [
    { itemId: 'helvellyn', doneAt: '2025-06-14T12:10:00.000Z', sentiment: 'loved', note: 'Up by Striding Edge. Legs like jelly, would do it again.' },
    { itemId: 'haystacks', doneAt: '2024-05-26T13:00:00.000Z', sentiment: 'loved', note: 'Little tarns everywhere. Best sandwich of the year.' },
    { itemId: 'blencathra', doneAt: '2026-09-19T11:40:00.000Z', sentiment: 'loved' },
    { itemId: 'catbells', doneAt: '2024-03-30T10:30:00.000Z', sentiment: 'loved', note: 'Half of Keswick was up there, and fair enough.' },
    { itemId: 'scafell-pike', doneAt: '2024-08-17T12:45:00.000Z', sentiment: 'liked', note: 'Saw nothing at all. Still counts.' },
    { itemId: 'great-gable', doneAt: '2025-09-06T13:20:00.000Z', sentiment: 'liked' },
    { itemId: 'skiddaw', doneAt: '2025-04-19T11:00:00.000Z', sentiment: 'liked', note: 'Blowing a hoolie at the top.' },
    { itemId: 'high-street', doneAt: '2026-05-03T14:00:00.000Z', sentiment: 'liked' },
    { itemId: 'place-fell', doneAt: '2026-05-02T12:00:00.000Z', sentiment: 'liked', note: 'Steamer back from Howtown. Very civilised.' },
    { itemId: 'loughrigg-fell', doneAt: '2024-12-28T11:15:00.000Z', sentiment: 'liked' },
    { itemId: 'latrigg', doneAt: '2025-10-25T15:30:00.000Z', sentiment: 'liked', note: 'Short one before the drive home.' },
    { itemId: 'helm-crag', doneAt: '2026-07-11T10:50:00.000Z', sentiment: 'meh', note: 'Queued in drizzle to sit on the Howitzer.' },
  ],
  queueFirst: ['bowfell', 'pillar', 'grisedale-pike', 'fleetwith-pike', 'castle-crag'],
};
