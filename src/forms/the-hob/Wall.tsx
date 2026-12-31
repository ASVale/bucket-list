import { useEffect } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { Collection } from '@/core';

import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import type { FormTab, FormTabId, FormTabs } from '../shared/tabs';
import { jarSheet, pointerSheet, timerSheet } from './draw/larder';
import { shelfSheet, signSheet, wallSheet } from './draw/room';
import { Laid } from './Laid';
import type { HobLayout } from './layout';
import { C } from './palette';
import { Tape } from './Tape';
import { Letter } from './Words';

/** The tiled wall: whose kitchen it is, and the two enamel signs that are the tabs. */
export function Wall({ layout, collection, tabs, onTab, onBack, onAdd, onFlip }: { layout: HobLayout; collection: Collection; tabs: FormTabs; onTab(id: FormTabId): void; onBack(): void; onAdd(): void; onFlip(): void }) {
  const { width, wall, side, wide, grow } = layout;
  // Beside the two signs on an upright iPad there is not much wall for the name: whose it is goes under it.
  const tight = wide && wall.signs.x - side < 400;
  const under = (grow > 1 && !wide) || tight;
  const { signs } = wall;
  const gap = 8;
  const w = Math.floor((signs.w - gap) / 2);
  const right = wide ? width - signs.x + 6 : side - 4;
  return (
    <>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}><SheetImage sheet={wallSheet(width, wall.h)} /></View>
      <View style={[styles.head, { left: side - 8, right, top: wall.top, height: wall.title }]}>
        <ChromeButton kind="back" color={C.wallInk} onPress={onBack} />
        <View style={[styles.name, under && styles.stacked]}>
          <Letter as="title" accessibilityRole="header" size={(tight ? 21 : wide ? 30 : width < 350 ? 19 : width < 380 ? 23 : 27) * grow} leading={1.14} colour={C.wallInk} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62} style={{ flexShrink: 1, paddingRight: 3 }}>
            {collection.title}
          </Letter>
          {collection.sharedWith ? (
            <Letter as="pen" size={16 * grow} leading={under ? 1 : undefined} colour={C.wallSoft} numberOfLines={1} style={under ? { marginLeft: 3, marginTop: -5 } : { marginLeft: 7, marginTop: 7, flexShrink: 0 }}>{`& ${collection.sharedWith}’s`}</Letter>
          ) : null}
        </View>
        <ChromeButton kind="add" color={C.wallInk} onPress={onAdd} />
        <ChromeButton kind="flip" color={C.wallInk} onPress={onFlip} />
      </View>
      <View {...tabs.listProps} style={{ position: 'absolute', left: signs.x, top: signs.y, width: signs.w, height: signs.h, flexDirection: 'row', justifyContent: 'space-between' }}>
        {[tabs.todo, tabs.done].map((one) => <Sign key={one.id} tab={one} onTab={onTab} w={w} h={signs.h} grow={grow} />)}
      </View>
    </>
  );
}

function Sign({ tab, onTab, w, h, grow }: { tab: FormTab; onTab(id: FormTabId): void; w: number; h: number; grow: number }) {
  // A plate has just gone up behind it: it knocks on its screws.
  const knock = useSharedValue(1);
  useEffect(() => knock.set(withSequence(withTiming(1.05, { duration: 80 }), withSpring(1, { damping: 8, stiffness: 260 }))), [tab.count, knock]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: knock.value }] }));
  // Large, as large as goes between the screws with the number.
  const pad = grow > 1 && w < 160 ? 14 : 18;
  const room = w - pad * 2 - 9 - String(tab.count).length * 19 * grow * 0.6;
  const size = grow > 1 ? Math.min(18 * grow, room / (tab.label.length * 0.6)) : 18;
  return (
    <Animated.View style={style}>
      <Pressable
        {...tab.props}
        onPress={() => {
          haptic.tap();
          onTab(tab.id);
        }}
        style={{ width: w, height: h, justifyContent: 'center' }}>
        <SheetImage sheet={signSheet(w, h, tab.selected)} />
        <View pointerEvents="none" style={[styles.sign, { paddingHorizontal: pad }]}>
          <Letter as="sign" size={size} caps track={9} colour={tab.selected ? '#FBF7E9' : C.green} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ flexShrink: 1 }}>{tab.label}</Letter>
          <Letter as="figure" size={19 * grow} colour={tab.selected ? C.tape : C.red} style={{ marginLeft: 9 }}>{tab.count}</Letter>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** Which way the timer points: 20, 40, 60, any. */
