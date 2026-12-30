/**
 * The people who live in the demo. Every one is invented: any likeness to a
 * real person is accidental. They exist so that friends, feeds, comparisons
 * and comments have something in them before there is a real service.
 */
import type { CollectionId, ListVisibility, ProfileVisibility } from '@/core';
import { sampleCollections } from '@/data/sample';

export interface DemoPerson {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  titleId: string | null;
  /** A badge earned lately, for the feed. Also in `badges`. */
  badgeId?: string;
  level: number;
  /** Badges and the tier reached, in keeping with their lists. Never hidden ones. */
  badges: Record<string, number>;
  bio: string;
  interests: string[];
  profileVisibility: ProfileVisibility;
  shareActivity: boolean;
  /** Progress on the starter lists: how much is done, and who can see it. */
  lists: Partial<Record<CollectionId, { done: number; visibility: ListVisibility }>>;
  /** What they do with a friend request or a group invitation. */
  answers: 'soon' | 'later' | 'never';
}

type Row = Omit<DemoPerson, 'id' | 'profileVisibility' | 'shareActivity' | 'answers'> &
  Partial<Pick<DemoPerson, 'profileVisibility' | 'shareActivity' | 'answers'>>;

const friends = 'friends' as const;
const everyone = 'public' as const;

/** So many things on a very long list, as a share of it. */
const share = (listId: CollectionId, count: number) => count / (sampleCollections.find(({ id }) => id === listId)?.items.length ?? count);
/** There are more seas in the world than anybody could swim in. */
const swum = (waters: number) => share('swims', waters);
const climbed = (fells: number) => share('fells', fells);

/** The fells people climb first, and go back to. */
const WELL_TRODDEN: ReadonlySet<string> = new Set([
  'catbells', 'helvellyn', 'scafell-pike', 'haystacks', 'blencathra', 'skiddaw', 'great-gable', 'latrigg', 'loughrigg-fell',
  'helm-crag', 'old-man-of-coniston', 'wansfell', 'hallin-fell', 'castle-crag', 'high-street', 'place-fell', 'fairfield',
  'harrison-stickle', 'pavey-ark', 'pike-of-stickle', 'bowfell', 'crinkle-crags', 'gowbarrow-fell', 'walla-crag', 'silver-how',
  'grisedale-pike', 'dale-head', 'robinson', 'high-stile', 'red-pike', 'pillar', 'black-fell', 'holme-fell', 'wetherlam',
  'dove-crag', 'hart-crag', 'great-rigg', 'heron-pike', 'nab-scar', 'barrow', 'sale-fell', 'binsey', 'dodd', 'lingmoor-fell',
  'causey-pike', 'rannerdale-knotts',
]);

/**
 * On a list nobody could finish, where people who live here have been. Nobody
 * in the demo has swum the Ross Sea, or is on their last few Wainwrights.
 */
export const BEEN_TO: Partial<Record<CollectionId, ReadonlySet<string>>> = {
  fells: WELL_TRODDEN,
  wainwrights: WELL_TRODDEN,
  swims: new Set([
    'hampstead-ponds', 'windermere', 'river-dart', 'the-serpentine', 'lake-bled', 'tooting-bec-lido', 'jubilee-pool',
    'grantchester-meadows', 'port-meadow', 'llyn-padarn', 'north-sea', 'irish-sea', 'english-channel', 'bristol-channel',
    'sea-of-the-hebrides', 'loch-ness', 'loch-lomond', 'loch-awe', 'loch-rannoch', 'lough-derg', 'lough-leane',
    'bay-of-biscay', 'mediterranean-sea', 'balearic-sea', 'ligurian-sea', 'tyrrhenian-sea', 'adriatic-sea', 'ionian-sea',
    'aegean-sea', 'sea-of-crete', 'alboran-sea', 'baltic-sea', 'kattegat', 'oresund', 'gulf-of-lion', 'dead-sea',
    'lake-annecy', 'lake-geneva', 'lake-garda', 'lake-como', 'lake-maggiore', 'lake-zurich', 'lake-constance', 'lake-ohrid',
    'lake-balaton',
  ]),
};

