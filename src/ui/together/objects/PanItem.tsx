import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { FlameRing, PanArt, tapePath, TRIVET } from '../../launcher/art/Pan';
import { useArtId, useLettering, Words } from '../../launcher/art/Words';
import { setName } from '../../launcher/format';
import type { DressedItemProps } from './shared';

/** A recipe: on its own ring, the gas lit, its name on a strip of tape. */
export function PanItem({ item, width, height, small }: DressedItemProps) {
  const t = useLettering();
  const id = useArtId('ring');
  const minutes = item.facts?.minutes;
  const label = setName(item.title, { width: width * (small ? 0.86 : 0.8) - 16, height: small ? 36 : 64 * t, ratio: 0.5, leading: 1.04, min: small ? 11 : 18, max: (small ? 17 : 29) * t, lines: 2 });
  const tapeW = width * (small ? 0.94 : 0.86);
  const tapeH = label.lines * label.size * 1.04 + (small ? 8 : 14);
  const ring = Math.min(width * 0.86, height - tapeH * 0.62 - (small ? 3 : 8));
  const pan = ring * 0.86;
  return (
    <View style={[styles.hob, { width, height, borderRadius: small ? 6 : 12 }]}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#3A3E43" />
            <Stop offset="0.4" stopColor="#1B1E22" />
            <Stop offset="1" stopColor="#0E1012" />
          </LinearGradient>
        </Defs>
        <Path d={`M8 0.8H${width - 8}Q${width - 0.8} 0.8 ${width - 0.8} 8V${height - 8}Q${width - 0.8} ${height - 0.8} ${width - 8} ${height - 0.8}H8Q0.8 ${height - 0.8} 0.8 ${height - 8}V8Q0.8 0.8 8 0.8Z`} fill={`url(#${id})`} stroke="#9AA0A6" strokeWidth={1.6} />
        <Path d={`M${width * 0.62} 2L${width * 0.36} ${height - 2}H${width * 0.5}L${width * 0.76} 2Z`} fill="#FFFFFF" opacity={0.045} />
      </Svg>
      <View style={{ position: 'absolute', left: (width - ring) / 2, top: small ? 2 : 5, width: ring, height: ring }}>
        <Svg width={ring} height={ring} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
          <Circle cx={50} cy={50} r={47} fill="#0B0D0F" stroke="#41464C" strokeWidth={1.2} />
        </Svg>
        <View style={StyleSheet.absoluteFill}><FlameRing size={ring} /></View>
        <Svg width={ring} height={ring} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
          <Path d={TRIVET} stroke="#050607" strokeWidth={5} strokeLinecap="round" />
          <Path d={TRIVET} stroke="#4A5056" strokeWidth={1.3} strokeLinecap="round" transform="translate(-0.8 -0.9)" />
        </Svg>
        <View style={{ position: 'absolute', left: (ring - pan) / 2, top: (ring - pan) / 2 }}><PanArt size={pan} title={item.title} turn={322} /></View>
      </View>
      <View style={[styles.tape, { left: (width - tapeW) / 2, bottom: small ? 5 : 12, width: tapeW, height: tapeH }]}>
        <Svg width={tapeW + 4} height={tapeH + 5} style={StyleSheet.absoluteFill}>
          <Path d={tapePath(tapeW, tapeH, 3)} fill="#000000" opacity={0.42} transform="translate(1.5 2.5)" />
          <Path d={tapePath(tapeW, tapeH, 3)} fill="#FFE14D" />
        </Svg>
        <Words set face={font.gochi.regular} size={label.size} colour="#2A2412" leading={1.04} lines={2} align="center" style={styles.name}>{label.text}</Words>
      </View>
      {!small && typeof minutes === 'number' ? (
        <View style={styles.time}><Words set face={font.mono.medium} size={13 * Math.min(t, 1.2)} colour="#C9D0D5">{`${minutes} min`}</Words></View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hob: { boxShadow: '3px 8px 14px rgba(30,30,26,0.34), 0px 2px 2px rgba(30,30,26,0.3)' },
  tape: { position: 'absolute', justifyContent: 'center', transform: [{ rotate: '-1.5deg' }] },
  name: { paddingHorizontal: 8 },
  time: { position: 'absolute', left: 13, top: 11 },
});
