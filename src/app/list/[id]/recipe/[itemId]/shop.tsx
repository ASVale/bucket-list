import { useLocalSearchParams } from 'expo-router';

import { ShopFromRecipe } from '@/ui/recipes/ShopFromRecipe';

export default function ShopFromRecipeRoute() {
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  return <ShopFromRecipe listId={id} itemId={itemId} />;
}
