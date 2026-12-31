import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { ChromeButton } from '../shared/ChromeButton';
import { Mark } from './Drawn';
import type { BoardLayout } from './layout';
import { colour } from './palette';
import { ledgeSheet, pitsSheet, plateSheet, railSheet, slateSheet, stileSheet } from './room';
import type { Sheet } from './sheet';

/**
 * Stone that moves with the writing on it. Every other tile is upside down so
 * the joins meet; the strip only ever shifts by less than two tiles.
 */
function Stone({ sheet, viewH, scroll }: { sheet: Sheet; viewH: number; scroll: SharedValue<number> }) {
  const lap = sheet.h * 2;
  const count = Math.ceil(viewH / sheet.h) + 2;
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -(((scroll.value % lap) + lap) % lap) }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      {Array.from({ length: count }, (_, index) => (
        <Mark key={index} sheet={sheet} x={0} y={index * sheet.h} style={index % 2 ? { transform: [{ scaleY: -1 }] } : undefined} />
      ))}
    </Animated.View>
  );
}

export function Slate({ layout, scroll }: { layout: BoardLayout; scroll: SharedValue<number> }) {
  const { slate } = layout;
  return <Stone sheet={slateSheet(slate.w, 460)} viewH={slate.h} scroll={scroll} />;
}

/** The tooth of the stone over the writing, then the shadow of the frame. */
export function Tooth({ layout, scroll }: { layout: BoardLayout; scroll: SharedValue<number> }) {
  const { slate } = layout;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Stone sheet={pitsSheet(slate.w, 300)} viewH={slate.h} scroll={scroll} />
      <LinearGradient colors={['rgba(8,14,12,0.7)', 'rgba(8,14,12,0.16)', 'rgba(8,14,12,0)']} style={[styles.edge, { top: 0, left: 0, right: 0, height: 26 }]} />
      <LinearGradient colors={['rgba(8,14,12,0.62)', 'rgba(8,14,12,0.12)', 'rgba(8,14,12,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.edge, { top: 0, bottom: 0, left: 0, width: 20 }]} />
      <LinearGradient colors={['rgba(8,14,12,0)', 'rgba(8,14,12,0.38)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.edge, { top: 0, bottom: 0, right: 0, width: 12 }]} />
      <LinearGradient colors={['rgba(20,30,26,0)', 'rgba(20,30,26,0.72)', 'rgba(14,22,19,0.94)']} style={[styles.edge, { bottom: 0, left: 0, right: 0, height: 74 }]} />
    </View>
  );
}

export function Frame({ layout, plate, onBack, onAdd, onFlip }: {
  layout: BoardLayout; plate: string; onBack: () => void; onAdd: () => void; onFlip: () => void;
}) {
  const { width, height, side, railH, slate, ledgeH, shelfH, grown } = layout;
  const brass = plateSheet(Math.min(width - 176, plate.length * 7.9 * grown + 46));
  return (
    <View pointerEvents="box-none" style={styles.over}>
      <Mark sheet={stileSheet(side, slate.h, false)} x={0} y={railH} />
      <Mark sheet={stileSheet(side, slate.h, true)} x={width - side} y={railH} />
      <Mark sheet={railSheet(width, railH, side)} x={0} y={0} />
      <Mark sheet={ledgeSheet(width, shelfH, ledgeH)} x={0} y={height - ledgeH} />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 8, right: 8, top: railH - 45, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <ChromeButton kind="back" color={colour.white} onPress={onBack} />
        <View style={{ width: 40 }} />
        <View style={{ width: brass.w, height: brass.h, alignItems: 'center', justifyContent: 'center' }}>
          <Mark sheet={brass} x={0} y={0} />
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit={grown > 1} style={styles.engraved}>{plate}</Text>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <ChromeButton kind="add" color={colour.white} onPress={onAdd} />
          <ChromeButton kind="flip" color={colour.white} onPress={onFlip} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { position: 'absolute' },
  over: { ...StyleSheet.absoluteFill, zIndex: 1 },
  engraved: {
    maxWidth: '78%',
    fontFamily: font.mono.bold,
    fontSize: 10.5,
    letterSpacing: 1.5,
    color: '#33230A',
    textShadowColor: 'rgba(255,240,196,0.8)',
    textShadowOffset: { width: 0, height: 0.8 },
    textShadowRadius: 0.5,
  },
});
