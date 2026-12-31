import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { SheetImage } from '../shared/SheetImage';
import { flareSheet, lipSheet, matchboxSheet, matchSheet, TRAY } from './draw/room';
import { Laid } from './Laid';
import type { HobLayout } from './layout';
import { C } from './palette';
import { Letter } from './Words';

/** The front of the worktop, with the matches on it: press the box and one is struck. */
export function Matchbox({ layout, words, how, label, note, striking, busy, disabled, onStrike }: {
  layout: HobLayout;
  /** "Pick a recipe for me". */
  words: string;
  /** How a thing is ticked off, on the board beside the box. */
  how: string;
  label: string;
  /** What it will choose from, if that is not everything. */
  note: string;
  /** Goes up by one each time. */
  striking: number;
  /** They are choosing. */
  busy: boolean;
  disabled: boolean;
  onStrike(): void;
}) {
  const { width, lip, side, grow } = layout;
  const narrow = width < 350;
  // Large on a narrow phone the box is as wide as the worktop, and the note is on it.
  const alone = narrow && grow > 1;
  const w = alone ? Math.round(Math.min(width - side * 2 - TRAY - 6, 150 * grow * 1.1)) : Math.round((narrow ? 150 : 172) * (1 + (grow - 1) * 0.95));
  const h = Math.round(50 * grow);
  // "Pick a recipe" over "for me", so that all of it is on the label.
  const cut = words.indexOf(words.endsWith(' again') ? ' to ' : ' for me');
  const lines = cut > 0 ? [words.slice(0, cut), words.slice(cut + 1)] : [words];
  const room = w - 43 * grow - 10;
  const size = Math.min((narrow ? 13.5 : 15) * grow, room / (Math.max(...lines.map((line) => line.length)) * 0.68));
  return (
    <View style={{ position: 'absolute', left: 0, bottom: 0, width, height: lip.h, zIndex: 1 }}>
      <View pointerEvents="none"><Laid sheet={lipSheet(width, lip.h)} w={width} /></View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        aria-disabled={disabled}
        disabled={disabled}
        onPress={onStrike}
        style={({ pressed }) => ({ position: 'absolute', left: side + 2, top: 9, width: w + TRAY, height: h, opacity: disabled && !busy ? 0.55 : 1, transform: [{ rotate: '-1.6deg' }, { translateY: pressed ? 1.5 : 0 }] })}>
        <SheetImage sheet={matchboxSheet(w, h)} />
        <View pointerEvents="none" style={{ marginLeft: Math.round(43 * grow), marginRight: TRAY + 8, height: h - 3, justifyContent: 'center' }}>
          <Letter as="match" size={size} caps track={4} leading={1.2} colour={C.redOnMatch} numberOfLines={lines.length}>{lines.join('\n')}</Letter>
          {note ? <Letter as="small" size={11.5 * grow} colour="#3A1D08" leading={1.1} numberOfLines={1} adjustsFontSizeToFit>{note}</Letter> : null}
        </View>
        {striking > 0 ? <Struck key={striking} w={w} h={h} /> : null}
      </Pressable>
      {alone ? null : (
        <View pointerEvents="none" style={{ position: 'absolute', left: side + w + TRAY + 8, right: side - 4, top: 4, height: h + 10, justifyContent: 'center' }}>
          <Letter as="small" size={(narrow ? 11.5 : 13) * grow} leading={1.12} colour={C.boardInk} align="right" numberOfLines={6}>{how}</Letter>
        </View>
      )}
    </View>
  );
}

/** Along the side of the box, and it catches. */
function Struck({ w, h }: { w: number; h: number }) {
  const still = useReducedMotion();
  const drag = useSharedValue(0);
  const fire = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    drag.set(withTiming(1, { duration: 260, easing: Easing.in(Easing.quad) }));
    fire.set(withDelay(230, withSequence(withTiming(1.15, { duration: 90 }), withTiming(0.92, { duration: 160 }), withTiming(1, { duration: 420 }), withTiming(0, { duration: 420 }))));
  }, [still, drag, fire]);
  const match = useAnimatedStyle(() => ({
    opacity: fire.value === 0 && drag.value === 1 ? 0 : Math.min(1, drag.value * 8),
    transform: [{ translateX: w * 0.12 + drag.value * w * 0.62 }, { translateY: h - 9 - drag.value * 3 }, { rotate: `${-26 - drag.value * 8}deg` }],
  }));
  const flare = useAnimatedStyle(() => ({ opacity: Math.min(1, fire.value), transform: [{ translateX: w * 0.74 - 18 }, { translateY: h - 41 }, { scale: 0.5 + fire.value * 0.6 }] }));
  if (still) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
      <Animated.View style={[{ position: 'absolute', width: 62, height: 9, transformOrigin: 'left' }, match]}><SheetImage sheet={matchSheet()} first /></Animated.View>
      <Animated.View style={[{ position: 'absolute', width: 44, height: 44 }, flare]}><SheetImage sheet={flareSheet()} first /></Animated.View>
    </View>
  );
}
