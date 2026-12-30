import { useLocalSearchParams } from 'expo-router';

import { EditItems } from '@/ui/listsettings/edit/EditItems';

export default function EditItemsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditItems key={id} listId={id} />;
}
