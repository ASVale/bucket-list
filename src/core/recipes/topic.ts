import { TOPICS } from '../rewards/topics';
import type { Collection, FormId } from '../types';

/** Nouns and title words that mean a list of things to cook. */
const KITCHEN = new Set([
  'recipe', 'recipes', 'meal', 'meals', 'dish', 'dishes', 'dinner', 'dinners', 'supper', 'suppers', 'lunch', 'lunches',
  'breakfast', 'breakfasts', 'pudding', 'puddings', 'dessert', 'desserts', 'bake', 'bakes', 'baking', 'cake', 'cakes',
  'curry', 'curries', 'soup', 'soups', 'food', 'foods', 'kitchen', 'cook', 'cooks', 'cooking', 'cookbook', 'cookery',
]);
/** Nouns that say nothing about what a list holds. */
const VAGUE = new Set(['', 'thing', 'item', 'one', 'idea', 'entry']);

/**
 * The forms drawn for cooking (the chalkboard menu, the hob), from the one table
 * that says which form belongs to which topic, so a new one is known here too.
 */
const KITCHEN_FORMS: ReadonlySet<FormId> = new Set(TOPICS.find(({ topic }) => topic === 'recipe')?.forms);

const wordsIn = (text: string) => text.toLowerCase().split(/[^a-z0-9ß-ɏ]+/).filter(Boolean);

/**
 * Whether the things on a list can have a recipe. The noun its owner chose
 * decides ("dish", "supper"). If that says nothing, its title does ("Curries to
 * try"), or being shown in a form drawn for cooking. A checklist never does: "food" on a shopping
 * list is bought, not cooked. An item that already has a recipe keeps its page
 * wherever it is; see `takesRecipe`.
 */
export function isKitchenList({ kind, title, wording, formId }: Pick<Collection, 'kind' | 'title' | 'wording' | 'formId'>): boolean {
  if (kind === 'checklist') return false;
  const noun = wordsIn(wording.noun);
  if (noun.some((word) => KITCHEN.has(word))) return true;
  if (noun.some((word) => !VAGUE.has(word))) return false;
  return KITCHEN_FORMS.has(formId) || wordsIn(title).some((word) => KITCHEN.has(word));
}

/** Whether an item has a recipe page, written or waiting to be. */
export const takesRecipe = (list: Parameters<typeof isKitchenList>[0], item: { details?: unknown }): boolean =>
  item.details !== undefined || isKitchenList(list);
