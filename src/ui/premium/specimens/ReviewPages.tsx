import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { roughRing } from '../../sketch/paths';
import { DRAWN, T } from './kit';

const H = 214;
const INK = '#1B1916';

/** Books: the review pages of your own newspaper. */
export function ReviewPages() {
  return (
    <View style={{ width: DRAWN, height: H }}>
      <Svg width={DRAWN} height={H + 6} style={styles.art}>
        <Path d={`M4 8H${DRAWN - 1}V${H + 4}H6Z`} fill="#2A1E0C" opacity={0.25} />
        <Path d={`M5 0H${DRAWN}L${DRAWN - 2} ${H - 2}H8Z`} fill="#CFCABB" />
        <Path d={`M0 2L${DRAWN - 5} 1L${DRAWN - 4} ${H}L1 ${H - 1}Z`} fill="#E6E1D3" />
        <Path d={`M0 ${H / 2}H${DRAWN - 5}`} stroke="#C5BEAB" strokeWidth={1.2} />
        <Path d="M9 9H157M9 33H157M9 35.5H157M9 114H157M100 120V206" stroke={INK} strokeWidth={1} />
        <Rect x={9} y={121} width={36} height={9} fill={INK} />
        <Rect x={106} y={121} width={51} height={9} fill={INK} />
        <Path
          d="M9 80H157M9 86H157M9 92H157M9 98H157M9 104H112"
          stroke={INK}
          strokeWidth={1.6}
          strokeDasharray="13 2 8 2 17 2 5 2"
          opacity={0.5}
        />
        <Path
          d="M9 152H94M9 157H94M9 162H70M9 190H94M9 195H94M9 200H52"
          stroke={INK}
          strokeWidth={1.4}
          strokeDasharray="9 2 14 2 6 2"
          opacity={0.45}
        />
      </Svg>
      <T style={styles.masthead}>The Reading Record</T>
      <T style={styles.kicker}>Now reading</T>
      <T style={styles.lead}>Wolf Hall</T>
      <T style={[styles.label, { left: 13 }]}>Reviews</T>
      <T style={[styles.label, { left: 110 }]}>Forthcoming</T>
      <T style={[styles.story, { left: 9, top: 134 }]}>Piranesi</T>
      <T style={[styles.mark, { top: 134 }]}>9.5</T>
      <T style={[styles.story, { left: 9, top: 172 }]}>Circe</T>
      <T style={[styles.mark, { top: 172 }]}>7.5</T>
      <T style={[styles.story, styles.next, { top: 134 }]}>Jane Eyre</T>
      <T style={[styles.story, styles.next, { top: 154 }]}>Frankenstein</T>
      <T style={[styles.story, styles.next, { top: 174 }]}>Middlemarch</T>
      <Svg width={78} height={26} style={[styles.art, { left: 95, top: 148 }]}>
        <Path d={roughRing(74, 26, 5)} fill="none" stroke="#C4122E" strokeWidth={1.8} strokeLinecap="round" />
      </Svg>
      <T style={styles.scrawl}>this one</T>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', overflow: 'visible' },
  masthead: {
    position: 'absolute',
    left: 0,
    width: 166,
    top: 9,
    textAlign: 'center',
    fontFamily: font.fraunces.bold,
    fontSize: 14.5,
    lineHeight: 23,
    color: INK,
  },
  kicker: { position: 'absolute', left: 9, top: 40, fontFamily: font.inter.bold, fontSize: 7, color: '#A3162A' },
  lead: {
    position: 'absolute',
    left: 8,
    top: 45,
    fontFamily: font.fraunces.bold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.8,
    color: INK,
  },
  label: { position: 'absolute', top: 121, fontFamily: font.inter.bold, fontSize: 6.5, lineHeight: 9, color: '#E6E1D3' },
  story: { position: 'absolute', fontFamily: font.fraunces.bold, fontSize: 11, lineHeight: 15, color: INK },
  next: { left: 106, fontFamily: font.fraunces.semibold, fontSize: 8.5 },
  mark: {
    position: 'absolute',
    left: 74,
    width: 20,
    textAlign: 'center',
    fontFamily: font.mono.bold,
    fontSize: 8,
    lineHeight: 13,
    backgroundColor: INK,
    color: '#E6E1D3',
  },
  scrawl: {
    position: 'absolute',
    left: 116,
    top: 188,
    fontFamily: font.caveat.bold,
    fontSize: 14,
    color: '#C4122E',
    transform: [{ rotate: '-8deg' }],
  },
});
