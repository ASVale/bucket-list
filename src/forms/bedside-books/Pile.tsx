import { memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, type ReactNode, type Ref } from 'react';
import { FlatList, Platform, Pressable, View, type GestureResponderEvent, type ViewInstance, type ViewProps } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { ItemId, ItemView } from '@/core';

import type { Lying, Metrics, PileLayout } from './metrics';
import { C } from './palette';
import { Spine } from './Spine';

/** Which row a shared movement is about, and how far along it is. */
export interface Nudge {
  id: SharedValue<ItemId>;
  /** 1 slid out to the side by the dark. */
  out: SharedValue<number>;
  /** 1 above its place, 0 landed. */
  drop: SharedValue<number>;
}

export interface ListHandle {
  toOffset(offset: number, animated?: boolean): void;
}

export interface PileProps {
  items: ItemView[];
  layout: PileLayout;
  m: Metrics;
  /** Between the lamp and the top book: enough to stand a short pile on its table. */
  head: number;
  header: ReactNode;
  footer: ReactNode;
  /** Not in its place: pulled out, or on its way to the shelf. */
  outId: ItemId | null;
  nextLabel: string;
  nudge: Nudge;
  ref: Ref<ListHandle>;
  nodes: Map<ItemId, ViewInstance>;
  onScroll(y: number): void;
  onTake(id: ItemId, event: GestureResponderEvent): void;
  onSlideOff(id: ItemId, x: number): void;
}

/** The books to come, one on another on the bedside table, however many there are. */
export function Pile(props: PileProps) {
  const { items, layout, m, head, header, footer, outId, nextLabel, nudge, ref, nodes, onScroll, onTake, onSlideOff } = props;
  const list = useRef<FlatList<ItemView>>(null);
  useImperativeHandle(ref, () => ({
    toOffset: (offset, animated = true) => list.current?.scrollToOffset({ offset: Math.max(0, offset), animated }),
  }), []);
  const place = useCallback(
    (_: unknown, index: number) => ({ index, offset: head + layout.tops[index], length: layout.books[index]?.thick ?? 48 }),
    [head, layout],
  );
  const draw = useCallback(
    ({ item, index }: { item: ItemView; index: number }) => (
      <Row
        item={item} at={layout.books[index]} over={layout.books[index - 1] ?? null} first={index === 0} away={item.id === outId}
        label={index === 0 ? nextLabel : ''} width={m.width} nudge={nudge} nodes={nodes} onTake={onTake} onSlideOff={onSlideOff}
      />
    ),
    [layout, outId, nextLabel, m.width, nudge, nodes, onTake, onSlideOff],
  );
  const above = useMemo(() => <View style={{ height: head }}>{header}</View>, [head, header]);
  return (
    <FlatList
      ref={list}
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={draw}
      getItemLayout={place}
      extraData={outId}
      CellRendererComponent={Cell}
      ListHeaderComponent={above}
      ListFooterComponent={footer as React.ReactElement}
      initialNumToRender={Math.ceil((m.height - m.listTop - head) / 50)}
      maxToRenderPerBatch={10}
      windowSize={5}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={(event) => onScroll(event.nativeEvent.contentOffset.y)}
      style={{ position: 'absolute', left: 0, right: 0, top: m.listTop, bottom: 0 }}
    />
  );
}

/** The top book lies over the rest, its ribbon with it. */
function Cell({ index, style, ...rest }: ViewProps & { index: number }) {
  return <View {...rest} style={[style, { zIndex: index === 0 ? 1 : 0 }]} />;
}

interface RowProps {
  item: ItemView;
  at: Lying;
  /** The one lying on it. */
  over: Lying | null;
  first: boolean;
  away: boolean;
  label: string;
  width: number;
  nudge: Nudge;
  nodes: Map<ItemId, ViewInstance>;
  onTake(id: ItemId, event: GestureResponderEvent): void;
  onSlideOff(id: ItemId, x: number): void;
}

/** This far, or this fast, and it is off the pile. */
const FAR = 96;
const FAST = 800;
/** A finger may scroll the page from here. On the web the gesture has to say so itself: what the detector says is lost when the gesture is set again. */
const SCROLLS = Platform.OS === 'web' ? 'pan-y' : undefined;

