import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { ItemView } from '@/core';
import { lookOf, type Look } from '@/forms/tape-shelf/look';
import { C } from '@/forms/tape-shelf/palette';
import { font } from '@/theme/fonts';

import { Shade } from './Shade';
import { useArtId, Words } from './Words';

export const tapeOf = (item: ItemView, shared: boolean): Look => lookOf(item, shared);

const r = (value: number) => Math.round(value * 10) / 10;

/** The shell from above: a lip along the front, a notch at each side to stop it going in backwards. */
function shell(w: number, h: number): string {
  const n = h * 0.022;
  return (
    `M3 0H${r(w - 3)}Q${w} 0 ${w} 3V${r(h * 0.3)}L${r(w - n)} ${r(h * 0.32)}V${r(h * 0.4)}L${w} ${r(h * 0.42)}V${r(h - 3)}Q${w} ${h} ${r(w - 3)} ${h}` +
    `H${r(w * 0.82)}L${r(w * 0.81)} ${r(h - n)}H${r(w * 0.19)}L${r(w * 0.18)} ${h}H3Q0 ${h} 0 ${r(h - 3)}V${r(h * 0.42)}L${r(n)} ${r(h * 0.4)}V${r(h * 0.32)}L0 ${r(h * 0.3)}V3Q0 0 3 0Z`
  );
}

/** A reel: tape wound on it, and the white hub with its six teeth. */
function Reel({ size, wound, press }: { size: number; wound: number; press?: SharedValue<number> }) {
  const turning = useAnimatedStyle(() => ({ transform: [{ rotate: `${(press?.get() ?? 0) * -74}deg` }] }));
  let teeth = '';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    teeth += `M${r(50 + Math.cos(a) * 17)} ${r(50 + Math.sin(a) * 17)}L${r(50 + Math.cos(a) * 11)} ${r(50 + Math.sin(a) * 11)}`;
  }
  return (
    <Animated.View style={[{ width: size, height: size }, turning]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={26 + wound * 24} fill="#2A1C15" />
        <Circle cx={50} cy={50} r={26 + wound * 24} fill="none" stroke="#5A4335" strokeWidth={1} />
        <Circle cx={50} cy={50} r={24 + wound * 15} fill="none" stroke="#443127" strokeWidth={1} />
        <Circle cx={50} cy={50} r={23} fill="#E6E2D6" />
        <Circle cx={50} cy={50} r={17} fill="#141416" />
        <Path d={teeth} stroke="#E6E2D6" strokeWidth={5} />
        <Path d="M50 30V26M67 60L70.5 62M33 60L29.5 62" stroke="#A9A598" strokeWidth={2} />
      </Svg>
    </Animated.View>
  );
}

/** A video tape lying flat: its written label, and how much of it is on the right-hand reel. */
export function CassetteFace({ width, height, accent, wound, press, children, length = 'E-180', ruled = true }: {
  width: number;
  height: number;
  accent: string;
  /** 0 wound back to the start, 1 run to the end. */
  wound: number;
  press?: SharedValue<number>;
  children: ReactNode;
  length?: string;
  /** The line across the foot of the label, for something to be written under. */
  ruled?: boolean;
}) {
  const id = useArtId('tape');
  const labelH = height * 0.57;
  const inset = width * 0.055;
  const windowH = height * 0.26;
  const windowTop = height * 0.685;
  const reel = windowH * 1.52;
  const windowW = width * 0.27;
  const d = shell(width, height);
  let ribs = '';
  for (let x = width * 0.4; x < width * 0.6; x += 3.4) ribs += `M${r(x)} ${r(windowTop + windowH * 0.3)}V${r(windowTop + windowH * 0.72)}`;
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <Svg width={width + 12} height={height + 16} style={styles.art}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.25" y2="1">
            <Stop offset="0" stopColor="#3A3C41" />
            <Stop offset="0.2" stopColor="#222327" />
            <Stop offset="1" stopColor="#131416" />
          </LinearGradient>
        </Defs>
        <Path d={d} fill="#08090A" transform="translate(0.6 1.8)" />
        <Path d={d} fill={`url(#${id})`} />
        <Path d={`M3 0.7H${width - 3}`} stroke="#777A80" strokeWidth={1} />
        <Path d={`M0 ${r(height * 0.655)}H${width}`} stroke="#0A0A0B" strokeWidth={1.2} />
        <Path d={`M0 ${r(height * 0.655 + 1.2)}H${width}`} stroke="#4A4C52" strokeWidth={0.7} />
        <Path d={ribs} stroke="#050506" strokeWidth={1.5} />
        <Path d={ribs} stroke="#4A4C52" strokeWidth={0.5} transform="translate(1 0)" />
        <G fill="#0A0A0B" stroke="#4E5056" strokeWidth={0.6}>
          <Circle cx={width * 0.025 + 1.5} cy={height * 0.06 + 1} r={1.7} />
          <Circle cx={width * 0.975 - 1.5} cy={height * 0.06 + 1} r={1.7} />
          <Circle cx={width * 0.025 + 1.5} cy={height * 0.94 - 1} r={1.7} />
          <Circle cx={width * 0.975 - 1.5} cy={height * 0.94 - 1} r={1.7} />
        </G>
      </Svg>
      <View style={[styles.label, { left: inset, width: width - inset * 2, top: height * 0.05, height: labelH }]}>
        <Svg width={width - inset * 2} height={labelH} style={styles.art}>
          <Rect width={width - inset * 2} height={Math.max(4, labelH * 0.09)} fill={accent} />
          <Rect y={Math.max(4, labelH * 0.09) + 1.6} width={width - inset * 2} height={1.1} fill={accent} />
          {ruled && labelH > 52 ? <Path d={`M8 ${r(labelH * 0.79)}H${r(width - inset * 2 - 8)}`} stroke="#B9AE92" strokeWidth={0.7} /> : null}
        </Svg>
        {children}
        <Words face={font.archivo.bold} size={Math.max(6.5, labelH * 0.105)} colour={C.printed} style={styles.length}>{length}</Words>
      </View>
      {[1 - wound, wound].map((much, i) => (
        <View key={i} style={[styles.window, { left: i ? width - width * 0.085 - windowW : width * 0.085, top: windowTop, width: windowW, height: windowH, borderRadius: windowH * 0.16 }]}>
          <Reel size={reel} wound={much} press={press} />
          <View style={styles.glare} />
        </View>
      ))}
    </View>
  );
}

