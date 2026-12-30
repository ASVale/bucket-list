import { memo } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path, Pattern, Rect } from 'react-native-svg';

import { lightness, mix } from './palette';
import type { Look } from './pattern';
import { seededFrom } from './seed';

/**
 * The picture on the front of a programme that has no photograph: a stand, a
 * pair of pylons and a full house on a wet Tuesday, in two inks. Nowhere in
 * particular; each is put together a little differently.
 */
export const CoverArt = memo(function CoverArt({ look, w, h }: { look: Look; w: number; h: number }) {
  const random = seededFrom(`cover-${look.seed}`);
  // White clubs are printed in their other colour, or there would be nothing to see.
  const [main, second] = lightness(look.a) > 0.5 ? [look.b, look.a] : [look.a, look.b];
  const [dark, pale] = [mix(main, '#15100C', 0.45), mix(second, '#F3EDDC', 0.35)];
  const roof = Math.floor(random() * 3);
  const [left, right] = [w * (0.1 + random() * 0.06), w * (0.86 + random() * 0.05)];
  const [sky, eaves, pitch] = [h * 0.02, h * 0.42, h * 0.76];
  const peak = roof === 1 ? w * 0.5 : w * (0.35 + random() * 0.3);
  const top = [
    `M${w * 0.14} ${eaves}L${w * 0.2} ${eaves - h * 0.15}H${w * 0.8}L${w * 0.86} ${eaves}Z`,
    `M${w * 0.12} ${eaves}L${w * 0.17} ${eaves - h * 0.1}H${peak - w * 0.13}L${peak} ${eaves - h * 0.26}L${peak + w * 0.13} ${eaves - h * 0.1}H${w * 0.83}L${w * 0.88} ${eaves}Z`,
    `M${w * 0.12} ${eaves}V${eaves - h * 0.08}Q${w * 0.5} ${eaves - h * 0.27} ${w * 0.88} ${eaves - h * 0.08}V${eaves}Z`,
  ][roof];
  const heads = Array.from({ length: Math.round(w / 5.2) * 5 }, (_, at) => {
    const across = Math.round(w / 5.2);
    const row = Math.floor(at / across);
    return { x: ((at % across) + (row % 2 ? 0.5 : 0) + 0.3) * 5.2 + (random() - 0.5) * 1.4, y: eaves + 9 + row * ((pitch - eaves - 12) / 5) + (random() - 0.5) * 1.6, ink: random() };
  });
  const lamp = (x: number, side: 1 | -1) => (
    <G key={x}>
      <Path d={`M${x} ${h * 0.12}L${x + side * w * 0.42} ${pitch}H${x - side * w * 0.12}Z`} fill={pale} opacity={0.34} />
      <Path d={`M${x - 5} ${pitch}L${x - 1.6} ${h * 0.13}M${x + 5} ${pitch}L${x + 1.6} ${h * 0.13}`} stroke={dark} strokeWidth={1.5} />
      <Path
        d={Array.from({ length: 7 }, (_, at) => {
          const y = h * 0.2 + (at * (pitch - h * 0.2)) / 7;
          const wide = 1.8 + at * 0.45;
          return `M${x - wide} ${y}L${x + wide + 0.4} ${y + (pitch - h * 0.2) / 7}`;
        }).join('')}
        stroke={dark}
        strokeWidth={0.8}
      />
      <Rect x={x - 11} y={h * 0.05} width={22} height={h * 0.085} fill={dark} />
      {Array.from({ length: 8 }, (_, at) => <Circle key={at} cx={x - 8 + (at % 4) * 5.3} cy={h * 0.071 + Math.floor(at / 4) * h * 0.04} r={1.8} fill="#FFF8DE" />)}
    </G>
  );
  return (
    <Svg width={w} height={h}>
      <Defs>
        <Pattern id={`dots-${look.seed}`} width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <Circle cx={2} cy={2} r={0.95} fill={dark} />
        </Pattern>
        <ClipPath id={`frame-${look.seed}`}><Rect width={w} height={h} /></ClipPath>
      </Defs>
      <G clipPath={`url(#frame-${look.seed})`}>
        <Rect width={w} height={h} fill={mix(main, '#F3EDDC', 0.62)} />
        <Rect y={sky} width={w} height={eaves} fill={`url(#dots-${look.seed})`} opacity={0.3} />
        {lamp(left, 1)}
        {lamp(right, -1)}
        <Rect x={w * 0.12} y={eaves - 2} width={w * 0.76} height={pitch - eaves + 4} fill={mix(main, '#15100C', 0.6)} />
        <Rect y={pitch - h * 0.17} width={w} height={h * 0.17} fill={mix(main, '#15100C', 0.52)} />
        {heads.filter(({ x, y }) => y > pitch - h * 0.16 || (x > w * 0.13 && x < w * 0.87)).map(({ x, y, ink }, at) => (
          <Circle key={at} cx={x} cy={y} r={1.75} fill={ink < 0.4 ? pale : ink < 0.72 ? main : '#EBD3B4'} />
        ))}
        <Path d={top} fill={dark} />
        <Path d={top} fill="none" stroke={pale} strokeWidth={1.1} opacity={0.75} />
        {[0.24, 0.41, 0.59, 0.76].map((at) => <Path key={at} d={`M${w * at} ${eaves}V${pitch - h * 0.06}`} stroke={dark} strokeWidth={1.8} />)}
        <Path d={`M${w * 0.5} ${eaves - h * (roof === 1 ? 0.24 : 0.16)}v${-h * 0.13}l11 3.4l-11 3.4`} stroke={dark} strokeWidth={1.1} fill={pale} />
        <Rect y={pitch} width={w} height={h - pitch} fill={mix('#3F7A46', main, 0.12)} />
        {[0, 2, 4, 6].map((at) => <Path key={at} d={`M${(w * at) / 8 + w * 0.04} ${pitch}h${w * 0.09}l${(at - 3.4) * 9} ${h - pitch}h${-w * 0.14}Z`} fill="#F3EDDC" opacity={0.17} />)}
        <Path d={`M0 ${pitch + 3}H${w}M${w * 0.5 - 27} ${h}V${pitch + (h - pitch) * 0.34}H${w * 0.5 + 27}V${h}`} stroke="#F8F2E2" strokeWidth={1.6} fill="none" />
        <Rect y={eaves} width={w} height={h} fill={`url(#dots-${look.seed})`} opacity={0.1} />
      </G>
      <Rect x={0.6} y={0.6} width={w - 1.2} height={h - 1.2} fill="none" stroke={dark} strokeWidth={1.2} />
    </Svg>
  );
});
