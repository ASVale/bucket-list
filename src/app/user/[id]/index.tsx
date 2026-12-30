import { useLocalSearchParams } from 'expo-router';

import { SugarPaper, useBack } from '@/ui/social/bits';
import { FriendsScreen } from '@/ui/social/FriendsScreen';
import { useBelongsInTab } from '@/ui/social/paths';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const back = useBack();
  if (useBelongsInTab({ person: id })) return <SugarPaper />;
  return <FriendsScreen selected={{ person: id }} onBack={back} />;
}
