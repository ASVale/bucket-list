import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import type { CommunityListSummary } from '@/services/backend/types';
import { useCollection } from '@/state/useList';
import { font } from '@/theme/fonts';

import { miniatureFor } from '../launcher/miniatures';
import { Sketch } from '../sketch/Sketch';
import { PencilTick } from '../social/bits';
import { colors, space } from '../tokens';
import { SHELF, shop } from './look';
import { objectHeight, shelfLook } from './objects';
import { countLine, inRows, makerLine, spokenList } from './words';
import { Lined } from '../Lined';

/** How many objects stand side by side. Never fewer than two. */
export const across = (width: number) => Math.max(2, Math.floor((width + space.md) / 172));

/** The plank itself, seen a little from above. */
export function Board({ top = SHELF.object }: { top?: number }) {
  return (
    <View pointerEvents="none" style={[styles.board, { top }]}>
      <View style={styles.boardTop} />
      <View style={styles.boardFront}>
        <Svg width="100%" height={13} preserveAspectRatio="none" viewBox="0 0 300 13">
          <Path d="M0 4Q80 2 150 5T300 4M20 9Q120 7 200 10T300 9" stroke={shop.woodDark} strokeWidth={0.7} opacity={0.45} fill="none" />
        </Svg>
      </View>
    </View>
  );
}

/** One row of things standing on a board, with their tags hung below it. */
function ShelfRow({ children, columns }: { children: ReactNode[]; columns: number }) {
  return (
    <View style={styles.row}>
      <Board />
      {children}
      {Array.from({ length: Math.max(0, columns - children.length) }, (_, index) => (
        <View key={`gap${index}`} style={styles.cell} />
      ))}
    </View>
  );
}

/** Tells the shop where each object stands, by shelf and list. */
export const Standing = createContext<(place: string, node: ViewInstance | null) => void>(() => {});

export interface ShelvesProps {
  /** Tells this shelf from others that may hold the same list. */
  name: string;
  lists: readonly CommunityListSummary[];
  width: number;
  onOpen: (id: string, place: string) => void;
  /** The one lying open beside the shelves. */
  opened?: string | null;
  /** Something to say on the tag instead of who made it. */
  noteFor?: (list: CommunityListSummary) => string | undefined;
  /** Stands after the last list. */
  extra?: ReactNode;
}

export function Shelves({ name, lists, width, onOpen, opened, noteFor, extra }: ShelvesProps) {
  const columns = across(width);
  const cell = (width - space.md * (columns - 1)) / columns;
  const things: ReactNode[] = lists.map((list) => (
    <ShelfObject key={list.id} place={`${name}:${list.id}`} list={list} width={cell} onOpen={onOpen} opened={opened === list.id} note={noteFor?.(list)} />
  ));
  if (extra) things.push(<View key="extra" style={styles.cell}>{extra}</View>);
  return (
    <View>
      {inRows(things, columns).map((row, index) => <ShelfRow key={index} columns={columns}>{row}</ShelfRow>)}
    </View>
  );
}

function ShelfObject({ place, list, width, onOpen, opened, note }: {
  place: string; list: CommunityListSummary; width: number; onOpen: (id: string, place: string) => void; opened: boolean; note?: string;
}) {
  const reduced = useReducedMotion();
  const press = useSharedValue(0);
  const onDesk = useCollection(list.id) !== undefined;
  const look = useMemo(() => shelfLook(list), [list]);
  const stands = useContext(Standing);
  const here = useCallback((node: ViewInstance | null) => stands(place, node), [stands, place]);
  const { Component } = miniatureFor(list.formId);
  return (
    <Pressable
      ref={here}
      accessibilityRole="button"
      aria-selected={opened}
      accessibilityLabel={spokenList(list, onDesk, note)}
      accessibilityHint="Takes it down for a closer look"
      onPressIn={() => {
        haptic.tap();
        if (!reduced) press.set(withTiming(1, { duration: 150 }));
      }}
      onPressOut={() => press.set(withSpring(0, { damping: 13, stiffness: 190 }))}
      onPress={() => onOpen(list.id, place)}
      style={({ pressed }) => [styles.cell, { opacity: reduced && pressed ? 0.7 : 1 }]}>
      <View style={styles.stand}>
        <Component
          collection={look.collection} stats={null} next={null} latest={look.done[0] ?? null} compact
          width={Math.min(176, width - 10)} height={objectHeight(list.formId, SHELF.object - 8)} press={press}
        />
      </View>
      <Tag list={list} opened={opened} onDesk={onDesk} note={note} />
    </Pressable>
  );
}

