import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useLettering } from '../art/Words';
import { BLANK, fitSize, progressLine, setName, shortProgress, shortTitle, textFact } from '../format';
import type { MiniatureProps } from '../types';

const GLASS = '#8FA9AC';
const LEAN = 5;

/**
 * Swims: a corked vial of the last water swum, filled to how much of the list
 * is done, with a luggage label tied to its neck. Held down, it tips and the
 * water stays level.
 */
export function VialMiniature({ collection, stats, next, latest, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const vialW = Math.round(Math.min(62, width * (compact ? 0.36 : 0.33)));
  const bodyH = height - 30;
  const tagW = width - vialW - 4;
  // The label is narrow, so a long name wraps, but it never hangs below the vial.
  const name = setName(collection.title, {
    width: tagW - (compact ? 12 : 16), height: height * 0.8 - (compact ? 42 : 80) * k, ratio: 0.57, min: compact ? 9.5 : 12, max: 21 * k, lines: 4,
  });
  const progress = compact ? shortProgress(stats) : progressLine(stats, collection.wording);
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
          d={`M${vialW * 0.6} 25Q${vialW * 1.05} 20 ${vialW + 17} ${height * 0.3 + 8}`}
          fill="none"
          stroke="#8A6B3F"
          strokeWidth={1.4}
        />
      </Svg>
      <Animated.View style={[styles.tag, compact && styles.smallTag, { left: vialW + 4, width: tagW, top: height * 0.2 }, tag]}>
        <View style={styles.eyelet} />
        <Text allowFontScaling={false} style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.14 }]} numberOfLines={4}>
          {name.text}
        </Text>
        <Text allowFontScaling={false}
          style={[styles.progress, { fontSize: fitSize(progress, tagW - 16, 0.61, 9, 11 * k) }]}
          numberOfLines={1}>
          {progress}
        </Text>
        {compact ? null : (
          <>
            <View style={styles.rule} />
            <Text maxFontSizeMultiplier={PAINTED} style={styles.next} numberOfLines={2}>
              {next ? `Next: ${shortTitle(next)}` : BLANK}
            </Text>
          </>
        )}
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
    paddingTop: 16,
    paddingBottom: 8,
    transformOrigin: 'left top',
    boxShadow: '2px 6px 10px rgba(40,34,14,0.26)',
  },
  smallTag: { paddingHorizontal: 6, paddingBottom: 5 },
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
  progress: { fontFamily: font.mono.medium, lineHeight: 16, color: '#3E626A' },
  rule: { height: 1, backgroundColor: '#C3D6D2', marginVertical: 5 },
  next: { fontFamily: font.inter.medium, fontSize: 12, lineHeight: 15, color: '#173B44' },
});
