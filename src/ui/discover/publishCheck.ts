/**
 * Looks over everything a published list shows to other people before it is
 * sent, so that what is wrong can be said field by field. The backend applies
 * the same rules but can only say "something on the list".
 */
import {
  CAPS,
  LIMITS,
  changesDirection,
  checkText,
  hasLink,
  overfullItem,
  overfullList,
  validateDescription,
  validateListTitle,
  type Item,
  type TextFilterRules,
  type Wording,
} from '@/core';

import { fieldProblem } from './words';

/** The most the backend sends out of each; it cuts the rest off without a word. */
const MOST = { subtitle: 160, group: 80, tag: 40, fact: 120, factName: 40, word: 40 } as const;
export const MAX_TOPICS = 3;

export interface PublishDraft {
  title: string;
  description: string;
  interests: readonly string[];
  wording: Wording;
  items: readonly Item[];
}

export interface PublishProblems {
  title?: string;
  description?: string;
  interests?: string;
  wording?: string;
  /** One line each, naming the item. */
  items: string[];
}

export function checkBeforePublishing(draft: PublishDraft, rules?: TextFilterRules): PublishProblems | null {
  const problems: PublishProblems = { items: [] };
  const title = validateListTitle(draft.title, rules);
  if (changesDirection(draft.title)) problems.title = fieldProblem('The name', 'bad-characters');
  else if (!title.ok) problems.title = fieldProblem('The name', title.reason, LIMITS.listTitle);
  const description = validateDescription(draft.description, rules);
  if (changesDirection(draft.description)) {
    problems.description = fieldProblem('The description', 'bad-characters');
  } else if (!description.ok) {
    problems.description = fieldProblem('The description', description.reason, LIMITS.communityDescription);
  } else if (!description.value) {
    problems.description = 'Say a word or two about it, so people know what they are taking.';
  }
  if (draft.interests.length === 0) problems.interests = 'Choose at least one topic, so it goes in the right drawer.';
  else if (draft.interests.length > MAX_TOPICS) problems.interests = 'Three topics is the most.';

  for (const word of Object.values(draft.wording)) {
    const what = word.trim() ? `The list’s word “${short(word)}”` : 'One of the list’s own words';
    const problem = word.trim() ? smallPrint(what, word, MOST.word, rules) : fieldProblem(what, 'empty');
    if (problem) problems.wording ??= problem;
  }

  if (draft.items.length === 0) problems.items.push('There is nothing on the list yet. Add something first.');
  const list = { collection: { items: [...draft.items] }, tracker: { customItems: [], entries: {} } };
  const long = overfullItem(list);
  const over = overfullList(list);
  if (long) problems.items.push(`There is too much written about “${short(long.title)}”. Shorten it first.`);
  if (over === 'items') problems.items.push(`${CAPS.items_on_a_list.toLocaleString('en-GB')} things is the most a public list can hold.`);
  if (over === 'text') problems.items.push('There is too much written on the list. Shorten a few recipes first.');
  for (const item of draft.items) {
    const problem = itemProblem(item, rules);
    if (problem) problems.items.push(problem);
  }
  const clean = Object.keys(problems).length === 1 && problems.items.length === 0;
  return clean ? null : problems;
}

/** The first thing wrong with one item, naming the item and the part of it. */
function itemProblem(item: Item, rules?: TextFilterRules): string | null {
  const name = `“${short(item.title)}”`;
  if (!item.title.trim()) return 'One of the things on the list has no name.';
  if (changesDirection(item.title)) return fieldProblem(name, 'bad-characters');
  if (lengthOf(item.title) > LIMITS.itemTitle) return fieldProblem(name, 'too-long', LIMITS.itemTitle);
  const verdict = checkText(item.title, rules);
  if (!verdict.ok) return fieldProblem(name, verdict.rule);

  const parts: [what: string, text: string, most: number][] = [
    ['second line', item.subtitle ?? '', MOST.subtitle],
    ['section', item.group ?? '', MOST.group],
    ...(item.tags ?? []).map((tag): [string, string, number] => [`tag “${short(tag)}”`, tag, MOST.tag]),
    ...Object.entries(item.facts ?? {}).flatMap(([label, fact]): [string, string, number][] => [
      [`fact “${short(label)}”`, label, MOST.factName],
      [`fact “${short(label)}”`, typeof fact === 'string' ? fact : '', MOST.fact],
    ]),
  ];
  for (const [what, text, most] of parts) {
    const problem = smallPrint(`The ${what} on ${name}`, text, most, rules);
    if (problem) return problem;
  }
  return null;
}

/** Nobody expects to follow a link from these, so none are allowed. */
function smallPrint(what: string, text: string, most: number, rules?: TextFilterRules): string | null {
  if (changesDirection(text)) return fieldProblem(what, 'bad-characters');
  if (hasLink(text)) return fieldProblem(what, 'too-many-links', 0);
  if (lengthOf(text) > most) return fieldProblem(what, 'too-long', most);
  const verdict = checkText(text, rules);
  return verdict.ok ? null : fieldProblem(what, verdict.rule);
}

const lengthOf = (text: string) => Array.from(text).length;
const short = (text: string) => (text.length > 32 ? `${text.slice(0, 31).trimEnd()}…` : text);
