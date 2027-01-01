import { normaliseLine, type FormId, type ListKind, type Wording } from '@/core';
import { DEFAULT_FORM, suggestForm } from '@/forms/catalogue';

/**
 * What a list's name says about it: the sort of list, the words for its two
 * states, and some real examples to show it with. The form itself comes from
 * `suggestForm`; this covers everything the form catalogue does not know.
 */
export interface Topic {
  id: string;
  /** Finishes the sentence "Sounds like …". */
  about: string;
  /** Lower-case whole words that point here. */
  words: string[];
  kind: ListKind;
  ranked: boolean;
  /** The first is used; the rest are offered as alternatives. */
  wordings: [Wording, ...Wording[]];
  /** One believable item, for the preview line. */
  example: string;
  /** The sample list whose items stand in until there are real ones. */
  sampleId?: string;
  /** The style that suits it where no style claims the words in the name as its own. */
  form?: FormId;
}

const w = (done: string, todo: string, noun: string): Wording => ({ done, todo, noun });

/** In a tie the earlier wins: "TV to watch" is about TV, "Lake District peaks" about hills. */
export const TOPICS: readonly Topic[] = [
  {
    id: 'tv',
    about: 'something to watch',
    words: ['tv', 'telly', 'series', 'show', 'shows', 'sitcom', 'sitcoms', 'boxset', 'boxsets', 'anime'],
    kind: 'queue',
    ranked: true,
    wordings: [w('watched', 'to watch', 'series'), w('finished', 'to start', 'series')],
    example: 'Detectorists',
    sampleId: 'tv',
  },
  {
    id: 'films',
    about: 'films',
    words: ['film', 'films', 'movie', 'movies', 'cinema', 'documentary', 'documentaries', 'watch', 'watchlist'],
    kind: 'queue',
    ranked: true,
    wordings: [w('watched', 'to watch', 'film'), w('seen', 'to see', 'film')],
    example: 'Paddington 2',
    sampleId: 'films',
  },
  {
    id: 'books',
    about: 'books',
    words: ['book', 'books', 'read', 'reading', 'novel', 'novels', 'library', 'author', 'authors', 'comics'],
    kind: 'queue',
    ranked: true,
    wordings: [w('read', 'to read', 'book'), w('finished', 'to start', 'book')],
    example: 'Middlemarch',
    form: 'bedside-books',
    sampleId: 'books',
  },
  {
    id: 'recipes',
    about: 'cooking',
    words: [
      'recipe', 'recipes', 'meal', 'meals', 'cook', 'cooking', 'dinner', 'dinners', 'dish', 'dishes',
      'kitchen', 'bake', 'bakes', 'baking', 'cake', 'cakes', 'curries', 'supper', 'suppers', 'food',
    ],
    kind: 'queue',
    ranked: false,
    wordings: [w('cooked', 'to try', 'recipe'), w('made', 'to make', 'dish')],
    example: 'French onion soup',
    sampleId: 'recipes',
  },
  {
    id: 'restaurants',
    about: 'places to eat',
    words: ['restaurant', 'restaurants', 'eat', 'eating', 'cafe', 'cafes', 'café', 'cafés', 'brunch', 'takeaway', 'takeaways'],
    kind: 'queue',
    ranked: true,
    wordings: [w('eaten at', 'to try', 'place'), w('been', 'to go', 'place')],
    example: 'The noodle place by the station',
    sampleId: 'restaurants',
  },
  {
    id: 'travel',
    about: 'travel',
    words: [
      'country', 'countries', 'city', 'cities', 'travel', 'travels', 'trip', 'trips', 'airport', 'airports',
      'destination', 'destinations', 'holiday', 'holidays', 'abroad', 'islands', 'capitals', 'interrail',
    ],
    kind: 'set',
    ranked: true,
    wordings: [w('visited', 'to visit', 'place'), w('been', 'to go', 'trip')],
    example: 'Japan',
    sampleId: 'countries',
  },
  {
    id: 'grounds',
    about: 'grounds and teams',
    words: ['football', 'footy', 'ground', 'grounds', 'stadium', 'stadiums', 'team', 'teams', 'club', 'clubs', 'league', 'rugby', 'cricket'],
    kind: 'set',
    ranked: false,
    wordings: [w('got', 'need', 'ground'), w('visited', 'to visit', 'ground')],
    example: 'Aston Villa',
    sampleId: 'grounds',
  },
  {
    id: 'pubs',
    about: 'pubs',
    words: [
      'pub', 'pubs', 'bar', 'bars', 'beer', 'beers', 'brewery', 'breweries', 'ale', 'ales', 'taproom',
      'taprooms', 'pint', 'pints', 'cider', 'inn', 'inns',
    ],
    kind: 'set',
    ranked: true,
    wordings: [w('visited', 'to visit', 'pub'), w('drunk in', 'to drink in', 'pub')],
    example: 'The Mayflower',
    sampleId: 'pubs',
  },
  {
    id: 'walks',
    about: 'walking',
    words: [
      'walk', 'walks', 'walking', 'hike', 'hikes', 'hiking', 'trail', 'trails', 'hill', 'hills', 'munro',
      'munros', 'mountain', 'mountains', 'peak', 'peaks', 'fell', 'fells', 'wainwright', 'wainwrights', 'climb', 'climbs',
    ],
    kind: 'journey',
    ranked: false,
    wordings: [w('walked', 'to walk', 'walk'), w('climbed', 'to climb', 'hill')],
    example: 'Over the top to the next village',
    form: 'fell-skyline',
    sampleId: 'fells',
  },
  {
    id: 'swims',
    about: 'swimming',
    words: [
      'swim', 'swims', 'swum', 'swimming', 'lake', 'lakes', 'river', 'rivers', 'sea', 'beach', 'beaches',
      'water', 'waters', 'lido', 'lidos', 'loch', 'lochs', 'tarn', 'tarns',
    ],
    kind: 'record',
    ranked: false,
    wordings: [w('swum', 'to swim', 'swim'), w('dipped', 'to dip', 'spot')],
    example: 'Loch Ness',
    sampleId: 'swims',
  },
  {
    id: 'shopping',
    about: 'shopping',
    words: ['shopping', 'shop', 'groceries', 'grocery', 'supermarket', 'buy'],
    kind: 'checklist',
    ranked: false,
    wordings: [w('got', 'to get', 'item'), w('in the basket', 'to find', 'item')],
    example: 'Semi-skimmed milk',
    form: 'fridge-pad',
    sampleId: 'shopping',
  },
  {
    id: 'packing',
    about: 'packing',
    words: ['pack', 'packing', 'suitcase', 'luggage', 'kit'],
    kind: 'checklist',
    ranked: false,
    wordings: [w('packed', 'to pack', 'thing'), w('in the bag', 'to find', 'thing')],
    example: 'Phone charger',
    form: 'fridge-pad',
  },
  {
    id: 'jobs',
    about: 'jobs to be done',
    words: ['diy', 'job', 'jobs', 'house', 'home', 'chores', 'chore', 'fix', 'garden', 'gardening', 'tasks', 'todo'],
    kind: 'queue',
    ranked: true,
    wordings: [w('done', 'to do', 'job'), w('fixed', 'to fix', 'job')],
    example: 'Bleed the radiators',
    form: 'shadow-board',
    sampleId: 'diy',
  },
  {
    id: 'gifts',
    about: 'presents',
    words: ['gift', 'gifts', 'present', 'presents', 'christmas', 'birthday', 'birthdays'],
    kind: 'queue',
    ranked: false,
    wordings: [w('given', 'to give', 'present'), w('bought', 'to buy', 'present')],
    example: 'Walking socks for Dad',
    sampleId: 'gifts',
  },
  {
    id: 'albums',
    about: 'music',
    words: ['album', 'albums', 'record', 'records', 'music', 'vinyl', 'listen', 'songs'],
    kind: 'queue',
    ranked: true,
    wordings: [w('heard', 'to hear', 'album'), w('played', 'to play', 'album')],
    example: 'Blue',
  },
  {
    id: 'gigs',
    about: 'going out',
    words: ['gig', 'gigs', 'concert', 'concerts', 'festival', 'festivals', 'theatre', 'play', 'plays', 'musicals'],
    kind: 'record',
    ranked: false,
    wordings: [w('been', 'to go', 'gig'), w('seen', 'to see', 'act')],
    example: 'That tiny upstairs room, front row',
    form: 'cinema-tickets',
  },
  {
    id: 'parks',
    about: 'days out',
    words: ['park', 'parks', 'castle', 'castles', 'museum', 'museums', 'gallery', 'galleries', 'visit', 'landmarks'],
    kind: 'set',
    ranked: false,
    wordings: [w('visited', 'to visit', 'place'), w('been', 'to go', 'place')],
    example: 'Peak District',
    sampleId: 'parks',
  },
  {
    id: 'games',
    about: 'games',
    words: ['game', 'games', 'gaming', 'jigsaws', 'puzzles'],
    kind: 'queue',
    ranked: true,
    wordings: [w('finished', 'to play', 'game'), w('played', 'to play', 'game')],
    example: 'The one with the lighthouse',
  },
];

