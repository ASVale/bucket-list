import { useLocalSearchParams } from 'expo-router';

import { TimelineView } from '@/ui/listviews/timeline/TimelineView';

export default function ListTimelineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TimelineView key={id} listId={id} />;
}
