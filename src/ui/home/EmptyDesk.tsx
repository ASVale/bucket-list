import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { InkButton, PencilButton } from '../sketch/buttons';
import { colors, space } from '../tokens';

/**
 * A desk with nothing on it: the outlines of what could be there, drawn round
 * in pencil, and three ways to begin.
 */
export function EmptyDesk({ width, allPutAway }: { width: number; allPutAway: boolean }) {
  const router = useRouter();
  const w = Math.min(width, 460);
  return (
    <View style={styles.all}>
      <Svg width={w} height={w * 0.53} viewBox="0 0 340 180" style={styles.outlines}>
        <Path
          d="M14 20Q14 12 22 12L222 6Q224 16 232 16L236 5L300 3L303 74L238 78Q236 70 228 72L226 80L24 88Q16 88 16 80Z"
          {...pencil}
        />
        <Path d="M226 14L230 74" {...pencil} />
        <Circle cx={62} cy={138} r={36} {...pencil} />
        <Circle cx={62} cy={138} r={30} {...pencil} strokeWidth={0.8} />
        <Rect x={118} y={100} width={74} height={72} rx={3} transform="rotate(3 155 136)" {...pencil} />
        <Path d="M124 118L191 121" {...pencil} />
        <Path d="M224 104H244V112H248V156Q246 174 234 174Q222 174 220 156V112H224Z" {...pencil} />
        <Path d="M221 142Q234 138 247 142" {...pencil} />
        <Path d="M266 102L322 98L328 168L272 172Z" {...pencil} />
        <Path d="M272 110L317 107L320 142L276 145Z" {...pencil} strokeWidth={0.8} />
      </Svg>
      <Text style={styles.title} accessibilityRole="header">
        {allPutAway ? 'All put away' : 'A clear desk'}
      </Text>
      <Text style={styles.text}>
        {allPutAway
          ? 'Every list you have is in the drawer below. Take one out again, or start another.'
          : 'Films become tickets, pubs become beer mats, swims become little bottles of water. What have you done, or always meant to?'}
      </Text>
      <InkButton label="Make a list" onPress={() => router.push('/new')} style={styles.button} />
      <PencilButton
        label="Look through ready-made lists"
        onPress={() => router.navigate('/discover')}
        style={styles.button}
      />
      <PencilButton
        label="Bring in a spreadsheet"
        onPress={() => router.push('/import' as never)}
        style={styles.button}
      />
    </View>
  );
}

const pencil = {
  fill: 'none',
  stroke: colors.faint,
  strokeWidth: 1.5,
  strokeDasharray: '6 5',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const styles = StyleSheet.create({
  all: { alignItems: 'center', paddingVertical: space.xl },
  outlines: { marginBottom: space.xl },
  title: { fontFamily: font.inter.bold, fontSize: 24, lineHeight: 31, letterSpacing: -0.6, color: colors.ink },
  text: {
    fontFamily: font.inter.medium,
    fontSize: 16,
    lineHeight: 24,
    color: colors.pencil,
    textAlign: 'center',
    maxWidth: 380,
    marginTop: space.sm,
    marginBottom: space.xl,
  },
  button: { width: '100%', maxWidth: 340, marginBottom: space.md },
});
