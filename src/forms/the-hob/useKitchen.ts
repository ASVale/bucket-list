import { useMemo, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import {
  hasRecipe, ingredientsIn, isRecipeFilterOn, NO_RECIPE_FILTER, siftRecipes, totalMinutes, type ItemView, type PickPool, type RecipeFilter,
} from '@/core';

import type { ListFormProps } from '../contract';
import { useQueue } from '../engines/queue/useQueue';
import { haptic } from '../shared/haptics';
import { useFormTab } from '../shared/tabs';

const NONE: ItemView[] = [];

/** What is asked for, what fits it, and what the matches have chosen out of that. */
export function useKitchen(props: ListFormProps) {
  const { items, todo, done, next, actions } = props;
  const rest = props.rest ?? NONE;
  const still = useReducedMotion();
  const tabs = useFormTab(props);
  const [filter, setFilter] = useState<RecipeFilter>(NO_RECIPE_FILTER);

  /** There is something to go by: a list of pubs has neither times nor ingredients. */
  const canSort = useMemo(() => items.some((item) => hasRecipe(item) || totalMinutes(item) !== undefined), [items]);
  const asking = canSort && isRecipeFilterOn(filter);
  const larder = useMemo(() => ingredientsIn(items), [items]);
  const names = useMemo(() => new Map(larder.map(({ key, label }) => [key, label])), [larder]);

  const sifted = useMemo(() => {
    const by = asking ? filter : NO_RECIPE_FILTER;
    return { todo: siftRecipes(todo, by), done: siftRecipes(done, by) };
  }, [asking, filter, todo, done]);

  const fitting = useMemo(() => [...sifted.todo.fits, ...sifted.done.fits], [sifted]);
  const restIds = useMemo(() => new Set(rest.map(({ id }) => id)), [rest]);
  /** What a match can choose from: of a ready-made set, what is on the shortlist if anything is. */
  const choices = useMemo(() => {
    const mine = sifted.todo.fits.filter(({ id }) => !restIds.has(id));
    return mine.length > 0 ? mine : sifted.todo.fits;
  }, [sifted, restIds]);
  const pick = (pool: PickPool = 'todo') => {
    const from = new Set((pool === 'done' ? sifted.done.fits : choices).map(({ id }) => id));
    if (from.size === 0) return null;
    // The host picks from the shortlist while there is one, and none of that may fit.
    if (pool === 'todo' && choices.every(({ id }) => restIds.has(id))) pool = 'undone';
    // The host never offers one twice until all have come up, so this ends.
    for (let tries = items.length * 2 + 2; tries > 0; tries--) {
      const item = actions.pick(pool);
      if (!item) return null;
      if (from.has(item.id)) return item;
    }
    return null;
  };
  const queue = useQueue(
    { ...props, items: fitting, todo: sifted.todo.fits, done: sifted.done.fits, next: sifted.todo.fits[0] ?? null, actions: { ...actions, pick } },
    { steps: still ? 0 : 8, firstStepMs: 90, lastStepMs: 260, onStep: haptic.step, onReveal: haptic.thud },
  );
  return {
    still, tabs, filter, setFilter, canSort, asking, larder, sifted, queue, restIds, choices, next,
    nameOf: (key: string) => names.get(key) ?? key,
    clear: () => setFilter(NO_RECIPE_FILTER),
  };
}

export type Kitchen = ReturnType<typeof useKitchen>;
