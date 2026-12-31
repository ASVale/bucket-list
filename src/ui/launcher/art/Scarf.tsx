import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import type { ItemView } from '@/core';
import { mix } from '@/forms/scarf-rail/palette';
import { lookOf, ownScarf, type Kind, type Look } from '@/forms/scarf-rail/pattern';
import { font } from '@/theme/fonts';

import { useArtId, Words } from './Words';

export { ownScarf };
/** The scarf a thing has on its own rail. `at`: which of several, so neighbours differ. */
export const scarfOf = (item: ItemView, at: number): Look => lookOf(item, at);

const r = (value: number) => Math.round(value * 10) / 10;

/** Where the other wool goes, as [top, depth] of the whole length. */
function bars(kind: Kind, length: number, across: number): [number, number][] {
  // On a short one the ends are knitted tighter, to leave the name its room.
  const u = Math.min(across / 9, length / 38);
  const ends = (list: [number, number][]) => list.flatMap(([y, h]): [number, number][] => [[y, h], [length - y - h, h]]);
  switch (kind) {
    case 'bars': return ends([[0, u * 2.4], [u * 4.6, u * 2.4]]);
    case 'college': return ends([[u, u * 0.9], [u * 2.5, u * 0.9], [u * 5.8, u * 0.9], [u * 7.3, u * 0.9]]);
    case 'graded': return ends([[0, u * 3], [u * 3.9, u * 2], [u * 6.9, u * 1.1]]);
    case 'tramlines': return ends([[0, u * 3.2], [u * 4.1, u * 0.9]]);
    case 'halves': return [[length / 2, length / 2]];
    case 'panel': return ends([[u * 1.2, u * 4.2], [u * 6, u * 0.7]]);
    case 'chequers':
    case 'zigzag': return ends([[0, u], [u * 6.4, u]]);
    case 'hoops': {
      const n = Math.max(5, Math.round(length / (u * 5)) | 1);
      return Array.from({ length: (n + 1) >> 1 }, (_, i): [number, number] => [(i * 2 * length) / n, length / n]);
    }
  }
}

/** Chequers and zigzags are more than bars. */
function figures(kind: Kind, length: number, across: number): string {
  let d = '';
  if (kind === 'chequers') {
    const s = across / 8;
    for (const from of [across / 9, length - across / 9 - s * 5]) {
      for (let row = 0; row < 5; row++) for (let i = row % 2; i < 8; i += 2) d += `M${r(i * s)} ${r(from + row * s)}h${r(s)}v${r(s)}h${r(-s)}z`;
    }
  }
  if (kind === 'zigzag') {
    const s = across / 6;
    for (const from of [across * 0.24, across * 0.5, length - across * 0.74, length - across * 0.48]) {
      let top = `M0 ${r(from + s)}`;
      let foot = '';
      for (let i = 1; i <= 6; i++) {
        top += `L${r(i * s)} ${r(from + (i % 2 ? 0 : s))}`;
        foot = `L${r((i - 1) * s)} ${r(from + ((i - 1) % 2 ? 0 : s) + s * 0.8)}${foot}`;
      }
      d += `${top}L${r(across)} ${r(from + s * 1.8)}${foot}Z`;
    }
  }
  if (kind === 'tramlines') {
    const u = across / 9;
    d += `M${r(u * 0.7)} ${r(u * 4)}h${r(u * 0.8)}V${r(length - u * 4)}h${r(-u * 0.8)}zM${r(u * 7.5)} ${r(u * 4)}h${r(u * 0.8)}V${r(length - u * 4)}h${r(-u * 0.8)}z`;
  }
  return d;
}

/** Wool never hangs dead straight. */
function body(w: number, h: number, slack: number): string {
  return (
    `M0.5 0Q${r(-slack)} ${r(h * 0.3)} ${r(slack * 0.5)} ${r(h * 0.56)}T0.6 ${h}H${r(w - 0.4)}` +
    `Q${r(w + slack)} ${r(h * 0.74)} ${r(w - slack * 0.4)} ${r(h * 0.46)}T${r(w - 0.5)} 0Z`
  );
}

/**
 * A knitted scarf hanging straight down, tassels at the foot (and at the head if
 * it is laid out flat), its name worked down the length of it.
 */
