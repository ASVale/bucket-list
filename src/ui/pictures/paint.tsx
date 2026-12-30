/** The cutting bench: a green self-healing mat, printed with a grid, and the steel cutter that stands on it. */
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Line, LinearGradient, Path, Pattern, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { PHOTO } from '@/forms/beer-mats/photo';

import type { CutShape } from './words';

export const bench = {
  mat: '#1E5A4A',
  deep: '#123C31',
  line: '#5FA08B',
  /** Print on the mat that has to be read: 7:1 on it. */
  print: '#E4F1E6',
  paper: '#FDFCF8',
  steel: '#C9CED1',
  ink: '#1B1B1B',
} as const;

const SQUARE = 24;

export function CuttingMat() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View pointerEvents="none" style={styles.mat} aria-hidden>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id={`s${id}`} width={SQUARE} height={SQUARE} patternUnits="userSpaceOnUse">
            <Path d={`M${SQUARE} 0V${SQUARE}H0`} fill="none" stroke={bench.line} strokeOpacity={0.2} strokeWidth={0.8} />
          </Pattern>
          <Pattern id={`l${id}`} width={SQUARE * 5} height={SQUARE * 5} patternUnits="userSpaceOnUse">
            <Path d={`M${SQUARE * 5} 0V${SQUARE * 5}H0`} fill="none" stroke={bench.line} strokeOpacity={0.5} strokeWidth={1.1} />
          </Pattern>
          <LinearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.09" />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="1" stopColor="#000000" stopOpacity="0.24" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#s${id})`} />
        <Rect width="100%" height="100%" fill={`url(#l${id})`} />
        {/* Old cuts, healed over. */}
        <G stroke="#0C2C23" strokeOpacity={0.35} strokeWidth={0.9}>
          <Line x1="8%" y1="22%" x2="31%" y2="17%" />
          <Line x1="71%" y1="8%" x2="88%" y2="27%" />
          <Line x1="12%" y1="81%" x2="38%" y2="86%" />
          <Line x1="63%" y1="93%" x2="92%" y2="74%" />
        </G>
        <Rect width="100%" height="100%" fill={`url(#g${id})`} />
      </Svg>
      <Grain opacity={0.22} frequency={0.9} blendMode="srcOver" style={styles.grain} />
    </View>
  );
}

/** Numbers along the top edge of the mat, every five squares. */
export function Rule({ width }: { width: number }) {
  const marks = Math.ceil(width / SQUARE);
  return (
    <View pointerEvents="none" aria-hidden>
      <Svg width={width} height={18}>
        {Array.from({ length: marks }, (_, i) => (
          <Line key={i} x1={i * SQUARE} x2={i * SQUARE} y1={18} y2={i % 5 ? 13 : 7} stroke={bench.line} strokeWidth={1} />
        ))}
        {Array.from({ length: Math.ceil(marks / 5) }, (_, i) => (
          <SvgText key={i} x={i * SQUARE * 5 + 4} y={11} fontSize={9} fontFamily={font.mono.medium} fill={bench.line}>
            {i}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}

/** The outline that is cut, in a square of `s` at (`at`, `at`). */
export function cutPath(shape: CutShape, s: number, at: number): string {
  const r = shape === 'round' ? s / 2 : shape === 'sticker' ? s * 0.03 : s * 0.02;
  const end = at + s;
  return (
    `M${at + r} ${at}H${end - r}A${r} ${r} 0 0 1 ${end} ${at + r}V${end - r}A${r} ${r} 0 0 1 ${end - r} ${end}` +
    `H${at + r}A${r} ${r} 0 0 1 ${at} ${end - r}V${at + r}A${r} ${r} 0 0 1 ${at + r} ${at}Z`
  );
}

/**
 * The cutter standing on the picture: what is outside it is in shade, and its
 * rim is a band of steel lit from the top left. `stage` is the square it stands
 * in and `size` the hole.
 */
export function Cutter({ stage, size, shape, foot = false }: {
  stage: number;
  size: number;
  shape: CutShape;
  /** A mat has its name across the foot, over the picture. */
  foot?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const at = (stage - size) / 2;
  const hole = cutPath(shape, size, at);
  const line = at + ((PHOTO.foot - PHOTO.inset) / (1 - PHOTO.inset * 2)) * size;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
      <Svg width={stage} height={stage}>
        <Defs>
          <LinearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.35" stopColor="#C3C9CC" />
            <Stop offset="0.6" stopColor="#7E878C" />
            <Stop offset="1" stopColor="#D9DEE0" />
          </LinearGradient>
          <ClipPath id={`h${id}`}>
            <Path d={hole} />
          </ClipPath>
        </Defs>
        {foot ? (
          <G clipPath={`url(#h${id})`}>
            <Rect x={0} y={line} width={stage} height={stage} fill="#0B2A21" opacity={0.5} />
            <Line x1={0} x2={stage} y1={line} y2={line} stroke="#FFFFFF" strokeWidth={1.6} strokeDasharray="7 5" />
            <SvgText x={stage / 2} y={line + size * 0.12} fontSize={Math.max(12, size * 0.05)} fontFamily={font.inter.semibold} fill="#FFFFFF" textAnchor="middle">
              the name goes here
            </SvgText>
          </G>
        ) : null}
        <Path d={`M0 0H${stage}V${stage}H0Z${hole}`} fillRule="evenodd" fill="#0B2A21" opacity={0.66} />
        {/* Its shadow falls inwards, on the picture. */}
        <Path d={hole} fill="none" stroke="#000000" strokeOpacity={0.28} strokeWidth={9} x={2} y={3} />
        <Path d={hole} fill="none" stroke={`url(#r${id})`} strokeWidth={8} />
        <Path d={hole} fill="none" stroke="#4C5459" strokeWidth={1} />
        <Path d={cutPath(shape, size + 8, at - 4)} fill="none" stroke="#30383C" strokeOpacity={0.7} strokeWidth={0.8} />
      </Svg>
    </View>
  );
}

/** Strips of masking tape over the top corners of whatever holds them. */
export function Tape({ width = 58 }: { width?: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
      <View style={[styles.tape, { width, left: -width * 0.36, top: 6, transform: [{ rotate: '-42deg' }] }]} />
      <View style={[styles.tape, { width, right: -width * 0.36, top: 6, transform: [{ rotate: '40deg' }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  mat: { ...StyleSheet.absoluteFill, backgroundColor: bench.mat, overflow: 'hidden' },
  grain: { opacity: 0.35 },
  tape: { position: 'absolute', height: 19, backgroundColor: 'rgba(238,222,168,0.88)', boxShadow: '0px 1px 2px rgba(40,30,10,0.28)' },
});