const Row = memo(function Row({ item, at, over, first, away, label, width, nudge, nodes, onTake, onSlideOff }: RowProps) {
  const { id: about, out, drop } = nudge;
  const own = item.id;
  const slid = useSharedValue(0);
  const startX = useSharedValue(0);
  const style = useAnimatedStyle(() => {
    const mine = about.value === own;
    const [side, up] = [out.value, drop.value];
    return { transform: [{ translateX: slid.value + (mine ? side * 34 : 0) }, { translateY: mine ? up * -46 : 0 }] };
  });
  const pan = usePanGesture({
    enabled: first && !away,
    // @ts-expect-error -- taken, but not in the published type
    touchAction: SCROLLS,
    activeOffsetX: [-14, 14],
    failOffsetY: [-12, 12],
    onBegin: (event) => {
      'worklet';
      startX.set(event.absoluteX);
    },
    onUpdate: (event) => {
      'worklet';
      const by = event.absoluteX - startX.get();
      // It comes away to the right, over the edge of the table; to the left there is a wall.
      slid.set(by > 0 ? by : by * 0.12);
    },
    onDeactivate: (event) => {
      'worklet';
      const by = slid.get();
      if (!event.canceled && (by > FAR || (by > 30 && event.velocityX > FAST))) {
        scheduleOnRN(onSlideOff, own, by);
      } else slid.set(withSpring(0, { damping: 16, stiffness: 220 }));
    },
  });
  // Left where the hand let go of it until it is known not to be going anywhere.
  useEffect(() => {
    if (!away) slid.set(0);
  }, [away, slid]);
  const keep = useCallback(
    (node: ViewInstance | null) => {
      if (node) nodes.set(own, node);
      else nodes.delete(own);
    },
    [nodes, own],
  );
  const { x, length, thick, tilt } = at;
  const book = (
    <Animated.View style={[{ width, height: thick }, style]} pointerEvents="box-none">
      <Pressable
        ref={keep}
        accessibilityRole="button"
        accessibilityLabel={[item.title, item.subtitle && `by ${item.subtitle}`, label, item.picture && 'has a picture'].filter(Boolean).join(', ')}
        accessibilityHint="Pulls it out to show its cover"
        onPress={(event) => {
          // The end of a slide is not a press.
          if (Math.abs(slid.get()) < 4) onTake(own, event);
        }}
        style={({ pressed }) => ({ position: 'absolute', left: x, top: 0, width: length, height: thick, opacity: away ? 0 : 1, transform: [{ rotate: `${tilt}deg` }, { translateX: pressed ? 5 : 0 }] })}>
        <Spine item={item} length={length} thick={thick} />
        {over ? <Shadow from={over.x - x} length={over.length} width={length} /> : <Marker thick={thick} />}
      </Pressable>
    </Animated.View>
  );
  return first ? <GestureDetector gesture={pan}>{book}</GestureDetector> : book;
});

/** What the book above keeps the light off. Where it does not reach, the edge still shines. */
function Shadow({ from, length, width }: { from: number; length: number; width: number }) {
  const [a, b] = [Math.max(0, from), Math.min(width, from + length + 3)];
  return (
    <Svg pointerEvents="none" width={width} height={13} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id="bed-under" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#050302" stopOpacity={0.62} /><Stop offset="0.4" stopColor="#050302" stopOpacity={0.24} /><Stop offset="1" stopColor="#050302" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={`M${a} 0H${b}L${Math.min(width, b + 5)} 13H${Math.max(0, a + 3)}Z`} fill="url(#bed-under)" />
    </Svg>
  );
}

/** The ribbon that is keeping somebody's place, out of the end and down over the ones beneath. */
function Marker({ thick }: { thick: number }) {
  const [top, end] = [thick * 0.5, thick * 0.5 + 11];
  const d = `M15 0C5 1 3 7 5 ${end * 0.45}C7 ${end * 0.7} 3 ${end * 0.8} 3.5 ${end}L8.5 ${end - 5}L12.5 ${end + 1}C12 ${end * 0.8} 15 ${end * 0.65} 13 ${end * 0.42}C12 8 13 5 17 4Z`;
  return (
    <Svg pointerEvents="none" width={26} height={end + 6} style={{ position: 'absolute', left: -12, top }}>
      <Path d={d} fill="#050302" opacity={0.4} transform="translate(2 2)" />
      <Path d={d} fill={C.ribbon} />
      <Path d={`M12 3C7 5 6 11 8 ${end * 0.45}C9 ${end * 0.65} 7 ${end * 0.75} 7 ${end * 0.86}`} stroke="#F08A6A" strokeOpacity={0.7} strokeWidth={1.2} fill="none" />
    </Svg>
  );
}