const rows: Row[] = [
  {
    username: 'rachel_m', displayName: 'Rachel Marlowe', avatarId: 'fox-in-wellies', titleId: 'front-row-regular',
    badgeId: 'stub-collector',
    level: 8, badges: { 'stub-collector': 2, 'every-kind-of-wet': 1, 'the-critic': 2, 'round-the-houses': 1 },
    bio: 'Aisle seat, salted popcorn, no talking until the credits finish.',
    interests: ['films', 'pubs', 'travel', 'books'],
    lists: { countries: { done: 0.12, visibility: friends }, pubs: { done: 0.45, visibility: friends }, swims: { done: swum(6), visibility: friends } },
  },
  {
    username: 'tomasz_goes', displayName: 'Tomasz Wren', avatarId: 'heron-with-binoculars', titleId: 'groundhopper',
    badgeId: 'groundhopper',
    level: 11, badges: { groundhopper: 2, 'the-critic': 2, 'tough-crowd': 1, 'round-the-houses': 1 },
    bio: 'Forty-odd grounds down. The pies are half the point.',
    interests: ['football', 'pubs', 'travel', 'cities'],
    lists: { grounds: { done: 0.48, visibility: everyone }, pubs: { done: 0.3, visibility: friends }, countries: { done: 0.09, visibility: friends } },
  },
  {
    username: 'priya_outdoors', displayName: 'Priya Senn', avatarId: 'otter-in-bobble-hat', titleId: 'cold-water-person',
    badgeId: 'goosebumps',
    level: 9, badges: { goosebumps: 2, 'every-kind-of-wet': 1, 'all-sorts': 1, 'low-and-slow': 1 },
    bio: 'In the water by seven, in the cafe by eight.',
    interests: ['swimming', 'walking', 'nature', 'cooking'],
    lists: { swims: { done: swum(19), visibility: everyone }, recipes: { done: 0.5, visibility: friends }, pubs: { done: 0.2, visibility: friends }, fells: { done: climbed(9), visibility: friends } },
    profileVisibility: everyone,
  },
  {
    username: 'ola_bakes', displayName: 'Ola Finch', avatarId: 'pigeon-with-map', titleId: 'licker-of-spoons',
    badgeId: 'apron-strings',
    level: 7, badges: { 'apron-strings': 2, 'glass-of-milk': 1, 'low-and-slow': 1, 'dear-diary': 1 },
    bio: 'If it can go in a crumble it will.',
    interests: ['cooking', 'gardening', 'books', 'crafts'],
    lists: { recipes: { done: 0.85, visibility: friends }, countries: { done: 0.06, visibility: friends } },
  },
  {
    username: 'dexter_lines', displayName: 'Dexter Holloway', avatarId: 'badger-with-pencil', titleId: 'window-seat',
    badgeId: 'passport-control',
    level: 12, badges: { 'passport-control': 3, 'every-corner': 2, 'balanced-palate': 1, 'the-critic': 2 },
    bio: 'Slow trains, long lists.',
    interests: ['travel', 'cities', 'history', 'art'],
    lists: { countries: { done: 0.27, visibility: everyone }, films: { done: 0.4, visibility: friends } },
    profileVisibility: everyone,
  },
  {
    username: 'mina_k', displayName: 'Mina Kestrel', avatarId: 'owl-with-popcorn', titleId: 'front-row-regular',
    badgeId: 'stub-collector',
    level: 9, badges: { 'stub-collector': 3, 'numb-behind': 1, 'the-critic': 2, 'before-your-time': 1 },
    bio: 'Two films on a Sunday is a perfectly good plan.',
    interests: ['films', 'tv', 'theatre', 'music'],
    lists: { films: { done: 0.7, visibility: friends }, recipes: { done: 0.2, visibility: friends } },
  },
  {
    username: 'joss_and_dog', displayName: 'Joss Attley', avatarId: 'cat-on-barstool', titleId: null,
    badgeId: 'the-regular',
    level: 7, badges: { 'the-regular': 2, 'round-the-houses': 1, 'muddy-boots': 2, 'creature-of-habit': 1 },
    bio: 'The dog chooses the pub.',
    interests: ['pubs', 'walking', 'nature'],
    lists: { pubs: { done: 0.75, visibility: everyone }, swims: { done: swum(4), visibility: friends }, fells: { done: climbed(5), visibility: friends } },
    profileVisibility: everyone,
  },
  {
    username: 'nell_reads', displayName: 'Nell Ashdown', avatarId: 'bookworm-in-spectacles', titleId: 'reader-in-the-bath',
    level: 10, badges: { 'spine-cracker': 3, 'every-corner': 2, doorstop: 1, 'dear-diary': 2 },
    bio: 'One more chapter.',
    interests: ['books', 'theatre', 'history', 'gardening'],
    lists: { countries: { done: 0.08, visibility: friends }, films: { done: 0.33, visibility: friends } },
    answers: 'later',
  },
  {
    username: 'kofi_92', displayName: 'Kofi Brandreth', avatarId: 'magpie-with-album', titleId: 'groundhopper',
    badgeId: 'groundhopper',
    level: 11, badges: { groundhopper: 3, 'something-for-every-page': 1, 'the-critic': 2, 'two-birds': 1 },
    bio: 'Away days and cold tea.',
    interests: ['football', 'sport', 'cities'],
    lists: { grounds: { done: 0.7, visibility: friends }, pubs: { done: 0.15, visibility: friends } },
  },
  {
    username: 'imogen_paints', displayName: 'Imogen Vale', avatarId: 'moth-by-lamplight', titleId: null,
    level: 6, badges: { 'every-corner': 2, 'passport-control': 2, 'balanced-palate': 1, 'blank-page-cure': 1 },
    bio: 'Museums for the gift shop, honestly.',
    interests: ['art', 'crafts', 'diy', 'cities'],
    lists: { countries: { done: 0.14, visibility: friends }, films: { done: 0.23, visibility: friends } },
  },
  {
    username: 'sanj_cycles', displayName: 'Sanj Pellow', avatarId: 'hare-on-bicycle', titleId: 'keen-beginner',
    level: 5, badges: { 'round-the-houses': 1, 'apron-strings': 1, 'the-regular': 1, 'plus-one': 1 },
    bio: 'Any hill, any weather, any cake.',
    interests: ['cycling', 'walking', 'cooking', 'pubs'],
    lists: { pubs: { done: 0.4, visibility: friends }, recipes: { done: 0.35, visibility: friends }, fells: { done: climbed(7), visibility: friends } },
    profileVisibility: everyone, answers: 'later',
  },
  {
    username: 'bea_and_beans', displayName: 'Bea Larkspur', avatarId: 'snail-with-suitcase', titleId: 'diarist',
    level: 6, badges: { 'dear-diary': 2, 'low-and-slow': 1, 'shared-plate': 1, 'apron-strings': 1 },
    bio: 'Allotment 14b. Too many courgettes, please help.',
    interests: ['gardening', 'cooking', 'nature'],
    lists: { recipes: { done: 0.6, visibility: friends } },
  },
  {
    username: 'callum_gigs', displayName: 'Callum Reyes-Hart', avatarId: 'raven-with-quill', titleId: 'front-row-regular',
    level: 8, badges: { 'side-b': 2, 'the-regular': 2, 'round-the-houses': 1, 'stub-collector': 1 },
    bio: 'Down the front on the left.',
    interests: ['gigs', 'music', 'pubs', 'films'],
    lists: { pubs: { done: 0.55, visibility: friends }, films: { done: 0.5, visibility: friends } },
  },
  {
    username: 'yuki_wanders', displayName: 'Yuki Tarrant', avatarId: 'albatross-with-boarding-pass', titleId: 'window-seat',
    badgeId: 'passport-control',
    level: 13, badges: { 'passport-control': 3, 'something-for-every-page': 1, 'every-corner': 2, 'the-critic': 2 },
    bio: 'Passport, notebook, one good jumper.',
    interests: ['travel', 'restaurants', 'art', 'cities'],
    lists: { countries: { done: 0.38, visibility: everyone }, swims: { done: swum(9), visibility: friends } },
    profileVisibility: everyone,
  },
  {
    username: 'fergus_fix', displayName: 'Fergus Lowe', avatarId: 'beaver-with-spirit-level', titleId: 'owner-of-a-spirit-level',
    level: 6, badges: { 'measure-twice': 2, 'own-handwriting': 1, groundhopper: 1, 'apron-strings': 1 },
    bio: 'The shelf is level. The house is not.',
    interests: ['diy', 'crafts', 'gardening', 'football'],
    lists: { grounds: { done: 0.2, visibility: friends }, recipes: { done: 0.25, visibility: friends } },
    answers: 'later',
  },
  {
    username: 'amara_coasts', displayName: 'Amara Quill', avatarId: 'mouse-with-dice', titleId: 'plaything-of-fate',
    level: 5, badges: { 'let-fate-decide': 2, 'every-corner': 2, 'passport-control': 1, 'easily-pleased': 1 },
    bio: 'Back row, hands up.',
    interests: ['theme-parks', 'travel', 'games'],
    lists: { countries: { done: 0.11, visibility: friends } },
  },
  {
    username: 'theo_plays', displayName: 'Theo Marchbank', avatarId: 'tortoise-with-bookcase', titleId: null,
    level: 4, badges: { 'numb-behind': 1, 'stub-collector': 1, 'before-your-time': 1, 'halfway-house': 1 },
    bio: '',
    interests: ['games', 'tv', 'films'],
    lists: { films: { done: 0.6, visibility: friends } },
    shareActivity: false,
  },
  {
    username: 'lottie_walks', displayName: 'Lottie Greaves', avatarId: 'goat-with-walking-pole', titleId: 'keen-beginner',
    badgeId: 'muddy-boots',
    level: 8, badges: { 'muddy-boots': 2, 'thin-air': 1, 'every-kind-of-wet': 1, 'never-quite-dry': 1 },
    bio: 'Flask in the bag, map in the car.',
    interests: ['walking', 'nature', 'history', 'pubs'],
    lists: { swims: { done: swum(11), visibility: friends }, pubs: { done: 0.33, visibility: friends }, fells: { done: climbed(23), visibility: friends } },
  },
  {
    username: 'marcus_eats', displayName: 'Marcus Penhale', avatarId: 'bear-in-apron', titleId: 'licker-of-spoons',
    badgeId: 'apron-strings',
    level: 9, badges: { 'apron-strings': 2, 'the-usual-table': 2, 'the-regular': 2, 'low-and-slow': 1 },
    bio: 'Books a table before booking the train.',
    interests: ['restaurants', 'cooking', 'pubs', 'cities'],
    lists: { recipes: { done: 0.4, visibility: friends }, pubs: { done: 0.6, visibility: friends } },
  },
  {
    username: 'esme_h', displayName: 'Esme Hartnoll', avatarId: 'mole-with-torch', titleId: null,
    level: 3, badges: { 'numb-behind': 1, 'wet-ink': 1, 'before-your-time': 1 },
    bio: 'Mostly here for the lists.',
    interests: ['books', 'crafts'],
    lists: { films: { done: 0.17, visibility: 'private' } },
    profileVisibility: 'private', shareActivity: false, answers: 'never',
  },
  {
    username: 'ravi_tunes', displayName: 'Ravi Copeland', avatarId: 'octopus-with-pencils', titleId: null,
    level: 5, badges: { 'side-b': 2, 'well-stamped': 1, 'passport-control': 1, 'spine-cracker': 1 },
    bio: 'Side two is always better.',
    interests: ['music', 'gigs', 'books'],
    lists: { countries: { done: 0.1, visibility: friends } },
    answers: 'later',
  },
  {
    username: 'gwen_tides', displayName: 'Gwen Tolliver', avatarId: 'seal-in-swimming-cap', titleId: 'cold-water-person',
    badgeId: 'never-quite-dry',
    level: 12, badges: { 'never-quite-dry': 2, 'every-kind-of-wet': 1, goosebumps: 2, 'passport-control': 2 },
    bio: 'It is lovely once you are in.',
    interests: ['swimming', 'nature', 'travel'],
    lists: { swims: { done: swum(24), visibility: everyone }, countries: { done: 0.17, visibility: friends } },
    profileVisibility: everyone,
  },
  {
    username: 'hal_on_foot', displayName: 'Hal Winterbourne', avatarId: 'toad-with-umbrella', titleId: null,
    level: 2, badges: { 'wet-ink': 1, 'muddy-boots': 1 },
    bio: '',
    interests: ['walking', 'history'],
    lists: { pubs: { done: 0.1, visibility: 'private' }, fells: { done: climbed(3), visibility: 'private' } },
    profileVisibility: 'private', shareActivity: false, answers: 'never',
  },
  {
    username: 'zadie_stage', displayName: 'Zadie Orme', avatarId: 'hedgehog-with-rucksack', titleId: null,
    level: 6, badges: { 'the-critic': 1, 'stub-collector': 1, 'round-the-houses': 1, 'halfway-house': 1 },
    bio: 'Cheap seats, good shoes.',
    interests: ['theatre', 'films', 'restaurants', 'tv'],
    lists: { films: { done: 0.57, visibility: friends }, pubs: { done: 0.25, visibility: friends } },
  },
];

