import { useMemo } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { ItemView } from '@/core';

import { COUNTRIES, OTHER_LAND, worldSpot } from './shapes';
import { useArtId } from './Words';

/** What is printed under the gold leaf: the scratch map's own five inks. */
const INKS = ['#E8603C', '#2BA39B', '#E23E7B', '#3C78D8', '#5AA84A'];
const CODES = Object.keys(COUNTRIES);
const codeOf = (item: ItemView): string | undefined => {
  const code = item.facts?.iso2 ?? item.facts?.iso;
  return typeof code === 'string' ? code.toUpperCase() : undefined;
};
const inkOf = (code: string) => (code.charCodeAt(0) * 3 + code.charCodeAt(1)) % INKS.length;

/** A piece of the map, in its own units: 720 by 333. */
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The world in gold leaf, with the leaf rubbed off wherever has been done. Ringed in marker: the next. */
export function ScratchWorld({ width, height, crop, done, next }: { width: number; height: number; crop: Crop; done: readonly ItemView[]; next?: ItemView | null }) {
  const id = useArtId('leaf');
  const { leaf, bare } = useMemo(() => {
    const been = new Set(done.map(codeOf));
    const inks = INKS.map(() => '');
    let left = OTHER_LAND;
    for (const code of CODES) {
      if (been.has(code)) inks[inkOf(code)] += COUNTRIES[code];
      else left += COUNTRIES[code];
    }
    return { leaf: left, bare: inks };
  }, [done]);
  const unit = crop.w / width;
  const ring = next?.lat !== undefined && next.lng !== undefined ? worldSpot(next.lat, next.lng) : null;
  return (
    <Svg width={width} height={height} viewBox={`${crop.x} ${crop.y} ${crop.w} ${crop.h}`} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="720" y2="250" gradientUnits="userSpaceOnUse">
          {['#B8902F', '#F6E3A1', '#C9A341', '#FFF3C4', '#C39A35', '#F1D98A', '#A9822A'].map((colour, i) => (
            <Stop key={i} offset={i / 6} stopColor={colour} />
          ))}
        </LinearGradient>
      </Defs>
      <Path d={leaf} fill="#0A1224" transform={`translate(${unit} ${unit * 1.4})`} />
      <Path d={leaf} fill={`url(#${id})`} stroke="#7E5F1B" strokeWidth={unit * 0.45} strokeLinejoin="round" />
      {bare.map((d, i) => (d ? <Path key={i} d={d} fill={INKS[i]} stroke="#14213D" strokeWidth={unit * 0.5} strokeLinejoin="round" /> : null))}
      {ring ? (
        <G transform={`translate(${ring.x} ${ring.y}) scale(${unit})`}>
          <Path d="M-9-2Q-7-10 2-9.5T10 0T1 9T-9.5 0Q-9-5-4-8" fill="none" stroke="#14213D" strokeWidth={4} strokeLinecap="round" />
          <Path d="M-9-2Q-7-10 2-9.5T10 0T1 9T-9.5 0Q-9-5-4-8" fill="none" stroke="#FFE14D" strokeWidth={2.2} strokeLinecap="round" />
        </G>
      ) : null}
    </Svg>
  );
}

/** The turned wood a poster hangs from. */
export function PosterRail({ width, height }: { width: number; height: number }) {
  const id = useArtId('rail');
  return (
    <Svg width={width} height={height + 5} style={{ overflow: 'visible' }}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8C5F36" />
          <Stop offset="0.28" stopColor="#E6BE8B" />
          <Stop offset="0.6" stopColor="#B98550" />
          <Stop offset="1" stopColor="#6E4522" />
        </LinearGradient>
      </Defs>
      <Rect x={2} y={3} width={width - 1} height={height} rx={2} fill="#1C140A" opacity={0.26} />
      <Path d={`M1.5 0H${width - 1.5}Q${width} ${height / 2} ${width - 1.5} ${height}H1.5Q0 ${height / 2} 1.5 0Z`} fill={`url(#${id})`} />
      <Path d={`M4 ${height * 0.42}Q${width * 0.3} ${height * 0.3} ${width * 0.52} ${height * 0.5}T${width - 5} ${height * 0.4}M${width * 0.2} ${height * 0.74}Q${width * 0.5} ${height * 0.62} ${width * 0.8} ${height * 0.78}`} fill="none" stroke="#5E3A1A" strokeOpacity={0.4} strokeWidth={0.7} />
    </Svg>
  );
}

/** A holiday snap on a pin: hills, a low sun and somebody's boat. */
export function Snap({ size }: { size: number }) {
  const id = useArtId('snap');
  return (
    <Svg width={size + 6} height={size * 1.18 + 6} viewBox={`0 0 ${50 + 300 / size} ${59 + 300 / size}`} style={{ overflow: 'visible' }}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F3A25C" />
          <Stop offset="1" stopColor="#FCE3B0" />
        </LinearGradient>
      </Defs>
      <Rect x={2.5} y={4} width={50} height={59} fill="#0A0F1E" opacity={0.4} />
      <Rect width={50} height={59} fill="#FBF7EC" />
      <Rect x={4} y={4} width={42} height={40} fill={`url(#${id})`} />
      <Circle cx={33} cy={17} r={4.5} fill="#FFF6D6" />
      <Path d="M4 27L13 17L20 25L28 19L37 27L46 23V33H4Z" fill="#6D7F8E" />
      <Path d="M4 30L15 25L27 31L46 27V36H4Z" fill="#43586A" />
      <Path d="M4 33H46V44H4Z" fill="#2F7F8C" />
      <Path d="M8 37H17M25 40H36M30 36H41" stroke="#CFEAE6" strokeWidth={0.9} strokeLinecap="round" />
      <Path d="M17 38H27L25 41H19ZM22 37.5V29L27 36.5Z" fill="#FBF7EC" />
      <Circle cx={26} cy={3.5} r={3.6} fill="#0A0F1E" opacity={0.3} />
      <Circle cx={25} cy={2} r={3.6} fill="#E23E7B" />
      <Circle cx={24} cy={1} r={1.2} fill="#FFFFFF" opacity={0.8} />
    </Svg>
  );
}
