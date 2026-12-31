import { useRootNavigationState } from 'expo-router';
import { useState } from 'react';

import type { TabName } from './badges';
import { ownerOf } from './screens';

interface Place {
  index?: number;
  routes: readonly { key?: string; name: string; state?: unknown }[];
}

/**
 * Which tab is in front, seen from anywhere: the one a page was opened from
 * stays in front while that page is over it. A page opened by its address has
 * the first tab behind it, where nobody has been; that one goes by whose it is
 * (`ownerOf`), and keeps it for as long as it is there.
 */
export function frontTab(): (root: Place | undefined) => TabName {
  const been = new Set<string | undefined>();
  const kept = new Map<string | undefined, TabName>();
  return (root) => {
    const stack = root?.routes[0]?.name === '__root' ? (root.routes[0].state as Place | undefined) : root;
    if (!stack?.routes.length) return 'index';
    // Past the index are screens got ready ahead of time.
    const routes = stack.routes.slice(0, (stack.index ?? stack.routes.length - 1) + 1);
    const at = routes.findLastIndex(({ name }) => name === '(tabs)');
    const tabs = routes[at]?.state as Place | undefined;
    const behind = (tabs?.routes[tabs.index ?? tabs.routes.length - 1]?.name ?? 'index') as TabName;
    const over = routes[at + 1];
    if (!over) {
      been.add(routes[at].key);
      return behind;
    }
    const tab = kept.get(over.key) ?? (at >= 0 && been.has(routes[at].key) ? behind : ownerOf(over.name));
    kept.set(over.key, tab);
    return tab;
  };
}

export function useFrontTab(): TabName {
  const [front] = useState(frontTab);
  return front(useRootNavigationState());
}
