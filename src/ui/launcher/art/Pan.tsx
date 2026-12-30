import { useMemo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { foodOf, vesselOf, type Bit } from '@/forms/the-hob/look';
import { seededFrom } from '@/forms/the-hob/seed';

import { useArtId } from './Words';

const METAL: Record<string, readonly [lit: string, itself: string, shade: string]> = {
  steel: ['#EEF1F3', '#B4BBC1', '#6D757C'],
  volcano: ['#F08A4B', '#CF4F1F', '#7E2A0C'],
  teal: ['#4FA79A', '#1F6E67', '#0C3B38'],
  copper: ['#EDB487', '#B9683A', '#6A3314'],
  skillet: ['#5B5F63', '#2C2F33', '#111315'],
  enamel: ['#FFFFFF', '#EFEBDD', '#27518F'],
};

const round = (value: number) => Math.round(value * 10) / 10;

/** Twenty-two tongues of gas about a middle. */
export function flames(at: number, inner: number, outer: number, count = 22): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const reach = outer - (i % 3) * 1.1;
    const wide = 0.1;
    const p = (angle: number, radius: number) => `${round(at + Math.cos(angle) * radius)} ${round(at + Math.sin(angle) * radius)}`;
    d += `M${p(a - wide, inner)}Q${p(a - wide * 0.9, (inner + reach) / 2 + 1)} ${p(a + 0.02, reach)}Q${p(a + wide * 0.9, (inner + reach) / 2 + 1)} ${p(a + wide, inner)}Z`;
  }
  return d;
}

/** One lit ring, seen from above: drawn on its own so that it can flare. */
export function FlameRing({ size }: { size: number }) {
  const id = useArtId('gas');
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={id} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
          <Stop offset="0.6" stopColor="#1C6FE0" stopOpacity={0.9} />
          <Stop offset="0.82" stopColor="#59B6FF" />
          <Stop offset="1" stopColor="#D8F3FF" stopOpacity={0.75} />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={50} r={46} fill="#2F7BE8" opacity={0.2} />
      <Path d={flames(50, 33, 48.5)} fill={`url(#${id})`} />
    </Svg>
  );
}

function Morsel({ bit, x, y, turn }: { bit: Bit; x: number; y: number; turn: number }) {
  const s = Math.max(1.1, bit.s * 31);
  const place = `translate(${round(x)} ${round(y)}) rotate(${Math.round(turn)})`;
  switch (bit.k) {
    case 'egg':
      return (
        <G transform={place}>
          <Path d={`M${-s} 0Q${-s} ${-s * 0.9} ${-s * 0.1} ${-s * 0.86}Q${s * 1.05} ${-s * 0.8} ${s * 0.95} ${s * 0.12}Q${s * 0.8} ${s} 0 ${s * 0.86}Q${-s * 0.95} ${s * 0.9} ${-s} 0Z`} fill={bit.c} />
          <Circle r={s * 0.42} fill="#F2A41F" />
          <Circle cx={-s * 0.13} cy={-s * 0.14} r={s * 0.12} fill="#FFE9A8" />
        </G>
      );
    case 'leaf':
      return <Path transform={place} d={`M${-s} 0Q0 ${-s * 0.8} ${s} 0Q0 ${s * 0.8} ${-s} 0Z`} fill={bit.c} />;
    case 'ring':
      return <Circle transform={place} r={s * 0.7} fill="none" stroke={bit.c} strokeWidth={s * 0.42} />;
    case 'swirl':
    case 'drizzle':
    case 'ridge':
      return <Path transform={place} d={`M${-s * 0.8} 0Q${-s * 0.2} ${-s * 0.7} ${s * 0.4} ${-s * 0.1}T${s * 0.8} ${s * 0.5}`} fill="none" stroke={bit.c} strokeWidth={1.7} strokeLinecap="round" />;
    case 'stick':
      return <Path transform={place} d={`M${-s * 0.7} 0H${s * 0.7}`} stroke={bit.c} strokeWidth={2} strokeLinecap="round" />;
    case 'half':
      return <Path transform={place} d={`M${-s * 0.8} 0A${s * 0.8} ${s * 0.8} 0 0 1 ${s * 0.8} 0Q0 ${s * 0.3} ${-s * 0.8} 0Z`} fill={bit.c} />;
    case 'toast':
    case 'slice':
    case 'fillet':
    case 'wedge':
    case 'shell':
      return (
        <G transform={place}>
          <Ellipse rx={s * 0.72} ry={s * 0.44} cx={0.7} cy={1.1} fill="#1E0C04" opacity={0.3} />
          <Ellipse rx={s * 0.72} ry={s * 0.44} fill={bit.c} />
          <Path d={`M${-s * 0.4} ${-s * 0.12}Q0 ${-s * 0.32} ${s * 0.4} ${-s * 0.1}`} stroke="#FFF3D0" strokeOpacity={0.5} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        </G>
      );
    default:
      return <Path transform={place} d={`M${-s * 0.6} ${-s * 0.2}L${-s * 0.1} ${-s * 0.62}L${s * 0.58} ${-s * 0.24}L${s * 0.42} ${s * 0.5}L${-s * 0.38} ${s * 0.52}Z`} fill={bit.c} strokeLinejoin="round" stroke={bit.c} strokeWidth={0.8} />;
  }
}

