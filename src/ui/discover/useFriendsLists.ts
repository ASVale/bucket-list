import type { CommunityListSummary } from '@/services/backend/types';
import { useCommunityList, useFriends, useProfile } from '@/state/social';

import { firstName, sentenceList } from '../social/words';

/**
 * What friends are keeping: which named friends, never how many people. The
 * first six friends and up to six of their lists are looked at. Hooks cannot
 * be called in a loop of changing length, so there are always six of each.
 */
export function useFriendsLists() {
  const friends = useFriends();
  const id = (index: number) => friends.data?.[index]?.id;
  const profiles = [
    useProfile(id(0)), useProfile(id(1)), useProfile(id(2)),
    useProfile(id(3)), useProfile(id(4)), useProfile(id(5)),
  ];

  const names = new Map<string, { title: string; names: string[] }>();
  for (const { data } of profiles) {
    for (const list of data?.lists ?? []) {
      const kept = names.get(list.listId) ?? { title: list.title, names: [] };
      kept.names.push(firstName(data!.displayName));
      names.set(list.listId, kept);
    }
  }
  const asked = Math.min(6, friends.data?.length ?? 0);
  const known = profiles.slice(0, asked).every((one) => one.data || one.error);
  // By title: how many friends keep a list must not decide where it stands.
  const ids = known ? [...names].sort(([, a], [, b]) => (a.title < b.title ? -1 : 1)).map(([listId]) => listId) : [];

  // A friend's list may be their own and not in the shop: those are left out.
  const found = [
    useCommunityList(ids[0]), useCommunityList(ids[1]), useCommunityList(ids[2]),
    useCommunityList(ids[3]), useCommunityList(ids[4]), useCommunityList(ids[5]),
  ];
  const looked = found.slice(0, ids.length).every((one) => one.data || one.error);
  const lists: CommunityListSummary[] = found.flatMap(({ data }) => (data ? [data] : []));

  return {
    status: friends.error && !friends.data ? ('error' as const)
      : !friends.data || !known || !looked ? ('loading' as const)
      : lists.length === 0 ? ('empty' as const) : ('ready' as const),
    error: friends.error,
    refresh: friends.refresh,
    hasFriends: (friends.data?.length ?? 0) > 0,
    lists,
    noteFor: (list: CommunityListSummary) => {
      const who = names.get(list.id)?.names ?? [];
      const said = who.length > 3 ? [...who.slice(0, 2), 'other friends'] : who;
      return said.length > 0 ? `${sentenceList(said)} ${who.length === 1 ? 'has' : 'have'} this` : undefined;
    },
  };
}
