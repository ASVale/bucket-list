/** Everything the rewards screens say that is not in the catalogue. */
import {
  AWARDS,
  BADGES,
  dateOfDay,
  isThankYou,
  weekStart,
  type Badge,
  type BadgeFamily,
  type Measure,
  type Topic,
  type TotalId,
} from '@/core/rewards';

export const FAMILIES: readonly { id: BadgeFamily; name: string; line: string }[] = [
  { id: 'doing', name: 'Getting on with it', line: 'For ticking things off, whatever they are.' },
  { id: 'finishing', name: 'Seeing it through', line: 'For finishing lists, and whole sections of them.' },
  { id: 'variety', name: 'A bit of everything', line: 'For spreading yourself nicely thin.' },
  { id: 'opinions', name: 'Having a view', line: 'For saying how it was, and writing it down.' },
  { id: 'chance', name: 'Leaving it to luck', line: 'For letting the randomiser decide.' },
  { id: 'dates', name: 'By the date', line: 'For setting one, and meeting it.' },
  { id: 'people', name: 'With other people', line: 'For friends, groups and borrowed lists.' },
  { id: 'calendar', name: 'Round the calendar', line: 'For weeks, months and odd hours.' },
  { id: 'subjects', name: 'Particular subjects', line: 'For films, pubs, hills and the rest.' },
];

export const TOPIC_NAMES: Record<Topic, string> = {
  film: 'Films', series: 'Series', book: 'Books', album: 'Albums', recipe: 'Recipes', restaurant: 'Restaurants',
  country: 'Countries', ground: 'Grounds', pub: 'Pubs', swim: 'Swims', walk: 'Walks', diy: 'DIY', gift: 'Presents',
};

const TOPIC_UNITS: Record<Topic, string> = {
  film: 'films', series: 'series', book: 'books', album: 'albums', recipe: 'recipes', restaurant: 'restaurants',
  country: 'countries', ground: 'grounds', pub: 'pubs', swim: 'waters', walk: 'walks', diy: 'jobs', gift: 'presents',
};

const TOTAL_UNITS: Partial<Record<TotalId, string>> = {
  'busy-days': 'days', 'three-list-days': 'days', 'lists-started': 'lists', 'lists-halfway': 'lists', 'lists-finished': 'lists',
  'lists-of-20-finished': 'lists', 'sets-of-50-finished': 'sets', 'sets-of-150-finished': 'sets', topics: 'subjects',
  'topics-of-25': 'subjects', kinds: 'kinds', ratings: 'ratings', 'even-ratings': 'of each', notes: 'notes', streak: 'weeks',
  'months-in-a-year': 'months this year', 'full-years': 'years', years: 'years', 'lists-created': 'lists', 'lists-saved': 'lists',
  picks: 'picks', 'picks-kept': 'picks', 'checklist-runs': 'times', 'perfect-weeks': 'weeks', friends: 'friends',
  'group-lists': 'lists', comments: 'comments',
};

export function topicOfMeasure(measure: Measure): Topic | undefined {
  if ('count' in measure) return measure.count.topic;
  if ('spread' in measure) return measure.spread.topic;
  if ('sections' in measure) return measure.sections.topic;
  return undefined;
}

/** What is being counted: "grounds". */
export function unitOf(measure: Measure): string {
  if ('total' in measure) return TOTAL_UNITS[measure.total] ?? 'things';
  if ('sections' in measure) return measure.sections.topic === 'ground' ? 'divisions' : 'sections';
  if ('spread' in measure) return measure.across === 'group' ? 'areas' : 'kinds';
  return measure.count.topic ? TOPIC_UNITS[measure.count.topic] : 'things';
}

/**
 * "7 of 10 grounds". A goal of one is either done or not, so it says so,
 * and how many people took your lists is not counted out loud.
 */
export function progressText(measure: Measure, value: number, goal: number): string {
  if (goal === 1 || isThankYou(measure)) return value >= goal ? 'Done' : 'Not yet';
  return `${Math.min(value, goal).toLocaleString('en-GB')} of ${goal.toLocaleString('en-GB')} ${unitOf(measure)}`;
}

/** The subjects that have badges of their own, in catalogue order. */
export const BADGE_TOPICS: readonly Topic[] = [
  ...new Set(BADGES.flatMap(({ measure }) => topicOfMeasure(measure) ?? [])),
];

export const isOfTopic = ({ measure }: Pick<Badge, 'measure'>, topic: Topic) => topicOfMeasure(measure) === topic;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (month: number) => MONTHS[month - 1] ?? '';

/** "14 March 2024", in the device's own time. */
export function longDate(ms: number): string {
  const date = new Date(ms);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "14 Mar", or "14 Mar 2024" when it was another year. */
export function shortDate(ms: number, now = new Date()): string {
  const date = new Date(ms);
  const day = `${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)}`;
  return date.getFullYear() === now.getFullYear() ? day : `${day} ${date.getFullYear()}`;
}

/** The Monday of a week index: "15 December". */
export function mondayOf(week: number): string {
  const { day, month } = dateOfDay(weekStart(week));
  return `${day} ${MONTHS[month - 1]}`;
}

/** Where a trophy's own page is. A surprise never gives its name away, not even in the address. */
export const trophyPath = (id: string) => `/me/trophies/${id}`;
export const levelKey = (level: number) => `level-${level}`;
export const SURPRISE = 'surprise';
export const awardIds = new Set(AWARDS.map(({ id }) => id));

export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

const SMALL = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
export const inWords = (n: number) => SMALL[n] ?? n.toLocaleString('en-GB');

/** The weekly rhythm in one line. Never says that anything was missed. */
export function rhythmLine(streak: { current: number; thisWeek: boolean; longest: number }): string {
  const { current, thisWeek, longest } = streak;
  if (current === 0) return longest > 0 ? 'Next time you tick something, a new run begins.' : 'Tick something off and this week gets its mark.';
  const run = current === 1 ? 'One week with something in it' : `${inWords(current)} weeks running`;
  return thisWeek ? `${run}, this one included.` : `${run}. This week is still open.`;
}
