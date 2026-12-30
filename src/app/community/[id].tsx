import { useLocalSearchParams } from 'expo-router';

import { ListRoute } from '@/ui/discover/ListRoute';

export default function CommunityListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ListRoute id={id} />;
}
