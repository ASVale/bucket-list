import { useLocalSearchParams } from 'expo-router';

import { ListSettings } from '@/ui/listsettings/ListSettings';

export default function ListSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ListSettings key={id} listId={id} />;
}
