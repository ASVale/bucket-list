/**
 * Turning a block of text into a recipe: something copied from a website, a
 * note, a message or the cells of a spreadsheet.
 */
import { lengthOf, normaliseLine } from '../social/text';
import type { Ingredient, RecipeDetails } from '../types';

import { cleanLink, cleanRecipe, RECIPE_LIMITS, wholeNumber } from './clean';
import { durationsIn } from './duration';
import { NUMBER } from './quantity';

/** Bullets and tick boxes, and the numbering of a list. */
const BULLET = /^(?:[-*•·–—▪◦‣●○■□►]\s*(?=\D)|[-*•·▪◦‣●○■□►]\s+)?(?:\[[ xX]?\]\s*|[☐☑☒✓✔]\s*)?/;
const NUMBERED = /^(?:step\s*)?\(?(\d{1,2})(?:[.):]\s+|[.):]$|\s*[-–]\s+(?=[A-Z]))|^step\s*(\d{1,2})\b[.):\s-]*/i;

const TITLES = {
  ingredients: /^(?:the\s+)?ingredients?(?:\s+list)?(?:\s+\(.*\))?\s*:?$|^(?:what )?you(?:['’]ll| will)? need\s*:?$/i,
  method: /^(?:the\s+)?(?:method|directions?|instructions?|preparation|steps|what to do|how to (?:make|cook)(?: it)?)\s*:?$/i,
};

const linesOf = (text: string): string[] =>
  text.replace(/\r\n?|\u2028|\u2029/g, '\n').split('\n').map(normaliseLine);

const UNIT =
  '(?:g|kg|mg|ml|cl|dl|l|oz|fl\\.? oz|lbs?|grams?|kilos?|kilograms?|litres?|liters?|millilitres?|milliliters?|ounces?|pounds?|pints?|cups?|tsps?|tbsps?|tbs|teaspoons?|tablespoons?|dessertspoons?|dsp|' +
  'tins?|cans?|jars?|packs?|packets?|bags?|cloves?|slices?|sprigs?|sticks?|stalks?|sheets?|bulbs?|heads?|knobs?|handfuls?|fillets?|rashers?|bunch(?:es)?|pinch(?:es)?|dash(?:es)?|cm)';
const SIZED = `(?:\\s*\\(\\s*\\d[^)]{0,18}\\)|\\s*[x×]\\s*${NUMBER}\\s*(?:g|kg|ml|l|oz)\\b)`;
const COUNT = new RegExp(
  `^((?:(?:about|approx\\.?|around)\\s+)?${NUMBER}(?:\\s*(?:-|–|—|to)\\s*${NUMBER})?${SIZED}?(?:\\s*(?:(?:heaped|level|large|small|big|generous)\\s+)?${UNIT}(?![a-zà-ÿ-])\\.?)?(?:\\s*\\/\\s*${NUMBER}\\s*${UNIT}(?![a-z]))?)(?:\\s+of)?\\s+(?=\\S)(.+)$`,
  'i',
);
const WORDS = /^((?:a|an|half an?|a few|one|two|three|four)\s+(?:(?:good|small|large|big|generous|little)\s+)?(?:pinch|handful|splash|drizzle|knob|glug|bunch|squeeze|dash|grating|sprig|sprigs|tin|can|clove|cloves|slice|slices|cup|teaspoon|tablespoon)(?:es|s)?)\s+(?:of\s+)?(.+)$/i;

/** One line of ingredients, its quantity told apart from its name. */
export function readIngredient(text: string): Ingredient | null {
  const line = normaliseLine(text);
  if (!line) return null;
  // "1-inch piece of ginger": the number belongs to the name.
  const match = /^\d+-[a-z]/i.test(line) ? null : (line.match(COUNT) ?? line.match(WORDS));
  if (match && lengthOf(match[1]) <= RECIPE_LIMITS.quantity) return { quantity: match[1].trim(), name: match[2].trim() };
  return { name: line };
}

const PREPARED =
  /^(?:(?:very|finely|roughly|thinly|thickly|coarsely|freshly|lightly)\b|(?:peeled|chopped|sliced|diced|crushed|grated|drained|rinsed|cubed|halved|quartered|softened|melted|beaten|to |plus |or |and |at |cut |skin|bone|deseeded|trimmed|torn|cooked|cooled|for ))/i;

/** One cell or line holding several ingredients: "eggs; flour; milk", "eggs, flour, milk". */
function splitRun(line: string): string[] {
  if (line.includes(';')) return line.split(';');
  const parts = line.split(/,(?!\d)/).map((part) => part.trim()).filter(Boolean);
  const plain = parts.every((part) => part.split(' ').length <= 5 && !PREPARED.test(part));
  return parts.length >= 3 && plain ? parts : [line];
}

/** Ingredients, one to a line. Bullets, numbering and an "Ingredients" title are taken off. */
export function readIngredients(text: string): Ingredient[] {
  const lines = linesOf(text).filter(Boolean);
  return (lines.length === 1 ? splitRun(lines[0]) : lines)
    .map((line) => line.trim().replace(BULLET, '').replace(/^\d{1,2}[.)]\s+/, ''))
    .filter((line) => line && !TITLES.ingredients.test(line))
    .map(readIngredient)
    .filter((one) => one !== null);
}

/** A step too long to keep, divided after its sentences rather than cut off. */
function splitLong(step: string): string[] {
  if (lengthOf(step) <= RECIPE_LIMITS.step) return [step];
  const parts: string[] = [];
  let part = '';
  for (const sentence of step.match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?]+|$)\s*/g) ?? [step]) {
    if (part && lengthOf(part + sentence.trimEnd()) > RECIPE_LIMITS.step) {
      parts.push(part.trim());
      part = '';
    }
    part += sentence;
  }
  return [...parts, part.trim()].filter(Boolean);
}

