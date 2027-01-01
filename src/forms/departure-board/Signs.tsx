import IconPlaneArrival from '@tabler/icons-react-native/IconPlaneArrival';
import IconPlaneDeparture from '@tabler/icons-react-native/IconPlaneDeparture';
import IconTrain from '@tabler/icons-react-native/IconTrain';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { colour } from './palette';

export interface SignProps {
  /** Departures is a lit yellow panel; Arrivals is its unlit, outlined twin. */
  kind: 'departures' | 'arrivals';
  title: string;
  detail: string;
  count?: string;
  height: number;
  /** The detail is long: smaller, over two lines. */
  long?: boolean;
  /** Over a list of stations. */
  trains: boolean;
  /** How much bigger than usual its words are; it is as much taller. */
  grown: number;
}

/** An overhead airport sign. */
export function Sign({ kind, title, detail, count, height, long = false, trains, grown }: SignProps) {
  const lit = kind === 'departures';
  const ink = lit ? colour.ink : colour.yellow;
  const Icon = trains ? IconTrain : lit ? IconPlaneDeparture : IconPlaneArrival;
  const small = height < 52 * grown;
  return (
    <View style={[styles.sign, { height }, lit ? styles.lit : styles.outlined]}>
      {lit ? (
        <LinearGradient
          colors={[colour.yellowLight, colour.yellow, colour.yellow, colour.yellowDeep]}
          locations={[0, 0.22, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {lit ? <View style={styles.sheen} /> : null}
      <View>
        <Icon size={small ? 28 : 32} color={ink} strokeWidth={2} />
      </View>
      <View style={styles.words}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={PAINTED}
          numberOfLines={1}
          adjustsFontSizeToFit={grown > 1}
          style={[styles.title, { color: ink, fontSize: small ? 20 : 23 }, long && { fontSize: small ? 16 : 18, lineHeight: small ? 19 : 22 }]}>
          {title}
        </Text>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={long ? 2 : 1} style={[styles.detail, { color: ink }, long && styles.long]}>
          {detail}
        </Text>
      </View>
      {count ? (
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.count, { color: ink }]}>
          {count}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sign: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 13,
    borderRadius: 7,
    overflow: 'hidden',
  },
  lit: { backgroundColor: colour.yellow },
  outlined: { borderWidth: 2, borderColor: colour.yellow, backgroundColor: '#0E0E0F' },
  /** The edge of the light box catching the ceiling lights. */
  sheen: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 1.5,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  words: { flex: 1 },
  title: { fontFamily: font.inter.bold, letterSpacing: -0.4, lineHeight: 27 },
  detail: { fontFamily: font.mono.medium, fontSize: 11.5, lineHeight: 15 },
  long: { fontSize: 11, lineHeight: 13 },
  count: { fontFamily: font.mono.bold, fontSize: 13 },
});
