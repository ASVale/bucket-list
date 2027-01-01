import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { MEDAL } from './crest';

// A plain shield, 40 × 46. Deliberately nobody's badge.
export const SHIELD = 'M2.5 3 H37.5 V24 C37.5 34 28.5 40.5 20 44 C11.5 40.5 2.5 34 2.5 24 Z';
export const LEFT = 'M20 3 H2.5 V24 C2.5 34 11.5 40.5 20 44 Z';
export const RIGHT = 'M20 3 H37.5 V24 C37.5 34 28.5 40.5 20 44 Z';

/**
 * What the printer puts over a photograph: a wash of the club's colour rising
 * from the foot, its two colours in a stripe with a small plain shield, a
 * keyline, and the sheen of the coating.
 */
export function Overprint({ id, a, b, tint: wash, shiny, x, y, width: w, height: h, badge, round = false }: {
  id: string;
  a: string;
  b: string;
  tint: string;
  shiny: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  badge: number;
  /** A medal and not a shield: the album is not of football. */
  round?: boolean;
}) {
  const stripe = Math.max(2, h * 0.035);
  const scale = badge / 46;
  return (
    <Svg width={w} height={h} style={{ position: 'absolute', left: x, top: y }}>
      <Defs>
        <LinearGradient id={`w${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.5" stopColor={wash} stopOpacity="0" />
          <Stop offset="1" stopColor={wash} stopOpacity="0.62" />
        </LinearGradient>
        <LinearGradient id={`c${id}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity={shiny ? 0.42 : 0.26} />
          <Stop offset="0.38" stopColor="#fff" stopOpacity="0.02" />
          <Stop offset="0.6" stopColor={shiny ? '#B8F5E0' : '#fff'} stopOpacity={shiny ? 0.22 : 0.05} />
          <Stop offset="0.8" stopColor={shiny ? '#FFD9F0' : '#fff'} stopOpacity={shiny ? 0.24 : 0} />
          <Stop offset="1" stopColor="#1B1B1B" stopOpacity="0.1" />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#w${id})`} />
      <Rect y={h - stripe * 2} width={w} height={stripe} fill={a} />
      <Rect y={h - stripe} width={w} height={stripe} fill={b} />
      <Path d={`M0 ${h * 0.62}L${w * 0.72} 0H${w * 0.9}L0 ${h * 0.78}Z`} fill="#fff" opacity={shiny ? 0.2 : 0.1} />
      <Rect width={w} height={h} fill={`url(#c${id})`} />
      <Rect x={0.5} y={0.5} width={w - 1} height={h - 1} fill="none" stroke="#1B1B1B" strokeOpacity={0.35} strokeWidth={1} />
      <G transform={`translate(${w * 0.035} ${h - badge - stripe}) scale(${scale})`}>
        <Path d={round ? MEDAL : SHIELD} fill="#fff" stroke="#fff" strokeWidth={6} strokeLinejoin="round" />
        <Path d={round ? MEDAL : LEFT} fill={a} />
        {round ? null : <Path d={RIGHT} fill={b} />}
        <Path d={round ? MEDAL : SHIELD} fill="none" stroke="#1B1B1B" strokeOpacity={0.8} strokeWidth={2.4} />
      </G>
    </Svg>
  );
}
