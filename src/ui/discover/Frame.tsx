import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance, type ViewInstance } from 'react-native';
import Animated, { FadeInRight, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DISMISS_ON_DRAG } from '../keyboard';
import { useLayout } from '../layout';
import { useContentWidth } from '../shell/room';
import { space } from '../tokens';
import { across, Standing } from './Covers';
import { ListPage } from './ListPage';
import { discover } from './look';
import { Paper } from './Parts';
import { Places } from './places';
import { listHref } from './published';

export interface Room {
  /** Of the lists. */
  width: number;
  /**
   * How many are side by side when nothing is open. How many are shown goes by
   * this, so opening a list never takes any away.
   */
  columns: number;
  /** On a phone a part of the page is one line to slide along, out to the edges. */
  slides?: { gutter: number };
  open: (id: string, place: string) => void;
  opened: string | null;
}

/**
 * A Discover page: a coloured head, and the lists on plain paper under it. On a
 * phone a list opens on its own page; with room for it, it opens beside the
 * others, which draw closer together while the one that was tapped stays where
 * it is. The open list is in the address.
 */
export function Frame({ head, tint = discover.head, children, scroller }: {
  head: (room: Room) => ReactNode;
  tint?: string;
  children: (room: Room) => ReactNode;
  scroller?: RefObject<ScrollViewInstance | null>;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, gutter } = useLayout();
  const all = useContentWidth();
  const { open } = useLocalSearchParams<{ open?: string }>();
  const opened = open || null;
  const own = useRef<ScrollViewInstance>(null);
  const view = scroller ?? own;
  const frame = useRef<ViewInstance>(null);
  const top = useRef<ViewInstance>(null);
  const [places] = useState(() => new Places());
  const regular = size === 'regular';
  const beside = regular && opened !== null;
  const pane = beside ? Math.round(Math.max(348, Math.min(480, all * 0.5))) : 0;
  const pad = beside ? 24 : gutter;
  const width = Math.min(all - pane - pad * 2, regular ? 1040 : 520);

  // Put back at the height it was at before the lists were laid out afresh.
  useLayoutEffect(() => {
    places.settle(frame.current, top.current, (y) => view.current?.scrollTo({ y, animated: false }));
  }, [places, view, width]);
  const show = (id: string | undefined, place?: string) =>
    places.hold(place, () => router.setParams({ open: id }));
  const room: Room = {
    width,
    columns: across(Math.min(all - gutter * 2, regular ? 1040 : 520)),
    slides: regular ? undefined : { gutter: (all - width) / 2 },
    opened: beside ? opened : null,
    open: (id, place) => (regular ? show(id, place) : router.push(listHref(id))),
  };
  return (
    <View style={styles.all}>
      <StatusBar style="dark" />
      <View ref={frame} style={styles.fill}>
        <Paper />
        <ScrollView
          ref={view}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={DISMISS_ON_DRAG}
          contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}>
          <View ref={top} pointerEvents="none" style={styles.top} />
          <View style={{ paddingTop: insets.top + space.md, paddingBottom: space.xl, backgroundColor: tint }}>
            {/* The same colour above it, for when the page is pulled down. */}
            <View pointerEvents="none" style={[styles.above, { backgroundColor: tint }]} />
            <View style={{ width, alignSelf: 'center' }}>{head(room)}</View>
          </View>
          <View style={{ width, alignSelf: 'center' }}>
            <Standing.Provider value={places.stands}>{children(room)}</Standing.Provider>
          </View>
        </ScrollView>
      </View>
      {beside ? (
        <Animated.View entering={FadeInRight.duration(240).reduceMotion(ReduceMotion.System)} style={[styles.pane, { width: pane }]}>
          <ListPage key={opened} id={opened} width={pane} onBack={() => show(undefined)} backLabel="Close" />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, flexDirection: 'row' },
  fill: { flex: 1, overflow: 'hidden' },
  top: { position: 'absolute', top: 0, left: 0, width: 1, height: 1 },
  above: { position: 'absolute', left: 0, right: 0, bottom: '100%', height: 800 },
  pane: { boxShadow: '-3px 0px 14px rgba(40,50,56,0.22)' },
});
