import { memo, useCallback, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { ItemView } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { PAINTED } from '@/ui/a11y/textScale';

import type { DressWords, MapDress } from '../dress';
import { pinArt } from '../pins/art';
import { SvgArt } from '../pins/SvgArt';
import { Icon } from './icons';

export interface PlaceListProps {
  dress: MapDress;
  words: DressWords;
  items: readonly ItemView[];
  /** Items the map has nowhere to draw. They are listed, never dropped. */
  offMap: readonly ItemView[];
  nextId: string | null;
  selectedId: string | null;
  onSelect(item: ItemView): void;
  bottomInset?: number;
}

const ROW = 58;

const Row = memo(function Row(props: {
  dress: MapDress;
  words: DressWords;
  item: ItemView;
  next: boolean;
  selected: boolean;
  placed: boolean;
  onSelect(item: ItemView): void;
}) {
  const { dress, words, item, next, selected, placed, onSelect } = props;
  const { chrome, type } = dress;
  const art = useMemo(() => pinArt(dress, item, next), [dress, item, next]);
  const lines = useWindowDimensions().fontScale > 1 ? 2 : 1;
  const done = item.status === 'done';
  const state = done ? words.done : next ? words.next : words.todo;
  const when = done ? dayMonthYear(item.doneAt) : '';
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={selected}
      accessibilityLabel={`${item.title}${item.subtitle ? `, ${item.subtitle}` : ''}, ${state}${when ? `, ${when}` : ''}`}
      accessibilityHint={placed ? 'Shows it on the map' : 'Opens it'}
      onPress={() => onSelect(item)}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: chrome.edge, backgroundColor: selected ? chrome.edge : pressed ? chrome.edge : 'transparent' },
      ]}>
      <View style={styles.art}>
        <SvgArt art={art} size={30} />
      </View>
      <View style={styles.words}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={lines} style={[styles.title, { fontFamily: type.label, color: chrome.ink }]}>
          {item.title}
        </Text>
        {item.subtitle || when ? (
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={lines} style={[styles.sub, { fontFamily: type.label, color: chrome.soft }]}>
            {[item.subtitle, when].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </View>
      <View style={styles.state}>
        {done ? <Icon name="tick" color={chrome.done} size={16} weight={2.6} /> : next ? <Icon name="flag" color={chrome.next} size={16} /> : null}
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.stateText, { fontFamily: type.strong, color: done ? chrome.done : next ? chrome.next : chrome.todo }]}>{state}</Text>
      </View>
    </Pressable>
  );
});

/** The same places as the map, as a list anyone can read down. */
export function PlaceList(props: PlaceListProps) {
  const { dress, words, items, offMap, nextId, selectedId, onSelect, bottomInset = 0 } = props;
  const { chrome, type } = dress;
  const off = useMemo(() => new Set(offMap.map((item) => item.id)), [offMap]);
  // What the map shows first, then what it cannot.
  const rows = useMemo(() => [...items.filter((item) => !off.has(item.id)), ...items.filter((item) => off.has(item.id))], [items, off]);
  const firstOff = rows.findIndex((item) => off.has(item.id));

  const renderItem = useCallback(
    ({ item, index }: { item: ItemView; index: number }) => (
      <>
        {index === firstOff ? (
          <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" style={[styles.heading, { fontFamily: type.strong, color: chrome.soft, borderBottomColor: chrome.edge }]}>
            Not on the map
          </Text>
        ) : null}
        <Row dress={dress} words={words} item={item} next={item.id === nextId} selected={item.id === selectedId} placed={!off.has(item.id)} onSelect={onSelect} />
      </>
    ),
    [chrome.edge, chrome.soft, dress, firstOff, nextId, off, onSelect, selectedId, type.strong, words],
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      initialNumToRender={14}
      windowSize={7}
      contentContainerStyle={{ paddingBottom: bottomInset + 12 }}
      ListEmptyComponent={
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.empty, { fontFamily: type.label, color: chrome.soft }]}>Nothing to show with this filter.</Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  row: { minHeight: ROW, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  art: { width: 34, alignItems: 'center' },
  words: { flex: 1 },
  title: { fontSize: 15.5, lineHeight: 20 },
  sub: { fontSize: 12.5, lineHeight: 17 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stateText: { fontSize: 12, lineHeight: 16 },
  heading: { fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', paddingHorizontal: 14, paddingTop: 18, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  empty: { fontSize: 14, padding: 20, textAlign: 'center' },
});
