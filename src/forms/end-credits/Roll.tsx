import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View, type FlatList } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';

import { PAINTED } from '@/ui/a11y/textScale';

import { GAP, marksOf, offsetsOf, type RollLine } from './bill';
import { Cast, Coming, Heading, Notice, type CreditActions } from './Credit';
import type { CreditsLayout } from './layout';
import { C, clear } from './palette';
import { Strip, type Lit } from './Strip';
import { face } from './type';
import type { Wording } from './wording';

const LEAD = 6;

/**
 * The credits themselves. They have no motor: they roll under the finger, as far
 * as it throws them, and the film's scratches only dance while they do.
 */
export function Roll({ lines, by, layout, words, on, gone, strip, start: from, onLeave, card, foot }: {
  lines: RollLine[];
  by: 'letter' | 'year';
  layout: CreditsLayout;
  words: Wording;
  on: CreditActions;
  /** The one whose name is in the air. */
  gone: string | null;
  strip: boolean;
  /** Where this roll was last left. */
  start: number;
  onLeave(at: number): void;
  card: ReactElement | null;
  foot: ReactElement;
}) {
  const { roll } = layout;
  const reduced = useReducedMotion();
  const list = useRef<FlatList<RollLine>>(null);
  // Only where it opens: what is kept for the next time must not move this one.
  const [start] = useState(from);
  const [lit, setLit] = useState<Lit | null>(null);
  const offsets = useMemo(() => offsetsOf(lines, LEAD), [lines]);
  const marks = useMemo(() => (strip ? marksOf(lines, by) : []), [lines, by, strip]);
  const answering = useMemo(() => {
    const mark = lit && marks.find(({ key }) => key === lit.key);
    return mark ? new Set(mark.at) : null;
  }, [lit, marks]);

  const y = useSharedValue(0);
  const running = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    y.set(event.contentOffset.y);
    running.set(withSequence(withTiming(1, { duration: 50 }), withTiming(0, { duration: 260 })));
  });

  // The first card is not in shadow until something has gone up past it.
  const over = useAnimatedStyle(() => ({ opacity: Math.min(1, y.get() / 26) }));

  const left = useRef(onLeave);
  useEffect(() => {
    left.current = onLeave;
  }, [onLeave]);
  useEffect(() => {
    const at = y;
    const tell = left;
    return () => tell.current(at.get());
  }, [y]);

  const jump = useCallback((key: string, step: number) => {
    const mark = marks.find((one) => one.key === key);
    if (!mark) return;
    setLit({ key, step });
    const line = mark.at[step];
    // To the upper third, with something of what comes before it.
    list.current?.scrollToOffset({ offset: Math.max(0, offsets[line] - roll.h * 0.3), animated: !reduced });
  }, [marks, offsets, roll.h, reduced]);

  const render = useCallback(({ item: line, index }: { item: RollLine; index: number }) => {
    const faint = answering !== null && !answering.has(index);
    switch (line.kind) {
      case 'card': return card;
      case 'end':
        return (
          <View style={[styles.end, { height: line.height }]}>
            <Text allowFontScaling={false} style={[styles.script, { fontSize: (layout.wide ? 66 : 52) * layout.scale, lineHeight: line.height - 12 }]}>The End</Text>
          </View>
        );
      case 'head': return <Heading line={line} layout={layout} />;
      case 'coming': return <Coming line={line} layout={layout} words={words} on={on} faint={faint} gone={gone === line.item.id} />;
      case 'cast': return <Cast line={line} layout={layout} words={words} on={on} faint={faint} />;
      case 'note': return <Notice line={line} layout={layout} />;
      case 'foot': return <View style={{ height: line.height }}>{foot}</View>;
    }
  }, [answering, card, foot, gone, layout, on, words]);

  const caption = lit && marks.find(({ key }) => key === lit.key);
  return (
    <View style={{ width: roll.w, height: roll.h }}>
      <Animated.FlatList
        ref={list as never}
        data={lines}
        renderItem={render}
        keyExtractor={(line: RollLine) => line.key}
        getItemLayout={(_: unknown, index: number) => ({ length: lines[index].height, offset: offsets[index], index })}
        contentOffset={{ x: 0, y: start }}
        onLayout={() => start > 0 && list.current?.scrollToOffset({ offset: start, animated: false })}
        contentContainerStyle={styles.content}
        // Only what the first screen shows: the rest follows once the list is up.
        initialNumToRender={Math.ceil(roll.h / (layout.frame.h + GAP))}
        maxToRenderPerBatch={6}
        windowSize={7}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        onScrollBeginDrag={() => setLit(null)}
        scrollEventThrottle={16}
      />
      {reduced ? null : <Damage y={y} running={running} width={roll.w} height={roll.h} />}
      <Animated.View pointerEvents="none" style={[styles.above, over]}><LinearGradient colors={[C.screen, clear]} style={StyleSheet.absoluteFill} /></Animated.View>
      <View pointerEvents="none" style={styles.below}><LinearGradient colors={[clear, C.screen]} style={StyleSheet.absoluteFill} /></View>
      {marks.length > 1 ? (
        <View pointerEvents="box-none" style={[styles.strip, { height: roll.h }]}>
          <Strip marks={marks} lit={lit} by={by} scale={layout.scale} height={roll.h - 32} onJump={jump} />
        </View>
      ) : null}
      {caption ? (
        <View pointerEvents="none" style={styles.caption}>
          <LinearGradient colors={[clear, C.screen, C.screen]} style={StyleSheet.absoluteFill} />
          <Text style={styles.captionText} maxFontSizeMultiplier={PAINTED}>{`${caption.key} · ${lit.step + 1} of ${caption.at.length}`}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** A scratch and two specks that jump from frame to frame, seen only while the film is moving. */
function Damage({ y, running, width, height }: { y: SharedValue<number>; running: SharedValue<number>; width: number; height: number }) {
  const scratch = useAnimatedStyle(() => {
    const frame = Math.floor(y.get() / 150);
    const at = Math.abs(Math.sin(frame * 12.9898) * 43758.5453) % 1;
    return { opacity: running.get() * (0.07 + at * 0.13), transform: [{ translateX: (0.08 + at * 0.84) * width }] };
  });
  const speck = useAnimatedStyle(() => {
    const frame = Math.floor(y.get() / 46);
    const at = Math.abs(Math.sin(frame * 78.233) * 43758.5453) % 1;
    const down = Math.abs(Math.sin(frame * 37.719) * 24634.6345) % 1;
    return { opacity: at > 0.45 ? running.get() * 0.34 : 0, transform: [{ translateX: at * width }, { translateY: down * height }, { rotate: `${at * 180}deg` }] };
  });
  return (
    <View pointerEvents="none" style={styles.damage}>
      <Animated.View style={[styles.scratch, scratch]} />
      <Animated.View style={[styles.speck, speck]} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: LEAD },
  end: { alignItems: 'center', justifyContent: 'flex-end' },
  script: { fontFamily: face.script, color: C.lamp, paddingHorizontal: 18, textShadowColor: 'rgba(255,244,214,0.4)', textShadowRadius: 12, textShadowOffset: { width: 0, height: 0 } },
  above: { position: 'absolute', left: 0, right: 0, top: 0, height: 26 },
  below: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 40 },
  strip: { position: 'absolute', right: 0, top: 0, justifyContent: 'center' },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 92, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 12 },
  captionText: { fontFamily: face.aside, fontSize: 17, color: C.lit, paddingHorizontal: 14 },
  damage: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' },
  scratch: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 1, backgroundColor: '#FFFFFF' },
  speck: { position: 'absolute', left: 0, top: 0, width: 7, height: 2.2, borderRadius: 1.4, backgroundColor: '#FFFFFF' },
});