/**
 * The method, one step to a line. Where the lines are numbered ("1.", "Step 2"),
 * a line without a number carries on the step before it, so a method that was
 * wrapped when it was copied comes back together.
 */
export function readMethod(text: string): string[] {
  let lines = linesOf(text).filter((line) => line && !TITLES.method.test(line));
  // "1. Chop the onions. 2. Fry them." all in one cell.
  if (lines.length === 1) lines = lines[0].split(/\s+(?=(?:step\s*)?\d{1,2}[.):]\s+[A-Z])/i);
  const numbered = lines.filter((line) => NUMBERED.test(line)).length >= 2;
  const steps: string[] = [];
  let open = false;
  for (const line of lines) {
    const marked = NUMBERED.test(line);
    const words = line.replace(marked ? NUMBERED : BULLET, '').trim();
    if (numbered && !marked && open) steps[steps.length - 1] = `${steps[steps.length - 1]} ${words}`.trim();
    else steps.push(words);
    open = open || marked;
  }
  return steps.filter(Boolean).flatMap(splitLong);
}

const minutesIn = (text: string): number | undefined => {
  const [found] = durationsIn(text);
  return found ? wholeNumber(found.seconds / 60, RECIPE_LIMITS.minutes) : wholeNumber(text, RECIPE_LIMITS.minutes);
};
const peopleIn = (text: string): number | undefined => wholeNumber(text.match(/\d{1,3}/)?.[0], RECIPE_LIMITS.serves);

/** Minutes as somebody writes them, in a cell or a field: 45, "45", "1 hr 30". */
const asMinutes = (value: number | string | undefined) =>
  typeof value === 'string' ? minutesIn(value) : wholeNumber(value, RECIPE_LIMITS.minutes);

export interface RecipeText {
  /** One to a line; in a single line, separated by ";" or commas. */
  ingredients?: string;
  /** One step to a line, or numbered. */
  method?: string;
  /** 4, "4" or "4 people". */
  serves?: number | string;
  /** Minutes, or "1 hr 30 min". */
  prepMinutes?: number | string;
  cookMinutes?: number | string;
  source?: string;
  sourceUrl?: string;
}