/** The same from the side: ribs at the end, the little tab still in it, and the name on its strip. */
export function TapeSpine({ width, height, title, accent, face = font.marker.regular, done = false }: { width: number; height: number; title: string; accent: string; face?: string; done?: boolean }) {
  const id = useArtId('spine');
  // On a small one the label runs over the ribs, so that a name of two words still goes on it.
  const narrow = width < 100;
  const labelLeft = width * (narrow ? 0.085 : 0.17);
  const labelW = width * (narrow ? 0.835 : 0.74);
  const room = labelW - (narrow ? 10 : 16);
  const size = Math.max(narrow ? 8 : 8.5, Math.min(height * 0.5, room / (Math.max(4, title.length) * 0.66)));
  const fits = Math.floor(room / (size * 0.66) + 0.01);
  let ribs = '';
  for (let i = 0; i < 5; i++) ribs += `M${r(4 + i * 2.7)} ${r(height * 0.2)}V${r(height * 0.8)}`;
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} lift={0.6} />
      <Svg width={width + 10} height={height + 12} style={styles.art}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#5A5D63" />
            <Stop offset="0.1" stopColor="#2B2D31" />
            <Stop offset="0.75" stopColor="#17181A" />
            <Stop offset="1" stopColor="#050506" />
          </LinearGradient>
        </Defs>
        <Path d={`M2 0H${width - 2}Q${width} 0 ${width} 2V${height - 2}Q${width} ${height} ${width - 2} ${height}H2Q0 ${height} 0 ${height - 2}V2Q0 0 2 0Z`} fill={`url(#${id})`} />
        <Path d={`M0.5 ${r(height * 0.52)}H${width - 0.5}`} stroke="#000000" strokeOpacity={0.6} strokeWidth={0.8} />
        <Path d={ribs} stroke="#000000" strokeWidth={1.2} />
        <Path d={ribs} stroke="#6B6E75" strokeWidth={0.5} transform="translate(0.9 0)" />
        {/* The tab that stops anyone taping over it. Snapped off once watched. */}
        <Rect x={width * 0.935} y={height * 0.3} width={width * 0.038} height={height * 0.4} rx={0.8} fill={done ? '#000000' : '#33353A'} stroke="#6B6E75" strokeWidth={0.5} />
        <Rect x={labelLeft} y={height * 0.13} width={labelW} height={height * 0.74} fill="#F3EDDB" />
        <Rect x={labelLeft} y={height * 0.13} width={labelW} height={height * 0.09} fill={accent} />
        <Rect x={labelLeft} y={height * 0.13} width={5} height={height * 0.74} fill={accent} />
        <Path d={`M${labelLeft} ${r(height * 0.87)}H${labelLeft + labelW}`} stroke="#B9AE92" strokeWidth={0.7} />
      </Svg>
      <View style={[styles.onSpine, { left: labelLeft + (narrow ? 7 : 9), width: room + (narrow ? 3 : 5), height: height * 1.06 }]}>
        <Words face={face} size={size} colour={C.marker}>{title.length > fits ? `${title.slice(0, Math.max(3, fits - 1)).trimEnd()}…` : title}</Words>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  label: { position: 'absolute', backgroundColor: '#F3EDDB', borderRadius: 1.5, overflow: 'hidden', boxShadow: '0px 0px 0px 0.6px rgba(0,0,0,0.5)' },
  length: { position: 'absolute', right: 7, bottom: 3 },
  window: { position: 'absolute', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B0B0C', borderWidth: 1, borderColor: '#4A4C52' },
  glare: { position: 'absolute', left: -6, top: -10, width: '46%', height: '200%', backgroundColor: 'rgba(255,255,255,0.1)', transform: [{ rotate: '24deg' }] },
  onSpine: { position: 'absolute', top: 0, justifyContent: 'center' },
});
