import { Group, Path, Skia, Text as Letters } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { colour } from './palette';
import type { Site } from './parks';
import type { FaceOf } from './Printed';

const wobble = (seed: number, i: number) => {
  const n = Math.sin(seed * 0.017 + i * 78.233) * 43758.5453;
  return n - Math.floor(n) - 0.5;
};

/** A ring as a hand draws one: it starts a little high, wanders, and runs on past where it began. */
function loop(rx: number, ry: number, seed: number, loose: number): string {
  const steps = 30;
  const turn = Math.PI * 2 * 1.12;
  const at = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const a = -2.1 + turn * t;
    const out = 1 + 0.075 * loose * Math.sin(a * 2 + seed) + 0.03 * wobble(seed, i) + (t - 0.5) * 0.13 * loose;
    return [Math.cos(a) * rx * out, Math.sin(a) * ry * out];
  });
  let d = `M${at[0][0]} ${at[0][1]}`;
  for (let i = 1; i < steps; i++) d += `Q${at[i][0]} ${at[i][1]} ${(at[i][0] + at[i + 1][0]) / 2} ${(at[i][1] + at[i + 1][1]) / 2}`;
  return d;
}

/** Ringed in red pencil, with a word beside it. In screen points, about the middle of the site. */
export const PencilRing = memo(function PencilRing(props: {
  site: Site;
  word: string;
  /** 0 to 1 as it is drawn. */
  draw: SharedValue<number>;
  k: SharedValue<number>;
  /** The zoom it is drawn for: the ring is drawn again at each step of it. */
  zoom: number;
  half: { x: number; y: number };
  /** How much larger than true its park is drawn on the whole sheet. */
  more: number;
  /** Which corner of the ring the word goes at. */
  corner: { side: 1 | -1; rise: 1 | -1 };
  swell: SharedValue<number>;
  s: number;
  origin: { x: number; y: number };
  face: FaceOf;
}) {
  const { site, word, draw, k, zoom, half, more, corner, swell, s, origin, face } = props;
  const grow = site.plain ? 1 : zoom * Math.max(1, more / zoom ** 0.8);
  const [rx, ry] = [Math.max(13, half.x * grow) + 7, Math.max(12, half.y * grow) + 7];
  const paths = useMemo(() => {
    const { side, rise } = corner;
    const [ax, ay] = [side * rx * 0.76, rise * ry * 0.8];
    const [wx, wy] = [ax + side * 17, ay + rise * 11];
    const tip = `M${wx} ${wy}Q${ax + side * 9} ${wy - rise} ${ax} ${ay}M${ax + side * 7.5} ${ay + rise * 0.5}L${ax} ${ay}L${ax + side * 1.6} ${ay + rise * 7.5}`;
    const make = (d: string) => Skia.Path.MakeFromSVGString(d)!;
    return { first: make(loop(rx, ry, site.seed % 100, 1)), again: make(loop(rx * 1.015, ry * 0.99, (site.seed % 100) + 3, 1.25)), arrow: make(tip), side, wx, wy };
  }, [corner, rx, ry, site]);
  const place = useDerivedValue(() => {
    const now = k.get();
    // Between one step and the next the ring keeps up with the hills.
    const catchUp = site.plain ? 1 : (now * swell.get()) / Math.max(grow, 0.01);
    return [{ translateX: (origin.x + site.spot.x * s) * now }, { translateY: (origin.y + site.spot.y * s) * now }, { scale: Math.min(1.35, Math.max(0.75, catchUp)) }];
  });
  const over = useDerivedValue(() => Math.min(1, draw.get() * 1.25));
  const second = useDerivedValue(() => Math.max(0, draw.get() * 1.25 - 0.25));
  const said = useDerivedValue(() => (draw.get() > 0.86 ? 0.92 : 0));
  // Drawn for the whole sheet: with its park filling the room there is nothing left to point out.
  const seen = useDerivedValue(() => (site.plain ? 1 : Math.min(1, Math.max(0, (3.4 - k.get()) / 1.1))));
  const font = face('pencil', 21);
  const at = paths.side > 0 ? paths.wx + 3 : paths.wx - 3 - (font?.measureText(word).width ?? 0);
  return (
    <Group transform={place} opacity={seen}>
      <Path path={paths.first} style="stroke" strokeWidth={1.9} strokeCap="round" color={colour.pencil} opacity={0.82} end={over} />
      <Path path={paths.again} style="stroke" strokeWidth={0.9} strokeCap="round" color={colour.pencil} opacity={0.5} end={second} />
      <Group opacity={said}>
        <Path path={paths.arrow} style="stroke" strokeWidth={1.4} strokeCap="round" strokeJoin="round" color={colour.pencil} />
        {font ? (
          <>
            <Letters font={font} text={word} x={at} y={paths.wy + 4} color={colour.paper} style="stroke" strokeWidth={2.4} strokeJoin="round" opacity={0.7} />
            <Letters font={font} text={word} x={at} y={paths.wy + 4} color={colour.pencil} />
          </>
        ) : null}
      </Group>
    </Group>
  );
});
