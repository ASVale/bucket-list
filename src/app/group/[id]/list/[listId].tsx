import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

import { useStore } from '@/state/store';
import { openedAs } from '@/ui/social/group/view';
import { groupPath } from '@/ui/social/paths';
import { listPath } from '@/ui/shell/openOnList';

/** Where a group's lists used to be. Each is an ordinary list now, at an ordinary list's address. */
export default function OldGroupListScreen() {
  const { id, listId } = useLocalSearchParams<{ id: string; listId: string }>();
  const hydrated = useStore((state) => state.hydrated);
  const now = useStore((state) => openedAs(state.meta, id, listId));
  if (!hydrated) return null;
  return <Redirect href={(now ? listPath(now) : groupPath(id)) as Href} />;
}
