import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { DRAWN, T } from './kit';

const TAPES = [
  { title: 'Paddington 2', stripe: '#E4572E', x: 9, turn: -2.4, pen: '#1D3A8A' },
  { title: 'Aftersun', stripe: '#2BA6A0', x: 2, turn: 0.8, pen: '#1B1B1B' },
  { title: 'Past Lives', stripe: '#F2B950', x: 8, turn: -0.6, pen: '#A3162A' },
  { title: 'Dune', stripe: '#E4572E', x: 0, turn: 0.4, pen: '#1D3A8A' },
  { title: 'Parasite', stripe: '#8E6CC0', x: 6, turn: 0, pen: '#1B1B1B' },
];
const W = 160;
const H = 34;

function Spine({ title, stripe, pen }: { title: string; stripe: string; pen: string }) {
  return (
    <View style={{ width: W, height: H }}>
      <Svg width={W} height={H + 4} style={styles.art}>
        <Rect x={3} y={6} width={W - 2} height={H - 4} rx={3} fill="#2A1E0C" opacity={0.28} />
        <Rect width={W} height={H - 1} rx={2.5} fill="#1D1E22" />
        <Path d={`M2 1.2H${W - 2}`} stroke="#5A5C64" strokeWidth={1.2} />
        <Path d={`M0 ${H - 8}H${W}`} stroke="#0B0B0D" strokeWidth={1} />
        <Path d="M5 7V25M8 7V25M11 7V25" stroke="#3B3D44" strokeWidth={1.2} />
        <Rect x={16} y={5} width={128} height={22} rx={1.5} fill="#F7F3E6" />
        <Rect x={16} y={5} width={7} height={22} fill={stripe} />
        <Path d="M27 21.5H140" stroke="#C9C1AB" strokeWidth={0.7} />
        <Circle cx={152} cy={16} r={3.4} fill="#0B0B0D" stroke="#3B3D44" />
      </Svg>
      <T style={[styles.title, { color: pen }]}>{title}</T>
    </View>
  );
}

/** Films: home-recorded tapes, labelled by hand and piled by the telly. */
export function VideoTapes() {
  return (
    <View style={{ width: DRAWN, height: 186 }}>
      {[...TAPES].reverse().map((tape, index) => (
        <View
          key={tape.title}
          style={[
            styles.tape,
            { left: tape.x, top: 148 - index * 33.5, transform: [{ rotate: `${tape.turn}deg` }] },
          ]}>
          <Spine {...tape} />
        </View>
      ))}
      <View style={styles.sticker}>
        <T style={styles.stickerText}>watch</T>
        <T style={styles.stickerText}>next</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', overflow: 'visible' },
  tape: { position: 'absolute' },
  title: { position: 'absolute', left: 30, top: 2, fontFamily: font.caveat.bold, fontSize: 20, lineHeight: 25 },
  sticker: {
    position: 'absolute',
    right: -9,
    top: -21,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '14deg' }],
    boxShadow: '1px 2px 3px rgba(40,30,10,0.35)',
  },
  stickerText: { fontFamily: font.barlow.bold, fontSize: 13, lineHeight: 13, color: '#FFF7E3' },
});
