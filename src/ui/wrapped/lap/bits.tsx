/**
 * Drawing materials more than one card uses: brass, card, wool, and the soft
 * shadow that stands in for a blur.
 *
 * Nothing here uses an SVG filter. A filter is worked out again every time
 * the picture it is in is drawn, which is exactly the cost a card must not
 * have when it is turned to; layered flat shapes are drawn once.
 *
 * Fills with an id (`url(#lapGold)`) must be declared, with the component
 * here, inside every `Art` that uses them: on a phone an id is only known
 * within its own drawing. In a browser ids are shared by the whole page, so
 * an id must always name the same thing: keep these names for these fills.
 */
import { Circle, Ellipse, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { brass, stuff } from './tokens';

/** `url(#lapGold)`: gold leaf, swept from top left. */
export function Gold() {
  return (
    <LinearGradient id="lapGold" x1="0" y1="0" x2="1" y2="0.9">
      {brass.leaf.map((color, at) => (
        <Stop key={at} offset={[0, 0.2, 0.42, 0.6, 0.8, 1][at]} stopColor={color} />
      ))}
    </LinearGradient>
  );
}

/** `url(#lapStud)`: a domed brass stud or nail head. */
export function Stud() {
  return (
    <RadialGradient id="lapStud" cx="35%" cy="30%" r="80%">
      <Stop offset="0" stopColor={brass.glint} />
      <Stop offset="0.45" stopColor="#E2BC5E" />
      <Stop offset="1" stopColor={brass.shade} />
    </RadialGradient>
  );
}

/** `url(#lapTube)`: a brass rail seen from the side. */
export function Tube() {
  return (
    <LinearGradient id="lapTube" x1="0" y1="0" x2="0" y2="1">
      <Stop offset="0" stopColor="#8A6418" />
      <Stop offset="0.28" stopColor="#FFF1BC" />
      <Stop offset="0.55" stopColor="#D9AE4E" />
      <Stop offset="1" stopColor="#6E4D10" />
    </LinearGradient>
  );
}

/** `url(#lapCard)`: the edge of a beer mat, lit from above. */
export function CardEdge() {
  return (
    <LinearGradient id="lapCard" x1="0" y1="0" x2="0" y2="1">
      <Stop offset="0" stopColor="#F3E6C4" />
      <Stop offset="0.5" stopColor="#E4D3AA" />
      <Stop offset="1" stopColor={stuff.cardEdge} />
    </LinearGradient>
  );
}

/** `url(#lapKnit)`: the stitches of anything knitted, to lay over its colours. */
export function Knit() {
  return (
    <Pattern id="lapKnit" width={7} height={6} patternUnits="userSpaceOnUse">
      <Path d="M0 .5L3.5 5.2L7 .5" fill="none" stroke="#000" strokeOpacity={0.2} strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M0 -.9L3.5 3.8L7 -.9" fill="none" stroke="#fff" strokeOpacity={0.17} strokeWidth={1} strokeLinecap="round" />
    </Pattern>
  );
}

/** `url(#lapWeave)`: a fine cloth weave, for book cloth, felt and an ink pad. */
export function Weave() {
  return (
    <Pattern id="lapWeave" width={3.2} height={3.2} patternUnits="userSpaceOnUse">
      <Path d="M0 .5h3.2" stroke="#000" strokeOpacity={0.22} strokeWidth={0.8} />
      <Path d="M.5 0v3.2" stroke="#fff" strokeOpacity={0.07} strokeWidth={0.7} />
    </Pattern>
  );
}

/**
 * The shadow a flat thing throws on the wall behind it, light from the top
 * left: three layers, each a little larger and fainter, in place of a blur.
 * `x`, `y`, `w` and `h` are the thing's own box.
 */
export function Shade({ x, y, w, h, rx = 0, far = 8, color = '#000000', strength = 0.42 }: { x: number; y: number; w: number; h: number; rx?: number; far?: number; color?: string; strength?: number }) {
  return (
    <>
      {[0.5, 0.8, 1.1].map((k, at) => (
        <Rect key={at} x={x + far * 0.8 * k - at * 1.2} y={y + far * k - at * 1.2} width={w + at * 2.4} height={h + at * 2.4} rx={rx + at * 1.5} fill={color} opacity={strength / 2.6} />
      ))}
    </>
  );
}

/** The same for something standing on a surface: a soft pool under it. */
export function Pool({ cx, cy, rx, ry, color = '#000000', strength = 0.45 }: { cx: number; cy: number; rx: number; ry: number; color?: string; strength?: number }) {
  return (
    <>
      {[1.18, 1, 0.8].map((k, at) => (
        <Ellipse key={at} cx={cx} cy={cy} rx={rx * k} ry={ry * k} fill={color} opacity={strength / 2.4} />
      ))}
    </>
  );
}

/** A brass nail head with its glint, for hanging things from. Needs `Stud` declared. */
export function Nail({ cx, cy, r = 4 }: { cx: number; cy: number; r?: number }) {
  return (
    <>
      <Circle cx={cx + r * 0.25} cy={cy + r * 0.4} r={r} fill="#000" opacity={0.35} />
      <Circle cx={cx} cy={cy} r={r} fill="url(#lapStud)" />
    </>
  );
}

/** A luggage label, pointing left, with its eyelet. `x` and `y` are its top left; the hole shows `through`. */
export function LuggageLabel({ x, y, w, h, through }: { x: number; y: number; w: number; h: number; through: string }) {
  const nose = Math.min(12, h * 0.26);
  const shape = (dx: number, dy: number) => `M${x + dx} ${y + nose + dy}l${nose} -${nose}h${w - nose}v${h}h-${w - nose}l-${nose} -${nose}z`;
  return (
    <>
      <Path d={shape(3, 5)} fill="#0B1512" opacity={0.2} />
      <Path d={shape(1.5, 2.5)} fill="#0B1512" opacity={0.2} />
      <Path d={shape(0, 0)} fill={stuff.manila} />
      <Path d={`M${x + nose} ${y + 0.6}h${w - nose - 0.6}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={1} />
      <Circle cx={x + nose + 3} cy={y + h / 2} r={Math.min(6.5, h * 0.13)} fill="#B4433A" />
      <Circle cx={x + nose + 3} cy={y + h / 2} r={Math.min(2.8, h * 0.056)} fill={through} />
    </>
  );
}
