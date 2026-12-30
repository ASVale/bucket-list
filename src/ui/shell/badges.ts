import { useMemo } from 'react';
import { create } from 'zustand';

import { usePendingCount } from '@/state/rewards';

export type TabName = 'index' | 'discover' | 'friends' | 'me';

/** Tabs with something new behind them, and how many. */
export type TabBadges = Partial<Record<TabName, number>>;

const useCounts = create<{ friends: number }>()(() => ({ friends: 0 }));

/**
 * The friends tab says how many requests are waiting:
 * `setFriendsBadge(requests.received.length)` whenever they have been loaded,
 * and 0 on signing out. It is told rather than asking, so that nothing about
 * other people is loaded just to draw the tab bar.
 */
export const setFriendsBadge = (count: number) => useCounts.setState({ friends: count });

/** What to mark on the tab bar and the side rail. */
export function useTabBadges(): TabBadges {
  const friends = useCounts((state) => state.friends);
  const me = usePendingCount();
  return useMemo(() => ({ friends, me }), [friends, me]);
}
