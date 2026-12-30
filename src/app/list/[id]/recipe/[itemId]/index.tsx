import { useLocalSearchParams } from 'expo-router';

import { RecipePage } from '@/ui/recipes/RecipePage';

export default function RecipeRoute() {
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  return <RecipePage listId={id} itemId={itemId} />;
}
