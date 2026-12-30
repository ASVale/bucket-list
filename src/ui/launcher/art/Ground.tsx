import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { ItemView } from '@/core';
import { css, tint } from '@/forms/contour-map/palette';
import { land, sky } from '@/forms/fell-skyline/palette';
import { font } from '@/theme/fonts';

import { BRITAIN, CONTOURS, NEIGHBOURS, RIDGES, TOPS } from './shapes';
import { useArtId, Words } from './Words';

const r = (value: number) => Math.round(value * 10) / 10;
export const hash = (text: string) => [...text].reduce((sum, one) => (Math.imul(sum, 31) + one.charCodeAt(0)) >>> 0, 7);

/** Metres each kept contour stands at. */
const LEVELS = [100, 200, 375, 525, 675, 825];

/**
 * A nest of contours, in the middle of a square: washed in by height if the
 * place has been walked, in pencil and dots if not. Real ones: the Lake District's.
 */
export function Contours({ size, washed, turn = 0, line = 0.9 }: { size: number; washed: boolean; turn?: number; line?: number }) {
  return (
    <Svg width={size} height={size} viewBox="-150 -150 300 300" style={{ overflow: 'visible' }}>
      <G transform={`rotate(${turn})`}>
        {CONTOURS.map((d, i) => (
          <Path
            key={i} d={d} fill={washed ? css(tint(LEVELS[i])) : '#FEFBF2'} fillOpacity={washed ? 1 : 0.6}
            stroke={washed ? '#7B4F2A' : '#A39577'} strokeWidth={(300 / size) * line * (i % 2 ? 1 : 0.7)}
            strokeDasharray={washed ? undefined : `${(300 / size) * 0.1} ${(300 / size) * 2.2}`} strokeLinecap="round" strokeLinejoin="round"
          />
        ))}
      </G>
    </Svg>
  );
}

/** Where a place is on the sheet of Britain: near enough at this size. */
const britainSpot = (lat: number, lng: number) => ({
  x: (lng + 3) * Math.cos((lat * Math.PI) / 180) * 139.2,
  y: (55 - lat) * 139.2 + (lng + 3) ** 2 * 0.9,
});

/** Britain, its hills coloured in where they have been walked. */
export function BritainSheet({ width, height, done, todo, next }: { width: number; height: number; done: readonly ItemView[]; todo: readonly ItemView[]; next?: ItemView | null }) {
  // From the top of the mainland to the Lizard.
  const [x, y, w, h] = [-420, -560, 900, 1290];
  const unit = Math.max(w / width, h / height);
  const hills = (items: readonly ItemView[], washed: boolean) =>
    items.map((item) => {
      if (item.lat === undefined || item.lng === undefined || item.lat < 49.5 || item.lat > 59.5 || item.lng < -8.5 || item.lng > 2) return null;
      const at = britainSpot(item.lat, item.lng);
      const [turn, big] = [hash(item.id) % 360, 0.2 + (hash(item.id) % 5) * 0.02];
      return (
        <G key={item.id} transform={`translate(${r(at.x)} ${r(at.y)}) rotate(${turn}) scale(${r(big * unit * 32) / 100})`}>
          {[0, 2, 4].map((level) => (
            <Path
              key={level} d={CONTOURS[level]} fill={washed ? ['#A9BF7F', '#E9C36F', '#B5713F'][level / 2] : '#FEFBF2'}
              stroke={washed ? '#5E4A22' : '#9A8B6B'} strokeWidth={washed ? 3 : 2.6} strokeDasharray={washed ? undefined : '3 5'}
            />
          ))}
        </G>
      );
    });
  const ring = next?.lat !== undefined && next.lng !== undefined ? britainSpot(next.lat, next.lng) : null;
  return (
    <Svg width={width} height={height} viewBox={`${x} ${y} ${w} ${h}`} preserveAspectRatio="xMidYMid meet">
      <Path d={BRITAIN + NEIGHBOURS} fill="none" stroke="#A9CCD0" strokeWidth={unit * 7} strokeLinejoin="round" strokeOpacity={0.45} />
      <Path d={BRITAIN + NEIGHBOURS} fill="none" stroke="#8DB9C4" strokeWidth={unit * 3.4} strokeLinejoin="round" strokeOpacity={0.55} />
      <Path d={NEIGHBOURS} fill="#E9E3D2" stroke="#8C7C5E" strokeWidth={unit * 0.6} />
      <Path d={BRITAIN} fill="#F3E9CF" stroke="#3A2E1D" strokeWidth={unit * 0.85} strokeLinejoin="round" />
      {hills(todo, false)}
      {hills(done, true)}
      {ring ? (
        <Path transform={`translate(${ring.x} ${ring.y}) scale(${unit})`} d="M-11-2Q-9-11 2-10.5T11.5 0T1 10T-11 1Q-11-5-5-9" fill="none" stroke="#BE3427" strokeWidth={1.7} strokeLinecap="round" />
      ) : null}
    </Svg>
  );
}