/** The shop's tag, hung from the front of the board. */
export function Tag({ list, opened = false, onDesk = false, note }: {
  list: CommunityListSummary; opened?: boolean; onDesk?: boolean; note?: string;
}) {
  return (
    <View style={[styles.tag, opened && styles.tagOpened]}>
      <View style={styles.thread} />
      <View style={styles.eyelet} />
      <Lined style={styles.title} numberOfLines={3}>{list.title}</Lined>
      <Text style={styles.count}>{countLine(list.itemCount, list.wording)}</Text>
      {onDesk ? (
        <View style={styles.have}>
          <PencilTick size={13} />
          <Text style={[styles.small, { color: '#25634A' }]}>on your desk</Text>
        </View>
      ) : null}
      {note || !onDesk ? <Lined style={styles.small} numberOfLines={2}>{note ?? makerLine(list)}</Lined> : null}
    </View>
  );
}

/** Pencil outlines where the lists are about to be stood. */
export function BareShelves({ width, rows = 1, label }: { width: number; rows?: number; label: string }) {
  const columns = across(width);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      {Array.from({ length: rows }, (_, row) => (
        <ShelfRow key={row} columns={columns}>
          {Array.from({ length: columns }, (_, index) => (
            <View key={index} style={styles.cell}>
              <View style={styles.stand}>
                <View style={{ width: '78%', height: index % 2 ? 84 : 106 }}>
                  <Sketch mark="box" dashed color={shop.outline} seed={row * 5 + index + 1} />
                </View>
              </View>
              <View style={[styles.tag, styles.tagBlank]}><View style={styles.thread} /></View>
            </View>
          ))}
        </ShelfRow>
      ))}
    </View>
  );
}

/** An empty place on the shelf that something of yours could fill. */
export function EmptyPlace({ label, text, onPress }: { label: string; text: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <View style={styles.stand}>
        <View style={styles.place}>
          <Sketch mark="box" dashed color={shop.onWall} seed={6} />
          <Svg width={30} height={30} viewBox="0 0 30 30">
            <Path d="M15 4Q14 15 15 26M4 15Q15 14 26 15.4" stroke={shop.onWall} strokeWidth={2.2} strokeLinecap="round" fill="none" />
          </Svg>
        </View>
      </View>
      <View style={styles.tag}>
        <View style={styles.thread} />
        <View style={styles.eyelet} />
        <Text style={styles.title}>{label}</Text>
        <Text style={styles.small}>{text}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, marginBottom: space.xl },
  cell: { flex: 1, flexBasis: 0 },
  stand: { height: SHELF.object + 3, alignItems: 'center', justifyContent: 'flex-end' },
  board: { position: 'absolute', left: -10, right: -10, height: SHELF.board, boxShadow: '0px 9px 12px rgba(40,62,72,0.28)' },
  boardTop: { height: 7, backgroundColor: shop.woodTop, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  boardFront: { height: 13, backgroundColor: shop.wood, borderBottomWidth: 2, borderBottomColor: shop.woodDark, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, overflow: 'hidden' },
  tag: { marginTop: SHELF.board + 8, alignSelf: 'center', width: '100%', maxWidth: 190, backgroundColor: shop.tag, borderRadius: 3, paddingHorizontal: 10, paddingTop: 13, paddingBottom: 9, boxShadow: '1px 3px 6px rgba(40,62,72,0.26)' },
  tagOpened: { backgroundColor: colors.highlighter },
  tagBlank: { height: 58, opacity: 0.55 },
  thread: { position: 'absolute', top: -16, left: '50%', width: 2, marginLeft: -1, height: 21, backgroundColor: '#8A7A5C' },
  eyelet: { position: 'absolute', top: 4, left: '50%', marginLeft: -2.5, width: 6.5, height: 6.5, borderRadius: 4, borderWidth: 1.5, borderColor: '#A98B4F', backgroundColor: shop.wall },
  title: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 18, letterSpacing: -0.2, color: colors.ink },
  count: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 17, color: '#5E594F', marginTop: 2 },
  small: { fontFamily: font.inter.medium, fontSize: 12, lineHeight: 16, color: '#5E594F' },
  have: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  place: { width: '78%', height: 104, alignItems: 'center', justifyContent: 'center' },
});