/** What a list is until its name gives something away. */
export const ANY_TOPIC: Topic = {
  id: 'any',
  about: 'a list',
  words: [],
  kind: 'queue',
  ranked: false,
  wordings: [w('done', 'to do', 'thing'), w('been', 'to go', 'place'), w('tried', 'to try', 'thing')],
  example: 'See the northern lights',
};

/** The topic whose words turn up most often in the name; earliest wins a tie. */
export function readTopic(title: string): Topic {
  const words = title.toLowerCase().match(/[a-zà-ÿ]+/g) ?? [];
  let best = ANY_TOPIC;
  let bestHits = 0;
  for (const topic of TOPICS) {
    const hits = words.filter((word) => topic.words.includes(word)).length;
    if (hits > bestHits) {
      best = topic;
      bestHits = hits;
    }
  }
  return best;
}

/**
 * The style to suggest for a name. Only the words that gave the topic away
 * count, so that a "Book club" is a list of books and not a sticker album.
 */
export function formForName(title: string): FormId {
  const topic = readTopic(title);
  if (topic === ANY_TOPIC) return suggestForm(title);
  const words = title.toLowerCase().match(/[a-zà-ÿ]+/g) ?? [];
  const suggested = suggestForm(words.filter((word) => topic.words.includes(word)).join(' '));
  return suggested === DEFAULT_FORM ? (topic.form ?? DEFAULT_FORM) : suggested;
}

