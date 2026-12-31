import { useLocalSearchParams } from 'expo-router';

import { SectionPage } from '@/ui/discover/SectionPage';

export default function SectionScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <SectionPage key={key} section={key} />;
}
