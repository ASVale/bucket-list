import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { ItemView } from '@/core';
import { CLOTHS, INKS, contrast, hexOr, light, mix, readable } from '@/forms/bedside-books/palette';
import { font } from '@/theme/fonts';

import { fitWords, textFact } from '../format';
import { Shade } from './Shade';
import { useArtId, Words } from './Words';

const hash = (text: string) => [...text].reduce((sum, one) => (sum * 31 + one.charCodeAt(0)) >>> 0, 7);

export interface Cloth {
  cloth: string;
  /** What the title is stamped in, and a second ink. */
  ink: string;
  second: string;
  seed: number;
}

/** A book's own cloth, from its list where the list says. */
export function clothOf(item: ItemView): Cloth {
  const seed = hash(item.id);
  const cloth = hexOr(textFact(item, 'spine') ?? textFact(item, 'colour'), CLOTHS[seed % CLOTHS.length]);
  const pale = light(cloth) > 0.32;
  const ink = readable(pale ? '#2A2017' : seed % 3 ? '#F3E6C4' : '#E9C46A', cloth);
  const second = INKS.filter((one) => contrast(one, cloth) > 2.2)[seed % 5] ?? ink;
  return { cloth, ink, second, seed };
}

const r = (value: number) => Math.round(value * 10) / 10;

/** A spine lying on its side: rounded over its boards, a head-band at each end, its hinges sunk. */
export function spinePath(w: number, h: number): string {
  const c = Math.min(3, h * 0.12);
  return (
    `M${c} 0Q${r(w * 0.5)} ${r(-0.7)} ${r(w - c)} 0Q${w} 0 ${r(w - 0.4)} ${r(c)}Q${r(w - 1.8)} ${r(h * 0.5)} ${r(w - 0.4)} ${r(h - c)}` +
    `Q${w} ${h} ${r(w - c)} ${h}Q${r(w * 0.5)} ${r(h + 0.7)} ${c} ${h}Q0 ${h} 0.4 ${r(h - c)}Q1.8 ${r(h * 0.5)} 0.4 ${r(c)}Q0 0 ${c} 0Z`
  );
}

/** The bare spine, for whatever is to be stamped on it. */
export function SpineArt({ width, height, look, ribs = false }: { width: number; height: number; look: Cloth; ribs?: boolean }) {
  const id = useArtId('cloth');
  const d = spinePath(width, height);
  const design = look.seed % 4;
  const at = height * 0.3;
  return (
    <>
      <Shade width={width} height={height} lift={0.7} />
      <Svg width={width + 10} height={height + 10} style={styles.art}>
        <Defs>
          {/* Lit from above: a spine is round from top board to bottom. */}
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.12} />
            <Stop offset="0.14" stopColor="#000000" stopOpacity={0.2} />
            <Stop offset="0.24" stopColor="#FFFFFF" stopOpacity={0.22} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.05} />
            <Stop offset="0.86" stopColor="#000000" stopOpacity={0.26} />
            <Stop offset="0.92" stopColor="#000000" stopOpacity={0.4} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.5} />
          </LinearGradient>
        </Defs>
        <Path d={d} fill={look.cloth} />
        {design === 0 ? <Path d={`M9 1V${height - 1}M12 1V${height - 1}M${width - 9} 1V${height - 1}M${width - 12} 1V${height - 1}`} stroke={look.second} strokeWidth={1} opacity={0.9} /> : null}
        {design === 1 ? <Rect x={width - Math.max(20, width * 0.15)} y={0.6} width={6} height={height - 1.2} fill={look.second} opacity={0.9} /> : null}
        {design === 2 ? (
          <G transform={`translate(${width - 9 - at} ${height / 2})`}>
            <Circle r={at} fill={look.second} />
            <Path d={`M${r(-at)} ${r(at * 0.1)}Q${r(-at * 0.3)} ${r(-at * 0.6)} ${r(at * 0.2)} ${r(at * 0.1)}T${r(at)} ${r(at * 0.2)}A${r(at)} ${r(at)} 0 0 1 ${r(-at)} ${r(at * 0.1)}Z`} fill={look.cloth} />
          </G>
        ) : null}
        {design === 3 ? <Path d={`M7 2V${height - 2}M${width - 7} 2V${height - 2}`} stroke={look.second} strokeWidth={2.6} opacity={0.85} /> : null}
        {ribs ? <Path d={`M10 0.5V${height - 0.5}M${width - 10} 0.5V${height - 0.5}`} stroke={mix(look.cloth, '#000000', 0.3)} strokeWidth={4} /> : null}
        <Path d={d} fill={`url(#${id})`} />
        <Path d={`M1.2 ${r(height * 0.16)}Q2.6 ${r(height * 0.5)} 1.2 ${r(height * 0.84)}M${width - 1.2} ${r(height * 0.16)}Q${width - 2.6} ${r(height * 0.5)} ${width - 1.2} ${r(height * 0.84)}`} stroke="#EADFC2" strokeOpacity={0.75} strokeWidth={1.1} fill="none" strokeDasharray="1.4 1" />
      </Svg>
    </>
  );
}