/**
 * Plain text for each part → a valid recipe within the limits, or undefined if
 * there is nothing in it. The way in for anything that is not the editor: the
 * spreadsheet import hands it the cells of a row.
 */
export function recipeFromText(text: RecipeText): RecipeDetails | undefined {
  return cleanRecipe({
    ingredients: readIngredients(text.ingredients ?? ''),
    method: readMethod(text.method ?? ''),
    serves: typeof text.serves === 'string' ? peopleIn(text.serves) : text.serves,
    prepMinutes: asMinutes(text.prepMinutes),
    cookMinutes: asMinutes(text.cookMinutes),
    source: text.source,
    sourceUrl: text.sourceUrl,
  });
}

export interface WholeRecipe {
  recipe: RecipeDetails | undefined;
  /** Ingredients and steps there was no room for. */
  over: { ingredients: number; steps: number };
}

const SERVES = /^(?:serves|servings|makes|feeds|yield)\b\s*:?\s*(?:about\s*)?\d/i;
const PREP = /^prep(?:aration)?(?:\s*time)?\s*:?\s+(?=\S*\d)/i;
const COOK = /^cook(?:ing)?(?:\s*time)?\s*:?\s+(?=\S*\d)/i;
const FROM = /^(?:source|from|recipe (?:by|from))\s*:\s*/i;

/** A short line with a quantity, or a few words with no full stop. */
const looksBought = (line: string) => {
  const bare = line.replace(BULLET, '');
  if (NUMBERED.test(bare)) return false;
  const words = bare.split(' ').length;
  return Boolean(readIngredient(bare)?.quantity) ? words <= 16 : words <= 5 && !/[.!?]$/.test(bare);
};

/**
 * A whole recipe in one go. "Ingredients" and "Method" titles divide it where it
 * has them, and what comes before them is left out except for servings, times
 * and a source. Without titles, short lines and lines with a quantity are taken
 * as ingredients until the first one that reads as an instruction.
 */
export function readRecipe(text: string): WholeRecipe {
  const lines = linesOf(text).filter(Boolean);
  const titled = lines.some((line) => TITLES.ingredients.test(line) || TITLES.method.test(line));
  const parts = { start: [] as string[], ingredients: [] as string[], method: [] as string[] };
  let part: keyof typeof parts = titled ? 'start' : 'ingredients';
  const about: Pick<RecipeText, 'serves' | 'prepMinutes' | 'cookMinutes' | 'source' | 'sourceUrl'> = {};
  for (const line of lines) {
    if (TITLES.ingredients.test(line)) part = 'ingredients';
    else if (TITLES.method.test(line)) part = 'method';
    else if (SERVES.test(line) && line.length < 40) about.serves ??= line;
    else if (PREP.test(line) && line.length < 40) about.prepMinutes ??= line.replace(PREP, '');
    else if (COOK.test(line) && line.length < 40) about.cookMinutes ??= line.replace(COOK, '');
    else if (/^https?:\/\/\S+$/i.test(line) && cleanLink(line)) about.sourceUrl ??= line;
    else if (FROM.test(line)) about.source ??= line.replace(FROM, '');
    else {
      if (!titled && part === 'ingredients' && !looksBought(line)) part = 'method';
      parts[part].push(line);
    }
  }
  const ingredients = readIngredients(parts.ingredients.join('\n'));
  const method = readMethod(parts.method.join('\n'));
  return {
    recipe: cleanRecipe({
      ...recipeFromText(about),
      kind: 'recipe',
      ingredients,
      method,
    }),
    over: {
      ingredients: Math.max(0, ingredients.length - RECIPE_LIMITS.ingredients),
      steps: Math.max(0, method.length - RECIPE_LIMITS.steps),
    },
  };
}
