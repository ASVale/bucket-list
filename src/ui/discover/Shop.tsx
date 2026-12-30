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
import { ListPage } from './ListPage';
import { Places } from './places';
import { listHref } from './published';
import { across, Standing } from './Shelf';
import { Awning, Wall } from './Wall';

export interface Room {
  /** Of the shelves. */
  width: number;
  /**
   * How many stand side by side when nothing is open. How much is put out goes
   * by this, so opening a list never takes anything off the shelves.
   */
  columns: number;
  open: (id: string, place: string) => void;
  opened: string | null;
}

/**
 * A page of the shop. On a phone a list opens on its own page; with room for
 * it, it is laid open beside the shelves, which draw closer together while the
 * one that was tapped stays where it is. The open list is in the address.
 */
export function Shop({ children, scroller, awning = false }: {
  children: (room: Room) => ReactNode;
  scroller?: RefObject<ScrollViewInstance | null>;
  awning?: boolean;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, gutter } = useLayout();
  const room = useContentWidth();
  const { open } = useLocalSearchParams<{ open?: string }>();
  const opened = open || null;
  const own = useRef<ScrollViewInstance>(null);
  const view = scroller ?? own;
  const frame = useRef<ViewInstance>(null);
  const top = useRef<ViewInstance>(null);
  const [places] = useState(() => new Places());
  const regular = size === 'regular';
  const beside = regular && opened !== null;
  const pane = beside ? Math.round(Math.max(348, Math.min(480, room * 0.5))) : 0;
  const shelves = room - pane;
  const pad = beside ? 24 : gutter;
  const width = Math.min(shelves - pad * 2, regular ? 1040 : 520);
  const cover = insets.top + 40;

  // Put back at the height it was at before the shelves were laid out afresh.
  useLayoutEffect(() => {
    places.settle(frame.current, top.current, (y) => view.current?.scrollTo({ y, animated: false }));
  }, [places, view, width]);
  const show = (id: string | undefined, place?: string) =>
    places.hold(place, () => router.setParams({ open: id }));
  return (
    <View style={styles.all}>
      <StatusBar style="dark" />
      <View ref={frame} style={styles.fill}>
        <Wall />
        <ScrollView
          ref={view}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={DISMISS_ON_DRAG}
          contentContainerStyle={{ paddingTop: awning ? 0 : insets.top + space.md, paddingBottom: insets.bottom + space.xxxl }}>
          <View ref={top} pointerEvents="none" style={styles.top} />
          {awning ? <Awning width={shelves} height={cover} /> : null}
          <View style={{ width, alignSelf: 'center' }}>
            <Standing.Provider value={places.stands}>
              {children({
                width,
                columns: across(Math.min(room - gutter * 2, regular ? 1040 : 520)),
                opened: beside ? opened : null,
                open: (id, place) => (regular ? show(id, place) : router.push(listHref(id))),
              })}
            </Standing.Provider>
          </View>
        </ScrollView>
      </View>
      {beside ? (
        <Animated.View entering={FadeInRight.duration(240).reduceMotion(ReduceMotion.System)} style={[styles.pane, { width: pane }]}>
          <ListPage key={opened} id={opened} width={pane} onBack={() => show(undefined)} backLabel="Put it back" />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, flexDirection: 'row' },
  fill: { flex: 1, overflow: 'hidden' },
  top: { position: 'absolute', top: 0, left: 0, width: 1, height: 1 },
  pane: { boxShadow: '-4px 0px 16px rgba(40,62,72,0.32)' },
});
