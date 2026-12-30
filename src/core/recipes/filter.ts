/** Finding what to cook: by how long it takes, and by what goes in it. */
import { foldForSearch, wordsOf } from '../social/text';
import type { Ingredient, RecipeDetails, TopicDetails } from '../types';
import { isHeading } from './clean';
import { isStaple } from './shopping';

type WithDetails = { details?: TopicDetails };

const recipeOf = ({ details }: WithDetails): RecipeDetails | undefined => (details?.kind === 'recipe' ? details : undefined);

/** Prep and cooking together, as far as they are written down. Undefined when neither is: never guessed. */
export function totalMinutes(item: WithDetails): number | undefined {
  const recipe = recipeOf(item);
  const total = (recipe?.prepMinutes ?? 0) + (recipe?.cookMinutes ?? 0);
  return total > 0 ? total : undefined;
}

/** What is done to a thing, how big it is or what state it is in: none of it changes what is in the cupboard. */
const PASSING = new Set([
  'fresh', 'freshly', 'large', 'small', 'medium', 'big', 'ripe', 'good', 'quality', 'free', 'range', 'organic', 'extra', 'virgin',
  'a', 'an', 'the', 'some', 'about', 'of', 'few', 'little', 'more', 'plus', 'leftover', 'finely', 'roughly', 'thinly', 'thickly', 'coarsely',
  'chopped', 'sliced', 'diced', 'grated', 'crushed', 'peeled', 'cubed', 'shredded', 'minced', 'halved', 'quartered', 'drained',
  'rinsed', 'cleaned', 'trimmed', 'beaten', 'toasted', 'cooked', 'uncooked', 'raw', 'softened', 'soft', 'melted', 'cold', 'warm', 'hot', 'frozen',
  'dried', 'dry', 'ground', 'whole', 'boneless', 'skinless', 'unsalted', 'salted', 'mature', 'flaked', 'flat', 'leaf', 'curly', 'floury', 'waxy',
  'eating', 'clear', 'runny', 'crusty', 'chunky', 'butter', 'all', 'tinned', 'canned', 'baby', 'smoked', 'stoned', 'pitted',
]);
/** Dropped above only when something is left without them: "butter", "bay leaf" and "leaf" itself are things. */
const CUTS = new Set(['shoulder', 'thigh', 'breast', 'fillet', 'mince', 'leg', 'drumstick', 'neck', 'steak', 'clove', 'bulb', 'juice', 'zest', 'yolk', 'floret', 'sprig', 'stick', 'pod', 'extract', 'essence']);
/** Of these there is one jar on the shelf, whatever the recipe calls it. */
const ONE_JAR = new Set(['sugar', 'rice', 'flour', 'bread', 'mushroom', 'onion', 'potato', 'egg']);
/** Except where the word before makes it something else. */
const OWN_JAR = new Set(['spring onion']);
/** Sold in a jar, ground, and in a bunch or a root, fresh. */
const FRESH_TOO = new Set(['coriander', 'ginger']);
/** Nobody chooses a dish by its seasoning. */
const SEASONING = /(?:^|\s)(?:salt|black peppercorn|white peppercorn)$/;
/** "lamb or beef stock" is lamb stock or beef stock, and not a piece of lamb. */
const SHARED = new Set(['stock', 'sugar', 'rice', 'vinegar', 'oil', 'flour', 'wine', 'cream', 'milk', 'bean', 'cheese', 'mustard', 'paste', 'sauce', 'noodle', 'bread', 'onion', 'lentil', 'pepper']);

function singular(word: string): string {
  if (word.length <= 3 || /(?:ss|us|is)$/.test(word)) return word;
  if (/^chill?i(?:e?s)?$/.test(word)) return 'chilli';
  if (/(?:oes)$/.test(word)) return word.slice(0, -2);
  if (/ies$/.test(word)) return `${word.slice(0, -3)}y`;
  if (/(?:ch|sh|x)es$/.test(word)) return word.slice(0, -2);
  if (/(?:ea|oa|al)ves$/.test(word)) return `${word.slice(0, -3)}f`;
  return word.endsWith('s') ? word.slice(0, -1) : word;
}

interface Named {
  key: string;
  label: string;
}

/** One ingredient as it stands in the cupboard: "2 red onions, finely sliced" is an onion. */
function named(text: string): Named | null {
  const words = wordsOf(text).filter((word) => !/^\d/.test(word)).map((written) => ({ written, one: singular(foldForSearch(written)) }));
  if (words.length === 0) return null;
  const isBay = words.some(({ one }) => one === 'bay' || one === 'lime' || one === 'curry');
  let kept = words.filter(({ one }, at) => !PASSING.has(one) || (one === 'leaf' && isBay) || (one === 'butter' && at === words.length - 1));
  if (kept.length === 0) kept = words.slice(-1);
  // Smoked paprika is not the plain sort, and ground coriander is not the green one.
  const sort = words.filter(({ one }) => one === 'smoked' || (one === 'ground' && words.some((word) => FRESH_TOO.has(word.one))));
  const things = kept.filter(({ one }) => !CUTS.has(one));
  if (things.length > 0) kept = things;
  const last = kept[kept.length - 1];
  const pair = kept.slice(-2).map(({ one }) => one).join(' ');
  if (ONE_JAR.has(last.one) && !OWN_JAR.has(pair)) kept = [last];
  if (last.one === 'chilli') kept = [last];
  if (pair === 'egg white') kept = kept.slice(-2, -1);
  kept = [...sort, ...kept.filter((word) => !sort.includes(word))];
  return { key: kept.map(({ one }) => one).join(' '), label: kept.map(({ written }) => written.toLowerCase()).join(' ') };
}