/** Something cooking, from above: the pan its kind of dish is made in, and the dish. */
export function PanArt({ size, title, turn = 218 }: { size: number; title: string; turn?: number }) {
  const id = useArtId('pan');
  const { food, metal, bits } = useMemo(() => {
    const dish = foodOf(title);
    const random = seededFrom(`mini ${title}`);
    const placed: { bit: Bit; x: number; y: number; turn: number }[] = [];
    for (const bit of dish.bits) {
      // Fewer than the hob itself has: this is a third of the size.
      const count = Math.min(bit.n, bit.s > 0.12 ? 7 : 11);
      const start = random() * 6.28;
      for (let i = 0; i < count; i++) {
        const out = bit.n === 1 ? 0 : (23 - Math.min(9, bit.s * 20)) * Math.sqrt((i + 0.5) / count);
        const angle = start + i * 2.39996 + (random() - 0.5) * 0.5;
        placed.push({ bit, x: 50 + Math.cos(angle) * out, y: 50 + Math.sin(angle) * out, turn: random() * 360 });
      }
    }
    return { food: dish, metal: METAL[vesselOf(title)] ?? METAL.skillet, bits: placed };
  }, [title]);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible' }}>
      <Defs>
        <RadialGradient id={`${id}f`} cx="42" cy="40" r="34" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={food.base[0]} />
          <Stop offset="0.6" stopColor={food.base[1]} />
          <Stop offset="1" stopColor={food.base[2]} />
        </RadialGradient>
        <RadialGradient id={`${id}m`} cx="34" cy="30" r="62" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={metal[0]} />
          <Stop offset="0.52" stopColor={metal[1]} />
          <Stop offset="1" stopColor={metal[2]} />
        </RadialGradient>
      </Defs>
      <Circle cx={54} cy={57} r={38} fill="#000000" opacity={0.34} />
      <G transform={`rotate(${turn} 50 50)`}>
        <Path d="M84 45.5L118 46.5Q123 47 123 50.5T118 54.5L84 55.5Z" fill="#17191C" />
        <Path d="M88 47.4L117 48.3" stroke="#8A9096" strokeWidth={1.3} strokeLinecap="round" />
        <Circle cx={117.5} cy={50.5} r={1.7} fill="#4B5157" />
        <Path d="M82 43.5L91 45.6V55.4L82 57.5Z" fill={metal[2]} />
      </G>
      <Circle cx={50} cy={50} r={37.5} fill={`url(#${id}m)`} />
      <Circle cx={50} cy={50} r={33.2} fill={metal[2]} />
      <Circle cx={50.5} cy={51} r={31.6} fill={`url(#${id}f)`} />
      {bits.map((one, i) => <Morsel key={i} {...one} />)}
      <Path d="M20.8 58A31.5 31.5 0 0 1 42 20.5" fill="none" stroke="#120802" strokeOpacity={0.34} strokeWidth={3.4} />
      <Path d="M17 42A34.5 34.5 0 0 1 44 15.8" fill="none" stroke="#FFFFFF" strokeOpacity={0.62} strokeWidth={1.7} strokeLinecap="round" />
      {food.wet ? <Path d="M32 37Q38 28 49 26.5" fill="none" stroke="#FFFFFF" strokeOpacity={0.4} strokeWidth={2.2} strokeLinecap="round" /> : null}
    </Svg>
  );
}

/** The iron a pan stands on: four arms and the ring under them. */
export const TRIVET = 'M50 4V22M50 78V96M4 50H22M78 50H96M18 18L30 30M82 18L70 30M18 82L30 70M82 82L70 70';

/** A strip of tape torn off by hand: a ragged end each side. */
export function tapePath(w: number, h: number, seed = 1): string {
  const teeth = Math.max(3, Math.round(h / 4));
  const step = h / teeth;
  let right = '';
  let left = '';
  for (let i = 0; i < teeth; i++) {
    const bite = 1.2 + ((i * 7 + seed * 5) % 5) * 0.5;
    right += `L${round(w - (i % 2 ? 0 : bite))} ${round((i + 0.5) * step)}`;
    left += `L${round(i % 2 ? bite : 0)} ${round(h - (i + 0.5) * step)}`;
  }
  return `M1 0L${w - 1} 0.5${right}L${w - 0.6} ${h}L0.6 ${h - 0.4}${left}Z`;
}
