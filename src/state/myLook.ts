/**
 * The avatar and title you wear: the one answer to "what do I look like?".
 *
 * Sign-up and `/me/avatar` both save to the profile, which is what other people
 * see, so the profile decides. What the rewards store holds is the choice kept
 * on this device, for before there is a profile or when it says nothing.
 * Draw your own avatar from here, never from either store directly.
 */
import { avatarById, DEFAULT_AVATAR, DEFAULT_TITLE, titleById } from '@/core/rewards';

import { useRewardsStore } from './rewards';
import { useSession } from './session';

const avatarOf = (mine: string | null | undefined, kept: string | null | undefined) =>
  mine && avatarById(mine) ? mine : (kept ?? DEFAULT_AVATAR);

export function useMyAvatar(): string {
  const mine = useSession((state) => state.profile?.avatarId);
  const kept = useRewardsStore((state) => state.avatarId);
  return avatarOf(mine, kept);
}

/** The same, outside a component. */
export function myAvatar(): string {
  return avatarOf(useSession.getState().profile?.avatarId, useRewardsStore.getState().avatarId);
}

export function useMyTitle(): string {
  const mine = useSession((state) => state.profile?.titleId);
  const kept = useRewardsStore((state) => state.titleId);
  return mine && titleById(mine) ? mine : (kept ?? DEFAULT_TITLE);
}
