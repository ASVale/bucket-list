import { useCallback, useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import Sortable, { type SortableGridRenderItem } from 'react-native-sortables';
import Svg, { Path } from 'react-native-svg';

import type { Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLarger } from '../shell/larger';
import { colors, minTouch, space } from '../tokens';
import { useHome, type HomeTab } from './homeStore';
import { Icon } from './Icon';
import { HEADING } from './look';
import type { OpenMenu } from './menu';
import { groupsOf, moved } from './sections';
import { Spine, spineHeight } from './Spine';

const GAP = 10;
const CONTROL = minTouch;

/** Putting your lists in order: each on its edge, to be dragged by its name, with the rest of what can be done behind the dots. */
export default function Arranging({ tabs, width, margin, foot, chosen, onMenu }: {
  tabs: readonly { tab: HomeTab; title: string | null; lists: Collection[] }[];
  width: number;
  margin: number;
  foot: number;
  /** The one that was pressed and held to get here. */
  chosen: string | null;
  onMenu: OpenMenu;
}) {
  const scroller = useAnimatedRef<Animated.ScrollView>();
  const pinned = useHome((state) => state.pinned);
  const { k } = useLarger();

  useEffect(() => {
    if (!chosen) return;
    let y = 0;
    for (const { tab, lists } of tabs) {
      for (const group of groupsOf(tab, lists, useHome.getState().pinned)) {
        if (group.title) y += 57;
        const at = group.lists.findIndex(({ id }) => id === chosen);
        if (at >= 0) {
          y += at * (spineHeight(false, k) + GAP);
          scroller.current?.scrollTo({ y: Math.max(0, y - 200), animated: false });
          return;
        }
        y += group.lists.length * (spineHeight(false, k) + GAP);
      }
    }
    // Where to look first. After that the page is the reader's to scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen]);

  const side = tabs.length > 1;
  return (
    <Animated.ScrollView
      ref={scroller}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingTop: space.lg, paddingBottom: foot, paddingHorizontal: margin }}>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.how}>Drag a list to move it. Press the dots to pin or archive it.</Text>
      <View style={side ? styles.side : undefined}>
        {tabs.map(({ tab, title, lists }) => {
          const each = Math.min(side ? (width - space.xxl) / tabs.length : width, 560);
          return (
            <View key={tab} style={{ width: each }}>
              {title ? <Heading>{title}</Heading> : null}
              {groupsOf(tab, lists, pinned).map((group) => (
                <View key={group.id} style={styles.group}>
                  {group.title ? <Heading>{group.title}</Heading> : null}
                  <Movable lists={group.lists} width={each} chosen={chosen} scrollRef={scroller} onMenu={onMenu} />
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </Animated.ScrollView>
  );
}

const keyOf = (list: Collection) => list.id;
const Heading = ({ children }: { children: ReactNode }) => (
  <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={[HEADING, styles.heading]}>{children}</Text>
);

function Movable({ lists, width, chosen, scrollRef, onMenu }: {
  lists: Collection[];
  width: number;
  chosen: string | null;
  scrollRef: ReturnType<typeof useAnimatedRef<Animated.ScrollView>>;
  onMenu: OpenMenu;
}) {
  const renderItem = useCallback<SortableGridRenderItem<Collection>>(
    ({ item, index }) => (
      <Row
        collection={item}
        index={index}
        count={lists.length}
        width={width}
        chosen={item.id === chosen}
        onMenu={onMenu}
        onMove={(by) => {
          const ids = moved(lists.map(keyOf), item.id, by);
          if (!ids) return;
          haptic.step();
          useStore.getState().reorderLists(ids);
        }}
      />
    ),
    [lists, width, chosen, onMenu],
  );
  return (
    <Sortable.Grid
      columns={1}
      data={lists}
      keyExtractor={keyOf}
      renderItem={renderItem}
      rowGap={GAP}
      customHandle
      enableActiveItemSnap={false}
      scrollableRef={scrollRef}
      dragActivationDelay={90}
      activeItemScale={1.03}
      activeItemShadowOpacity={0.28}
      inactiveItemOpacity={1}
      activationAnimationDuration={160}
      dropAnimationDuration={200}
      itemEntering={null}
      itemExiting={null}
      onDragStart={() => haptic.tap()}
      onOrderChange={() => haptic.step()}
      onDragEnd={({ data, fromIndex, toIndex }) => {
        if (fromIndex === toIndex) return;
        haptic.thud();
        useStore.getState().reorderLists(data.map(keyOf));
      }}
    />
  );
}

function Row({ collection, index, count, width, chosen, onMenu, onMove }: {
  collection: Collection;
  index: number;
  count: number;
  width: number;
  chosen: boolean;
  onMenu: OpenMenu;
  onMove: (by: -1 | 1) => void;
}) {
  const { title } = collection;
  return (
    <View style={[styles.row, { width }]}>
      <Sortable.Handle>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Move ${title}`}
          accessibilityValue={{ text: `${index + 1} of ${count}` }}
          accessibilityActions={[
            { name: 'increment', label: 'Move up' },
            { name: 'decrement', label: 'Move down' },
          ]}
          onAccessibilityAction={({ nativeEvent: { actionName } }) => onMove(actionName === 'increment' ? -1 : 1)}
          style={[styles.spine, chosen && styles.chosen]}>
          <Spine collection={collection} width={width - CONTROL - 4} start={<Grip />} />
        </View>
      </Sortable.Handle>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`More for ${title}: move, pin, archive or settings`}
        onPress={({ nativeEvent }) => {
          haptic.tap();
          onMenu(collection, nativeEvent);
        }}
        style={({ pressed }) => [styles.more, { opacity: pressed ? 0.5 : 1 }]}>
        <Icon name="more" size={24} weight={3.4} />
      </Pressable>
    </View>
  );
}

function Grip() {
  return (
    <View style={styles.grip}>
      <Svg width={14} height={24}>
        <Path d="M4 4h.01M10 4h.01M4 12h.01M10 12h.01M4 20h.01M10 20h.01" stroke={colors.ink} strokeWidth={3.2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  how: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: colors.pencil, marginBottom: space.lg, maxWidth: 460 },
  side: { flexDirection: 'row', gap: space.xxl },
  heading: { marginBottom: 14, marginTop: 4 },
  group: { marginBottom: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  spine: { borderRadius: 4, boxShadow: '2px 4px 8px rgba(50,40,20,0.24)', cursor: 'grab' as never },
  chosen: { boxShadow: `0px 0px 0px 3px ${colors.highlighter}, 2px 4px 10px 3px rgba(50,40,20,0.3)` },
  // Light behind the dots, so they show on every material.
  grip: { backgroundColor: 'rgba(255,253,248,0.78)', borderRadius: 4, paddingVertical: 5, paddingHorizontal: 4 },
  more: { width: CONTROL, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
});