/** The chequered edge of a survey sheet. */
export function MapBorder({ width, height, inset = 4 }: { width: number; height: number; inset?: number }) {
  const [w, h] = [width - inset * 2, height - inset * 2];
  const dash = 9;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Rect x={inset} y={inset} width={w} height={h} fill="none" stroke="#3A2E1D" strokeWidth={2.6} />
      <Rect x={inset} y={inset} width={w} height={h} fill="none" stroke="#F4EBD6" strokeWidth={1.4} strokeDasharray={`${dash} ${dash}`} />
      <Rect x={inset + 3} y={inset + 3} width={w - 6} height={h - 6} fill="none" stroke="#3A2E1D" strokeWidth={0.6} />
    </Svg>
  );
}

// --- The fells

const FAR_TO_NEAR = ['#93AFB4', '#7596A0', '#547884', '#365763', '#1C363E'];
const CAIRN = 'M-5.5 0.6l1.2-3 3.3-0.6 3.6 0.5 1.5 3.1zM-3.6-3l0.9-2.4 3-0.5 2.6 0.7 0.5 2.3zM-1.9-5.9l0.8-2 1.9-0.3 1.3 0.6 0.2 1.8z';

/**
 * The hills about Scafell Pike as they really stand (Ordnance Survey heights,
 * drawn at twice their height), cut out in five papers. Climbed ones have a
 * cairn and the sun on them; the next has a flag.
 */
