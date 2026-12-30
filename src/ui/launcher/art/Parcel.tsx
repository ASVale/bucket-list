import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { C, PAPERS, type WrappingPaper } from '@/forms/parcel-pile/palette';

import { Shade } from './Shade';
import { useArtId } from './Words';

const r = (value: number) => Math.round(value * 10) / 10;

/** Brown paper over a box: never quite square, its corners pushed in. */
function lid(w: number, h: number): string {
  return `M2.4 0.8L${r(w * 0.46)} 0L${w - 2} 1Q${w} 1.4 ${w} 3L${w - 0.8} ${r(h * 0.5)}L${w} ${h - 2.6}Q${w} ${h} ${w - 2.6} ${h - 0.4}L${r(w * 0.6)} ${h}L2.6 ${h - 0.8}Q0.4 ${h - 0.8} 0.4 ${h - 3}L0.9 ${r(h * 0.4)}L0 3Q0 1 2.4 0.8Z`;
}

/** A knot with two loops and two ends, about (0, 0), 40 across. */
export function Bow({ lit, itself, fold }: { lit: string; itself: string; fold: string }) {
  return (
    <>
        <Path d="M1 2Q8 10 15 20L10 20.5L7 24Q3 12-1 3ZM-1 2Q-8 12-13 22L-9 21L-5 25Q-2 12 1 3Z" fill={fold} />
        <Path d="M1 2Q7 10 13.5 19.5L9.8 20L7.2 22.6Q3 12 0 3ZM-1 2Q-7 11-12 20.5L-8.6 20L-5.4 23Q-2 12 0 3Z" fill={itself} />
        <Path d="M0 0Q-8-13-18-9T-14 5Q-7 6 0 0ZM0 0Q8-14 18-9.5T15 5Q7 6.5 0 0Z" fill={itself} />
        <Path d="M0 0Q-7-7-14-5.5T-13 2.5Q-7 4 0 0ZM0 0Q7-7.5 14-6T13.5 2.5Q7 4 0 0Z" fill={fold} />
        <Path d="M-17-7Q-14-11-7-7.5M17-7.5Q13-11.5 7-8" fill="none" stroke={lit} strokeWidth={1.8} strokeLinecap="round" />
        <Path d="M-3.5-3Q0-4.6 3.6-3Q4.6 0 3.4 3.2Q0 4.6-3.4 3.2Q-4.6 0-3.5-3Z" fill={itself} />
        <Path d="M-2.2-2.2Q0-3.2 2.2-2.2" stroke={lit} strokeWidth={1.2} fill="none" strokeLinecap="round" />
    </>
  );
}

