import { useLocalSearchParams } from 'expo-router';

import { StatsView } from '@/ui/listviews/stats/StatsView';

export default function ListStatsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <StatsView key={id} listId={id} />;
}
