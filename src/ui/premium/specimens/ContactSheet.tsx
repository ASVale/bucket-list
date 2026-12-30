import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { roughRing } from '../../sketch/paths';
import { DRAWN, T } from './kit';

const FRAME_W = 50;
const FRAME_H = 36;
const STRIP_H = 62;

/** Tiny invented scenes: light and shape only, no real film's artwork. */
function Scene({ kind }: { kind: number }) {
  switch (kind) {
    case 0:
      return (
        <G>
          <Rect width={FRAME_W} height={FRAME_H} fill="#D9A566" />
          <Circle cx={37} cy={9} r={5} fill="#FBE6B8" />
          <Path d="M0 24Q16 12 30 22T50 18V36H0Z" fill="#8A5327" />
          <Path d="M0 30Q20 22 50 31V36H0Z" fill="#4D2B14" />
        </G>
      );
    case 1:
      return (
        <G>
          <Rect width={FRAME_W} height={FRAME_H} fill="#30405E" />
          <Rect y={25} width={FRAME_W} height={11} fill="#151C2B" />
          <Circle cx={19} cy={16} r={5} fill="#0C1018" />
          <Path d="M10 36Q10 21 19 21T28 36Z" fill="#0C1018" />
          <Circle cx={32} cy={18} r={4.4} fill="#0C1018" />
          <Path d="M24 36Q24 23 32 23T40 36Z" fill="#0C1018" />
          <Circle cx={42} cy={7} r={2.4} fill="#F4D58A" />
        </G>
      );
    case 2:
      return (
        <G>
          <Rect width={FRAME_W} height={FRAME_H} fill="#BFE0E4" />
          <Rect y={20} width={FRAME_W} height={16} fill="#3E93A6" />
          <Path d="M0 24Q8 21 16 24T32 24T50 23" stroke="#E9F6F4" strokeWidth={1.4} fill="none" />
          <Ellipse cx={25} cy={28} rx={9} ry={2.6} fill="#F0C14B" />
          <Circle cx={25} cy={24} r={3} fill="#6B3B20" />
        </G>
      );
    case 3:
      return (
        <G>
          <Rect width={FRAME_W} height={FRAME_H} fill="#20251F" />
          <Path d="M0 36V28H10V22H20V16H30V10H40V4H50V36Z" fill="#6E7D62" />
          <Path d="M36 4L50 0V4Z" fill="#F7EFC6" />
          <Path d="M50 0L18 36H30L50 12Z" fill="#F7EFC6" opacity={0.28} />
        </G>
      );
    case 4:
      return (
        <G>
          <Rect width={FRAME_W} height={FRAME_H} fill="#8F1D2C" />
          <Path d="M5 36V12H21V36M29 36V17H45V36" fill="#4A0D16" />
          <Path d="M9 16H12V20H9ZM14 16H17V20H14ZM33 21H36V25H33ZM38 21H41V25H38Z" fill="#FFD98A" />
        </G>
      );
    default:
      return (
        <G>
          <Rect width={FRAME_W} height={FRAME_H} fill="#DDE3DC" />
          <Path d="M0 27L14 12L24 23L34 9L50 27V36H0Z" fill="#8FA09A" />
          <Path d="M34 9L39 15L34 17L30 14Z" fill="#FFFFFF" />
          <Path d="M22 36V28H24V36" stroke="#2B3A35" strokeWidth={2} />
        </G>
      );
  }
}

function Strip({ scenes, first }: { scenes: number[]; first: number }) {
  return (
    <View style={{ width: DRAWN, height: STRIP_H }}>
      <Svg width={DRAWN} height={STRIP_H + 4} style={styles.art}>
        <Rect x={2} y={4} width={DRAWN} height={STRIP_H - 2} fill="#2A1E0C" opacity={0.25} />
        <Rect width={DRAWN} height={STRIP_H} fill="#16130F" />
        {Array.from({ length: 17 }, (_, i) => (
          <G key={i} fill="#F1EDE2">
            <Rect x={3 + i * 10.1} y={2.6} width={5} height={4} rx={1} />
            <Rect x={3 + i * 10.1} y={STRIP_H - 6.6} width={5} height={4} rx={1} />
          </G>
        ))}
        {scenes.map((kind, i) => (
          <G key={i} x={5 + i * 56} y={11}>
            <Scene kind={kind} />
          </G>
        ))}
      </Svg>
      {scenes.map((_, i) => (
        <T key={i} style={[styles.number, { left: 24 + i * 56 }]}>
          {first + i}
        </T>
      ))}
    </View>
  );
}

/** Films: strips of negatives on a light box, the good ones ringed in red. */
export function ContactSheet() {
  return (
    <View style={{ width: DRAWN, height: 198 }}>
      <View style={{ transform: [{ rotate: '-1.2deg' }] }}>
        <Strip scenes={[0, 1, 4]} first={29} />
      </View>
      <View style={{ marginTop: 6, transform: [{ rotate: '0.7deg' }] }}>
        <Strip scenes={[2, 3, 5]} first={32} />
      </View>
      <View style={{ marginTop: 6, transform: [{ rotate: '-0.4deg' }] }}>
        <Strip scenes={[5, 0, 2]} first={35} />
      </View>
      <Svg width={DRAWN} height={198} style={styles.art}>
        <G x={56} y={0}>
          <Path d={roughRing(66, 54, 3)} fill="none" stroke="#E5383B" strokeWidth={3.2} strokeLinecap="round" />
        </G>
        <G x={-2} y={70}>
          <Path d={roughRing(66, 54, 9)} fill="none" stroke="#E5383B" strokeWidth={3.2} strokeLinecap="round" />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', overflow: 'visible' },
  number: {
    position: 'absolute',
    bottom: 7.5,
    fontFamily: font.mono.bold,
    fontSize: 6,
    lineHeight: 6,
    color: '#F0983A',
  },
});
