import { memo, useId, useMemo } from 'react';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { C, mix } from '../palette';
import { runOf } from '../seed';

/** A length of oak, its grain running the long way, with a rounded front edge that catches the lamp. */
export const Wood = memo(function Wood({ width: w, height: h, seed, dark = 0, edge = true, knot = false, upright = false }: {
  width: number;
  height: number;
  seed: number;
  /** 0 in the light, 1 in the shadow. */
  dark?: number;
  /** A front edge: light along the top, dark beneath. */
  edge?: boolean;
  knot?: boolean;
  upright?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [long, deep] = upright ? [h, w] : [w, h];
  const grain = useMemo(() => {
    const run = runOf(seed);
    const many = Math.max(3, Math.min(16, Math.round(deep / 4.5)));
    const p = (x: number, y: number) => (upright ? `${y.toFixed(1)} ${x.toFixed(1)}` : `${x.toFixed(1)} ${y.toFixed(1)}`);
    const [kx, ky] = [long * (0.25 + run() * 0.5), deep * (0.35 + run() * 0.3)];
    return Array.from({ length: many }, (_, at) => {
      const y = ((at + 0.3 + run() * 0.5) / many) * deep;
      const from = run() < 0.35 ? run() * long * 0.4 : 0;
      const to = run() < 0.35 ? long * (0.6 + run() * 0.4) : long;
      // Lines part round a knot, as water does round a post.
      const near = knot ? Math.max(0, 1 - Math.abs(y - ky) / (deep * 0.5)) * deep * 0.2 * Math.sign(y - ky || 1) : 0;
      const wave = () => (run() - 0.5) * Math.min(5, deep * 0.12);
      return {
        d: `M${p(from, y)}C${p(from + (kx - from) * 0.5, y + wave())} ${p(kx - deep * 0.7, y + near)} ${p(kx, y + near)}C${p(kx + deep * 0.7, y + near)} ${p(kx + (to - kx) * 0.5, y + wave())} ${p(to, y + wave())}`,
        width: 0.5 + run() * 1.3, opacity: 0.1 + run() * 0.24, light: run() < 0.25,
      };
    }).concat(knot ? [{ d: `M${p(kx - deep * 0.1, ky)}q${upright ? `${deep * 0.05} ${deep * 0.1}` : `${deep * 0.1} ${-deep * 0.05}`} ${p(deep * 0.2, 0)}`, width: deep * 0.05, opacity: 0.5, light: false }] : []);
  }, [seed, long, deep, knot, upright]);
  const base = mix(C.oak, C.oakDeep, dark);
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2={upright ? '1' : '0'} y2={upright ? '0' : '1'}>
          <Stop offset="0" stopColor="#FFE3B0" stopOpacity={edge ? 0.5 : 0.06} />
          <Stop offset={edge ? 0.16 : 0.3} stopColor="#FFE3B0" stopOpacity={edge ? 0.12 : 0} />
          <Stop offset="0.6" stopColor="#1A0C04" stopOpacity={0.04} />
          <Stop offset="1" stopColor="#1A0C04" stopOpacity={edge ? 0.6 : 0.16} />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill={base} />
      {grain.map(({ d, width, opacity, light }, at) => (
        <Path key={at} d={d} stroke={light ? C.oakLight : C.oakDeep} strokeWidth={width} strokeOpacity={opacity} fill="none" strokeLinecap="round" />
      ))}
      <Rect width={w} height={h} fill={`url(#${id})`} />
    </Svg>
  );
});
