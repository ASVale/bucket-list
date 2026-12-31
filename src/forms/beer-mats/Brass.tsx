import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { font } from '@/theme/fonts';

import { useGrown } from '../engines/useGrown';
import { haptic } from '../shared/haptics';
import { brassSheet, type BrassTone } from './draw/fittings';
import { fitText } from './fitText';
import { C } from './palette';
import { Printed, Words } from './Printed';

/** A plate of brass with things engraved on it. */
export function Plate({ width, height, tone = 'polished', screws = false, children }: { width: number; height: number; tone?: BrassTone; screws?: boolean; children: ReactNode }) {
  return (
    <View style={{ width, height }}>
      <Printed sheet={brassSheet(width, height, tone, screws)} />
      <View style={[StyleSheet.absoluteFill, styles.middle]}>{children}</View>
    </View>
  );
}

export interface PlateButtonProps {
  label: string;
  /** Read out instead of `label`, when that is not enough. */
  says?: string;
  width: number;
  height?: number;
  tone?: BrassTone;
  max?: number;
  onPress(): void;
}

/** A push plate, as on a pub door. It is made as much taller as its words are bigger. */
export function PlateButton({ label, says, width, height = 48, tone = 'polished', max = 20, onPress }: PlateButtonProps) {
  const grown = useGrown();
  const fitted = fitText(label, { width: width - 20, maxLines: 1, max: max * grown, min: 11 });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={says ?? label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => ({ ...(height * grown < 44 && { paddingVertical: (44 - height) / 2, marginVertical: (height - 44) / 2 }), transform: [{ translateY: pressed ? 1.5 : 0 }, { scale: pressed ? 0.98 : 1 }] })}>
      <Plate width={width} height={Math.round(height * grown)} tone={tone}>
        <Words style={[styles.engraved, { fontSize: fitted.size, letterSpacing: fitted.size * 0.04 }, tone === 'tarnished' && styles.onDull]}>
          {fitted.lines[0]}
        </Words>
      </Plate>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  engraved: {
    fontFamily: font.barlow.bold,
    textTransform: 'uppercase',
    color: C.engraved,
    textShadowColor: 'rgba(255,246,210,0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 0,
  },
  onDull: { color: '#FFF3D2', textShadowColor: 'rgba(30,16,0,0.8)', textShadowOffset: { width: 0, height: -1 } },
});
