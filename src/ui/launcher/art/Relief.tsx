import { useMemo } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import type { ItemView } from '@/core';
import { depthsOf, hexOf, waterColour } from '@/forms/water-map/chart/colour';
import { DRY, FLOOR, RING, WET } from '@/forms/water-map/palette';

import { BASIN_SHEET, BASINS, basinSpot } from './basins';
import { useArtId } from './Words';

/** Where to begin when a list does not say where its waters are: the plainest shapes first. */
const PLAIN_ORDER = ['north-sea', 'tyrrhenian-sea', 'bay-of-biscay', 'black-sea', 'adriatic-sea', 'balearic-sea', 'aegean-sea', 'baltic-sea', 'english-channel', 'ionian-sea', 'irish-sea', 'gulf-of-bothnia', 'alboran-sea', 'mediterranean-sea', 'north-atlantic-ocean'];

/** The lifebuoy that marks a water to swim next, about its own middle: 20 across. */
export function Buoy() {
  const quarter = (Math.PI * 13.6) / 8;
  return (
    <>
      <Circle r={6.8} cx={0.7} cy={1.3} fill="none" stroke="rgba(20,28,38,0.34)" strokeWidth={5.4} />
      <Circle r={6.8} fill="none" stroke={RING.white} strokeWidth={5} />
      <Circle r={6.8} fill="none" stroke={RING.red} strokeWidth={5} strokeDasharray={`${quarter} ${quarter}`} transform="rotate(22.5)" />
      <Circle r={8} fill="none" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={0.7} strokeDasharray="11 40" transform="rotate(200)" />
      <Circle r={9.3} fill="none" stroke="#1E1410" strokeOpacity={0.5} strokeWidth={0.5} />
      <Circle r={4.3} fill="none" stroke="#1E1410" strokeOpacity={0.5} strokeWidth={0.5} />
    </>
  );
}

/**
 * The stone chart: flat plaster for land, and every sea a dry hollow cut into
 * grey pitted stone until it has been swum, when it is full to a rim of foam.
 */
