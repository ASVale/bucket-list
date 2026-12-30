import { useLocalSearchParams } from 'expo-router';

import { ComparePage } from '@/ui/social/ComparePage';

export default function CompareScreen() {
  const { id, listId } = useLocalSearchParams<{ id: string; listId: string }>();
  return <ComparePage personId={id} listId={listId} />;
}