export const STOPS = [-120, -40, 40, 120];

/** On a phone: a timer and a jar on the shelf, each saying what is asked of the list. Press one to choose. */
export function Shelf({ layout, stop, time, jars, any, jar, asking, onTime, onJars, onClear }: {
  layout: HobLayout;
  stop: number;
  time: string;
  jars: string;
  /** Nothing has been asked for: the jar is shut. */
  any: boolean;
  /** What is in the jar. */
  jar: string;
  asking: boolean;
  onTime(event: GestureResponderEvent): void;
  onJars(event: GestureResponderEvent): void;
  onClear(): void;
}) {
  const { width, wall, side, grow } = layout;
  const clear = asking ? Math.round(46 * grow) : 0;
  const each = Math.floor((width - side * 2 - clear - 6) / 2);
  const tall = Math.round(56 * (1 + (grow - 1) * 0.6));
  // Where the words need all of the shelf, the timer and the jar are off it.
  const bare = grow > 1 && each < 135;
  const top = wall.shelfY - tall;
  const timer = timerSheet(46);
  const pointer = pointerSheet(27);
  return (
    <>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: wall.shelfY }}><Laid sheet={shelfSheet(width)} w={width} /></View>
      <View style={{ position: 'absolute', left: side, top, flexDirection: 'row', gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Time to cook: ${time}. Choose`} onPress={onTime} style={[styles.control, { width: each, height: tall }]}>
          {bare ? null : (
            <View style={{ width: 46, height: 46 }}>
              <SheetImage sheet={timer} />
              <View style={{ position: 'absolute', left: 9.5, top: 9.5, width: 27, height: 27, transform: [{ rotate: `${STOPS[stop]}deg` }] }}><SheetImage sheet={pointer} /></View>
            </View>
          )}
          <Asked grow={grow} w={each - (bare ? 8 : 54)} title="Time" words={time} on={stop < 3} tilt={-1.2} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`What’s in it: ${jars}. Choose`} onPress={onJars} style={[styles.control, { width: each, height: tall }]}>
          {bare ? null : <View style={{ width: 38, height: 50 }}><SheetImage sheet={jarSheet(jar, 38, 50, !any)} /></View>}
          <Asked grow={grow} w={each - (bare ? 8 : 46)} title="What’s in it" words={jars} on={!any} tilt={0.9} />
        </Pressable>
        {asking ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear the filters" onPress={onClear} style={{ width: Math.round(44 * grow), height: tall, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 9 }}>
            <Letter as="pen" size={16 * grow} colour={C.red} style={{ textDecorationLine: 'underline' }}>clear</Letter>
          </Pressable>
        ) : null}
      </View>
    </>
  );
}

function Asked({ grow, w, title, words, on, tilt }: { grow: number; w: number; title: string; words: string; on: boolean; tilt: number }) {
  return (
    <View style={{ marginLeft: 7, marginBottom: 5 }}>
      <Letter as="sign" size={11.5 * grow} numberOfLines={1} caps track={8} colour={C.wallSoft} style={{ marginBottom: 2, marginLeft: 3 }}>{title}</Letter>
      <Tape w={w} h={27 * grow} tone={on ? C.tape : C.masking} tilt={tilt}>
        <Letter as="pen" size={16 * grow} colour={C.tapeInk} numberOfLines={1} style={{ paddingLeft: 8, paddingRight: 5 }}>{words}</Letter>
      </Tape>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, flexDirection: 'row', alignItems: 'center', marginLeft: 2, overflow: 'hidden' },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center' },
  sign: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: -1 },
  control: { flexDirection: 'row', alignItems: 'flex-end' },
});