/** What a line of a recipe is, for looking things up by: "cod or haddock" is both. Salt, pepper and water are nothing. */
export function ingredientNames(name: string): Named[] {
  const line = name
    .replace(/\s*\([^)]*\)/g, '')
    .split(',')[0]
    .replace(/\s+(?:for|to|such as|from)\s+.*$/i, '')
    .replace(/^.*\b(?:juice|zest)(?: and (?:juice|zest))? of\s+/i, '')
    .trim();
  if (!line || isStaple(line)) return [];
  const parts = line.split(/\s+(?:or|and\/or)\s+|\s*\/\s*/i).filter(Boolean);
  const tail = wordsOf(parts[parts.length - 1]);
  const head = tail[tail.length - 1];
  const shared = parts.length > 1 && tail.length > 1 && SHARED.has(singular(foldForSearch(head)));
  const found = parts.map((part, at) => named(shared && at < parts.length - 1 && !part.endsWith(head) ? `${part} ${head}` : part));
  return found.filter((one, at): one is Named => one !== null && !isStaple(one.label) && !SEASONING.test(one.key) && found.findIndex((other) => other?.key === one.key) === at);
}

const NOTHING: ReadonlyMap<string, string> = new Map();
const read = new WeakMap<readonly Ingredient[], ReadonlyMap<string, string>>();

/** What goes in a dish, key to name. Empty when nobody has written it down. */
export function ingredientsOf(item: WithDetails): ReadonlyMap<string, string> {
  const lines = recipeOf(item)?.ingredients;
  if (!lines) return NOTHING;
  let known = read.get(lines);
  if (!known) {
    const made = new Map<string, string>();
    for (const line of lines) {
      if (isHeading(line)) continue;
      for (const { key, label } of ingredientNames(line.name)) if (!made.has(key)) made.set(key, label);
    }
    read.set(lines, (known = made));
  }
  return known;
}

export interface KnownIngredient {
  key: string;
  /** As most of the recipes write it: "eggs". */
  label: string;
  /** Dishes it goes in. */
  count: number;
}

/** Every ingredient the written recipes of a list use, the most used first, then by name. */
export function ingredientsIn(items: readonly WithDetails[]): KnownIngredient[] {
  const all = new Map<string, { count: number; labels: Map<string, number> }>();
  for (const item of items) {
    for (const [key, label] of ingredientsOf(item)) {
      const one = all.get(key) ?? { count: 0, labels: new Map<string, number>() };
      one.count++;
      one.labels.set(label, (one.labels.get(label) ?? 0) + 1);
      all.set(key, one);
    }
  }
  const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return [...all]
    .map(([key, { count, labels }]) => ({
      key,
      count,
      label: [...labels].sort((a, b) => b[1] - a[1] || byName(a[0], b[0]))[0][0],
    }))
    .sort((a, b) => b.count - a.count || byName(a.label, b.label));
}

export interface RecipeFilter {
  /** No longer than this, start to finish. */
  maxMinutes?: number;
  /** Keys from `ingredientsIn`. */
  ingredients: readonly string[];
  /** Any one of the ingredients will do, rather than all of them. */
  any?: boolean;
}

export const NO_RECIPE_FILTER: RecipeFilter = { ingredients: [] };

export const isRecipeFilterOn = ({ maxMinutes, ingredients }: RecipeFilter): boolean =>
  maxMinutes !== undefined || ingredients.length > 0;

/**
 * Whether a dish fits. `unknown` when what is asked about has not been written
 * down for it, unless what has been written rules it out already.
 */
export function matchRecipe(item: WithDetails, { maxMinutes, ingredients, any }: RecipeFilter): 'yes' | 'no' | 'unknown' {
  let unknown = false;
  if (maxMinutes !== undefined) {
    const minutes = totalMinutes(item);
    if (minutes === undefined) unknown = true;
    else if (minutes > maxMinutes) return 'no';
  }
  if (ingredients.length > 0) {
    const has = ingredientsOf(item);
    if (has.size === 0) unknown = true;
    else if (!(any ? ingredients.some((key) => has.has(key)) : ingredients.every((key) => has.has(key)))) return 'no';
  }
  return unknown ? 'unknown' : 'yes';
}

export interface Sifted<T> {
  fits: T[];
  /** Nobody can say: no recipe, or not enough of one. */
  unknown: T[];
}

/** A list sifted, in the order it came. With no filter on, everything fits. */
export function siftRecipes<T extends WithDetails>(items: readonly T[], filter: RecipeFilter): Sifted<T> {
  if (!isRecipeFilterOn(filter)) return { fits: [...items], unknown: [] };
  const sifted: Sifted<T> = { fits: [], unknown: [] };
  for (const item of items) {
    const match = matchRecipe(item, filter);
    if (match === 'yes') sifted.fits.push(item);
    else if (match === 'unknown') sifted.unknown.push(item);
  }
  return sifted;
}

export interface Easier {
  /** What to give up: the time limit, or the ingredient with this key. */
  drop: 'time' | { ingredient: string };
  filter: RecipeFilter;
  /** Dishes that would then fit. */
  count: number;
}

/** When nothing fits: the single things to give up that would let something through, best first. */
export function easierFilters(items: readonly WithDetails[], filter: RecipeFilter): Easier[] {
  const tries: Omit<Easier, 'count'>[] = filter.ingredients.map((key) => ({
    drop: { ingredient: key },
    filter: { ...filter, ingredients: filter.ingredients.filter((one) => one !== key) },
  }));
  if (filter.maxMinutes !== undefined) tries.unshift({ drop: 'time', filter: { ...filter, maxMinutes: undefined } });
  return tries
    .filter((one) => isRecipeFilterOn(one.filter))
    .map((one) => ({ ...one, count: siftRecipes(items, one.filter).fits.length }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
}
