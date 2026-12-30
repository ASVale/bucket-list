/**
 * What a recipe may hold. Everything that keeps one goes through `cleanRecipe`:
 * the store, the backend, a pasted block, an imported spreadsheet. The database
 * has the same limits (`private.valid_details`).
 */
import { cleanLine, lengthOf } from '../social/text';
import type { Ingredient, RecipeDetails, TopicDetails } from '../types';

export const RECIPE_LIMITS = {
  ingredients: 40,
  /** Characters in the name of an ingredient. */
  ingredient: 120,
  /** Characters in a quantity: "2 x 400 g tins". */
  quantity: 30,
  steps: 30,
  step: 500,
  source: 200,
  link: 300,
  serves: 99,
  /** Two days, for a brisket or a sourdough. */
  minutes: 2880,
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const line = (value: unknown, max: number) => (typeof value === 'string' ? cleanLine(value, max) : '');

/** A whole number from 1 to `max`, or undefined. Digits typed into a field count. */
export function wholeNumber(value: unknown, max: number): number | undefined {
  const number = typeof value === 'string' && /^\s*\d{1,6}\s*$/.test(value) ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isFinite(number)) return undefined;
  const whole = Math.round(number);
  return whole >= 1 && whole <= max ? whole : undefined;
}

const HTTPS = /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,5})?(?:[/?#][^\s<>"'`\\]*)?$/i;

/**
 * A web address fit to keep, or undefined. Only https, only an ordinary host
 * name, and never one with a name and password in it. "www.example.com/soup"
 * and an http address are both taken to mean the https one.
 */
export function cleanLink(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  const link = /^https?:\/\//i.test(text) ? text.replace(/^https?/i, 'https') : /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text) ? '' : `https://${text}`;
  return lengthOf(link) <= RECIPE_LIMITS.link && cleanLine(link, RECIPE_LIMITS.link) === link && HTTPS.test(link)
    ? link
    : undefined;
}

/** "bbc.co.uk": what to show of a link, so nobody is led somewhere unawares. */
export const hostOf = (link: string): string => link.replace(/^https:\/\//i, '').replace(/[/?#:].*$/, '').replace(/^www\./i, '').toLowerCase();

export function cleanIngredient(value: unknown): Ingredient | null {
  if (!isRecord(value)) return null;
  const name = line(value.name, RECIPE_LIMITS.ingredient);
  if (!name) return null;
  const quantity = line(value.quantity, RECIPE_LIMITS.quantity);
  return quantity ? { quantity, name } : { name };
}

/**
 * A recipe with every line cleaned and cut to the limits, blank lines dropped.
 * Undefined when nothing is left of it: no recipe is the absence of one.
 */
export function cleanRecipe(value: unknown): RecipeDetails | undefined {
  if (!isRecord(value)) return undefined;
  const list = (of: unknown) => (Array.isArray(of) ? of : []);
  const recipe: RecipeDetails = {
    kind: 'recipe',
    ingredients: list(value.ingredients)
      .map(cleanIngredient)
      .filter((one) => one !== null)
      .slice(0, RECIPE_LIMITS.ingredients),
    method: list(value.method)
      .map((step) => line(step, RECIPE_LIMITS.step))
      .filter(Boolean)
      .slice(0, RECIPE_LIMITS.steps),
  };
  const serves = wholeNumber(value.serves, RECIPE_LIMITS.serves);
  const prepMinutes = wholeNumber(value.prepMinutes, RECIPE_LIMITS.minutes);
  const cookMinutes = wholeNumber(value.cookMinutes, RECIPE_LIMITS.minutes);
  const source = line(value.source, RECIPE_LIMITS.source);
  const sourceUrl = cleanLink(value.sourceUrl);
  if (serves) recipe.serves = serves;
  if (prepMinutes) recipe.prepMinutes = prepMinutes;
  if (cookMinutes) recipe.cookMinutes = cookMinutes;
  if (source) recipe.source = source;
  if (sourceUrl) recipe.sourceUrl = sourceUrl;
  const blank = recipe.ingredients.length + recipe.method.length === 0 && Object.keys(recipe).length === 3;
  return blank ? undefined : recipe;
}

/** Details of any topic, cleaned; undefined for a kind this version does not know. */
export function cleanDetails(value: unknown): TopicDetails | undefined {
  return isRecord(value) && value.kind === 'recipe' ? cleanRecipe(value) : undefined;
}

/**
 * What of it goes out when a list is published: how to cook it, not where the
 * person got it. A source is often somebody's name, and nobody should follow a
 * link a stranger has put there.
 */
export function publicDetails(details: TopicDetails | undefined): TopicDetails | undefined {
  if (!details) return undefined;
  const { source: _source, sourceUrl: _sourceUrl, ...rest } = details;
  return cleanDetails(rest);
}

/** Something to cook from, rather than only a source or a time. */
export const hasRecipe = (item: { details?: TopicDetails }): boolean =>
  item.details?.kind === 'recipe' && item.details.ingredients.length + item.details.method.length > 0;

/** "For the sauce:" among the ingredients: written as a heading, never bought or ticked. */
export const isHeading = ({ quantity, name }: Ingredient): boolean => !quantity && name.endsWith(':');

/** Ways two recipes can be the same, for telling whether anything was changed. */
export const sameRecipe = (a: RecipeDetails | undefined, b: RecipeDetails | undefined): boolean => {
  const key = (recipe: RecipeDetails | undefined) =>
    recipe && JSON.stringify([
      recipe.serves, recipe.prepMinutes, recipe.cookMinutes, recipe.source, recipe.sourceUrl,
      recipe.ingredients.map(({ quantity, name }) => [quantity, name]), recipe.method,
    ]);
  return key(a) === key(b);
};