/** Something wrapped in brown paper and string, not yet in its good paper. */
export function BrownParcel({ width, height, side = 9, stringAt = 0.8, bow = true }: { width: number; height: number; side?: number; stringAt?: number; bow?: boolean }) {
  const id = useArtId('kraft');
  const top = height - side;
  const d = lid(width, top);
  const x = width * stringAt;
  const y = top * 0.3;
  return (
    <>
      <Shade width={width} height={height} />
      <Svg width={width + 12} height={height + 14} style={styles.art}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={C.kraftLight} />
            <Stop offset="0.45" stopColor={C.kraft} />
            <Stop offset="1" stopColor="#B4864F" />
          </LinearGradient>
          <ClipPath id={`${id}c`}><Path d={d} /></ClipPath>
        </Defs>
        <Path d={`M1 ${top - 4}L${width - 0.5} ${top - 4}L${width - 1.5} ${height - 1}Q${width * 0.5} ${height + 0.8} 2.5 ${height - 0.6}Z`} fill={C.kraftDark} />
        <Path d={`M1.5 ${top + side * 0.55}H${width - 2}`} stroke="#5F411C" strokeOpacity={0.4} strokeWidth={0.7} />
        <Path d={d} fill={`url(#${id})`} />
        <G clipPath={`url(#${id}c)`}>
          {/* The paper: its laid lines, the creases of the last time it was used, and the fold down the back. */}
          {Array.from({ length: Math.ceil(top / 3.4) }, (_, i) => <Path key={i} d={`M0 ${r(i * 3.4 + 1)}H${width}`} stroke={i % 3 ? '#8D6635' : '#FFF3D8'} strokeOpacity={0.09} strokeWidth={0.8} />)}
          <Path d={`M0 ${r(top * 0.62)}L${r(width * 0.36)} ${r(top * 0.58)}L${width} ${r(top * 0.66)}M${r(width * 0.36)} ${r(top * 0.58)}L${r(width * 0.42)} ${top}M${r(width * 0.12)} 0L${r(width * 0.07)} ${r(top * 0.3)}`} fill="none" stroke="#7A5526" strokeOpacity={0.35} strokeWidth={0.8} />
          <Path d={`M0 ${r(top * 0.62 + 1)}L${r(width * 0.36)} ${r(top * 0.58 + 1)}L${width} ${r(top * 0.66 + 1)}`} fill="none" stroke="#FFF0CC" strokeOpacity={0.45} strokeWidth={0.8} />
          <Path d={`M${width} 0L${width - 13} ${top * 0.1}L${width - 13} ${top}`} fill="none" stroke="#7A5526" strokeOpacity={0.25} strokeWidth={0.8} />
        </G>
        <Path d={`M2 1.2H${width - 3}`} stroke="#FFF0CC" strokeOpacity={0.7} strokeWidth={0.9} />
        {bow ? (
          <>
            <Path d={`M${x + 1} 1V${height - 1}M1 ${y + 1.2}H${width - 1}`} stroke="#3A2610" strokeOpacity={0.35} strokeWidth={2.4} />
            <Path d={`M${x} 0.5V${height - 1.4}M0.6 ${y}H${width - 0.6}`} stroke={C.string} strokeWidth={2.1} />
            <Path d={`M${x} 0.5V${height - 1.4}M0.6 ${y}H${width - 0.6}`} stroke={C.stringDark} strokeWidth={2.1} strokeDasharray="0.8 1.9" strokeOpacity={0.6} />
            <G transform={`translate(${x} ${y}) scale(0.62)`}>
              <Path d="M0 0Q-9-13-17-8T-13 5Q-6 5 0 0Q9-14 17-9T14 5Q6 6 0 0M0 0Q-5 10-11 17M0 0Q6 9 9 19" fill="none" stroke="#3A2610" strokeOpacity={0.4} strokeWidth={4} transform="translate(1.5 2)" />
              <Path d="M0 0Q-9-13-17-8T-13 5Q-6 5 0 0Q9-14 17-9T14 5Q6 6 0 0M0 0Q-5 10-11 17M0 0Q6 9 9 19" fill="none" stroke={C.string} strokeWidth={3.4} strokeLinecap="round" />
              <Circle r={3.4} fill={C.string} stroke={C.stringDark} strokeWidth={1} />
            </G>
          </>
        ) : null}
      </Svg>
    </>
  );
}

