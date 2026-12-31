import type { PersonCard } from '@/services/backend/types';
import { useMyAvatar } from '@/state/myLook';
import { useSession } from '@/state/session';

/** You, as others see you. Null until you have a username. */
export function useMe(): PersonCard | null {
  const profile = useSession((state) => state.profile);
  const avatarId = useMyAvatar();
  if (!profile?.username) return null;
  const { id, username, displayName, titleId } = profile;
  return { id, username, displayName: displayName || username, avatarId, titleId };
}
