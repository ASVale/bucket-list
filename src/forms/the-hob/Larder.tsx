import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, FlatList, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { SlideInDown, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { siftRecipes, type ItemView, type KnownIngredient, type RecipeFilter } from '@/core';

import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { capital } from '../words';
import { backSheet, jarSheet, pointerSheet, timerSheet } from './draw/larder';
import { shelfSheet, signSheet } from './draw/room';
import { Laid } from './Laid';
import { C } from './palette';
import { Tape } from './Tape';
import { STOPS } from './Wall';
import { TIMES } from './wording';
import { face, Letter } from './Words';

export interface LarderProps {
  w: number;
  h: number;
  /** What is on the tab showing: what the counts are of. */
  items: readonly ItemView[];
  larder: readonly KnownIngredient[];
  filter: RecipeFilter;
  onChange(filter: RecipeFilter): void;
}

export const stopOf = ({ maxMinutes }: RecipeFilter) => Math.max(0, TIMES.findIndex(({ max }) => max === maxMinutes));

/** The timer over the jars: how long there is, and what there is to use up. */
export function Larder({ w, h, items, larder, filter, onChange }: LarderProps) {
  const [looking, setLooking] = useState('');
  const { ingredients, any } = filter;
  const jars = useMemo(() => {
    const base = any ? { ...filter, ingredients: [] } : filter;
    const fits = siftRecipes(items, base).fits;
    // What choosing it as well would leave.
    const counted = larder.map((one) => ({
      ...one,
      count: siftRecipes(fits, { ingredients: [one.key] }).fits.length,
      on: ingredients.includes(one.key),
    }));
    const wanted = looking.trim().toLowerCase();
    return wanted ? counted.filter(({ label }) => label.toLowerCase().includes(wanted)) : counted;
  }, [items, larder, filter, any, ingredients, looking]);

  const toggle = useCallback((key: string) => {
    haptic.tap();
    onChange({ ...filter, ingredients: ingredients.includes(key) ? ingredients.filter((one) => one !== key) : [...ingredients, key] });
  }, [filter, ingredients, onChange]);
  const columns = Math.max(3, Math.floor((w - 16) / 82));
  const each = Math.floor((w - 16) / columns);
  const jarW = Math.min(76, each - 9);
  const jarH = Math.round(jarW * 1.2);
  const nameOf = (key: string) => larder.find((one) => one.key === key)?.label ?? key;

  return (
    <View style={{ width: w, height: h, overflow: 'hidden', borderRadius: 4 }}>
      <SheetImage sheet={backSheet(w, h)} />
      <Timer w={w} items={items} filter={filter} onChange={onChange} />
      <View style={[styles.search, { width: w - 20 }]}>
        <TextInput
          accessibilityLabel="Look for an ingredient"
          placeholder="Look along the shelves"
          placeholderTextColor="#6A6248"
          value={looking}
          onChangeText={setLooking}
          maxLength={40}
          autoCorrect={false}
          maxFontSizeMultiplier={1.2}
          style={styles.input}
        />
        {ingredients.length > 1 ? (
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Any one of them will do"
            aria-checked={Boolean(any)}
            onPress={() => {
              haptic.tap();
              onChange({ ...filter, any: !any });
            }}
            style={styles.any}>
            <Tape w={92} h={30} tone={C.tape} tilt={-1.5}><Letter as="pen" size={16} colour={C.tapeInk} align="center">{any ? 'any of them' : 'all of them'}</Letter></Tape>
          </Pressable>
        ) : null}
      </View>
      {ingredients.length > 0 ? (
        <View style={styles.chosen}>
          {ingredients.slice(0, 6).map((key, at) => {
            const label = nameOf(key);
            const wide = Math.round(Math.min(150, label.length * 8.2 + 38));
            return (
              <Pressable key={key} accessibilityRole="button" accessibilityLabel={`Put back ${label}`} onPress={() => toggle(key)} style={styles.chip}>
                <Tape w={wide} h={28} tone={C.tape} tilt={at % 2 ? 1 : -1} which={at}>
                  <Letter as="pen" size={16} colour={C.tapeInk} numberOfLines={1} style={{ paddingLeft: 9, paddingRight: 22 }}>{label}</Letter>
                  <Letter as="pen" size={16} colour={C.red} style={{ position: 'absolute', right: 8 }}>×</Letter>
                </Tape>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <FlatList
        key={columns}
        data={jars}
        numColumns={columns}
        keyExtractor={({ key }) => key}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => (
          <View style={{ width: each, height: jarH + 26 }}>
            {index % columns === 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: jarH + 7 }}><Laid sheet={shelfSheet(each * columns)} w={each * columns} /></View> : null}
            <Jar one={item} width={each} jarW={jarW} jarH={jarH} onToggle={toggle} />
          </View>
        )}
        ListEmptyComponent={<Letter as="pen" size={18} colour={C.wallInk} align="center" style={{ marginTop: 26, paddingHorizontal: 20 }}>{larder.length === 0 ? 'Bare. Write a recipe down and its jars appear.' : 'None of that on these shelves.'}</Letter>}
        initialNumToRender={5}
        maxToRenderPerBatch={4}
        windowSize={5}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 8, paddingTop: 9, paddingBottom: 14 }}
        style={{ flex: 1 }}
      />
    </View>
  );
}

const Jar = memo(function Jar({ one, width, jarW, jarH, onToggle }: { one: KnownIngredient & { on: boolean }; width: number; jarW: number; jarH: number; onToggle(key: string): void }) {
  const { key, label, count, on } = one;
  const none = count === 0 && !on;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={`${label}, in ${count}`}
      aria-checked={on}
      onPress={() => onToggle(key)}
      style={({ pressed }) => ({ width, height: jarH + 10, alignItems: 'center', opacity: none ? 0.6 : 1, transform: [{ translateY: pressed ? -3 : 0 }] })}>
      <View style={{ position: 'absolute', top: 9, width: jarW, height: jarH }}>
        <SheetImage sheet={jarSheet(key, jarW, jarH, on)} />
        <View pointerEvents="none" style={{ position: 'absolute', left: jarW * 0.09, right: jarW * 0.09, top: jarH * 0.45, height: jarH * 0.4, justifyContent: 'center' }}>
          <Letter as="label" size={label.length > 16 ? 11.5 : label.length > 9 ? 13 : 15} leading={0.98} colour={C.boardInk} align="center" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>{capital(label)}</Letter>
        </View>
        <View pointerEvents="none" style={[styles.count, { backgroundColor: on ? C.red : 'rgba(34,48,42,0.86)' }]}>
          <Letter as="figure" size={11} colour="#FFFFFF" align="center">{count}</Letter>
        </View>
      </View>
    </Pressable>
  );
});

function Timer({ w, items, filter, onChange }: Pick<LarderProps, 'w' | 'items' | 'filter' | 'onChange'>) {
  const size = 112;
  const stop = stopOf(filter);
  const still = useReducedMotion();
  const turn = useSharedValue(STOPS[stop]);
  useEffect(() => turn.set(still ? STOPS[stop] : withSpring(STOPS[stop], { damping: 12, stiffness: 150 })), [stop, still, turn]);
  const counts = useMemo(() => TIMES.map(({ max }) => siftRecipes(items, { ...filter, maxMinutes: max }).fits.length), [items, filter]);
  const set = useCallback((at: number) => {
    haptic.thud();
    onChange({ ...filter, maxMinutes: TIMES[at].max });
  }, [filter, onChange]);
  const wind = usePanGesture({
    minDistance: 5,
    onUpdate: (event) => {
      'worklet';
      const angle = (Math.atan2(event.x - size / 2, size / 2 - event.y) * 180) / Math.PI;
      turn.set(Math.min(130, Math.max(-130, angle)));
    },
    onDeactivate: () => {
      'worklet';
      const now = turn.get();
      let best = 0;
      for (let at = 1; at < STOPS.length; at++) if (Math.abs(STOPS[at] - now) < Math.abs(STOPS[best] - now)) best = at;
      turn.set(withSpring(STOPS[best], { damping: 12, stiffness: 150 }));
      scheduleOnRN(set, best);
    },
  });
  const winding = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const card = Math.floor((w - size - 40) / 2);
  return (
    <View style={styles.timer}>
      <GestureDetector gesture={wind}>
        <View aria-hidden style={{ width: size, height: size }}>
          <SheetImage sheet={timerSheet(size)} />
          {TIMES.map(({ figure }, at) => {
            const angle = (STOPS[at] * Math.PI) / 180;
            return (
              <View key={figure} pointerEvents="none" style={{ position: 'absolute', left: size / 2 + Math.sin(angle) * size * 0.27 - 16, top: size / 2 - Math.cos(angle) * size * 0.27 - 9, width: 32 }}>
                <Letter as="figure" size={14} colour={at === stop ? C.red : C.boardInk} align="center">{figure}</Letter>
              </View>
            );
          })}
          <Animated.View style={[{ position: 'absolute', left: size / 2 - 21, top: size / 2 - 21, width: 42, height: 42 }, winding]}><SheetImage sheet={pointerSheet(42)} /></Animated.View>
        </View>
      </GestureDetector>
      <View accessibilityRole="radiogroup" accessibilityLabel="Time to cook" style={styles.times}>
        {TIMES.map(({ label, tag }, at) => (
          <Pressable
            key={label}
            accessibilityRole="radio"
            aria-checked={at === stop}
            accessibilityLabel={`${label}, ${counts[at]}`}
            onPress={() => set(at)}
            style={{ width: card, height: 50, justifyContent: 'center' }}>
            <Tape w={card} h={42} tone={at === stop ? C.tape : C.masking} tilt={[-0.8, 0.9, 0.7, -0.9][at]} which={at}>
              <Letter as="pen" size={16.5} colour={C.tapeInk} align="center" leading={1.05} numberOfLines={1} adjustsFontSizeToFit style={{ paddingHorizontal: 5 }}>{card < 104 ? tag : label}</Letter>
              <Letter as="small" size={12} colour="#5E4E22" align="center" leading={1.05}>{counts[at] === 1 ? '1 fits' : `${counts[at]} fit`}</Letter>
            </Tape>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** On a phone the cupboard is opened over the list. */
export function Cupboard({ width, height, bottom, showing, thing, onClose, ...larder }: Omit<LarderProps, 'w' | 'h'> & {
  width: number;
  height: number;
  bottom: number;
  /** Dishes that fit as things stand. */
  showing: number;
  thing: { one: string; many: string };
  onClose(): void;
}) {
  const h = Math.min(Math.round(height * 0.86), 720);
  const foot = 62 + bottom;
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    if (Platform.OS !== 'web') return () => back.remove();
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      back.remove();
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);
  return (
    <View role="dialog" aria-modal aria-label="Sort by time and by what’s in it" accessibilityViewIsModal onAccessibilityEscape={onClose} style={StyleSheet.absoluteFill}>
      <Animated.View entering={FadeIn.duration(180)} style={StyleSheet.absoluteFill}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close the cupboard" onPress={onClose} style={styles.dim} />
      </Animated.View>
      <Animated.View entering={SlideInDown.duration(300)} style={{ position: 'absolute', left: 0, bottom: 0, width, height: h }}>
        <Larder {...larder} w={width} h={h - foot} />
        <View style={[styles.foot, { height: foot, paddingBottom: bottom }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Show ${showing} ${showing === 1 ? thing.one : thing.many}`} onPress={onClose} style={{ width: width - 28, height: 48, justifyContent: 'center' }}>
            <SheetImage sheet={signSheet(width - 28, 48, true)} />
            <Letter as="sign" size={18} caps track={8} colour="#FBF7E9" align="center">{showing === 0 ? `Nothing fits: see what would` : `Show ${showing} ${showing === 1 ? thing.one : thing.many}`}</Letter>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  timer: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingTop: 10, gap: 10 },
  times: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: 3 },
  search: { flexDirection: 'row', alignItems: 'center', marginLeft: 10, marginTop: 6, height: 44 },
  input: {
    flex: 1, height: 44, minWidth: 0, fontFamily: face.pen, fontSize: 17, color: C.boardInk, backgroundColor: 'rgba(252,247,230,0.62)', borderBottomWidth: 1.5, borderBottomColor: '#5C6B5F', paddingHorizontal: 10,
  },
  any: { height: 44, justifyContent: 'center', marginLeft: 8 },
  chosen: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, columnGap: 7 },
  chip: { height: 44, justifyContent: 'center' },
  count: { position: 'absolute', right: -5, bottom: -2, minWidth: 18, height: 18, borderRadius: 9, justifyContent: 'center', paddingHorizontal: 4 },
  dim: { flex: 1, backgroundColor: 'rgba(16,14,8,0.6)' },
  foot: { backgroundColor: '#8FA397', alignItems: 'center', justifyContent: 'center' },
});
