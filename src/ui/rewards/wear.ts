import { useCallback } from 'react';

import { haptic } from '@/forms/shared/haptics';
import type { BackendError } from '@/services/backend/types';
import { useRewardsStore } from '@/state/rewards';
import { useSession } from '@/state/session';

export type Wearable = { kind: 'title' | 'avatar'; id: string };

/**
 * Put on a title or an avatar: kept here at once, then saved to the profile. If
 * the profile will not take it, it is taken off again and the reason returned,
 * so what this shows and what friends see never differ.
 */
export function useWear(): (thing: Wearable) => Promise<BackendError | null> {
  return useCallback(async ({ kind, id }) => {
    const store = useRewardsStore.getState();
    const before = kind === 'title' ? store.titleId : store.avatarId;
    const worn = kind === 'title' ? store.chooseTitle(id) : store.chooseAvatar(id);
    if (!worn) {
      haptic.warned();
      return { kind: 'failed' };
    }
    haptic.thud();
    if (!useSession.getState().session) return null;
    const result = await useSession.getState().updateProfile(kind === 'title' ? { titleId: id } : { avatarId: id });
    if (result.ok) return null;
    if (kind === 'title') store.chooseTitle(before);
    else store.chooseAvatar(before);
    haptic.warned();
    return result.error;
  }, []);
}
