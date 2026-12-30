/**
 * What the drawings share, so that they look like one hand: the eye, the line,
 * the second plate that sat a hair off, and the speckle of a hand-pulled print.
 * All drawings are made on a 100 × 100 block.
 */
import type { ComponentType, ReactNode } from 'react';
import { Circle, G, Path } from 'react-native-svg';

import type { Inks } from './inks';

export interface ArtProps {
  /** The inks. Never use a colour that is not in here. */
  c: Inks;
  /** False below about 64 pt: leave out whiskers, glints and small print. */
  fine: boolean;
  /** True for an uninked block: leave out scenery (a glow, a sky) that would swallow the shape. */
  bare?: boolean;
}

export type Art = ComponentType<ArtProps>;

interface EyeProps {
  x: number;
  y: number;
  r?: number;
  c: Inks;
  fine: boolean;
  /** A disc behind the eye, for dark faces and for birds. */
  on?: string;
}

/** The set's eye: a round ink dot with one glint, top right. */
export function Eye({ x, y, r = 2.6, c, fine, on }: EyeProps) {
  return (
    <>
      {on ? <Circle cx={x} cy={y} r={r * 1.75} fill={on} /> : null}
      <Circle cx={x} cy={y} r={r} fill={c.ink} />
      {fine ? <Circle cx={x + r * 0.36} cy={y - r * 0.38} r={r * 0.34} fill={c.cut} /> : null}
    </>
  );
}

interface ShutProps {
  x: number;
  y: number;
  w?: number;
  c: Inks;
  /** Curving down like a sleeper's, instead of up like a smile. */
  down?: boolean;
  s?: string;
}

/** The same eye, shut: content by default, hoping or dozing with `down`. */
export function Shut({ x, y, w = 3.4, c, down, s }: ShutProps) {
  const bow = down ? w * 0.9 : -w * 0.9;
  return (
    <Path
      d={`M${x - w} ${y}q${w} ${bow} ${w * 2} 0`}
      fill="none"
      stroke={s ?? c.ink}
      strokeWidth={2.2}
      strokeLinecap="round"
    />
  );
}

interface StrokeProps {
  d: string;
  /** Colour. */
  s: string;
  w?: number;
}

/** The set's line: round-ended, never thinner than a lino tool would cut. */
export function Stroke({ d, s, w = 1.6 }: StrokeProps) {
  return <Path d={d} fill="none" stroke={s} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
}

/**
 * The second plate, which went down a hair to the right and a hair high, as it
 * does. Put stripes, checks, labels and cheeks in here; never anything that
 * has to join up.
 */
export function Plate({ children }: { children: ReactNode }) {
  return <G transform="translate(0.8 -0.6)">{children}</G>;
}