export function FellPaper({ width, height, foot, done, next, from = 0, across = 720, marks = 1 }: {
  width: number;
  height: number;
  /** How much of the nearest paper is left clear at the bottom, for words. */
  foot: number;
  done: readonly ItemView[];
  next?: ItemView | null;
  /** The stretch of the skyline shown, of its 720. */
  from?: number;
  across?: number;
  marks?: number;
}) {
  const id = useArtId('fell');
  const room = height - foot;
  const xOf = (x: number) => ((x - from) / across) * width;
  // Each paper stands a little lower than the one behind it.
  const nearest = RIDGES[4].filter(([x]) => x >= from && x <= from + across).map(([, metres]) => metres);
  const [low, high] = [Math.min(...nearest), Math.max(...nearest)];
  const yOf = (layer: number, metres: number) => {
    // The nearest never dips below the top of the words.
    if (layer === 4) return room - 2 - ((metres - low) / Math.max(1, high - low)) * room * 0.36;
    const base = room * (0.62 + layer * 0.13);
    return base - ((metres - 380) / 600) * room * (0.6 - layer * 0.035);
  };
  const papers = useMemo(
    () => RIDGES.map((line, layer) => {
      const shown = line.filter(([x], i) => (line[i + 1]?.[0] ?? x) >= from && (line[i - 1]?.[0] ?? x) <= from + across);
      return `M${shown.map(([x, metres]) => `${r(xOf(x))} ${r(Math.min(height - 4, yOf(layer, metres)))}`).join('L')}L${r(xOf(shown[shown.length - 1][0]))} ${height}L${r(xOf(shown[0][0]))} ${height}Z`;
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- xOf and yOf are these numbers
    [width, height, foot, from, across],
  );
  const topOf = (item: ItemView) => {
    const found = TOPS[item.id];
    if (!found) return null;
    const x = xOf(found[1]);
    return x > 8 && x < width - 8 ? { layer: found[0], x, y: yOf(found[0], found[2]) } : null;
  };
  const cairns = done.flatMap((item) => topOf(item) ?? []);
  const flag = next ? topOf(next) : null;
  return (
    <Svg width={width} height={height} style={{ overflow: 'visible' }}>
      <Defs>
        <ClipPath id={`${id}c`}><Rect x={0} y={-30} width={width} height={height + 30} /></ClipPath>
        {FAR_TO_NEAR.map((colour, i) => (
          <LinearGradient key={i} id={`${id}${i}`} x1="0" y1={yOf(i, 900)} x2="0" y2={yOf(i, 60)} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={colour} />
            <Stop offset="1" stopColor={i === 4 ? '#14292F' : land.mist} stopOpacity={1} />
          </LinearGradient>
        ))}
      </Defs>
      <G clipPath={`url(#${id}c)`}>
        {papers.map((d, layer) => (
          <G key={layer}>
            {/* The edge of the card, catching the light from the left, and its shadow on the one behind. */}
            <Path d={d} fill="#0B1A1E" opacity={0.2} transform="translate(2.5 -1)" />
            <Path d={d} fill={`url(#${id}${layer})`} />
            <Path d={d} fill="none" stroke="#FFF4D6" strokeOpacity={0.55 - layer * 0.07} strokeWidth={0.9} />
            {cairns.filter((top) => top.layer === layer).map(({ x, y }) => (
              <G key={x} transform={`translate(${r(x)} ${r(y)}) scale(${marks})`}>
                <Path d="M-13 9L-3 0.5L3 0.5L11 9L4 14L-6 14Z" fill={sky.glow} opacity={0.62} />
                <Path d={CAIRN} fill="#2A2622" />
                <Path d="M-4-2.5L-2.5-3.3M-2.5-5.2L-1-5.6" stroke={land.stoneLit} strokeWidth={0.9} strokeLinecap="round" />
              </G>
            ))}
            {flag?.layer === layer ? (
              <G transform={`translate(${r(flag.x)} ${r(flag.y)}) scale(${marks})`}>
                <Path d="M0 1V-15" stroke={land.pole} strokeWidth={1.3} />
                <Path d="M0.4-15l8.6 2.1-2.6 1.9 2.2 2.3-8.2 1.2z" fill={land.pennant} />
              </G>
            ) : null}
          </G>
        ))}
      </G>
    </Svg>
  );
}

/** Where on the skyline a thing is, for a drawing centred on it. */
export const topOnRidge = (id: string) => TOPS[id] ?? null;

// --- A table, and a map of tables

/** The edge of a paper placemat, punched in scallops. */
export function scallops(w: number, h: number): string {
  const [nx, ny] = [Math.round(w / 7), Math.round(h / 7)];
  const [sx, sy] = [w / nx, h / ny];
  let d = 'M0 0';
  for (let i = 0; i < nx; i++) d += `a${r(sx / 2)} ${r(sx / 2.4)} 0 0 1 ${sx.toFixed(2)} 0`;
  for (let i = 0; i < ny; i++) d += `a${r(sy / 2.4)} ${r(sy / 2)} 0 0 1 0 ${sy.toFixed(2)}`;
  for (let i = 0; i < nx; i++) d += `a${r(sx / 2)} ${r(sx / 2.4)} 0 0 1 ${(-sx).toFixed(2)} 0`;
  for (let i = 0; i < ny; i++) d += `a${r(sy / 2.4)} ${r(sy / 2)} 0 0 1 0 ${(-sy).toFixed(2)}`;
  return `${d}Z`;
}

/** Streets, a park and a river, drawn 170 by 120 and stretched to nothing: it is cut to fit. */
export function Streets({ width, height }: { width: number; height: number }) {
  const river = 'M-6 78Q18 66 34 76T62 92Q82 98 84 78T108 58Q124 56 128 70T150 82Q164 84 178 72';
  const roads = 'M-5 22L48 30L96 18L176 30M30-5L36 36L30 62L40 125M96 18L92 48L110 125M-5 50L36 46L92 48L150 40L176 46M150-5L146 40L156 125M62 30L66 60M118 24L122 48M-5 106L40 100L72 112L128 104L176 110M8 24L12 50M52 125L56 104';
  return (
    <Svg width={width} height={height} viewBox="0 0 170 120" preserveAspectRatio="xMidYMid slice">
      <Path d="M44 34Q54 30 60 38T58 56Q48 60 43 50ZM124 90Q138 84 146 94T140 112Q126 114 122 102ZM4 6Q14 2 22 8T16 18Q6 18 4 6Z" fill="#C3D5A8" stroke="#8FAE78" strokeWidth={0.7} />
      <Path d={roads} fill="none" stroke="#D8C8A4" strokeWidth={4.4} strokeLinejoin="round" />
      <Path d={roads} fill="none" stroke="#FFFBEF" strokeWidth={2.9} strokeLinejoin="round" />
      <Path d={river} fill="none" stroke="#4E8794" strokeWidth={9.4} strokeLinecap="round" />
      <Path d={river} fill="none" stroke="#AFD0D6" strokeWidth={8} strokeLinecap="round" />
      <Path d={river} fill="none" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={0.8} strokeDasharray="7 9" />
      {/* Three bridges. */}
      <Path d="M31 70L30 82M91 66L98 76M151 76L152 90" stroke="#D8C8A4" strokeWidth={4} />
      <Path d="M31 70L30 82M91 66L98 76M151 76L152 90" stroke="#FFFBEF" strokeWidth={2.6} />
      <Path d="M49 40V46M54 41V50M130 95V101M137 94V104M11 8V13" stroke="#4F7350" strokeWidth={0.8} />
      <Path d="M49 40m-2.4 0a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0-4.8 0M54 41m-2.8 0a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0-5.6 0M137 94m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0" fill="#8FAE78" />
    </Svg>
  );
}

const RIMS: Record<string, [dash: string | undefined, width: number, colour: string]> = {
  italian: [undefined, 2.3, '#B5402B'], japanese: [undefined, 1, '#24445C'], indian: ['0.01 3.414', 2.1, '#C98A1B'],
  thai: ['0.75 1.152', 2.7, '#5E7F2E'], chinese: ['2.446 2.446', 2.5, '#1F6F54'], spanish: [undefined, 2.3, '#B9742A'],
  french: [undefined, 1, '#2B3F7A'], greek: ['2.446 2.446', 2.5, '#2E6F95'], mexican: ['0.75 1.152', 2.7, '#A4532B'],
  'middle eastern': ['0.01 3.414', 2.1, '#8B1E3F'], korean: [undefined, 2.3, '#6A3F7A'], british: [undefined, 1, '#7A4E2D'],
};
const ANY = Object.values(RIMS);

/** A place laid at a table, its plate rimmed for what is cooked there. Eaten: knife and fork laid together. */
export function Place({ size, cuisine, done, next = false, letters = false }: { size: number; cuisine?: string; done: boolean; next?: boolean; letters?: boolean }) {
  const name = cuisine?.toLowerCase() ?? '';
  const [dash, wide, colour] = RIMS[name] ?? ANY[hash(name) % ANY.length];
  const fork = 'M-1.8 12.5V18.5M-0.6 12.5V18.5M0.6 12.5V18.5M1.8 12.5V18.5M-2.2 18h4.4q0 3.2-1.3 4.8l0.5 12q0 1.2-1.4 1.2t-1.4-1.2l0.5-12q-1.3-1.6-1.3-4.8z';
  const knife = 'M1.2 12Q-1.8 15-1.5 25H1.3L1.5 34.8Q1.4 36-0.1 36T-1.6 34.8L-1.5 25';
  const steel = { fill: '#D3D6D9', stroke: '#6F7378', strokeWidth: 0.6, strokeLinejoin: 'round' } as const;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 48 48" style={{ overflow: 'visible' }}>
        <Circle cx={25.4} cy={26.4} r={13.4} fill="#2E221B" fillOpacity={0.28} />
        {done ? null : <><Path d={fork} {...steel} transform="translate(5.4 0)" /><Path d={knife} {...steel} transform="translate(42.6 0)" /></>}
        <Circle cx={24} cy={24} r={13.2} fill="#FFFDF7" stroke="#B9AE9A" strokeWidth={0.8} />
        <Circle cx={24} cy={24} r={10.9} fill="none" stroke={colour} strokeWidth={wide} strokeDasharray={dash} strokeLinecap={dash?.startsWith('0.01') ? 'round' : 'butt'} />
        <Circle cx={24} cy={24} r={8.4} fill="#FFFDF7" stroke="#D9D0BF" strokeWidth={0.6} />
        <Path d="M18 21.5Q20 17.6 24.5 17.4" fill="none" stroke="#FFFFFF" strokeWidth={1.2} strokeLinecap="round" />
        {done ? (
          <G transform="rotate(-9 28 28)">
            <Path d={fork} {...steel} transform="translate(26.5 1)" />
            <Path d={knife} {...steel} transform="translate(31.5 1)" />
          </G>
        ) : null}
        {next && !done ? (
          <>
            <Path d="M33 13.5L35.4 4H44L46.5 13.5Z" fill="#FFFDF7" stroke="#2E221B" strokeWidth={0.7} strokeLinejoin="round" />
            <Path d="M35.4 9.8H44.2" stroke="#B5402B" strokeWidth={2} />
          </>
        ) : null}
      </Svg>
      {letters && !done && cuisine ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Words face={font.barlow.bold} size={size * 0.2} colour="#2E221B">{cuisine.slice(0, 2)}</Words>
        </View>
      ) : null}
    </View>
  );
}