function print(paper: WrappingPaper, w: number, h: number) {
  const [a, b, c] = paper.inks;
  const spots: [number, number, number][] = [];
  for (let row = 0; row * 9 < h + 9; row++) for (let i = 0; i * 12 < w + 12; i++) spots.push([i * 12 + (row % 2 ? 6 : 0), row * 9 + 3, row + i]);
  switch (paper.pattern) {
    case 'dots':
      return spots.map(([x, y, n]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={n % 3 ? 2.1 : 2.5} fill={n % 4 === 0 ? b : a} />);
    case 'stars':
    case 'robins':
      return spots.map(([x, y, n]) => <Path key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${(n * 37) % 72}) scale(${n % 3 ? 0.62 : 1})`} d="M0-3.8L1-1.2L3.7-1.1L1.6 0.6L2.3 3.2L0 1.7L-2.3 3.2L-1.6 0.6L-3.7-1.1L-1-1.2Z" fill={n % 5 === 0 ? b : a} />);
    case 'stripes':
      return Array.from({ length: Math.ceil((w + h) / 11) }, (_, i) => <Path key={i} d={`M${i * 11} -2L${i * 11 - h - 4} ${h + 2}`} stroke={i % 3 === 0 ? b : a} strokeWidth={i % 3 === 0 ? 2 : 4.4} />);
    case 'tartan':
    case 'gingham':
      return Array.from({ length: Math.ceil(Math.max(w, h) / 15) + 1 }, (_, i) => (
        <G key={i}>
          <Path d={`M${i * 15} 0V${h}M0 ${i * 15}H${w}`} stroke={a} strokeWidth={5.5} strokeOpacity={0.5} />
          <Path d={`M${i * 15 + 6} 0V${h}M0 ${i * 15 + 6}H${w}`} stroke={b} strokeWidth={0.9} strokeOpacity={0.85} />
          <Path d={`M${i * 15 + 8.5} 0V${h}M0 ${i * 15 + 8.5}H${w}`} stroke={c} strokeWidth={0.6} strokeOpacity={0.8} />
        </G>
      ));
    case 'sprigs':
    case 'scallops':
      return spots.map(([x, y, n]) => <G key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${(n % 4) * 28 - 40})`}><Path d="M-4 0Q0-2 4 0M-2-0.6Q-2.5-3.5 0-4M1-0.8Q1 2.5 3.5 2.6" stroke={a} strokeWidth={1.1} fill="none" /><Circle cx={4.4} r={1.3} fill={b} /></G>);
  }
}

/** Wrapped and done: `paper` is which roll it was cut from. Its middle top is where the bow stands. */
export function WrappedGift({ width, height, side = 7, paper: at }: { width: number; height: number; side?: number; paper: number }) {
  const id = useArtId('wrap');
  const paper = PAPERS[at % PAPERS.length];
  const top = height - side;
  const d = lid(width, top);
  const [x, y] = [width * 0.5, top * 0.46];
  const [lit, itself, fold] = paper.ribbon;
  const band = Math.max(4, Math.min(width, top) * 0.13);
  const ink = useMemo(() => print(paper, width, top), [paper, width, top]);
  return (
    <>
      <Shade width={width} height={height} lift={0.6} />
      <Svg width={width + 10} height={height + 12} style={styles.art}>
        <Defs>
          <ClipPath id={`${id}c`}><Path d={d} /></ClipPath>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.24} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.2} />
          </LinearGradient>
        </Defs>
        <Path d={`M1 ${top - 4}H${width - 0.5}L${width - 1.5} ${height - 0.8}Q${width / 2} ${height + 0.6} 2.5 ${height - 0.6}Z`} fill={paper.deep} />
        <Path d={d} fill={paper.ground} />
        <G clipPath={`url(#${id}c)`}>
          {ink}
          <Rect width={width} height={top} fill={`url(#${id})`} />
          <Path d={`M0 0L11 8V${top}M${width} 0L${width - 11} 8V${top}`} fill="none" stroke="#000000" strokeOpacity={0.13} strokeWidth={0.9} />
        </G>
        <Path d={`M${x - band / 2} 0.4H${x + band / 2}V${height - 0.5}H${x - band / 2}Z`} fill={itself} />
        <Path d={`M0.5 ${y - band / 2}H${width - 0.6}V${y + band / 2}H0.5Z`} fill={itself} />
        <Path d={`M${x - band / 2 + 0.8} 0.5V${height - 1}M1 ${y - band / 2 + 0.8}H${width - 1}`} stroke={lit} strokeOpacity={0.8} strokeWidth={0.9} />
        <Path d={`M${x + band / 2} 0.5V${height - 1}M1 ${y + band / 2}H${width - 1}`} stroke={fold} strokeOpacity={0.8} strokeWidth={0.9} />
        <Ellipse cx={x + 2} cy={y + 3} rx={band * 1.8} ry={band * 1.1} fill="#000000" opacity={0.18} />
        <G transform={`translate(${x} ${y}) scale(${band / 8.5})`}><Bow lit={lit} itself={itself} fold={fold} /></G>
      </Svg>
    </>
  );
}

const styles = StyleSheet.create({ art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' } });
