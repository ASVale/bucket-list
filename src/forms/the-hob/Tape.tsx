import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useGrown } from '../engines/useGrown';
import { haptic } from '../shared/haptics';
import { tapeSheet } from './draw/room';
import { Laid, type Wait } from './Laid';
import { C } from './palette';
import { Letter } from './Words';

/** A strip of tape with felt-tip on it, stuck where it is wanted. */
export function Tape({ w, h, tone = C.masking, tilt = 0, which, wait, children }: { w: number; h: number; tone?: string; tilt?: number; which?: number; wait?: Wait; children: ReactNode }) {
  return (
    <View style={{ width: w, height: h, justifyContent: 'center', transform: [{ rotate: `${tilt}deg` }] }}>
      <Laid sheet={tapeSheet(Math.round(w), Math.round(h), tone, which)} wait={wait} />
      {children}
    </View>
  );
}

/** The same to be pressed. The strip is as tall as a finger needs, and taller when words are large: then they may go on two lines. */
export function TapeButton({ w, h = 44, label, words, onPress, strong, size = 18, tilt = 0, which, wait, style }: {
  w: number;
  h?: number;
  words: string;
  /** Read out instead of the words. */
  label?: string;
  onPress(): void;
  strong?: boolean;
  size?: number;
  tilt?: number;
  which?: number;
  wait?: Wait;
  style?: StyleProp<ViewStyle>;
}) {
  const grown = useGrown();
  const tall = h * grown;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? words}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [{ width: w, height: Math.max(44, tall), justifyContent: 'center', opacity: pressed ? 0.75 : 1 }, style]}>
      <Tape w={w} h={tall - 6} tone={strong ? C.tape : C.masking} tilt={tilt} which={which} wait={wait}>
        <Letter as="pen" size={size * grown} leading={grown > 1 ? 1.02 : undefined} colour={C.tapeInk} align="center" numberOfLines={grown > 1 && h > 40 ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ paddingHorizontal: 7 }}>{words}</Letter>
      </Tape>
    </Pressable>
  );
}