/** Why a style was suggested, or null when the name gave nothing away. */
export function styleReason(title: string): string | null {
  return formForName(title) === DEFAULT_FORM ? null : `because it sounds like ${readTopic(title).about}`;
}

// --- Words ------------------------------------------------------------------

/** Longest any of a list's own words can be. They have to fit on small print. */
export const WORD_LIMIT = 20;

/** One of the list's words, tidied. Falls back when nothing is left. */
export function cleanWord(text: string, fallback: string): string {
  return [...normaliseLine(text)].slice(0, WORD_LIMIT).join('').trimEnd() || fallback;
}

export const sameWording = (a: Wording, b: Wording): boolean =>
  a.done === b.done && a.todo === b.todo && a.noun === b.noun;

const GENERIC: readonly Wording[] = [w('done', 'to do', ''), w('been', 'to go', ''), w('tried', 'to try', '')];

/** Pairs of words to offer, the topic's own first, with no repeats. */
export function wordingChoices(topic: Topic, limit = 4): Wording[] {
  const noun = topic.wordings[0].noun;
  const seen = new Set<string>();
  return [...topic.wordings, ...GENERIC.map((one) => ({ ...one, noun }))]
    .filter((one) => !seen.has(one.done) && Boolean(seen.add(one.done)))
    .slice(0, limit);
}

/** "a film", "an item" */
export const withArticle = (noun: string): string => `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`;

// --- Quick starts -------------------------------------------------------------

export interface QuickStart {
  title: string;
  topicId: string;
}

/** Labels already written out: tapping one fills in the name. */
export const QUICK_STARTS: readonly QuickStart[] = [
  { title: 'Films to watch', topicId: 'films' },
  { title: 'Books to read', topicId: 'books' },
  { title: 'Places to eat', topicId: 'restaurants' },
  { title: 'Trips to take', topicId: 'travel' },
  { title: 'Pubs to visit', topicId: 'pubs' },
  { title: 'Jobs at home', topicId: 'jobs' },
  { title: 'Shopping list', topicId: 'shopping' },
  { title: 'Presents to give', topicId: 'gifts' },
  { title: 'Dinners to cook', topicId: 'recipes' },
  { title: 'Places to swim', topicId: 'swims' },
  { title: 'Series to start', topicId: 'tv' },
  { title: 'Football grounds', topicId: 'grounds' },
  { title: 'Things to pack', topicId: 'packing' },
  { title: 'Hills to climb', topicId: 'walks' },
  { title: 'Gigs I have been to', topicId: 'gigs' },
];

export const topicById = (id: string | null): Topic | undefined => TOPICS.find((topic) => topic.id === id);

// --- What the draft amounts to ------------------------------------------------

/** What the user has chosen. Null means "whatever the name suggests". */
export interface Choices {
  title: string;
  topicId: string | null;
  kind: ListKind | null;
  ranked: boolean | null;
  wording: Wording | null;
  formId: FormId | null;
}

export interface Settled {
  title: string;
  topic: Topic;
  kind: ListKind;
  ranked: boolean;
  wording: Wording;
  formId: FormId;
  suggestedForm: FormId;
}

/** Fill every gap in the choices from the name. */
export function settle(choices: Choices): Settled {
  const topic = topicById(choices.topicId) ?? readTopic(choices.title);
  const suggestedForm = formForName(choices.title);
  return {
    title: normaliseLine(choices.title),
    topic,
    kind: choices.kind ?? topic.kind,
    ranked: choices.ranked ?? topic.ranked,
    wording: choices.wording ?? topic.wordings[0],
    formId: choices.formId ?? suggestedForm,
    suggestedForm,
  };
}
