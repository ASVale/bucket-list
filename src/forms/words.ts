import { pluralOf, type Collection, type FormId } from '@/core';

import { catalogue } from './catalogue';

/** Nouns that say nothing about what a list holds; its name is asked instead. */
const VAGUE = new Set(['', 'thing', 'item', 'place', 'spot', 'one', 'idea', 'entry']);

export interface FormWords {
  /**
   * The list is about what this dress is drawn from (pubs on beer mats). Only
   * then may the dress use its own turns of phrase: "Whose round?", "Swum it?".
   */
  home: boolean;
  /** One of them, as the list calls it: "film". Never empty. */
  noun: string;
  /** Several: "films". */
  nouns: string;
  /** "watched". */
  done: string;
  /** "Watched": to begin a sentence or a sign. */
  Done: string;
  /** "to watch". */
  todo: string;
}

export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** By how it is said: "an hour", "a university", "a one-pot". */
const AN = /^(?!uni[^nm]|us[aeiu]|eu|ewe|one\b|once|uk|ut[eio])[aeiou]|^(hour|hono|heir|honest)/i;

/** "a pub", "an album". */
export const oneOf = (noun: string): string => `${AN.test(noun) ? 'an' : 'a'} ${noun}`;

/** The name of whatever ticks something: what pressing it does, not how things stand. "Mark Salmon teriyaki as cooked". */
export const markAs = (title: string, done: string): string => `Mark ${title} as ${done}`;

/** Whether a list is about the topic a form is dressed for. */
export function atHome(collection: Collection, formId: Exclude<FormId, 'plain'>): boolean {
  const topics = [...catalogue[formId].topics, ...(catalogue[formId].alsoAtHome ?? [])];
  const noun = collection.wording.noun.trim().toLowerCase();
  if (!VAGUE.has(noun)) return topics.includes(noun) || topics.includes(pluralOf(noun));
  const words = collection.title.toLowerCase().match(/[a-zà-ÿ]+/g) ?? [];
  return words.some((word) => topics.includes(word));
}

/**
 * The words a form writes with. Any list can be given any style, so everything a
 * form says about the list comes from here; what the dress would say of its own
 * accord is kept for lists that are `home`.
 */
export function wordsFor(collection: Collection, formId: Exclude<FormId, 'plain'>): FormWords {
  const { done, todo } = collection.wording;
  const noun = collection.wording.noun.trim() || 'thing';
  return { home: atHome(collection, formId), noun, nouns: pluralOf(noun), done, Done: capital(done), todo };
}
