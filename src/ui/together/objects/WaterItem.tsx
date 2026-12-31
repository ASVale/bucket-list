import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import { mix } from '@/forms/tape-shelf/palette';
import { depthsOf, hexOf, waterColour } from '@/forms/water-map/chart/colour';
import { DRY, FLOOR, WET } from '@/forms/water-map/palette';
import { font } from '@/theme/fonts';

import { hash } from '../../launcher/art/Ground';
import { Buoy, Deep } from '../../launcher/art/Relief';
import { Shade } from '../../launcher/art/Shade';
import { useArtId, useLettering, Words } from '../../launcher/art/Words';
import { setName } from '../../launcher/format';
import { largerLine } from './larger';
import type { DressedItemProps } from './shared';

/** A shore: round, but no two the same. */
function shore(seed: number, x: number, y: number, rx: number, ry: number): string {
  const n = 9;
  const at = (i: number) => {
    const a = ((i % n) / n) * Math.PI * 2;
    const out = 0.82 + ((seed >> ((i % n) * 3)) % 8) * 0.036;
    return [x + Math.cos(a) * rx * out, y + Math.sin(a) * ry * out];
  };
  const mid = (i: number) => { const [a, b] = [at(i), at(i + 1)]; return `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`; };
  let d = `M${mid(0)}`;
  for (let i = 1; i <= n; i++) { const [px, py] = at(i); d += `Q${px.toFixed(1)} ${py.toFixed(1)} ${mid(i)}`; }
  return `${d}Z`;
}

/** Peat and silt are true to the water, but on a chart brown means land: those are drawn as a dark teal instead. */
function wet(colour: string): string {
  const red = parseInt(colour.slice(1, 3), 16);
  const blue = parseInt(colour.slice(5, 7), 16);
  return red > blue ? mix(colour, '#1F7F8E', 0.72) : colour;
}

/** Somewhere to swim: its own block of the stone chart, a hollow waiting for the tide, and a lifebuoy to hand. */
export function WaterItem({ item, width, height, small }: DressedItemProps) {
  const t = useLettering();
  const id = useArtId('basin');
  const seed = hash(item.id);
  const water = wet(waterColour(item));
  const { deep, lit } = depthsOf(water);
  const full = item.status === 'done';
  const cold = item.facts?.tempC;
  const about = small ? null : [item.subtitle ?? item.group, typeof cold === 'number' ? `${cold}°C` : null].filter(Boolean).join(', ');
  const name = setName(item.title, { width: width - (small ? 14 : 36), height: small ? 32 : 66 * t, ratio: 0.5, leading: 1.04, min: small ? 11 : 20, max: (small ? 17 : 34) * t, lines: 2 });
  const foot = Math.round(name.lines * name.size * 1.04 + (small ? 17 : (about ? 47 : 30) * t));
  const h = height - foot + 6;
  const [x, y, rx, ry] = [width * 0.46, h * 0.5, width * 0.33, h * 0.42];
  const hollow = shore(seed, x, y, rx, ry);
  const u = small ? 1 : 1.9;
  const buoy = small ? 21 : 46;
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <View style={[styles.slab, { width, height }]}>
        <Svg width={width} height={h}>
          <Defs>
            <ClipPath id={`${id}c`}><Path d={hollow} /></ClipPath>
            <Pattern id={`${id}p`} width={13 * u} height={11 * u} patternUnits="userSpaceOnUse">
              {[[2, 2], [8, 1.2], [5, 5.4], [11.4, 6], [1.6, 8.6], [8, 9]].map(([px, py]) => <Circle key={`${px}-${py}`} cx={px * u} cy={py * u} r={0.5 * u} fill={DRY.pit} fillOpacity={0.6} />)}
            </Pattern>
            <LinearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
              <Stop offset="0" stopColor={hexOf(deep)} />
              <Stop offset="0.55" stopColor={water} />
              <Stop offset="1" stopColor={hexOf(lit)} />
            </LinearGradient>
          </Defs>
          <Path d={hollow} fill="#FFFFFF" transform={`translate(${u * 0.8} ${u * 1.1})`} />
          <G clipPath={`url(#${id}c)`}>
            <Rect width={width} height={h} fill="#948F88" />
            <G transform={`translate(${u * 1.6} ${u * 2.6})`}>
              <Path d={hollow} fill={FLOOR[1][0]} />
              <Path d={shore(seed, x, y, rx * 0.62, ry * 0.6)} fill={FLOOR[2][0]} stroke={DRY.limit} strokeOpacity={0.5} strokeWidth={0.5 * u} />
              <Path d={hollow} fill={`url(#${id}p)`} />
            </G>
            {/* Dry until it has been swum; but there is always a little in the bottom. */}
            <Path d={full ? hollow : shore(seed, x, y + ry * 0.12, rx * 0.56, ry * 0.5)} fill={`url(#${id})`} stroke={WET.foam} strokeWidth={(full ? 4 : 2) * u} strokeLinejoin="round" />
            <Path d={`M${x - rx * 0.3} ${y + ry * 0.02}q${rx * 0.08} ${-ry * 0.07} ${rx * 0.16} 0t${rx * 0.16} 0M${x - rx * 0.02} ${y + ry * 0.28}q${rx * 0.08} ${-ry * 0.07} ${rx * 0.16} 0t${rx * 0.16} 0`} fill="none" stroke={WET.foam} strokeOpacity={0.8} strokeWidth={0.9 * u} strokeLinecap="round" />
          </G>
          <Path d={hollow} fill="none" stroke={DRY.shore} strokeWidth={0.6 * u} />
          <G transform={`translate(${width * 0.83} ${h * 0.34}) rotate(-14) scale(${buoy / 20})`}><Buoy /></G>
        </Svg>
        <View style={[styles.water, { top: height - foot }]}><Deep width={width} height={foot} wave={small ? 11 : 20} /></View>
        <View style={[styles.words, { height: foot - (small ? 5 : 8) }]}>
          <Words set face={font.barlow.bold} size={name.size} colour={WET.cream} leading={1.04} lines={2} track={0.5} caps align="center">{name.text}</Words>
          {about ? <Words set face={font.mono.medium} size={largerLine(about, 12.5, t, width - 24)} colour={WET.sand} leading={1.4}>{about}</Words> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slab: { borderRadius: 4, overflow: 'hidden', backgroundColor: DRY.land },
  water: { position: 'absolute', left: 0 },
  words: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