export function Relief({ width, height, done, share, next, buoy }: {
  width: number; height: number; done: readonly ItemView[]; share: number; next?: ItemView | null; buoy: number;
}) {
  const id = useArtId('relief');
  const unit = Math.max(BASIN_SHEET.width / width, 0.5);
  const h = Math.min(BASIN_SHEET.height, height * unit);
  // Loch Ness at the top; as much of the Mediterranean as there is room for.
  const top = Math.max(0, Math.min(34, BASIN_SHEET.height - h));
  const everything = useMemo(() => BASINS.map(([, , d]) => d).join(''), []);
  const onSheet = (item: ItemView) => {
    if (item.lat === undefined || item.lng === undefined) return null;
    const { x, y } = basinSpot(item.lat, item.lng);
    return x > unit * 5 && x < BASIN_SHEET.width - unit * 5 && y > top + unit * 5 && y < top + h - unit * 5 ? { x, y } : null;
  };
  const swum = new Map(done.map((item) => [item.id, item]));
  // A list that does not say where its waters are still fills up as it goes.
  const placed = done.some((item) => item.lat !== undefined);
  const plain = placed || share <= 0 ? [] : PLAIN_ORDER.slice(0, Math.max(1, Math.round(share * PLAIN_ORDER.length)));
  const wet = BASINS.flatMap(([key, , d]) => {
    const item = swum.get(key);
    return item || plain.includes(key) ? [{ key, d, colour: item ? waterColour(item) : '#2E7C86' }] : [];
  });
  const known = new Set(BASINS.map(([key]) => key));
  // Ponds and rivers are beads; on the small chart they would hide the seas they lie beside.
  const wells = (buoy < 16 && wet.length > 0 ? [] : done).flatMap((item) => { const at = known.has(item.id) ? null : onSheet(item); return at ? [{ item, ...at }] : []; });
  const ring = next ? onSheet(next) : null;
  return (
    <Svg width={width} height={height} viewBox={`0 ${top} ${BASIN_SHEET.width} ${h}`} preserveAspectRatio="xMidYMid slice">
      <Defs>
        <ClipPath id={`${id}c`}><Path d={everything} clipRule="evenodd" /></ClipPath>
        <Pattern id={`${id}p`} width={unit * 13} height={unit * 11} patternUnits="userSpaceOnUse">
          {[[2, 2], [8, 1.2], [5, 5.4], [11.4, 6], [1.6, 8.6], [8, 9]].map(([x, y]) => <Circle key={`${x}-${y}`} cx={x * unit} cy={y * unit} r={unit * 0.48} fill={DRY.pit} fillOpacity={0.6} />)}
        </Pattern>
        {wet.map(({ key, colour }) => {
          const { deep, lit } = depthsOf(colour);
          return (
            <LinearGradient key={key} id={`${id}${key}`} x1="0" y1="0" x2="0.7" y2="1">
              <Stop offset="0" stopColor={hexOf(deep)} />
              <Stop offset="0.55" stopColor={colour} />
              <Stop offset="1" stopColor={hexOf(lit)} />
            </LinearGradient>
          );
        })}
      </Defs>
      <Rect y={-20} width={BASIN_SHEET.width} height={BASIN_SHEET.height + 40} fill={DRY.land} />
      <G clipPath={`url(#${id}c)`}>
        {/* The shadow the land throws in, then the floors, a little out of it. */}
        <Rect y={-20} width={BASIN_SHEET.width} height={BASIN_SHEET.height + 40} fill="#948F88" />
        <G transform={`translate(${unit * 1.1} ${unit * 1.7})`}>
          {BASINS.map(([key, step, d], i) => <Path key={key} d={d} fillRule="evenodd" fill={FLOOR[step][i % 2]} stroke="#7F7D7B" strokeWidth={unit * 0.45} />)}
          <Path d={everything} fillRule="evenodd" fill={`url(#${id}p)`} />
        </G>
      </G>
      {wet.map(({ key, d }) => (
        <G key={key}>
          <Path d={d} fillRule="evenodd" fill={`url(#${id}${key})`} stroke={WET.foam} strokeWidth={unit * 1.9} strokeLinejoin="round" />
        </G>
      ))}
      <Path d={everything} fill="none" stroke={DRY.shore} strokeWidth={unit * 0.5} strokeLinejoin="round" />
      {wells.map(({ item, x, y }) => (
        <G key={item.id} transform={`translate(${x} ${y}) scale(${unit})`}>
          <Circle r={3.4} cx={0.5} cy={0.9} fill="#2E3642" fillOpacity={0.35} />
          <Circle r={3.1} fill={waterColour(item)} stroke={WET.foam} strokeWidth={1.1} />
          <Ellipse cx={-0.9} cy={-1} rx={0.9} ry={0.6} fill="#FFFFFF" fillOpacity={0.7} />
        </G>
      ))}
      {ring ? <G transform={`translate(${ring.x} ${ring.y}) scale(${(unit * buoy) / 20})`}><Buoy /></G> : null}
    </Svg>
  );
}

/** Where the dry chart ends and the water begins: the deep, its light, and a wavy line of foam. */
export function Deep({ width, height, wave = 15 }: { width: number; height: number; wave?: number }) {
  const id = useArtId('deep');
  const line = `M${-wave} 5${`q${wave / 2} ${-wave * 0.34} ${wave} 0t${wave} 0`.repeat(Math.ceil(width / wave / 2) + 1)}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={WET.surface} />
          <Stop offset="0.55" stopColor={WET.deep} />
          <Stop offset="1" stopColor={WET.deeper} />
        </LinearGradient>
      </Defs>
      <Path d={`${line}V${height}H${-wave}Z`} fill={`url(#${id})`} />
      {[0.12, 0.5, 0.78].map((at, i) => (
        <Path key={at} d={`M${width * at} 5h${width * (0.1 + i * 0.02)}l${-height * 0.4} ${height}h${-width * 0.13}z`} fill="#FFDCA0" fillOpacity={0.09} />
      ))}
      <Path d={line} fill="none" stroke={WET.foam} strokeWidth={1.5} />
    </Svg>
  );
}
