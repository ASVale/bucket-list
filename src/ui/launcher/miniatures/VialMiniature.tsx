import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { artUnit, useLettering } from '../art/Words';
import { setName, textFact } from '../format';
import type { MiniatureProps } from '../types';

const GLASS = '#8FA9AC';
const LEAN = 5;

/**
 * Swims: a corked vial of the last water swum, filled to how much of the list
 * is done, with a luggage label tied to its neck. Held down, it tips and the
 * water stays level.
 */
export function VialMiniature({ collection, stats, latest, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const vialW = Math.round(Math.min(62, width * 0.31));
  const bodyH = height - 30;
  const tagW = width - vialW - 2;
  // The label is narrow, so a long name wraps, but it never hangs below the vial.
  const name = setName(collection.title, { width: tagW - 19, height: height * 0.54, ratio: 0.56, leading: 1.04, min: 10, max: 32 * u * k, lines: 4, fewer: 0.88 });
  const water = textFact(latest, 'colour') ?? '#2BA6A0';
  // Always a splash in the bottom, so an untouched list still reads as a vial.
  const level = stats ? Math.max(0.12, Math.min(0.92, stats.percent / 100)) : 0.12;

  const vial = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-LEAN + press.get() * 14}deg` }],
  }));
  const surface = useAnimatedStyle(() => ({
    transform: [{ rotate: `${LEAN - press.get() * 14}deg` }],
  }));
  const tag = useAnimatedStyle(() => ({
    transform: [{ rotate: `${3 - press.get() * 5}deg` }],
  }));

  return (
    <View style={{ width, height }}>
      <Animated.View style={[styles.vial, { width: vialW, height: height - 4 }, vial]}>
        <View style={[styles.cork, { width: vialW * 0.62 }]}>
          <View style={styles.corkTop} />
        </View>
        <View style={[styles.rim, { width: vialW * 0.94 }]} />
        <View
          style={[
            styles.glass,
            {
              width: vialW * 0.82,
              height: bodyH,
              borderBottomLeftRadius: vialW * 0.4,
              borderBottomRightRadius: vialW * 0.4,
            },
          ]}>
          <Animated.View
            style={[
              styles.water,
              { height: bodyH, top: bodyH * (1 - level), backgroundColor: water },
              surface,
            ]}>
            <View style={styles.meniscus} />
          </Animated.View>
          <View style={styles.shine} />
          <View style={styles.glint} />
        </View>
      </Animated.View>
      <Svg width={width} height={height} style={[StyleSheet.absoluteFill, styles.string]}>
        <Path
          d={`M${vialW * 0.6} 25Q${vialW * 1.05} 20 ${vialW + 17} ${height * 0.17 + 11}`}
          fill="none"
          stroke="#8A6B3F"
          strokeWidth={1.4}
        />
      </Svg>
      <Animated.View style={[styles.tag, { left: vialW + 2, width: tagW, top: height * 0.17, minHeight: height * 0.6 }, ours && styles.manila, tag]}>
        <View style={styles.eyelet} />
        <Text allowFontScaling={false} style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.04 }]} numberOfLines={4}>
          {name.text}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  vial: { position: 'absolute', left: 2, top: 0, alignItems: 'center', transformOrigin: 'center bottom' },
  cork: { height: 17, backgroundColor: '#B98B58', borderRadius: 3, overflow: 'hidden' },
  corkTop: { height: 5, backgroundColor: '#D0A673' },
  rim: { height: 7, borderRadius: 4, backgroundColor: GLASS, marginTop: -3, zIndex: 1 },
  glass: {
    borderWidth: 2,
    borderTopWidth: 0,
    borderColor: GLASS,
    backgroundColor: 'rgba(233,242,239,0.85)',
    overflow: 'hidden',
    boxShadow: '5px 9px 12px rgba(40,50,40,0.3)',
  },
  water: { position: 'absolute', left: -30, right: -30, transformOrigin: 'center top' },
  meniscus: { height: 3, backgroundColor: 'rgba(255,255,255,0.6)' },
  shine: {
    position: 'absolute',
    left: 6,
    top: 8,
    bottom: 26,
    width: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  glint: {
    position: 'absolute',
    right: 6,
    bottom: 20,
    width: 3,
    height: 16,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  string: { overflow: 'visible', pointerEvents: 'none' },
  tag: {
    position: 'absolute',
    backgroundColor: '#FBF6E8',
    borderRadius: 4,
    borderTopLeftRadius: 14,
    paddingHorizontal: 8,
    justifyContent: 'center',
    paddingTop: 16,
    paddingBottom: 10,
    transformOrigin: 'left top',
    boxShadow: '2px 6px 10px rgba(40,34,14,0.26)',
  },
  manila: { backgroundColor: '#F0DFB6' },
  eyelet: {
    position: 'absolute',
    left: 9,
    top: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#B98B58',
    backgroundColor: '#F5F3EE',
  },
  title: { fontFamily: font.fraunces.semiboldItalic, color: '#173B44' },
});
