import { useLocalSearchParams } from 'expo-router';

import { Together } from '@/ui/together/Together';

/** `?section=Mains` opens with that section of the list already chosen. */
export default function ListTogetherScreen() {
  const { id, section } = useLocalSearchParams<{ id: string; section?: string }>();
  return <Together key={id} listId={id} section={section} />;
}
