/**
 * EXTENSION POINT: more things a column can be. The recipe columns are here.
 *
 * Add a `Target` to `extraTargets` and it is guessed from its headings, offered
 * in the picker, read into each row and drawn in the preview with no other
 * change. Put what was read on `row.item`, which goes to the store as it is and
 * is cleaned there like anything else on an item. To have it in saved
 * spreadsheets as well, add it to `extraColumns` with the same label.
 */
import { cleanLink, readIngredients, readMethod, RECIPE_LIMITS, recipeFromText, type RecipeText } from '../recipes';
import type { ItemView, RecipeDetails } from '../types';

import { isBlank, textOf, type Cell } from './sheet';
import type { RowDraft, Target } from './targets';
import { readLink } from './values';

// --- Recipes ---------------------------------------------------------------------

/** Add one part of a recipe to whatever the row has of it already. */
function addToRecipe(row: RowDraft, text: RecipeText): boolean {
  const part = recipeFromText(text);
  if (!part) return false;
  const have = row.item.details;
  row.item.details = {
    ...have,
    ...part,
    ingredients: [...(have?.ingredients ?? []), ...part.ingredients],
    method: [...(have?.method ?? []), ...part.method],
  };
  return true;
}

const words = (cells: readonly Cell[]) =>
  cells.length === 0 ? 0 : cells.filter((cell) => typeof cell === 'string' && readLink(cell) === null).length / cells.length;
const withNumber = (cells: readonly Cell[]) =>
  cells.length === 0 ? 0 : cells.filter((cell) => /\d/.test(textOf(cell))).length / cells.length;

/** "0:45" in a column of times is three quarters of an hour. */
const minutesText = (cell: Cell): string => {
  const clock = /^(\d{1,2}):(\d{2})$/.exec(textOf(cell).trim());
  return clock ? String(Number(clock[1]) * 60 + Number(clock[2])) : textOf(cell);
};

function timeTarget(id: 'prepMinutes' | 'cookMinutes', label: string, headings: string[]): Target {
  return {
    id,
    label,
    hint: 'Minutes, or something like “1 hr 30 min”.',
    headings,
    alone: 0,
    fits: withNumber,
    read: (cell, row) =>
      isBlank(cell) || addToRecipe(row, { [id]: minutesText(cell) })
        ? null
        : `“${textOf(cell).slice(0, 32)}” is not a length of time, so it was left out.`,
  };
}

const recipeTargets: readonly Target[] = [
  {
    id: 'ingredients',
    label: 'Ingredients',
    hint: 'One to a line in the cell, or with semicolons between them.',
    headings: ['ingredients', 'ingredient', 'ingredient list', 'ingredients list', 'what you need', 'you will need'],
    alone: 0,
    fits: words,
    read: (cell, row) => {
      const text = textOf(cell);
      addToRecipe(row, { ingredients: text });
      const count = readIngredients(text).length;
      return count > RECIPE_LIMITS.ingredients
        ? `There are ${count} ingredients. The first ${RECIPE_LIMITS.ingredients} are kept.`
        : null;
    },
  },
  {
    id: 'method',
    label: 'Method',
    hint: 'How to cook it, one step to a line or numbered.',
    headings: ['method', 'instructions', 'directions', 'steps', 'preparation', 'how to cook', 'how to cook it', 'how to make', 'how to make it', 'recipe method'],
    alone: 0,
    fits: words,
    read: (cell, row) => {
      const text = textOf(cell);
      addToRecipe(row, { method: text });
      const count = readMethod(text).length;
      return count > RECIPE_LIMITS.steps ? `There are ${count} steps. The first ${RECIPE_LIMITS.steps} are kept.` : null;
    },
  },
  {
    id: 'serves',
    label: 'Serves',
    hint: 'How many people a recipe feeds.',
    headings: ['serves', 'servings', 'portions', 'feeds', 'people'],
    alone: 0,
    fits: withNumber,
    read: (cell, row) =>
      isBlank(cell) || addToRecipe(row, { serves: textOf(cell) })
        ? null
        : `“${textOf(cell).slice(0, 32)}” is not a number of people, so it was left out.`,
  },
  timeTarget('prepMinutes', 'Prep time', ['prep time', 'prep', 'preparation time', 'prep mins', 'prep minutes']),
  timeTarget('cookMinutes', 'Cook time', ['cook time', 'cooking time', 'cook mins', 'cook minutes']),
  {
    id: 'source',
    label: 'Source',
    hint: 'Where a recipe came from: a book, a person.',
    headings: ['source', 'recipe from', 'recipe by', 'recipe source', 'cookbook'],
    alone: 0,
    fits: words,
    read: (cell, row) => {
      if (!isBlank(cell)) addToRecipe(row, { source: textOf(cell) });
      return null;
    },
  },
];

// --- What the rest of the import uses --------------------------------------------

export const extraTargets: readonly Target[] = [...recipeTargets];

/** Called once a row's cells have all been read. A recipe has its own place for a link. */
export function finishExtras(row: RowDraft): void {
  const recipe = row.item.details;
  const sourceUrl = recipe && !recipe.sourceUrl && row.link ? cleanLink(row.link) : undefined;
  if (!recipe || !sourceUrl) return;
  row.item.details = { ...recipe, sourceUrl };
  delete row.link;
}

export interface ExtraColumn {
  /** The same as the target's label, so that it is known again on the way in. */
  label: string;
  text(item: ItemView): string;
}

const ofRecipe = (text: (recipe: RecipeDetails) => string | number | undefined) => ({ details }: ItemView) =>
  details?.kind === 'recipe' ? String(text(details) ?? '') : '';

export const extraColumns: readonly ExtraColumn[] = [
  {
    label: 'Ingredients',
    text: ofRecipe(({ ingredients }) => {
      const lines = ingredients.map(({ quantity, name }) => (quantity ? `${quantity} ${name}` : name));
      // Titled, or one with commas in it would be read back as several.
      return lines.length === 1 ? `Ingredients:\n${lines[0]}` : lines.join('\n');
    }),
  },
  {
    label: 'Method',
    // Numbered, so that each step is read back as one whatever it begins with.
    text: ofRecipe(({ method }) => (method.length === 1 ? method[0] : method.map((step, at) => `${at + 1}. ${step}`).join('\n'))),
  },
  { label: 'Serves', text: ofRecipe(({ serves }) => serves) },
  { label: 'Prep time', text: ofRecipe(({ prepMinutes }) => prepMinutes) },
  { label: 'Cook time', text: ofRecipe(({ cookMinutes }) => cookMinutes) },
  { label: 'Source', text: ofRecipe(({ source }) => source) },
  { label: 'Link', text: ofRecipe(({ sourceUrl }) => sourceUrl) },
];
