import { useLocalSearchParams } from 'expo-router';

import { CookRecipe } from '@/ui/recipes/CookRecipe';

export default function CookRecipeRoute() {
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  return <CookRecipe listId={id} itemId={itemId} />;
}