export function ScarfArt({ look, width, height, flat = false, tallest = 0.62 }: { look: Look; width: number; height: number; flat?: boolean; tallest?: number }) {
  const id = useArtId('wool');
  const fringe = Math.min(15, Math.max(6, width * 0.26));
  const top = flat ? fringe : 0;
  const length = height - fringe - top;
  const shape = body(width, length, Math.min(1.6, width * 0.035));
  // The name keeps to the plain part, past the last bar of either end.
  const banded = look.kind === 'hoops' || look.kind === 'halves';
  const lowest = Math.max(0, ...bars(look.kind, length, width).filter(([y, h]) => y + h < length / 2).map(([y, h]) => y + h));
  const figured = look.kind === 'chequers' ? width / 9 + (width / 8) * 5 : look.kind === 'zigzag' ? width * 0.8 : 0;
  const clear = banded ? length * 0.16 : Math.min(length * 0.28, Math.max(lowest, figured) + 3);
  const room = length - clear * 2;
  const letters = look.words;
  const size = Math.min(width * tallest * 1.16, (room / Math.max(3, letters.length)) * 1.92);
  const strands = Math.max(6, Math.round(width / 3.1));
  const wool = (i: number) => (look.fringe === 'both' ? (i % 4 < 2 ? look.a : look.b) : look[look.fringe]);
  const tassels = (y: number, down: 1 | -1) =>
    Array.from({ length: strands }, (_, i) => {
      const x = ((i + 0.5) / strands) * (width - 1) + 0.5;
      const long = fringe * (0.8 + ((i * 7 + look.seed) % 5) * 0.05);
      const lean = (((i * 5 + look.seed) % 7) - 3) * 0.22;
      return <Path key={`${down}${i}`} d={`M${r(x)} ${r(y)}q${r(lean)} ${r(down * long * 0.5)} ${r(lean * 1.6)} ${r(down * long)}`} stroke={wool(i)} strokeWidth={(width / strands) * 0.78} strokeLinecap="round" fill="none" />;
    });
  return (
    <View style={{ width, height }}>
      <Svg width={width + 10} height={height + 8} style={styles.art}>
        <Defs>
          <ClipPath id={`${id}c`}><Path d={shape} /></ClipPath>
          {/* A stitch is a V, and one sits in the lap of the next. */}
          <Pattern id={`${id}k`} width={3.2} height={2.6} patternUnits="userSpaceOnUse">
            <Path d="M0 0.2L1.6 1.7L3.2 0.2" fill="none" stroke="#000000" strokeOpacity={0.3} strokeWidth={0.55} />
            <Path d="M0 1L1.6 2.5L3.2 1" fill="none" stroke="#FFFFFF" strokeOpacity={0.2} strokeWidth={0.5} />
          </Pattern>
          <LinearGradient id={`${id}s`} x1="0" x2="1" y1="0" y2="0">
            <Stop offset="0" stopColor="#000000" stopOpacity={0.2} />
            <Stop offset="0.16" stopColor="#FFFFFF" stopOpacity={0.16} />
            <Stop offset="0.5" stopColor="#000000" stopOpacity={0.03} />
            <Stop offset="0.82" stopColor="#000000" stopOpacity={0.1} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.34} />
          </LinearGradient>
        </Defs>
        <G transform={`translate(0 ${top})`}>
          <Path d={shape} fill="#1E1408" opacity={0.26} transform={flat ? 'translate(-4 3)' : 'translate(3.5 4)'} />
          {tassels(length - 1, 1)}
          {flat ? tassels(1, -1) : null}
          <Path d={shape} fill={look.a} />
          <G clipPath={`url(#${id}c)`}>
            {bars(look.kind, length, width).map(([y, h], i) => <Rect key={i} x={-3} y={y} width={width + 6} height={h} fill={look.b} />)}
            <Path d={figures(look.kind, length, width)} fill={look.b} />
            {banded ? <Rect x={width * 0.09} y={clear - 3} width={width * 0.82} height={room + 6} fill={look.a} stroke={look.b} strokeWidth={1.4} /> : null}
            <Rect x={-3} width={width + 6} height={length} fill={`url(#${id}k)`} />
            <Rect x={-3} width={width + 6} height={length} fill={`url(#${id}s)`} />
          </G>
          <Path d={`M1 ${r(length - 0.7)}H${r(width - 1)}`} stroke={mix(look.b, '#000000', 0.35)} strokeOpacity={0.5} strokeWidth={0.9} />
        </G>
      </Svg>
      <View style={[styles.name, { width: length, left: (width - length) / 2, top: top + length / 2 - width / 2, height: width }]}>
        {/* Knitted in, so as wide as the scarf and no wider. */}
        <Words set face={font.anton.regular} size={size} colour={look.ink} leading={1.34} track={size * 0.045}>{letters}</Words>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  // Read from the top down, as a scarf hung by its middle is.
  name: { position: 'absolute', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '90deg' }] },
});
