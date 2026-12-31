import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';
import { opens } from '@/ui/a11y/useModal';

import { SheetImage } from '../shared/SheetImage';
import { useClubhouse } from './clubhouse';
import { enamelSheet, panelSheet } from './draw/room';
import { C } from './palette';

/** The dado along the bottom, and the sign that chooses for you. */
export function Dock({ onReady, onPick, onAdd, empty, again }: { onReady(): void; onPick(): void; onAdd(): void; empty: boolean; /** Nothing left to do: it picks from what is done. */ again: boolean }) {
  const { m, words } = useClubhouse();
  const { h, plate } = m.dock;
  const w = Math.min(m.width - 28, Math.round(420 * m.grown));
  // The lettering scales by itself, and the sign has grown with it.
  const { full, spoken } = words.pick;
  const label = empty ? `Add ${words.home ? 'the first ground' : 'the first one'}` : again ? words.pick.again : full;
  const usual = plate / m.grown;
  const tight = m.grown > 1 && m.width < 350;
  const aloft = plate * (tight ? 0.48 : 0.6);
  // Large, no larger than goes between the scarf and the screw.
  const big = Math.min(usual * 0.44, (w - 40 - aloft * 1.3 - 13) / (label.length * 0.49 * m.grown));
  return (
    <View style={[styles.dock, { height: h }]}>
      <SheetImage sheet={panelSheet(m.width, h, 'head')} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={empty || again ? label : spoken}
        onPressIn={empty ? undefined : onReady}
        onPress={(event) => {
          if (empty) return onAdd();
          opens(event);
          onPick();
        }}
        style={({ pressed }) => [styles.sign, { width: w, height: plate, transform: [{ translateY: pressed ? 2 : 0 }] }]}>
        <SheetImage sheet={enamelSheet(w, plate - 4, 'pick', { fill: C.green, line: C.cream, screws: true, chips: 4 })} />
        <View style={[styles.words, tight && { gap: 8 }]}>
          <Aloft size={aloft} />
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.big, { fontSize: big, lineHeight: big * 1.4 }]}>{label}</Text>
        </View>
      </Pressable>
    </View>
  );
}

/** Two fists and a scarf, in signwriter's cream. */
function Aloft({ size }: { size: number }) {
  return (
    <Svg width={size * 1.3} height={size} viewBox="0 0 52 40">
      <Path d="M7 9Q26 17 45 9L46 19Q26 27 6 19Z" fill={C.cream} />
      <Path d="M14 11.6L13.4 21.6M19 13L18.6 23M33 13L33.4 23M38 11.6L38.6 21.6" stroke={C.green} strokeWidth={2.2} />
      <Path d="M6 9L1.6 8M5.6 12.4L1 12.2M5.6 16L1.2 17M46 9L50.4 8M46.4 12.4L51 12.2M46.4 16L50.8 17" stroke={C.cream} strokeWidth={1.5} strokeLinecap="round" />
      <Circle cx={8.5} cy={13.5} r={4.6} fill={C.cream} stroke={C.green} strokeWidth={1.5} />
      <Circle cx={43.5} cy={13.5} r={4.6} fill={C.cream} stroke={C.green} strokeWidth={1.5} />
      <Path d="M8.6 19L13 38M43.4 19L39 38" stroke={C.cream} strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2, alignItems: 'center', boxShadow: '0px -4px 9px rgba(35,18,4,0.42)' },
  sign: { marginTop: 11 },
  words: { flex: 1, marginBottom: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 13 },
  big: { fontFamily: font.anton.regular, letterSpacing: 0.9, textTransform: 'uppercase', color: C.cream },
});
