import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import type { CommunityListSummary } from '@/services/backend/types';
import { useCollection } from '@/state/useList';
import { font } from '@/theme/fonts';

import { miniatureFor } from '../launcher/miniatures';
import { Lined } from '../Lined';
import { Sketch } from '../sketch/Sketch';
import { PencilTick } from '../social/bits';
import { BucketLoad } from '../brand/BucketLoad';
import { colors, space } from '../tokens';
import { colourOf } from './look';
import { objectHeight, listLook } from './objects';
import { countLine, inRows, spokenList } from './words';

const GAP = 14;
/** How tall the coloured ground behind a list's picture is. */
const COVER = 140;
/** About what a cover's name and line take. */
const WORDS = 69;
/** Across a phone, one after the other: two whole ones and the edge of a third. */
const IN_A_ROW = 152;

/** How many stand side by side in a grid. Never fewer than two. */
export const across = (width: number) => Math.max(2, Math.floor((width + GAP) / 172));

/** Tells the page where each list is, so that it can be kept in view. */
export const Standing = createContext<(place: string, node: ViewInstance | null) => void>(() => {});

export interface CoversProps {
  /** Tells this part from others that may hold the same list. */
  name: string;
  lists: readonly CommunityListSummary[];
  width: number;
  onOpen: (id: string, place: string) => void;
  /** The one open beside them. */
  opened?: string | null;
  /** Something to say under it instead of who made it. */
  noteFor?: (list: CommunityListSummary) => string | undefined;
  /** Comes after the last list. */
  extra?: ReactNode;
  /** On a phone: one line to slide along, out to both edges of the page. */
  slides?: { gutter: number };
}

/** Lists by their pictures, each on its topic's colour with its name beneath. */
export function Covers({ name, lists, width, onOpen, opened, noteFor, extra, slides }: CoversProps) {
  const columns = across(width);
  const cell = slides ? IN_A_ROW : (width - GAP * (columns - 1)) / columns;
  const things: ReactNode[] = lists.map((list) => (
    <Cover key={list.id} place={`${name}:${list.id}`} list={list} width={cell} onOpen={onOpen} opened={opened === list.id} note={noteFor?.(list)} />
  ));
  if (extra) things.push(<View key="extra" style={{ width: cell }}>{extra}</View>);
  if (slides) return <Sliding gutter={slides.gutter}>{things}</Sliding>;
  return (
    <View style={styles.rows}>
      {inRows(things, columns).map((row, index) => <View key={index} style={styles.row}>{row}</View>)}
    </View>
  );
}

function Sliding({ gutter, children }: { gutter: number; children: ReactNode }) {
  return (
    <ScrollView
      horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      style={{ marginHorizontal: -gutter }} contentContainerStyle={[styles.row, { paddingHorizontal: gutter }]}>
      {children}
    </ScrollView>
  );
}

function Cover({ place, list, width, onOpen, opened, note }: {
  place: string; list: CommunityListSummary; width: number; onOpen: (id: string, place: string) => void; opened: boolean; note?: string;
}) {
  const reduced = useReducedMotion();
  const press = useSharedValue(0);
  const have = useCollection(list.id) !== undefined;
  const look = useMemo(() => listLook(list), [list]);
  const stands = useContext(Standing);
  const here = useCallback((node: ViewInstance | null) => stands(place, node), [stands, place]);
  const { Component } = miniatureFor(list.formId);
  // The app's own lists are most of them, so only a person's name is worth the room.
  const by = note ?? (list.official || !list.author ? null : `by ${list.author.displayName}`);
  return (
    <Pressable
      ref={here}
      accessibilityRole="button"
      aria-selected={opened}
      accessibilityLabel={spokenList(list, have, note)}
      accessibilityHint="Shows what is on it"
      onPressIn={() => {
        haptic.tap();
        if (!reduced) press.set(withTiming(1, { duration: 150 }));
      }}
      onPressOut={() => press.set(withSpring(0, { damping: 13, stiffness: 190 }))}
      onPress={() => onOpen(list.id, place)}
      style={({ pressed }) => ({ width, opacity: reduced && pressed ? 0.7 : 1 })}>
      <View style={[styles.cover, { backgroundColor: colourOf(list) }, opened && styles.opened]}>
        <Component
          collection={look.collection} stats={null} next={null} latest={look.done[0] ?? null} compact
          width={Math.min(170, width - 24)} height={objectHeight(list.formId, COVER - 26)} press={press}
        />
      </View>
      <View style={styles.words}>
        <Lined style={styles.title} numberOfLines={3}>{list.title}</Lined>
        <Text style={styles.small}>{countLine(list.itemCount, list.wording)}</Text>
        {by ? <Lined style={styles.small} numberOfLines={2}>{by}</Lined> : null}
        {have ? (
          <View style={styles.have}>
            <PencilTick size={13} />
            <Text style={[styles.small, styles.haveText]}>In your lists</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/** While the lists are fetched: the logo being written, in the room they will take. */
export function BlankCovers({ rows = 1, label }: { rows?: number; label: string }) {
  return <BucketLoad label={label} height={rows * (COVER + WORDS) + (rows - 1) * space.xl} />;
}

/** Where a list of yours could go. */
export function AddCover({ label, text, onPress }: { label: string; text: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <View style={styles.cover}>
        <Sketch mark="box" dashed color={colors.pencil} seed={6} />
        <Svg width={34} height={34} viewBox="0 0 30 30">
          <Path d="M15 4Q14 15 15 26M4 15Q15 14 26 15.4" stroke={colors.ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        </Svg>
      </View>
      <View style={styles.words}>
        <Text style={styles.title}>{label}</Text>
        <Text style={styles.small}>{text}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rows: { gap: space.xl },
  row: { flexDirection: 'row', gap: GAP },
  cover: { height: COVER, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  opened: { boxShadow: `0px 0px 0px 3px ${colors.paper}, 0px 0px 0px 6px ${colors.ink}` },
  words: { paddingTop: 9 },
  title: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 19, letterSpacing: -0.2, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: '#5E594F' },
  have: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  haveText: { fontFamily: font.inter.semibold, color: '#25634A' },
});
