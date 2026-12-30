import { useEffect, useRef, useState } from 'react';

import { avatarById, titleById } from '@/core/rewards';
import { demoCompanyOf, getBackend } from '@/services/backend';
import { refreshRewards, setSettingUp, useCountsExamples, useRewardsStore } from '@/state/rewards';
import { useSession } from '@/state/session';
import { useCommunity, useFriends, useGroups, useRequests } from '@/state/social';
import { quietly } from '@/ui/rewards/quietly';
import { setFriendsBadge } from '@/ui/shell/badges';

/** Long enough for the first screen to be up before anything is asked. */
const SETTLE_MS = 2500;

/**
 * Tells the rewards what only the backend knows, and the tab bar how many
 * requests are waiting. Mount `<SocialRewards />` once, in the root layout,
 * inside the providers. It draws nothing, and for guests it does nothing.
 *
 * Not told: the number of comments, which the backend does not offer. Nor the
 * friends and shared lists every new demo account is given, which nobody did.
 */
export function SocialRewards(): React.ReactNode {
  const userId = useSession((state) => (state.status === 'signed-in' ? state.session?.userId : undefined));
  const signingUp = useSession((state) => state.status === 'onboarding');
  useEffect(() => setSettingUp(signingUp), [signingUp]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!userId) {
      setFriendsBadge(0);
      return;
    }
    const timer = setTimeout(() => setReady(true), SETTLE_MS);
    return () => {
      clearTimeout(timer);
      setReady(false);
    };
  }, [userId]);
  return userId && ready ? <Telling key={userId} /> : null;
}

function Telling() {
  useSocialRewards();
  return null;
}

export function useSocialRewards(): void {
  const friends = useFriends().data;
  const groups = useGroups().data;
  const received = useRequests().data?.received.length ?? 0;
  const published = useCommunity({ authorId: 'me' });
  const saved = published.status === 'ready' ? published.items.reduce((sum, list) => sum + (list.takenCount ?? 0), 0) : undefined;
  const examples = useCountsExamples();
  const given = examples ? null : demoCompanyOf(getBackend());
  const lists = groups
    ?.filter((group) => group.myRole !== 'invited')
    .reduce((sum, group) => sum + group.lists.filter(({ listId }) => !given?.groupLists.get(group.id)?.has(listId)).length, 0);
  const count = friends?.filter(({ id }) => !given?.friendIds.has(id)).length;
  const known = useRef<Set<string> | null>(null);

  useEffect(() => setFriendsBadge(received), [received]);

  const told = useRef(new Set<string>());
  const toldWith = useRef(examples);
  useEffect(() => {
    // The switch changes what counts, not what anybody did: no ceremony for it.
    if (toldWith.current !== examples) told.current.clear();
    toldWith.current = examples;
    const { setSocial } = useRewardsStore.getState();
    // Only what is known: a missing number leaves the last one as it was.
    for (const [name, value] of Object.entries({ friends: count, groupLists: lists, savedByOthers: saved })) {
      if (value === undefined) continue;
      // The first answer is how things already stood, so it is not celebrated.
      if (told.current.has(name)) setSocial({ [name]: value });
      else quietly(() => setSocial({ [name]: value }));
      told.current.add(name);
    }
  }, [count, lists, saved, examples]);

  // A title or avatar that only the examples had earned comes off the profile too.
  const allTold = count !== undefined && lists !== undefined && saved !== undefined;
  useEffect(() => {
    const { profile, updateProfile } = useSession.getState();
    if (!allTold || !profile) return;
    const { titles, avatars } = refreshRewards();
    const { titleId, avatarId } = useRewardsStore.getState();
    const change = {
      ...(profile.titleId && titleById(profile.titleId) && !titles.includes(profile.titleId) ? { titleId } : {}),
      ...(profile.avatarId && avatarById(profile.avatarId) && !avatars.includes(profile.avatarId) ? { avatarId } : {}),
    };
    if (Object.keys(change).length > 0) void updateProfile(change);
  }, [allTold, examples]);

  useEffect(() => {
    if (!friends) return;
    const before = known.current;
    known.current = new Set([...(before ?? []), ...friends.map((friend) => friend.id)]);
    // The friends found the first time were made before now.
    if (!before) return;
    for (const friend of friends) {
      if (!before.has(friend.id)) useRewardsStore.getState().record({ type: 'made-friend', at: Date.now() });
    }
  }, [friends]);
}
