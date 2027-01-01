/** What may be on a list that everybody can see: a published copy, or one made public where it is. */
import {
  changesDirection,
  checkText,
  cleanLine,
  hasLink,
  LIMITS,
  overfullItem,
  overfullList,
  publicDetails,
  RECIPE_LIMITS,
  validateListTitle,
  type Collection,
  type FormId,
  type Item,
  type ListKind,
  type OneList,
  type TextFilterRules,
  type Wording,
} from '@/core';

import type { Field } from '../types';
import { invalid, need } from './refusal';

/** The types make sure that none is missing. */
const FORMS: Record<FormId, true> = {
  'cinema-tickets': true, 'chalkboard-menu': true, 'departure-board': true, 'sticker-album': true, 'beer-mats': true,
  'water-vials': true, 'fridge-pad': true, 'date-due-slip': true, 'shadow-board': true, plain: true,
  'tape-shelf': true, 'end-credits': true, 'the-hob': true, 'world-map': true, 'scarf-rail': true, 'fell-skyline': true,
  'water-map': true, 'bedside-books': true, 'table-map': true, 'contour-map': true, 'parcel-pile': true,
};
const KINDS: Record<ListKind, true> = { set: true, queue: true, record: true, journey: true, checklist: true };
export const isForm = (id: string): id is FormId => Object.hasOwn(FORMS, id);
export const isKind = (kind: string): kind is ListKind => Object.hasOwn(KINDS, kind);

/** Refuse a list that the shared database would not take: see `CAPS`. */
export function checkSize(list: OneList): void {
  if (overfullItem(list) || overfullList(list)) throw invalid('items', 'too-long');
}

/** Before a list is made public where it stands: the same rules as for a published copy. */
export function checkPublic({ title, wording }: Collection, items: readonly Item[], rules: TextFilterRules): void {
  if (changesDirection(title)) throw invalid('title', 'bad-characters');
  need('title', validateListTitle(title, rules));
  publicWording(wording, rules);
  for (const item of items) publicItem(item, rules);
}

/** The most that goes out in each part of an item, as in the database. */
const SMALL_PRINT = {
  subtitle: 160, group: 80, tag: 40, tags: 20, fact: 120, factName: 40, facts: 20, word: 40,
} as const;

/** Text nobody expects to follow a link from: cleaned and cut, and refused if it has one. */
function smallPrint(field: Field, text: string, max: number, rules: TextFilterRules): string {
  if (changesDirection(text)) throw invalid(field, 'bad-characters');
  const line = cleanLine(text, max);
  if (hasLink(line)) throw invalid(field, 'too-many-links');
  const verdict = checkText(line, rules);
  if (!verdict.ok) throw invalid(field, verdict.rule);
  return line;
}

export function publicWording(wording: Wording, rules: TextFilterRules): Wording {
  const word = (text: string) => {
    const line = smallPrint('wording', text, SMALL_PRINT.word, rules);
    if (!line) throw invalid('wording', 'empty');
    return line;
  };
  return { done: word(wording.done), todo: word(wording.todo), noun: word(wording.noun) };
}

/** Field by field, so that nothing added to `Item` later is published by accident. */
export function publicItem(item: Item, rules: TextFilterRules): Item {
  const small = (text: string, max: number) => smallPrint('items', text, max, rules);
  if (changesDirection(item.title)) throw invalid('items', 'bad-characters');
  const title = cleanLine(item.title, LIMITS.itemTitle);
  if (!title) throw invalid('items', 'empty');
  const verdict = checkText(title, rules);
  if (!verdict.ok) throw invalid('items', verdict.rule);

  const out: Item = { id: item.id, title };
  const subtitle = small(item.subtitle ?? '', SMALL_PRINT.subtitle);
  const group = small(item.group ?? '', SMALL_PRINT.group);
  const tags = (item.tags ?? []).slice(0, SMALL_PRINT.tags).map((tag) => small(tag, SMALL_PRINT.tag)).filter(Boolean);
  const facts = Object.entries(item.facts ?? {})
    // Google's name for a place is no use cut short.
    .filter(([name, fact]) => name !== 'placeId' || String(fact).length <= SMALL_PRINT.fact)
    .slice(0, SMALL_PRINT.facts)
    .map(([name, fact]) => [
      small(name, SMALL_PRINT.factName),
      typeof fact === 'string' ? small(fact, SMALL_PRINT.fact) : fact,
    ] as const)
    .filter(([name, fact]) => name !== '' && (typeof fact === 'string' || Number.isFinite(fact)));
  if (subtitle) out.subtitle = subtitle;
  if (group) out.group = group;
  if (tags.length > 0) out.tags = tags;
  if (facts.length > 0) out.facts = Object.fromEntries(facts);
  const details = publicDetails(item.details);
  if (details) {
    out.details = {
      ...details,
      ingredients: details.ingredients.map(({ quantity, name }) => ({
        ...(quantity && { quantity: small(quantity, RECIPE_LIMITS.quantity) }),
        name: small(name, RECIPE_LIMITS.ingredient),
      })),
      method: details.method.map((step) => small(step, RECIPE_LIMITS.step)),
    };
  }
  const { lat = NaN, lng = NaN } = item;
  if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) Object.assign(out, { lat, lng });
  return out;
}