/** One of the books in a pile. */
export function BookSpine({ item, width, height, ribbon = false }: { item: ItemView; width: number; height: number; ribbon?: boolean }) {
  const look = clothOf(item);
  const title = textFact(item, 'short') ?? item.title;
  const face = look.seed % 2 ? font.dmSerif.regular : font.jost.bold;
  const narrow = width < 115;
  const start = narrow ? 14 : 16;
  const side = narrow && ribbon ? 18 : look.seed % 4 === 1 ? Math.max(26, width * 0.17) : look.seed % 4 === 2 ? height * 0.6 + 14 : ribbon ? (width < 130 ? 27 : 34) : 16;
  const room = width - start - side;
  const size = Math.max(narrow ? 8 : 9, Math.min(height * 0.56, room / (Math.max(3, title.length) * 0.53)));
  return (
    <View style={{ width, height, justifyContent: 'center' }}>
      <SpineArt width={width} height={height} look={look} />
      {/* As large as the spine takes already. */}
      <Words set face={face} size={size} colour={look.ink} style={{ marginLeft: start, width: room + 2 }}>{title}</Words>
    </View>
  );
}

/** A pair of reading glasses, folded, as they are put down on a book. */
export function Glasses({ width }: { width: number }) {
  return (
    <Svg width={width} height={width * 0.36} viewBox="0 0 100 36" style={{ overflow: 'visible' }}>
      <Path d="M12 33Q40 36 92 33" stroke="#1C140A" strokeOpacity={0.3} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M10 9Q40 2 88 10M90 9Q62 3 16 13" stroke="#4B2A17" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <Path d="M8 9Q8 33 26 33T46 12Q46 7 27 7T8 9ZM54 12Q56 33 74 33T92 9Q92 7 73 7T54 12Z" fill="#DDEBEE" fillOpacity={0.6} stroke="#5B331C" strokeWidth={3.2} strokeLinejoin="round" />
      <Path d="M46 14Q50 10 54 14" stroke="#5B331C" strokeWidth={3} fill="none" />
      <Path d="M14 13Q15 21 19 26M60 14Q61 22 65 27" stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** The front of a hardback: cloth, a hinge, a stamped frame, the name and whose it is. */
export function BookFront({ item, width, height }: { item: ItemView; width: number; height: number }) {
  const id = useArtId('front');
  const look = clothOf(item);
  const small = width < 150;
  const hinge = width * 0.085;
  const pad = width * (width < 90 ? 0.045 : 0.09);
  const room = width - hinge - pad * 2;
  const size = fitWords(item.title, room, 0.54, width < 90 ? 7.5 : small ? 10 : 18, small ? 21 : 40, 4);
  const by = item.subtitle ?? '';
  const mx = hinge + (width - hinge) / 2;
  const my = height * 0.71;
  const m = width * 0.15;
  const motif = look.seed % 5;
  return (
    <View style={{ width, height }}>
      <Shade width={width + 2} height={height + 3} lift={width > 150 ? 1.6 : 1} />
      <Svg width={width + 14} height={height + 16} style={styles.art}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#000000" stopOpacity={0.3} />
            <Stop offset="0.07" stopColor="#FFFFFF" stopOpacity={0.2} />
            <Stop offset="0.1" stopColor="#000000" stopOpacity={0.24} />
            <Stop offset="0.14" stopColor="#FFFFFF" stopOpacity={0.12} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.12} />
          </LinearGradient>
        </Defs>
        {/* The block of pages, seen past the board. */}
        <Path d={`M5 3H${width + 1.5}V${height + 3}H5Z`} fill="#EFE4C8" />
        <Path d={`M8 ${height + 1}H${width}M8 ${height + 2.2}H${width}M${width + 0.5} 5V${height}`} stroke="#BFAE86" strokeWidth={0.5} />
        <Path d={`M3 0H${width - 2}Q${width} 0 ${width} 2V${height - 2}Q${width} ${height} ${width - 2} ${height}H3Q0 ${height} 0 ${height - 3}V3Q0 0 3 0Z`} fill={look.cloth} />
        <Path d={`M${hinge + pad * 0.5} ${pad * 0.5}H${width - pad * 0.5}V${height - pad * 0.5}H${hinge + pad * 0.5}Z`} fill="none" stroke={look.second} strokeWidth={small ? 0.9 : 1.6} />
        {small ? null : <Path d={`M${hinge + pad * 0.72} ${pad * 0.72}H${width - pad * 0.72}V${height - pad * 0.72}H${hinge + pad * 0.72}Z`} fill="none" stroke={look.second} strokeWidth={0.7} />}
        <G transform={`translate(${mx} ${my}) scale(${m / 20})`} fill={look.second}>
          {motif === 0 ? <Path d="M0-20L4-5L18-10L8 1L19 10L4 7L0 21L-4 7L-19 10L-8 1L-18-10L-4-5Z" /> : null}
          {motif === 1 ? <Path d="M-20 12Q-10 2 0 12T20 12V16Q10 6 0 16T-20 16ZM-20 4Q-10-6 0 4T20 4V8Q10-2 0 8T-20 8ZM0-20A8 8 0 1 1 -0.1-20Z" /> : null}
          {motif === 2 ? <Path d="M0 20Q-2 4-1-4Q-14-2-16-16Q-3-17 0-6Q2-19 16-20Q16-6 1-3Q1 8 2 20Z" /> : null}
          {motif === 3 ? <Path d="M-7 20V-4A7 7 0 0 1 7-4V20ZM-14 20V-5A14 14 0 0 1 14-5V20H11V-5A11 11 0 0 0-11-5V20Z" /> : null}
          {motif === 4 ? <Path d="M6-19A19 19 0 1 0 17 9A15 15 0 0 1 6-19ZM13-10L15-5L20-4L16-1L17 4L13 1L9 4L10-1L6-4L11-5Z" /> : null}
        </G>
        <Path d={`M3 0H${width}V${height}H3Q0 ${height} 0 ${height - 3}V3Q0 0 3 0Z`} fill={`url(#${id})`} />
      </Svg>
      <View style={{ marginLeft: hinge + pad, width: room, marginTop: pad * 1.7, alignItems: 'center' }}>
        {/* Both are as large as the cover takes already. */}
        <Words set face={look.seed % 2 ? font.dmSerif.regular : font.jost.bold} size={size} colour={look.ink} lines={4} leading={1.08} align="center">{item.title}</Words>
      </View>
      {by && !small ? (
        <View style={[styles.by, { left: hinge + pad, width: room, bottom: pad }]}>
          <Words set face={font.jost.bold} size={Math.min(14, room / (by.length * 0.72))} colour={look.ink} track={1.2} caps>{by}</Words>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  by: { position: 'absolute', alignItems: 'center' },
});
