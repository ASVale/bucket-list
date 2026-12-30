import IconChartLine from '@tabler/icons-react-native/IconChartLine';
import IconList from '@tabler/icons-react-native/IconList';
import IconMap2 from '@tabler/icons-react-native/IconMap2';
import IconRulerMeasure from '@tabler/icons-react-native/IconRulerMeasure';
import IconSettings from '@tabler/icons-react-native/IconSettings';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';

import type { CollectionId, Item } from '@/core';
import type { ListViewLink } from '@/forms/contract';

/** Whether anything on a list can be put on the map. */
export const hasPlaces = (items: readonly Item[]) =>
  items.some(
    ({ lat, lng, facts }) => (lat !== undefined && lng !== undefined) || Boolean(facts?.iso2),
  );

/**
 * The views of a list, for `ViewTabs`. The list itself stays at the bottom of
 * the stack: the first other view goes on top of it, and moving between the
 * others swaps one for the next, so "back" always means the list.
 */
export function useListViews(
  collectionId: CollectionId,
  current: ListViewLink['id'],
  mappable: boolean,
): ListViewLink[] {
  const router = useRouter();
  return useMemo(() => {
    const base = `/list/${collectionId}` as const;
    const go = (view: 'map' | 'timeline' | 'stats' | 'settings') => () => {
      if (view === current) return;
      if (current === 'list') router.push(`${base}/${view}`);
      else router.replace(`${base}/${view}`);
    };
    const views: ListViewLink[] = [
      {
        id: 'list',
        label: 'List',
        icon: IconList,
        // Straight to the plain side: that is the page the tabs belong to.
        onPress: () => {
          if (current !== 'list') router.dismissTo(`${base}?side=back`);
        },
      },
    ];
    if (mappable) views.push({ id: 'map', label: 'Map', icon: IconMap2, onPress: go('map') });
    views.push(
      { id: 'timeline', label: 'Timeline', icon: IconRulerMeasure, onPress: go('timeline') },
      { id: 'stats', label: 'Stats', icon: IconChartLine, onPress: go('stats') },
      { id: 'settings', label: 'Settings', icon: IconSettings, onPress: go('settings') },
    );
    return views;
  }, [router, collectionId, current, mappable]);
}
