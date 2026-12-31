import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { AnimatedRef } from 'react-native-reanimated';
import Sortable, { type SortableGridRenderItem } from 'react-native-sortables';
import Svg, { Path } from 'react-native-svg';

import type { Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { listPath } from '../shell/openOnList';
import { colors, minTouch, space } from '../tokens';
import { togglePinned, useDesk } from './deskStore';
import { Spine, SPINE_HEIGHT } from './Spine';

const ICONS = {
  pin: 'M9 3H16L15 9L18 13H6L10 9ZM12 13V21',
  settings: 'M4 7H11M15 7H20M4 13H7M11 13H20M4 19H13M17 19H20M13 5V9M9 11V15M15 17V21',
  drawer: 'M4 12L6 5H18L20 12V20H4ZM4 12H20M9 16H15',
} as const;
const CONTROL = 44;

/**
 * Tidying the desk: every list turned on its edge in one pile. Drag one by its
 * name to move it; pin it to keep it large; put it away; or open its settings.
 */
export default function ArrangeBoard({ collections, width, scrollRef, onPutAway }: {
  collections: Collection[];
  width: number;
  scrollRef: AnimatedRef<any>;
  onPutAway: (collection: Collection) => void;
}) {
  const columns = width >= 620 ? 2 : 1;
  const cell = columns === 2 ? (width - space.xl) / 2 : width;

  const renderItem = useCallback<SortableGridRenderItem<Collection>>(
    ({ item, index }) => (
      <Row
        collection={item}
        index={index}
        count={collections.length}
        width={cell}
        onPutAway={onPutAway}
        onMove={(by) => {
          const ids = collections.map(keyOf);
          const [id] = ids.splice(index, 1);
          ids.splice(index + by, 0, id);
          haptic.step();
          useStore.getState().reorderLists(ids);
        }}
      />
    ),
    [cell, collections, onPutAway],
  );

  return (
    <View>
      <Text style={styles.how}>Drag a list to move it. A pinned list is always drawn large.</Text>
      <Sortable.Grid
        columns={columns}
        data={collections}
        keyExtractor={keyOf}
        renderItem={renderItem}
        rowGap={10}
        columnGap={space.xl}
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
    </View>
  );
}

const keyOf = (list: Collection) => list.id;

function Row({ collection, index, count, width, onPutAway, onMove }: {
  collection: Collection;
  index: number;
  count: number;
  width: number;
  onPutAway: (collection: Collection) => void;
  onMove: (by: -1 | 1) => void;
}) {
  const router = useRouter();
  const pinned = useDesk((state) => state.pinned.includes(collection.id));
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
            { name: 'increment', label: 'Move earlier' },
            { name: 'decrement', label: 'Move later' },
          ]}
          onAccessibilityAction={({ nativeEvent: { actionName } }) => {
            if (actionName === 'increment' && index > 0) onMove(-1);
            if (actionName === 'decrement' && index < count - 1) onMove(1);
          }}
          style={styles.spine}>
          <Spine collection={collection} width={width - CONTROL * 3} start={<Grip />} />
        </View>
      </Sortable.Handle>
      <Control
        icon="pin"
        on={pinned}
        label={pinned ? `Unpin ${title}` : `Pin ${title}, so it is drawn large`}
        onPress={() => togglePinned(collection.id)}
      />
      <Control
        icon="settings"
        label={`Settings for ${title}`}
        onPress={() => router.push(`${listPath(collection.id)}/settings`)}
      />
      <Control icon="drawer" label={`Put ${title} away in the drawer`} onPress={() => onPutAway(collection)} />
    </View>
  );
}

function Grip() {
  return (
    <View style={styles.grip}>
      <Svg width={14} height={24}>
        <Path
          d="M4 4h.01M10 4h.01M4 12h.01M10 12h.01M4 20h.01M10 20h.01"
          stroke={colors.ink}
          strokeWidth={3.2}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

function Control({ icon, label, on = false, onPress }: {
  icon: keyof typeof ICONS;
  label: string;
  on?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={icon === 'pin' ? on : undefined}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.control, { opacity: pressed ? 0.5 : 1 }]}>
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path
          d={ICONS[icon]}
          fill={on ? '#D8484E' : 'none'}
          stroke={on ? '#8E1F25' : colors.ink}
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  how: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: colors.pencil, marginBottom: space.lg, maxWidth: 460 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: SPINE_HEIGHT },
  spine: { borderRadius: 4, boxShadow: '2px 4px 8px rgba(50,40,20,0.24)', cursor: 'grab' as never },
  // Light behind the dots, so they show on every material.
  grip: { backgroundColor: 'rgba(255,253,248,0.78)', borderRadius: 4, paddingVertical: 5, paddingHorizontal: 4 },
  control: { width: CONTROL, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
});
