import { useLocalSearchParams } from 'expo-router';

import { EditRecipe } from '@/ui/recipes/EditRecipe';

export default function EditRecipeRoute() {
  const { id, itemId, paste } = useLocalSearchParams<{ id: string; itemId: string; paste?: string }>();
  return <EditRecipe listId={id} itemId={itemId} paste={paste === '1'} />;
}
