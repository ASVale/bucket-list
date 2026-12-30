import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { Shade } from './Shade';
import { useArtId } from './Words';

export const GOLD = '#D9BF7A';
export const LAMP = '#F6F1E2';

const r = (value: number) => Math.round(value * 10) / 10;

/** A length of 35 mm film: cut by hand at both ends, its holes punched right through. */
export function filmPath(w: number, h: number, edge: number): string {
  let d = `M2.5 0.6L${w - 0.8} 0L${w - 2.6} ${h - 0.6}L0 ${h}Z`;
  const holeH = edge * 0.52;
  const holeW = holeH * 1.32;
  const step = holeW * 1.72;
  const count = Math.floor((w - step * 0.7) / step);
  const from = (w - (count - 1) * step) / 2;
  const c = holeH * 0.24;
  for (let i = 0; i < count; i++) {
    for (const y of [edge * 0.26, h - edge * 0.26 - holeH]) {
      const x = from + i * step - holeW / 2;
      d += `M${r(x + c)} ${r(y)}h${r(holeW - c * 2)}q${r(c)} 0 ${r(c)} ${r(c)}v${r(holeH - c * 2)}q0 ${r(c)} ${r(-c)} ${r(c)}h${r(-(holeW - c * 2))}q${r(-c)} 0 ${r(-c)} ${r(-c)}v${r(-(holeH - c * 2))}q0 ${r(-c)} ${r(c)} ${r(-c)}z`;
    }
  }
  return d;
}

/** A title card's frame: corners stepped in, as a picture house would have it. */
export function decoFrame(x: number, y: number, w: number, h: number, step: number): string {
  const s = step / 2;
  return (
    `M${x + step} ${y}H${x + w - step}V${y + s}H${x + w - s}V${y + step}H${x + w}V${y + h - step}H${x + w - s}V${y + h - s}H${x + w - step}V${y + h}` +
    `H${x + step}V${y + h - s}H${x + s}V${y + h - step}H${x}V${y + step}H${x + s}V${y + s}H${x + step}Z`
  );
}

/** Three rays in a corner of the frame. */
export function rays(x: number, y: number, size: number, right: boolean, foot: boolean): string {
  const [sx, sy] = [right ? -1 : 1, foot ? -1 : 1];
  return [[1, 0.34], [0.8, 0.8], [0.34, 1]].map(([a, b]) => `M${r(x + sx * a * size * 0.3)} ${r(y + sy * b * size * 0.3)}l${r(sx * a * size * 0.7)} ${r(sy * b * size * 0.7)}`).join('');
}

/** A rule with a lozenge in the middle of it, `w` across. */
export function DecoRule({ width, colour = GOLD }: { width: number; colour?: string }) {
  const id = useArtId('rule');
  const m = width / 2;
  return (
    <Svg width={width} height={9}>
      <Defs>
        <LinearGradient id={id} x1="0" x2={width} y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={colour} stopOpacity={0} />
          <Stop offset="0.3" stopColor={colour} />
          <Stop offset="0.7" stopColor={colour} />
          <Stop offset="1" stopColor={colour} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={`M0 4.1H${m - 8}V4.9H0ZM${m + 8} 4.1H${width}V4.9H${m + 8}Z`} fill={`url(#${id})`} />
      <Path d={`M${m - 6} 4.5L${m} 1L${m + 6} 4.5L${m} 8Z`} fill="none" stroke={colour} strokeWidth={0.9} />
      <Path d={`M${m - 2} 4.5L${m} 3.3L${m + 2} 4.5L${m} 5.7Z`} fill={colour} />
    </Svg>
  );
}

/** The strip itself, with where its frames are: [left, width] each, between the holes. */
export function FilmStrip({ width, height, edge, frames }: { width: number; height: number; edge: number; frames: readonly (readonly [left: number, width: number])[] }) {
  const id = useArtId('film');
  const strip = filmPath(width, height, edge);
  return (
    <>
      <Shade width={width} height={height} />
      <Svg width={width + 12} height={height + 16} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.16" y2="1">
            <Stop offset="0" stopColor="#40342A" />
            <Stop offset="0.12" stopColor="#241C16" />
            <Stop offset="0.86" stopColor="#1A1410" />
            <Stop offset="1" stopColor="#33281F" />
          </LinearGradient>
        </Defs>
        <Path d={strip} fillRule="evenodd" fill="#2A1D10" opacity={0.2} transform="translate(1.2 2)" />
        <Path d={strip} fillRule="evenodd" fill={`url(#${id})`} />
        {frames.map(([left, across]) => (
          <Path key={left} d={`M${left + 2} ${edge}h${across - 4}q2 0 2 2v${height - edge * 2 - 4}q0 2 -2 2h${-(across - 4)}q-2 0 -2 -2v${-(height - edge * 2 - 4)}q0 -2 2 -2z`} fill="#0C0B09" stroke="#4A3D2E" strokeOpacity={0.55} strokeWidth={0.6} />
        ))}
        <Path d={`M3 1.1L${width - 2} 0.6`} stroke="#8C765A" strokeWidth={0.8} strokeOpacity={0.7} />
      </Svg>
    </>
  );
}
