import { isHeading, scaleQuantity, type CollectionId, type Ingredient, type ItemId, type ItemView, type RecipeDetails } from '@/core';
import { useStore } from '@/state/store';
import { useItem, type ListState } from '@/state/useList';

import { setCooking, useCooking } from './kitchen';

/** An ingredient for as many as are coming. `index` is its place in the recipe. */
export interface Line extends Ingredient {
  index: number;
  heading: boolean;
  /** It is for a different number, and this one could not be worked out. */
  asWritten: boolean;
}

export interface Portions {
  /** The number on the docket. */
  now: number;
  /** What the recipe was written for. */
  written: number;
  /** False when the recipe does not say: then it counts batches. */
  known: boolean;
  factor: number;
  set(to: number): void;
}

export const portionsLabel = ({ now, known }: Pick<Portions, 'now' | 'known'>) =>
  known ? (now === 1 ? 'person' : 'people') : now === 1 ? 'batch' : 'batches';

/** Quantities as they come out for this many. What is stored is never touched. */
export function linesFor({ ingredients }: RecipeDetails, factor: number): Line[] {
  return ingredients.map((ingredient, index) => {
    const scaled = ingredient.quantity === undefined ? null : scaleQuantity(ingredient.quantity, factor);
    return {
      name: ingredient.name,
      ...(scaled && { quantity: scaled.text }),
      index,
      heading: isHeading(ingredient),
      asWritten: factor !== 1 && scaled?.scaled === false,
    };
  });
}

export function usePortions(listId: CollectionId, itemId: ItemId, recipe: RecipeDetails | undefined): Portions {
  const { serves } = useCooking(listId, itemId);
  const written = recipe?.serves ?? 1;
  const now = serves ?? written;
  return {
    now,
    written,
    known: recipe?.serves !== undefined,
    factor: now / written,
    set: (to) => setCooking(listId, itemId, { serves: to === written ? undefined : Math.max(1, Math.min(99, to)) }),
  };
}

export type Found =
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'found'; list: ListState; item: ItemView; recipe: RecipeDetails | undefined };

export function useRecipe(listId: CollectionId, itemId: ItemId): Found {
  const hydrated = useStore((state) => state.hydrated);
  const found = useItem(listId, itemId);
  if (!hydrated) return { state: 'loading' };
  if (!found) return { state: 'missing' };
  const { list, item } = found;
  return { state: 'found', list, item, recipe: item.details?.kind === 'recipe' ? item.details : undefined };
}
