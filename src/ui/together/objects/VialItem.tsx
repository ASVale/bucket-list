import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { useLettering } from '../../launcher/art/Words';
import { fitWords, textFact } from '../../launcher/format';
import { largerName } from './larger';
import type { ItemObjectProps } from './shared';

const GLASS = '#8FA9AC';

/** A swim: a corked vial of that water, with its label tied to the neck. */
export function VialItem({ item, width, height, small }: ItemObjectProps) {
  const t = useLettering();
  const vialW = Math.round(width * 0.34);
  const water = textFact(item, 'colour') ?? '#2BA6A0';
  const temp = item.facts?.tempC;
  const tagLeft = vialW * 0.92;
  const tagW = width - tagLeft;
  const pad = small ? 7 : 14;
  const usual = fitWords(item.title, tagW - pad * 2, 0.52, small ? 9 : 18, small ? 19 : 32, 3);
  const across = tagW - pad * 2;
  const below = small ? 0 : 17 + (item.subtitle ? 18 * t * (item.subtitle.length * 7 * t > across ? 2 : 1) : 0) + (temp === undefined ? 0 : 20 * t);
  // The label hangs as far as the vial does.
  const size = largerName(item.title, usual, t, small ? 19 : 32, { width: across, height: height * 0.74 - pad * 2 - 13 - below, ratio: 0.59, leading: 1.1, lines: 3 });
  const cork = vialW * 0.24;
  const glassH = height - cork - vialW * 0.08;
  return (
    <View style={{ width, height }}>
      <View style={[styles.vial, { width: vialW, height }]}>
        <View style={[styles.cork, { width: vialW * 0.6, height: cork }]}>
          <View style={[styles.corkTop, { height: cork * 0.3 }]} />
        </View>
        <View style={[styles.rim, { width: vialW * 0.94, height: vialW * 0.11 }]} />
        <View
          style={[
            styles.glass,
            {
              width: vialW * 0.82,
              height: glassH,
              borderBottomLeftRadius: vialW * 0.41,
              borderBottomRightRadius: vialW * 0.41,
              borderWidth: small ? 2 : 3,
            },
          ]}>
          <View style={[styles.water, { top: glassH * 0.24, height: glassH, backgroundColor: water }]}>
            <View style={styles.meniscus} />
          </View>
          <View style={[styles.shine, { left: vialW * 0.09, width: vialW * 0.08 }]} />
          <View style={[styles.glint, { right: vialW * 0.1, height: glassH * 0.14 }]} />
        </View>
      </View>
      <Svg width={width} height={height} style={styles.string}>
        <Path
          d={`M${vialW * 0.3} ${cork + 6}Q${vialW} ${cork + 14} ${tagLeft + pad + 5} ${height * 0.27 + pad + 1}`}
          fill="none"
          stroke="#8A6B3F"
          strokeWidth={1.6}
        />
      </Svg>
      <View style={[styles.tag, { left: tagLeft, width: tagW, top: height * 0.24, padding: pad, paddingTop: pad + 13 }]}>
        <View style={[styles.eyelet, { left: pad, top: pad - 2 }]} />
        <Text style={[styles.title, { fontSize: size, lineHeight: size * 1.1 }]} allowFontScaling={false} numberOfLines={3}>
          {item.title}
        </Text>
        {small ? null : (
          <>
            <View style={styles.rule} />
            {item.subtitle ? (
              <Text style={[styles.print, { fontSize: 13 * t, lineHeight: 18 * t }]} allowFontScaling={false} numberOfLines={2}>
                {item.subtitle}
              </Text>
            ) : null}
            {temp === undefined ? null : (
              <Text style={[styles.temp, { fontSize: 13 * t, lineHeight: 20 * t }]} allowFontScaling={false}>
                {temp} °C
              </Text>
            )}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  vial: { position: 'absolute', left: 4, top: 0, alignItems: 'center', transform: [{ rotate: '-4deg' }] },
  cork: { backgroundColor: '#B98B58', borderRadius: 4, overflow: 'hidden' },
  corkTop: { backgroundColor: '#D0A673' },
  rim: { borderRadius: 6, backgroundColor: GLASS, marginTop: -3, zIndex: 1 },
  glass: {
    borderTopWidth: 0,
    borderColor: GLASS,
    backgroundColor: 'rgba(233,242,239,0.85)',
    overflow: 'hidden',
    boxShadow: '6px 12px 16px rgba(40,50,40,0.32)',
  },
  water: { position: 'absolute', left: -20, right: -20, transform: [{ rotate: '4deg' }] },
  meniscus: { height: 4, backgroundColor: 'rgba(255,255,255,0.6)' },
  shine: { position: 'absolute', top: 10, bottom: '26%', borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.5)' },
  glint: { position: 'absolute', bottom: '16%', width: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.4)' },
  string: { position: 'absolute', left: 0, top: 0, overflow: 'visible', pointerEvents: 'none' },
  tag: {
    position: 'absolute',
    backgroundColor: '#FBF6E8',
    borderRadius: 5,
    borderTopLeftRadius: 18,
    transform: [{ rotate: '2.4deg' }],
    transformOrigin: 'left top',
    boxShadow: '3px 9px 14px rgba(40,34,14,0.28)',
  },
  eyelet: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2.5,
    borderColor: '#B98B58',
    backgroundColor: '#E6E0D0',
  },
  title: { fontFamily: font.fraunces.semiboldItalic, color: '#173B44' },
  rule: { height: 1, backgroundColor: '#C3D6D2', marginVertical: 8 },
  print: { fontFamily: font.inter.medium, color: '#173B44' },
  temp: { fontFamily: font.mono.medium, color: '#3E626A' },
});
