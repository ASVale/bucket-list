import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { DRAWN, T } from './kit';

const H = 214;
const BAND = 24;

type Band = { name: string; ground: string; ink: string; got: boolean };

/** Colours as in the app's own sample list. */
const LEFT: Band[] = [
  { name: 'Arsenal', ground: '#EF0107', ink: '#FFFFFF', got: true },
  { name: 'Chelsea', ground: '#034694', ink: '#FFFFFF', got: true },
  { name: 'Fulham', ground: '#FFFFFF', ink: '#1B1B1B', got: true },
  { name: 'Brighton', ground: '#0057B8', ink: '#FFFFFF', got: true },
  { name: 'Burnley', ground: '#6C1D45', ink: '#99D6EA', got: true },
];
const RIGHT: Band[] = [
  { name: 'Aston Villa', ground: '#670E36', ink: '#95BFE5', got: true },
  { name: 'Everton', ground: '#003399', ink: '#FFFFFF', got: true },
  { name: 'Brentford', ground: '#E30613', ink: '#FFFFFF', got: true },
  { name: 'C. Palace', ground: '#D8D2C2', ink: '#5F594C', got: false },
];

/** Defined inside each drawing: on iOS a pattern cannot be shared between them. */
function Knit({ id }: { id: string }) {
  return (
    <Defs>
      <Pattern id={id} width={6} height={5} patternUnits="userSpaceOnUse">
        <Path d="M0 0L3 3.4L6 0" fill="none" stroke="#000000" strokeWidth={1} opacity={0.17} />
        <Path d="M0 1.6L3 5L6 1.6" fill="none" stroke="#FFFFFF" strokeWidth={0.7} opacity={0.2} />
      </Pattern>
    </Defs>
  );
}

function Tail({ bands, x, top, turn }: { bands: Band[]; x: number; top: number; turn: number }) {
  const height = bands.length * BAND;
  const knit = `knit-${bands.length}`;
  return (
    <View style={[styles.tail, { left: x, top, height, transform: [{ rotate: `${turn}deg` }] }]}>
      <Svg width={76} height={height + 20} style={styles.art}>
        <Knit id={knit} />
        <Rect x={4} y={4} width={74} height={height + 4} fill="#2A1E0C" opacity={0.25} />
        {Array.from({ length: 11 }, (_, i) => (
          <Path
            key={i}
            d={`M${4 + i * 6.6} ${height}q${i % 2 ? 2 : -2} 8 ${i % 3 ? 0 : 1} 15`}
            stroke={bands[bands.length - 1].ground}
            strokeWidth={2.6}
            strokeLinecap="round"
            fill="none"
          />
        ))}
        {bands.map((band, i) => (
          <Rect key={band.name} y={i * BAND} width={74} height={BAND} fill={band.ground} />
        ))}
        <Rect width={74} height={height} fill={`url(#${knit})`} />
        <Path d={`M0 0V${height}`} stroke="#000000" strokeWidth={3} opacity={0.12} />
      </Svg>
      {bands.map((band, i) => (
        <T key={band.name} style={[styles.club, { top: i * BAND, color: band.ink }]}>
          {band.name}
        </T>
      ))}
    </View>
  );
}

/** Football grounds: one long scarf that gains a band for every ground. */
export function Scarf() {
  return (
    <View style={{ width: DRAWN, height: H }}>
      <Svg width={DRAWN} height={H} style={styles.art}>
        <Path d="M6 26H166" stroke="#2A1E0C" strokeWidth={9} strokeLinecap="round" opacity={0.18} transform="translate(2 7)" />
        <Path d="M2 26H170" stroke="#A9794B" strokeWidth={9} strokeLinecap="round" />
        <Path d="M2 23.5H170" stroke="#CDA070" strokeWidth={2} strokeLinecap="round" />
      </Svg>
      <Tail bands={RIGHT} x={88} top={46} turn={-1.4} />
      <Tail bands={LEFT} x={10} top={46} turn={1.2} />
      <Svg width={DRAWN} height={60} style={styles.art}>
        <Knit id="knit-top" />
        {/* Over the peg: the two ends are one scarf. */}
        <Path d="M10 48Q8 12 30 12H142Q164 12 163 48H88L86 41L84 48Z" fill="#C8102E" />
        <Path d="M26 12.4H52L60 38H33ZM78 12.2H104L108 40H84ZM126 12.2H146Q156 14 160 26L140 40Z" fill="#F3F0E6" />
        <Path d="M10 48Q8 12 30 12H142Q164 12 163 48H88L86 41L84 48Z" fill="url(#knit-top)" />
        <Path d="M12 46H85M88 46H162" stroke="#000000" strokeWidth={3} opacity={0.16} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', overflow: 'visible' },
  tail: { position: 'absolute', width: 74, transformOrigin: 'center top' },
  club: {
    position: 'absolute',
    width: 74,
    textAlign: 'center',
    fontFamily: font.barlow.bold,
    fontSize: 14,
    lineHeight: BAND,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
});
