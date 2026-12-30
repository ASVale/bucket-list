/** Pencil drawings for the way out of Letterboxd, and what comes of it. No logo of theirs is used. */
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { Part } from '@/core/letterboxd';

import { colors } from '../tokens';

const INK = '#2B2A27';
const line = { fill: 'none', stroke: INK, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const soft = { ...line, stroke: '#8C8678', strokeWidth: 1.5 } as const;

function Drawing({ children }: { children: ReactNode }) {
  return (
    <View aria-hidden pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 120 88">{children}</Svg>
    </View>
  );
}

/** A window on the website, with the way to your own settings ringed. */
export function SettingsDrawing() {
  return (
    <View style={styles.fill}>
      <Drawing>
        <Path d="M9 12Q60 9 111 11Q113 44 111 78Q60 81 9 79Q7 45 9 12Z" fill="#FFFDF8" stroke={INK} strokeWidth={1.8} />
        <Path d="M9 25Q60 23 111 25" {...line} />
        <Circle cx={17} cy={18} r={1.8} fill={INK} /><Circle cx={24} cy={18} r={1.8} fill={INK} /><Circle cx={31} cy={18} r={1.8} fill={INK} />
        <Path d="M42 18.500H82" {...soft} />
        <Circle cx={95} cy={38} r={6.5} {...line} /><Path d="M84 56Q86 47 95 47T106 56" {...line} />
        <Path d="M81 44Q80 28 96 28T110 44T95 61T81 44Z" fill="none" stroke={colors.margin} strokeWidth={2.2} strokeLinecap="round" />
        <Path d="M18 36H62M18 45H54M18 54H66M18 63H48" {...soft} />
      </Drawing>
    </View>
  );
}

/** A page of settings with one line gone over in highlighter. */
export function ExportDrawing() {
  return (
    <View style={styles.fill}>
      <Drawing>
        <Path d="M20 8Q60 6 100 8Q102 44 100 81Q60 83 20 81Q18 44 20 8Z" fill="#FFFDF8" stroke={INK} strokeWidth={1.8} />
        <Path d="M29 19H60M29 29H86M29 37H80" {...soft} />
        <Path d="M25 47Q60 43 95 46L96 61Q60 64 25 62Z" fill={colors.highlighter} />
        <Path d="M38 54H84" {...line} strokeWidth={2.4} />
        <Path d="M31 49V57M27.5 54L31 58L34.5 54" {...line} />
        <Path d="M29 71H72" {...soft} />
      </Drawing>
    </View>
  );
}

/** The zip, on its way down onto the desk. */
export function ZipDrawing() {
  return (
    <View style={styles.fill}>
      <Drawing>
        <Path d="M30 24L52 22L58 30H94Q96 54 94 78Q62 80 30 78Q28 50 30 24Z" fill="#E5CFA2" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
        <Path d="M75 30V60" {...line} strokeDasharray="3 3" strokeWidth={4} />
        <Rect x={71} y={60} width={8} height={11} rx={1.5} fill="#FFFDF8" stroke={INK} strokeWidth={1.6} />
        <Path d="M38 46H62M38 54H56" {...line} />
        <Path d="M62 3V16M57 12L62 17.500L67 12" stroke={colors.margin} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Drawing>
    </View>
  );
}

const MARKS: Record<Part, ReactNode> = {
  // An eye, a page off a calendar, a star, some handwriting, and a ticket with nothing torn off it.
  watched: <><Path d="M3 14Q14 2 25 14Q14 26 3 14Z" {...line} /><Circle cx={14} cy={14} r={4} fill={INK} /></>,
  diary: <><Rect x={4} y={5} width={20} height={19} rx={1.5} {...line} /><Path d="M4 11H24M9 2.500V7M19 2.500V7M10 17.500L13 20.500L19 14.5" {...line} /></>,
  ratings: <Path d="M14 3L17.2 10.500L25 11.200L19 16.400L20.9 24.200L14 20L7.1 24.200L9 16.400L3 11.200L10.8 10.500Z" {...line} />,
  reviews: <Path d="M4 7Q7 4 9 7T14 7T19 7T24 7M4 14Q7 11 9 14T14 14T19 14T24 14M4 21Q7 18 9 21T14 21" {...line} />,
  watchlist: <><Path d="M3 8H25V12.500A2.5 2.5 0 0 0 25 17.500V22H3V17.500A2.5 2.5 0 0 0 3 12.500Z" {...line} /><Path d="M18 8.500V21.5" {...line} strokeDasharray="2 2.5" /></>,
};

export function PartMark({ part, faint = false }: { part: Part; faint?: boolean }) {
  return (
    <View aria-hidden pointerEvents="none">
      <Svg width={28} height={28} viewBox="0 0 28 28"><G opacity={faint ? 0.35 : 1}>{MARKS[part]}</G></Svg>
    </View>
  );
}

/** A strip of film, as long as it has to be. */
export function FilmStrip({ width }: { width: number }) {
  const holes = Math.max(0, Math.floor((width - 8) / 14));
  return (
    <View aria-hidden pointerEvents="none">
      <Svg width={width} height={16}>
        <Rect width={width} height={16} fill="#2B2A27" />
        {Array.from({ length: holes }, (_, at) => (
          <Rect key={at} x={7 + at * 14} y={4.5} width={8} height={7} rx={1.5} fill="#F0E6CE" />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { width: '100%', aspectRatio: 120 / 88 } });