export const PEOPLE: readonly DemoPerson[] = rows.map((row) => ({
  id: `demo-${row.username.replace(/_/g, '-')}`,
  profileVisibility: 'friends',
  shareActivity: true,
  answers: 'soon',
  ...row,
}));

const byId = new Map(PEOPLE.map((person) => [person.id, person]));

export function demoPerson(id: string): DemoPerson | undefined {
  return byId.get(id);
}

export const RACHEL = 'demo-rachel-m';
export const TOMASZ = 'demo-tomasz-goes';
export const PRIYA = 'demo-priya-outdoors';
export const MINA = 'demo-mina-k';
export const OLA = 'demo-ola-bakes';
export const JOSS = 'demo-joss-and-dog';
export const DEXTER = 'demo-dexter-lines';

/** Who is already a friend when someone signs up, so nothing starts empty. */
export const FIRST_FRIENDS = [RACHEL, TOMASZ, PRIYA] as const;

/** Friendships among the demo people, by username. */
const pairs: [string, string][] = [
  ['rachel_m', 'mina_k'], ['rachel_m', 'dexter_lines'], ['rachel_m', 'callum_gigs'],
  ['rachel_m', 'nell_reads'], ['rachel_m', 'zadie_stage'], ['rachel_m', 'priya_outdoors'],
  ['tomasz_goes', 'kofi_92'], ['tomasz_goes', 'joss_and_dog'], ['tomasz_goes', 'fergus_fix'],
  ['tomasz_goes', 'marcus_eats'], ['tomasz_goes', 'sanj_cycles'],
  ['priya_outdoors', 'gwen_tides'], ['priya_outdoors', 'lottie_walks'],
  ['priya_outdoors', 'ola_bakes'], ['priya_outdoors', 'joss_and_dog'],
  ['mina_k', 'callum_gigs'], ['mina_k', 'zadie_stage'], ['mina_k', 'theo_plays'],
  ['ola_bakes', 'bea_and_beans'], ['ola_bakes', 'marcus_eats'], ['ola_bakes', 'imogen_paints'],
  ['dexter_lines', 'yuki_wanders'], ['dexter_lines', 'imogen_paints'],
  ['yuki_wanders', 'amara_coasts'], ['lottie_walks', 'hal_on_foot'], ['lottie_walks', 'gwen_tides'],
  ['nell_reads', 'esme_h'], ['callum_gigs', 'ravi_tunes'], ['kofi_92', 'fergus_fix'],
  ['sanj_cycles', 'lottie_walks'],
];

const friendIds = new Map<string, string[]>(PEOPLE.map((person) => [person.id, []]));
const idOf = (username: string) => `demo-${username.replace(/_/g, '-')}`;
for (const [a, b] of pairs) {
  friendIds.get(idOf(a))!.push(idOf(b));
  friendIds.get(idOf(b))!.push(idOf(a));
}

/** A demo person's friends among the other demo people. */
export function demoFriendsOf(id: string): readonly string[] {
  return friendIds.get(id) ?? [];
}
