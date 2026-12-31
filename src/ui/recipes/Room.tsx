import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';

import type { CollectionId, ItemId, ItemView, RecipeDetails } from '@/core';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';

import { MissingCard } from '../sheets/MissingCard';
import { useRecipe } from './useRecipe';
import { BucketScreen } from '@/ui/brand/BucketLoad';

const LETTERING = [
  font.caveat.semibold, font.caveat.bold, font.courier.bold, font.inter.medium, font.inter.semibold, font.inter.bold, font.mono.bold,
] as const;

export interface AtHand {
  list: ListState;
  item: ItemView;
  recipe: RecipeDetails | undefined;
}

/** What every recipe page does before it has anything to show. */
export function Room({ listId, itemId, children }: { listId: CollectionId; itemId: ItemId; children: (at: AtHand) => ReactNode }) {
  const router = useRouter();
  const found = useRecipe(listId, itemId);
  const lettered = useFontsReady(LETTERING);
  if (found.state === 'missing') {
    return (
      <MissingCard
        eyebrow="Nothing in the tin"
        title="This card is blank"
        text="There is no dish by that name on this list. It may have been taken off."
        onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
    );
  }
  return (
    <>
      <StatusBar style="light" />
      {found.state !== 'found' || !lettered ? <BucketScreen label="Finding the recipe" quiet dark backdrop="#80512E" /> : children(found)}
    </>
  );
}

export const paths = (listId: CollectionId, itemId: ItemId) => {
  const recipe = `/list/${listId}/recipe/${itemId}`;
  return { recipe, edit: `${recipe}/edit`, cook: `${recipe}/cook`, shop: `${recipe}/shop`, card: `/list/${listId}/item/${itemId}` };
};

