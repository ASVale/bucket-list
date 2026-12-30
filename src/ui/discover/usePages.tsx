import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import type { CommunityListSummary } from '@/services/backend/types';
import { useCommunity, type CommunityFilter, type PagedResource } from '@/state/social';
import { font } from '@/theme/fonts';

import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { shop } from './look';

export interface Pages {
  lists: PagedResource<CommunityListSummary>;
  shown: readonly CommunityListSummary[];
  page: number;
  /** Pages known about so far. */
  count: number;
  hasNext: boolean;
  goTo(page: number): Promise<void>;
}

/**
 * Community lists a numbered page at a time, newest first. More are fetched
 * only when someone turns the page: never by scrolling.
 */
export function usePages(filter: Omit<CommunityFilter, 'sort'>, perPage: number): Pages {
  const lists = useCommunity({ ...filter, sort: 'new' });
  const [wanted, setWanted] = useState(0);
  const count = Math.max(1, Math.ceil(lists.items.length / perPage));
  const page = Math.min(wanted, count - 1);
  return {
    lists,
    shown: lists.items.slice(page * perPage, (page + 1) * perPage),
    page,
    count,
    hasNext: page < count - 1 || lists.hasMore,
    goTo: async (next) => {
      // The last page known may be only part full until more has been fetched.
      if (lists.hasMore && (next + 1) * perPage > lists.items.length) await lists.loadMore();
      setWanted(Math.max(0, next));
    },
  };
}

/** "Before  1 2 3  Next" */
export function Pager({ pages, onTurn }: { pages: Pages; onTurn?: () => void }) {
  const { page, count, hasNext, lists } = pages;
  if (count === 1 && !hasNext) return null;
  const turn = async (to: number) => {
    haptic.step();
    await pages.goTo(to);
    onTurn?.();
  };
  const from = Math.max(0, Math.min(page - 2, count - 5));
  const numbers = Array.from({ length: Math.min(5, count) }, (_, index) => from + index);
  return (
    <View style={styles.pager} accessibilityLabel="Pages">
      {page > 0 ? <Turn label="Before" spoken="Page before" onPress={() => void turn(page - 1)} /> : null}
      {numbers.map((index) => (
        <Turn key={index} label={String(index + 1)} spoken={`Page ${index + 1}`} on={index === page} onPress={() => void turn(index)} />
      ))}
      {lists.loadingMore ? <ActivityIndicator color={shop.onWall} accessibilityLabel="Fetching the next page" style={styles.turn} />
        : hasNext ? <Turn label="Next" spoken="Next page" onPress={() => void turn(page + 1)} /> : null}
    </View>
  );
}

function Turn({ label, spoken, on = false, onPress }: { label: string; spoken: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      aria-selected={on}
      aria-disabled={on}
      disabled={on}
      onPress={onPress}
      style={({ pressed }) => [styles.turn, { opacity: pressed ? 0.5 : 1 }]}>
      {on ? <Sketch mark="ring" color={colors.ink} strokeWidth={1.8} seed={3} /> : null}
      <Text style={[styles.text, !on && styles.link]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pager: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: space.xs, marginVertical: space.sm },
  turn: { minWidth: minTouch, minHeight: minTouch, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: font.mono.bold, fontSize: 15, lineHeight: 21, color: colors.ink },
  link: { fontFamily: font.mono.medium, textDecorationLine: 'underline' },
});
