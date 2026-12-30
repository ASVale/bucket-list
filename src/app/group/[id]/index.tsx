import { useLocalSearchParams } from 'expo-router';

import { SugarPaper, useBack } from '@/ui/social/bits';
import { FriendsScreen } from '@/ui/social/FriendsScreen';
import { useBelongsInTab } from '@/ui/social/paths';

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const back = useBack();
  if (useBelongsInTab({ group: id })) return <SugarPaper />;
  return <FriendsScreen selected={{ group: id }} onBack={back} />;
}
