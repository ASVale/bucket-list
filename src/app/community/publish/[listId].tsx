import { useLocalSearchParams } from 'expo-router';

import { PublishPage } from '@/ui/discover/Publish';

export default function PublishScreen() {
  const { listId } = useLocalSearchParams<{ listId: string }>();
  return <PublishPage key={listId} listId={listId} />;
}
