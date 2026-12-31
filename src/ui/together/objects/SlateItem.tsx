import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { useLettering } from '../../launcher/art/Words';
import { fitWords, HAND_ROOM } from '../../launcher/format';
import { squiggle } from '../../sketch/paths';
import { largerLine, largerName } from './larger';
import type { ItemObjectProps } from './shared';

/** A recipe: a slate with the dish chalked on it, as if it were today's special. */
export function SlateItem({ item, width, height, small, plain }: ItemObjectProps) {
  const t = useLettering();
  const frame = small ? 6 : 11;
  const inner = width - frame * 2 - (small ? 12 : 28);
  const usual = fitWords(item.title, inner - HAND_ROOM * 2, 0.4, small ? 17 : 26, small ? 29 : 52, small ? 3 : 2);
  const minutes = item.facts?.minutes;
  const chalked = small ? 0 : 13 + (item.group ? 26 * t : 0) + (minutes ? 28 * t : 0);
  const size = largerName(item.title, usual, t, small ? 29 : 52, { width: inner - HAND_ROOM * 2, height: height - frame * 2 - 12 - chalked, ratio: 0.43, leading: 0.98, lines: small ? 3 : 2 });
  const wave = Math.min(130, inner * 0.55);
  return (
    <View style={{ width, height }}>
      <View style={[styles.frame, { padding: frame, paddingBottom: frame + 4 }]}>
        <View style={styles.board}>
          <Svg width="100%" height="100%" viewBox="0 0 200 150" preserveAspectRatio="none" style={styles.wiped}>
            <Path d="M10 40Q90 12 190 44L186 66Q96 36 14 62ZM20 104Q110 80 184 110L180 124Q104 98 24 118Z" fill="#F4F1E8" opacity={0.045} />
          </Svg>
          {small || !item.group ? null : (
            <Text style={[styles.group, { fontSize: largerLine(item.group, 21, t, inner, 0.45), lineHeight: 26 * t }]} allowFontScaling={false} numberOfLines={1}>
              {item.group}
            </Text>
          )}
          <Text
            style={[styles.title, { fontSize: size, lineHeight: size * 0.98 }]}
            allowFontScaling={false}
            numberOfLines={3}>
            {item.title}
          </Text>
          {small ? null : (
            <Svg width={wave} height={9} style={styles.squiggle}>
              <Path d={squiggle(wave, 9)} fill="none" stroke="#FF9EB5" strokeWidth={2.2} strokeLinecap="round" />
            </Svg>
          )}
          {small || !minutes ? null : (
            <Text style={[styles.time, { fontSize: 20 * t, lineHeight: 26 * t }]} allowFontScaling={false} numberOfLines={1}>
              {minutes} minutes
            </Text>
          )}
          {plain ? null : <Grain opacity={0.4} frequency={0.5} blendMode="srcOver" style={styles.dust} />}
        </View>
      </View>
      <View style={[styles.ledge, small && styles.smallLedge]} />
      <View style={[styles.chalk, small && styles.smallChalk]} />
      {small ? null : <View style={styles.pink} />}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
    backgroundColor: '#6B4423',
    borderRadius: 5,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderColor: '#91643A',
    boxShadow: '4px 12px 18px rgba(50,34,14,0.38)',
  },
  board: {
    flex: 1,
    backgroundColor: '#25332E',
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: 'inset 0px 2px 14px rgba(0,0,0,0.6)',
    overflow: 'hidden',
  },
  wiped: { position: 'absolute', left: 0, top: 0 },
  group: { fontFamily: font.caveat.bold, color: '#FFE28A', paddingHorizontal: HAND_ROOM },
  title: {
    fontFamily: font.caveat.bold,
    color: '#F4F1E8',
    textAlign: 'center',
    paddingHorizontal: HAND_ROOM,
    includeFontPadding: false,
    transform: [{ rotate: '-1.6deg' }],
  },
  squiggle: { marginTop: 4 },
  time: { fontFamily: font.caveat.bold, color: '#BFD3C9', paddingHorizontal: HAND_ROOM, marginTop: 2 },
  dust: { opacity: 0.28 },
  ledge: {
    position: 'absolute',
    left: -4,
    right: -4,
    bottom: -5,
    height: 12,
    borderRadius: 2,
    backgroundColor: '#8A5C33',
    boxShadow: '1px 3px 4px rgba(50,34,14,0.4)',
  },
  smallLedge: { left: -2, right: -2, bottom: -3, height: 7 },
  chalk: { position: 'absolute', left: 26, bottom: 6, width: 42, height: 8, borderRadius: 3, backgroundColor: '#F4F1E8' },
  smallChalk: { left: 12, bottom: 3, width: 18, height: 5 },
  pink: { position: 'absolute', right: 34, bottom: 6, width: 22, height: 8, borderRadius: 3, backgroundColor: '#FF9EB5' },
});
