import { useLocalSearchParams } from 'expo-router';

import { ShelfPage } from '@/ui/discover/ShelfPage';

export default function ShelfScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <ShelfPage key={key} shelf={key} />;
}
