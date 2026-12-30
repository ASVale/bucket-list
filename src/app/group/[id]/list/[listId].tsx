import { useLocalSearchParams } from 'expo-router';

import { GroupLedger } from '@/ui/social/GroupLedger';

export default function GroupListScreen() {
  const { id, listId } = useLocalSearchParams<{ id: string; listId: string }>();
  return <GroupLedger groupId={id} listId={listId} />;
}
