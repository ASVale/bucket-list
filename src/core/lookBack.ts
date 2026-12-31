import { topicOf } from './rewards/topics';
import type { Collection, Tracker } from './types';

/**
 * Is this a list to look back on? What is done on one that is goes on the
 * calendar and into Wrapped; the rest is only something to get through. The
 * calendar, what earns it, and Wrapped all ask here and nowhere else.
 *
 * Shopping and packing never are: they start again, and nothing of the last
 * time is kept. Otherwise the person's own choice settles it (the switch in the
 * list's settings), and until they make one it is guessed from its name.
 */
export function looksBack(collection: Collection, tracker?: Pick<Tracker, 'lookBack'>): boolean {
  if (!mayLookBack(collection)) return false;
  return typeof tracker?.lookBack === 'boolean' ? tracker.lookBack : !soundsLikeToDo(collection);
}

/** Whether there is anything to choose: a list that starts again keeps nothing to look back on. */
export const mayLookBack = ({ kind }: Pick<Collection, 'kind'>): boolean => kind !== 'checklist';

/** What its owner calls one thing on a list of jobs, or of presents to find. */
const NOUNS = ['job', 'jobs', 'task', 'tasks', 'chore', 'chores', 'errand', 'errands', 'repair', 'repairs', 'todo', 'gift', 'gifts', 'present', 'presents'];

/** Names that can be of nothing else, whatever else is in them: "Food shopping" is not about food. */
const ONLY = /\bshopping( lists?)?$|\b(weekly|food|big) shop$|^packing\b/;
/** Names that say so by themselves, unless they are about something else as well. */
const SAYS_SO: readonly RegExp[] = [
  /\b(diy|jobs|tasks|chores?|errands?|todos?|housework|repairs|groceries|gifts|presents|packing)\b/,
  /\bto[- ]do( list)?$|\bto[- ]do list\b/,
  /\b(gift|present) (ideas?|lists?|for)\b/,
  /\bshopping for\b/,
  /\bhome improvements?\b/,
];
/** "Things to do" before turning forty is as good a list as there is. */
const NOT_SO = /\bbucket\b|\bthings to do\b/;

/**
 * Words a new list is given "job" or "present" for that are in plenty of other
 * names: House of the Dragon, Christmas markets, The Italian Job. Kept in step
 * with `src/ui/newlist/topics.ts` by its tests.
 */
export const SAYS_LITTLE = ['house', 'home', 'garden', 'gardening', 'fix', 'job', 'christmas', 'birthday', 'birthdays', 'gift', 'present'];
const PASSING = ['the', 'a', 'my', 'our', 'and', 'for', 'in', 'to', 'at', 'of', 'list', 'stuff', 'things', 'bits', 'new', 'old', 'xmas'];

const words = (text: string) => text.toLowerCase().match(/[a-z0-9\u00df-\u024f]+/g) ?? [];

/**
 * A guess, and in any doubt no: a job on the calendar is a smaller thing than a
 * day out that is missing from it. The style a list is shown in is not asked,
 * so that changing it never moves anything.
 */
function soundsLikeToDo({ title, wording }: Collection): boolean {
  const about = (noun: string) => topicOf({ title, wording: { ...wording, noun }, formId: 'plain' });
  const name = title.toLowerCase().trim();
  if (ONLY.test(name)) return true;
  // Anything it is plainly about, by its owner's word for one or by its name.
  if ([about(wording.noun), about('')].some((topic) => topic && topic !== 'diy' && topic !== 'gift')) return false;
  if (NOT_SO.test(name)) return false;
  if (SAYS_SO.some((so) => so.test(name))) return true;
  if (!words(wording.noun).some((word) => NOUNS.includes(word))) return false;
  // The word for one was likely suggested from the name. If it rests on "house"
  // or "Christmas", there must be nothing else in the name to say otherwise.
  const said = words(title);
  return !said.some((word) => SAYS_LITTLE.includes(word)) || said.every((word) => SAYS_LITTLE.includes(word) || PASSING.includes(word) || /^\d+$/.test(word));
}
