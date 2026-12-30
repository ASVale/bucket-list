import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { font } from '@/theme/fonts';

import { colors, space } from '../tokens';
import { Staple } from './drawings';

/** One page of the catalogue. */
export function Leaf({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.leaf, style]}>{children}</View>;
}

/**
 * Two facing pages: side by side with a stapled fold on a wide window, one
 * after the other on a phone.
 */
export function Spread({ open, left, right }: { open: boolean; left: ReactNode; right: ReactNode }) {
  if (!open) {
    return (
      <View style={styles.stacked}>
        {left}
        {right}
      </View>
    );
  }
  return (
    <View style={styles.spread}>
      <View style={styles.under} />
      <View style={styles.half}>{left}</View>
      <View style={styles.half}>{right}</View>
      <View pointerEvents="none" style={styles.fold}>
        <LinearGradient
          colors={['rgba(70,52,20,0)', 'rgba(70,52,20,0.2)', 'rgba(70,52,20,0.05)', 'rgba(70,52,20,0)']}
          locations={[0, 0.49, 0.52, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        <Staple style={styles.stapleTop} />
        <Staple style={styles.stapleFoot} />
      </View>
    </View>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return (
    <Text style={styles.heading} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Body({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}

const styles = StyleSheet.create({
  leaf: { backgroundColor: colors.card, padding: space.xl, flexGrow: 1 },
  stacked: { gap: 14 },
  spread: { flexDirection: 'row', boxShadow: '3px 14px 30px rgba(60,46,16,0.24)' },
  under: {
    position: 'absolute',
    left: -4,
    right: -4,
    top: 5,
    bottom: -5,
    backgroundColor: '#E9E4D6',
    borderWidth: 1,
    borderColor: '#D8D1BE',
  },
  half: { flex: 1 },
  fold: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 56, marginLeft: -28 },
  stapleTop: { position: 'absolute', left: 25, top: '18%' },
  stapleFoot: { position: 'absolute', left: 25, bottom: '18%' },
  heading: {
    fontFamily: font.inter.bold,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -1.1,
    color: colors.ink,
  },
  body: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 24, color: '#4A463D', marginTop: space.sm },
});
