import { cleanLink, cleanRecipe, readIngredient, type Ingredient, type RecipeDetails } from '@/core';

export interface IngredientRow {
  key: string;
  quantity: string;
  name: string;
}
export interface StepRow {
  key: string;
  text: string;
}

/** A recipe while it is being written: everything is text, and may be half done. */
export interface Draft {
  serves: string;
  prep: string;
  cook: string;
  ingredients: IngredientRow[];
  method: StepRow[];
  source: string;
  link: string;
}

let serial = 0;
const key = () => `row${serial++}`;

export const ingredientRow = ({ quantity = '', name }: Partial<Ingredient> = {}): IngredientRow => ({ key: key(), quantity, name: name ?? '' });
export const stepRow = (text = ''): StepRow => ({ key: key(), text });

const text = (value: number | undefined) => (value === undefined ? '' : String(value));

export function toDraft(recipe: RecipeDetails | undefined): Draft {
  return {
    serves: text(recipe?.serves),
    prep: text(recipe?.prepMinutes),
    cook: text(recipe?.cookMinutes),
    ingredients: (recipe?.ingredients ?? []).map(ingredientRow),
    method: (recipe?.method ?? []).map(stepRow),
    source: recipe?.source ?? '',
    link: recipe?.sourceUrl ?? '',
  };
}

/** What would be kept: blank lines go, and an amount typed with its name is told apart. */
export function fromDraft(draft: Draft): RecipeDetails | undefined {
  return cleanRecipe({
    serves: draft.serves,
    prepMinutes: draft.prep,
    cookMinutes: draft.cook,
    ingredients: draft.ingredients.map(({ quantity, name }) => (quantity.trim() ? { quantity, name } : (readIngredient(name) ?? { name }))),
    method: draft.method.map((step) => step.text),
    source: draft.source,
    sourceUrl: draft.link,
  });
}

/** A link was typed that cannot be kept. Said, rather than dropped without a word. */
export const badLink = ({ link }: Pick<Draft, 'link'>): boolean => link.trim() !== '' && cleanLink(link) === undefined;

/** An amount with no name would be lost, so it is pointed out. */
export const nameless = ({ ingredients }: Pick<Draft, 'ingredients'>): string | undefined =>
  ingredients.find(({ quantity, name }) => quantity.trim() && !name.trim())?.key;

export function moved<T extends { key: string }>(rows: readonly T[], which: string, by: number): T[] {
  const from = rows.findIndex((row) => row.key === which);
  const to = from + by;
  if (from < 0 || to < 0 || to >= rows.length) return [...rows];
  const next = [...rows];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
