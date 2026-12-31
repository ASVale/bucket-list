/**
 * A round number of things, ever: a milestone on the verge of a lane, with
 * the number cut in it. It comes up the road and stops beside you; the sun
 * gets to its face, and a robin comes down on the top of it. Poke the robin
 * and it hops.
 *
 * The headline is the lettering on the stone, so it is said nowhere else.
 *
 * How it copes with what a year can hold (see also the README):
 *  - 10 or 10,000: the figure is cut as large as the stone's width allows;
 *  - a headline that does not start with a count: cut as words, in up to
 *    four lines;
 *  - a long title: the words on the verge take more lines, and the ground
 *    comes up to hold them;
 *  - a short phone: a shorter stone, no narrower.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';

import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, widthOf, wobble, wrapToFit } from '../tokens';

export const MILESTONE_INK = ink.onLight;
const SKY = '#C9DFE2';
const ARRIVAL = 3500;

/** The stone, in stage points: its middle, the width of its face, and the side that shows. */
const CX = 176;
const WIDE = 254;
const SIDE = 24;

const f = (n: number) => n.toFixed(1);

/** The headline as it is cut: "Your 10th thing" is YOUR, 10 with a small TH, THING. */
function cutting(headline: string) {
  const found = /^(\D*?)\s*(\d[\d,]*)(st|nd|rd|th)?\s+(.+)$/i.exec(headline);
  return found ? { before: found[1].toUpperCase(), figure: found[2], small: (found[3] ?? '').toUpperCase(), after: found[4].toUpperCase() } : null;
}

export function Milestone({ stat, place }: CardProps<'milestone'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Verge stage={stage} clock={clock} stat={stat} />;
}

const Verge = memo(function Verge({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'milestone'> }) {
  const caption = { lead: stat.line, size: 18 };
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;
  /** Where the stone goes into the ground, and where the far fields begin. */
  const ground = captionTop - 50;
  const high = Math.min(336, ground - over - 70);
  const top = ground - high;
  const horizon = ground - Math.min(196, high * 0.6);
  const left = -stage.left;
  const right = left + stage.span;

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={SKY}
      grain={0.16}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="mileSky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#A9CDD8" />
              <Stop offset="0.35" stopColor="#D8E6DC" />
              <Stop offset="0.62" stopColor="#F9EBC8" />
            </LinearGradient>
            <RadialGradient id="mileSun" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFF8DC" />
              <Stop offset="0.2" stopColor="#FFEFB8" stopOpacity={0.85} />
              <Stop offset="1" stopColor="#FFEFB8" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id="mileField" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#B4C77A" />
              <Stop offset="1" stopColor="#7E9C4C" />
            </LinearGradient>
            <LinearGradient id="mileLane" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#D9CDB4" />
              <Stop offset="1" stopColor="#A89A82" />
            </LinearGradient>
          </Defs>
          <Rect x={left} width={stage.span} height={stage.h} fill="url(#mileSky)" />
          <Circle cx={70} cy={horizon - 30} r={170} fill="url(#mileSun)" />
          <Path d={`M210 ${over + 34}q10 -16 30 -12q12 -16 32 -5q20 -5 24 12q16 0 20 8q-54 7 -112 1zM${left} ${over + 92}q22 -11 40 -5q18 -12 34 2q14 -1 18 8q-46 6 -92 1z`} fill="#fff" opacity={0.7} />
          {/* The hills, one behind another, and paler as they go. */}
          <Path d={hills(left, right, horizon - 52, 30, 1)} fill="#A7BFC0" />
          <Path d={hills(left, right, horizon - 26, 24, 2)} fill="#8FB09E" />
          <Path d={hills(left, right, horizon, 14, 3)} fill="#93AE72" />
          <Path d={trees(left, right, horizon)} fill="#5E7F50" />
          <Path d={`M${left} ${horizon + 8}Q196 ${horizon - 10} ${right} ${horizon + 6}V${stage.h}H${left}z`} fill="url(#mileField)" />
          {/* The lane, going off over the rise. */}
          <Path d={`M322 ${horizon + 1}C312 ${horizon + 20} 372 ${horizon + 34} 366 ${horizon + 70}C360 ${horizon + 120} ${330} ${ground - 20} ${270} ${ground + 40}H${Math.max(right, 520)}V${horizon + 90}C420 ${horizon + 50} 350 ${horizon + 28} 330 ${horizon + 1}z`} fill="url(#mileLane)" />
          <Path d={`M326 ${horizon + 2}C322 ${horizon + 20} 394 ${horizon + 36} 398 ${horizon + 76}C400 ${horizon + 130} 380 ${ground} 350 ${ground + 40}`} stroke="#8DA055" strokeWidth={7} strokeOpacity={0.55} fill="none" />
          <Path d={wall(left, 300, horizon + 26)} fill="#8E9186" />
          <Path d={joints(left, 300, horizon + 26)} stroke="#4E5249" strokeOpacity={0.6} strokeWidth={1} fill="none" />
          <Path d={wall(left, 300, horizon + 26, true)} fill="#B9BBAE" />
          {/* The telegraph poles that keep the lane company. */}
          <Poles horizon={horizon} high={ground - over - 60} right={right} />
        </Room>
      }>
      <Over y={over} color="#3E4A33">A stone by the lane</Over>

      <Approach clock={clock} box={[CX - WIDE / 2 - 24, top - 8, WIDE + SIDE + 72, high + 36]} pivot={[300, horizon]}>
        <Art>
          <Stone top={top} ground={ground} />
        </Art>
        <Lettering headline={stat.headline} top={top} high={high} />
        <Sunlight clock={clock} top={top} ground={ground} />
      </Approach>

      <Robin clock={clock} x={CX + 48} y={top + 3} />

      <Near clock={clock} box={[left, ground - 130, stage.span, stage.h - ground + 130]}>
        <Foreground left={left} right={right} ground={ground} bottom={stage.h} />
      </Near>

      <Arrive clock={clock} kind="rise" at={2500} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#FBF5E0" soft="#D5DDB8" />
      </Arrive>
    </Card>
  );
});

function hills(left: number, right: number, y: number, rise: number, seed: number) {
  const step = 96;
  let d = `M${left} ${y + 90}V${y}`;
  for (let x = left, n = 0; x < right; x += step, n++) {
    const lift = (wobble(n, seed) - 0.3) * rise;
    d += `C${f(x + step * 0.35)} ${f(y - lift)} ${f(x + step * 0.65)} ${f(y - lift)} ${x + step} ${f(y - (n % 2) * 3)}`;
  }
  return `${d}V${y + 90}z`;
}

/** A line of trees and hedge along the far field. */
function trees(left: number, right: number, y: number) {
  let d = '';
  for (let x = left, n = 0; x < right; n++) {
    const r = 3 + wobble(n, 14) * (n % 7 < 2 ? 9 : 3.5);
    d += `M${f(x - r)} ${f(y + 5)}a${f(r)} ${f(r * 1.15)} 0 0 1 ${f(r * 2)} 0z`;
    x += r * 1.25;
  }
  return d;
}

const COURSE = 24;
/** A dry-stone wall running along the back of the verge: its body, or with `coping` the stones set on edge along its top. */
function wall(left: number, right: number, y: number, coping = false) {
  if (!coping) return `M${left} ${y}H${right - 16}L${right} ${y + COURSE + 10}H${left}z`;
  let d = '';
  for (let x = left, n = 0; x < right - 24; n++) {
    const w = 6 + wobble(n, 22) * 5;
    const up = 6 + wobble(n, 23) * 4;
    d += `M${f(x)} ${y + 1}l1.500 ${f(-up)}q${f(w / 2)} -2 ${f(w - 2.5)} 0.500l0.500 ${f(up - 0.5)}z`;
    x += w;
  }
  return d;
}
function joints(left: number, right: number, y: number) {
  let d = '';
  for (let row = 0; row < 4; row++) {
    const at = y + 1 + row * 8;
    d += `M${left} ${at}H${right - 18 + row * 4}`;
    for (let x = left + wobble(row, 31) * 14, n = 0; x < right - 18 + row * 4; n++) {
      d += `M${f(x)} ${at}v8`;
      x += 11 + wobble(n + row * 40, 32) * 13;
    }
  }
  return d;
}

/** Four poles going away down the lane, each smaller, and the wires that sag between them. */
function Poles({ horizon, high, right }: { horizon: number; high: number; right: number }) {
  const at = [
    [446, 60, 1.16],
    [366, 26, 0.7],
    [336, 12, 0.36],
    [327, 5, 0.2],
  ].map(([x, down, k]) => ({ x, foot: horizon + down, top: horizon + down - high * 0.78 * k, k }));
  const wires = [0, 1].map((n) =>
    at
      .slice(1)
      .map((pole, i) => {
        const before = at[i];
        const y = (p: (typeof at)[number]) => p.top + (6 + n * 15) * p.k;
        return [-1, 1].map((side) => `M${f(before.x + side * 17 * before.k)} ${f(y(before))}Q${f((before.x + pole.x) / 2)} ${f((y(before) + y(pole)) / 2 + 22 * pole.k)} ${f(pole.x + side * 17 * pole.k)} ${f(y(pole))}`).join('');
      })
      .join(''),
  );
  const near = at[0];
  return (
    <>
      <Path d={wires.join('')} stroke="#4B4A44" strokeOpacity={0.7} strokeWidth={0.9} fill="none" />
      {right > 460 ? <Path d={`M463 ${near.top + 7}Q${(463 + right) / 2} ${near.top + 60} ${right} ${near.top - 60}M463 ${near.top + 24}Q${(463 + right) / 2} ${near.top + 78} ${right} ${near.top - 40}`} stroke="#4B4A44" strokeOpacity={0.7} strokeWidth={0.9} fill="none" /> : null}
      {at.map(({ x, foot, top, k }) => (
        <G key={x}>
          <Path d={`M${f(x - 2.6 * k)} ${f(top)}h${f(5.2 * k)}L${f(x + 3.6 * k)} ${f(foot)}h${f(-7.2 * k)}z`} fill="#6A5A47" />
          <Path d={`M${f(x - 2.6 * k)} ${f(top)}h${f(1.8 * k)}L${f(x - 1.4 * k)} ${f(foot)}h${f(-2.2 * k)}z`} fill="#93806A" />
          <Path d={`M${f(x - 20 * k)} ${f(top + 7 * k)}h${f(40 * k)}M${f(x - 20 * k)} ${f(top + 22 * k)}h${f(40 * k)}`} stroke="#54483A" strokeWidth={4 * k} />
          <Path d={[-17, 17].map((dx) => `M${f(x + dx * k)} ${f(top + 6 * k)}v${f(-6 * k)}M${f(x + dx * k)} ${f(top + 21 * k)}v${f(-6 * k)}`).join('')} stroke="#EEF0EA" strokeWidth={3.6 * k} strokeLinecap="round" />
        </G>
      ))}
    </>
  );
}

/** It comes up the lane towards you, and stops. */
function Approach({ clock, box, pivot, children }: { clock: Clock; box: Box; pivot: readonly [number, number]; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const k = easeOut(span(clock.value, 150, 1500));
    return { transform: [{ scale: 0.34 + 0.66 * k }] };
  });
  return (
    <Part box={box} pivot={pivot} style={style}>
      {children}
    </Part>
  );
}

function Near({ clock, box, children }: { clock: Clock; box: Box; children: ReactNode }) {
  const { u } = useOrigin();
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - easeOut(span(clock.value, 150, 1650))) * 74 * u }] }));
  return (
    <Part box={box} style={style}>
      {children}
    </Part>
  );
}

/** The slope at its head, and how far that is drawn in at the back. */
const HEAD = 64;
const DRAWN = 30;

/** The stone as one shape: the face, its sloping head and the side that shows. */
const outline = (top: number, ground: number) => {
  const [l, r] = [CX - WIDE / 2, CX + WIDE / 2];
  return `M${l} ${ground + 16}V${top + HEAD}L${l + DRAWN} ${top + 3}q1 -3 5 -3H${r - DRAWN + 12}q4 0 6 3L${r + SIDE} ${top + HEAD - 14}V${ground + 12}L${r} ${ground + 16}z`;
};

/** An old turnpike stone, whitewashed over and over: its head sloped to throw off the rain, chipped, mossed at the foot. */
function Stone({ top, ground }: { top: number; ground: number }) {
  const [l, r] = [CX - WIDE / 2, CX + WIDE / 2];
  const chin = top + HEAD;
  const high = ground - chin;
  const { dark, light, lichen, moss, mossMid, mossLit, tuft } = useMemo(() => {
    const speck = (n: number, k: number, size: number) => `M${f(l + 6 + wobble(n, k) * (WIDE - 12))} ${f(top + 14 + wobble(n, k + 1) * (ground - top - 14))}h${f(0.4 + wobble(n, k + 2) * size)}`;
    const blob = (x: number, y: number, q: number) => `M${f(x - q)} ${f(y)}a${f(q)} ${f(q * 0.8)} 0 1 0 ${f(q * 2)} 0a${f(q)} ${f(q * 0.8)} 0 1 0 ${f(-q * 2)} 0`;
    const patch = (cx: number, cy: number, size: number, k: number, many: number) =>
      Array.from({ length: many }, (_, n) => {
        const [a, q] = [wobble(n, k) * 6.28, Math.sqrt(wobble(n, k + 1)) * size];
        return blob(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.75, 0.6 + wobble(n, k + 2) * size * 0.16);
      }).join('');
    // Moss lies along the top edge, and creeps up from the grass, further at the corners.
    const cushions = Array.from({ length: 56 }, (_, n) => [l + DRAWN - 2 + Math.pow(wobble(n, 51), 1.7) * 150, top + 1 + wobble(n, 53) * 5, 1.5 + wobble(n, 54) * 2.6] as const);
    const creeping = Array.from({ length: 120 }, (_, n) => {
      const x = l + 2 + wobble(n, 56) * (WIDE - 4);
      const from = Math.abs(x - CX) / (WIDE / 2);
      return [x, ground + 8 - wobble(n, 57) * (12 + from * from * from * 50), 1.6 + wobble(n, 58) * 3] as const;
    });
    const all = [...cushions, ...creeping];
    let grass = '';
    for (let n = 0; n < 74; n++) {
      const [x, tall] = [l - 12 + n * ((WIDE + SIDE + 26) / 74), 9 + wobble(n, 44) * 22];
      const lean = (wobble(n, 45) - 0.5) * 14;
      grass += `M${f(x)} ${f(ground + 19)}Q${f(x + lean * 0.2)} ${f(ground + 19 - tall * 0.6)} ${f(x + lean)} ${f(ground + 19 - tall)}Q${f(x + lean * 0.35 + 2.2)} ${f(ground + 19 - tall * 0.5)} ${f(x + 4)} ${f(ground + 19)}z`;
    }
    return {
      dark: Array.from({ length: 120 }, (_, n) => speck(n, 61, 1.8)).join(''),
      light: Array.from({ length: 70 }, (_, n) => speck(n, 65, 5)).join(''),
      lichen: patch(r - 22, chin + 18, 15, 71, 34) + patch(l + 17, ground - 74, 13, 74, 26) + patch(r - 60, top + 14, 9, 77, 16),
      moss: all.map(([x, y, q]) => blob(x, y, q)).join(''),
      mossMid: all.map(([x, y, q]) => blob(x - q * 0.2, y - q * 0.3, q * 0.72)).join(''),
      mossLit: all.filter((_, n) => n % 2 === 0).map(([x, y, q]) => blob(x - q * 0.4, y - q * 0.5, q * 0.3)).join(''),
      tuft: grass,
    };
  }, [l, r, top, ground, chin]);
  /** Where the whitewash has gone and the granite shows. */
  const bare = `M${r} ${ground - 96}l-15 6l-7 13l4 12l11 3l7 12zM${l} ${chin + 2}l13 3l-3 9l-6 4l-4 14zM${l + 44} ${ground + 16}l6 -26l14 -9l12 6l10 -10l16 12l6 27zM${CX + 30} ${chin}l9 5l12 -2l8 -5z`;
  return (
    <>
      <Defs>
        <LinearGradient id="mileStone" x1="0" y1="0" x2="1" y2="0.6">
          <Stop offset="0" stopColor="#FBF8EC" />
          <Stop offset="0.6" stopColor="#E9E4D3" />
          <Stop offset="1" stopColor="#CFC9B6" />
        </LinearGradient>
        <LinearGradient id="mileHead" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#F5F1E2" />
        </LinearGradient>
        <LinearGradient id="mileSide" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#A09A88" />
          <Stop offset="1" stopColor="#7D786A" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={CX + 34} cy={ground + 15} rx={WIDE / 2 + 34} ry={9} fill="#2C421B" opacity={0.42} />
      <Path d={`M${r} ${chin}L${r - DRAWN + 8} ${top + 1}l9 1L${r + SIDE} ${chin - 14}V${ground + 12}L${r} ${ground + 16}z`} fill="url(#mileSide)" />
      <Path d={`M${l} ${ground + 16}V${chin}H${r}V${ground + 16}z`} fill="url(#mileStone)" />
      <Path d={`M${l} ${chin}L${l + DRAWN} ${top + 3}q1 -3 5 -3H${r - DRAWN + 7}q3 0 4 3L${r} ${chin}z`} fill="url(#mileHead)" />
      {/* Rain has run down it for two hundred years. */}
      <Path d={`M${l + 34} ${chin + 2}h15q-2 ${high * 0.42} -6 ${high * 0.8}q-8 -${high * 0.36} -9 -${high * 0.8}zM${r - 62} ${chin + 2}h19q-1 ${high * 0.4} -9 ${high * 0.7}q-9 -${high * 0.3} -10 -${high * 0.7}zM${CX + 2} ${chin + 2}h12q-2 ${high * 0.2} -6 ${high * 0.46}q-5 -${high * 0.2} -6 -${high * 0.46}z`} fill="#8D8770" opacity={0.13} />
      <Path d={light} stroke="#B9B39E" strokeOpacity={0.5} strokeWidth={0.8} strokeLinecap="round" />
      <Path d={dark} stroke="#6E695A" strokeOpacity={0.45} strokeWidth={1} strokeLinecap="round" />
      <Path d={bare} fill="#A29C8B" />
      <Path d={bare} fill="none" stroke="#6E695A" strokeOpacity={0.55} strokeWidth={0.9} />
      <Path d={`M${r - 15} ${ground - 90}l-7 13l4 12l11 3M${l + 13} ${chin + 5}l-3 9l-6 4`} stroke="#fff" strokeWidth={1.2} fill="none" />
      <Path d={`M${l} ${chin}H${r}`} stroke="#A7A08A" strokeWidth={1.4} />
      <Path d={`M${l + 1} ${chin + 1.500}H${r - 1}`} stroke="#fff" strokeWidth={1.6} />
      <Path d={`M${l + 0.8} ${ground}V${chin}L${l + DRAWN + 1} ${top + 2}`} stroke="#fff" strokeWidth={1.6} fill="none" />
      <Path d={`M${r} ${chin}V${ground + 16}M${r} ${chin}L${r - DRAWN + 8} ${top + 1}`} stroke="#8B8573" strokeOpacity={0.8} strokeWidth={1.1} fill="none" />
      <Path d={lichen} fill="#D9B65A" opacity={0.75} />
      <Path d={moss} fill="#4A6826" />
      <Path d={mossMid} fill="#6F9038" />
      <Path d={mossLit} fill="#A9C154" />
      <Path d={tuft} fill="#6C8F3A" />
    </>
  );
}

/** One line of letters cut into the stone: the lit lower edge, the dark of the cut, and its floor. */
function Cut({ x, y, size, spacing = 0, children, align = 'centre' }: { x: number; y: number; size: number; spacing?: number; children: string; align?: 'centre' | 'left' }) {
  const deep = Math.max(0.7, size * 0.016);
  const common = { align, w: 360, face: face.engravedBold, size, spacing } as const;
  return (
    <>
      <Words {...common} x={x + deep * 1.3} y={y + deep * 1.5} color="#FFFFFF">{children}</Words>
      <Words {...common} x={x} y={y} color="#0E0D0B">{children}</Words>
      <Words {...common} x={x + deep * 0.75} y={y + deep * 0.85} color="#2F2C26">{children}</Words>
    </>
  );
}

function Lettering({ headline, top, high }: { headline: string; top: number; high: number }) {
  const cut = cutting(headline);
  const mid = CX - 1;
  // YOUR goes on the sloping head; the count and what it counts on the face, clear of the moss.
  const chin = top + HEAD;
  const [from, to] = [chin + 14, top + high - 30];
  const room = to - from;
  if (!cut) {
    const words = wrapToFit(headline.toUpperCase(), face.engravedBold, { width: 206, size: 34, least: 17, lines: 4 });
    const leading = words.size * 1.3;
    const first = from + (room - (words.lines.length - 1) * leading) / 2 + words.size * 0.35;
    return words.lines.map((line, n) => (
      <Cut key={n} x={mid} y={first + n * leading} size={words.size}>{line}</Cut>
    ));
  }
  const small = Math.min(29, room * 0.15);
  const suffix = (figure: number) => (cut.small ? widthOf(cut.small, face.engravedBold, figure * 0.24) + figure * 0.05 : 0);
  let figure = Math.min(sizeToFit(cut.figure, face.engravedBold, 226, 172, 30), room * 0.86);
  while (figure > 30 && widthOf(cut.figure, face.engravedBold, figure) + suffix(figure) > 224) figure -= 1;
  const wide = widthOf(cut.figure, face.engravedBold, figure);
  const start = mid - (wide + suffix(figure)) / 2;
  const cap = 0.7;
  const gap = Math.min(26, (room - figure * cap - small * cap) / 3);
  const y2 = from + (room - figure * cap - small * cap - gap) / 2 + figure * cap;
  const y3 = y2 + gap + small * cap;
  return (
    <>
      <Cut x={mid + 1} y={top + HEAD * 0.7} size={27} spacing={6.5}>{cut.before}</Cut>
      <Cut x={start} y={y2} size={figure} align="left">{cut.figure}</Cut>
      {cut.small ? <Cut x={start + wide + figure * 0.05} y={y2 - figure * 0.7 + figure * 0.24 * 0.7} size={figure * 0.24} align="left">{cut.small}</Cut> : null}
      <Cut x={mid} y={y3} size={small} spacing={small * 0.22}>{cut.after}</Cut>
    </>
  );
}

/** The sun gets to the face of the stone once it has stopped. */
function Sunlight({ clock, top, ground }: { clock: Clock; top: number; ground: number }) {
  const style = useAnimatedStyle(() => ({ opacity: 1 - span(clock.value, 1500, 700) }));
  return (
    <Part box={[CX - WIDE / 2 - 24, top - 8, WIDE + SIDE + 72, ground - top + 36]} style={style}>
      <Art>
        <Path d={outline(top, ground)} fill="#2F3B52" opacity={0.42} />
      </Art>
    </Part>
  );
}

const Robin = memo(function Robin({ clock, x, y }: { clock: Clock; x: number; y: number }) {
  const hop = usePoke('hop');
  const { u } = useOrigin();
  const box: Box = [x - 34, y - 46, 68, 50];
  const land = useAnimatedStyle(() => {
    const k = span(clock.value, 1950, 620);
    const e = easeOut(k);
    return {
      opacity: k > 0 ? 1 : 0,
      transform: [{ translateX: (1 - e) * 150 * u }, { translateY: interpolate(e, [0, 0.7, 0.88, 1], [-120, -14, 1.5, 0]) * u }, { rotate: `${(1 - e) * 18}deg` }],
    };
  });
  return (
    <>
      <Part box={box} pivot={[x, y]} style={land}>
        <Part box={box} pivot={[x, y]} style={hop.style}>
          <Art>
            <G transform={`translate(${x} ${y})`}>
              <Path d="M-2 -6L-4 0M-4 0h-4M-4 0h3M4 -6L3 0M3 0h-4M3 0h4" stroke="#6B4326" strokeWidth={1.3} strokeLinecap="round" fill="none" />
              <Path d="M9 -17L31 -10L29 -6.500L8 -9z" fill="#5E4630" />
              <Path d="M10 -14L30 -8.500" stroke="#3F2D1D" strokeWidth={1} />
              <Path d="M-9 -34C-16 -34 -20 -28 -18 -21C-17 -11 -10 -4.500 0 -4.500C9 -4.500 14 -10 14 -17C13 -26 4 -29 1 -33C-2 -36.500 -5 -36 -9 -34z" fill="#7B6044" />
              <Path d="M-15.500 -14C-13 -8 -7 -4.500 0 -4.500C4 -4.500 7.500 -5.500 10 -8C4 -7 -6 -9 -9 -15z" fill="#F3EBDA" />
              <Path d="M-17.500 -30C-19 -27 -18.700 -23 -17.500 -18C-15 -12.500 -10 -11 -6 -13.500C-2 -17 -3 -22 -5 -25.500C-6 -29 -8 -32.500 -12 -33.300C-14.500 -33.500 -16.500 -32 -17.500 -30z" fill="#D9531E" />
              <Path d="M-16.500 -29C-17.800 -25 -17.300 -20 -15.500 -16.500" stroke="#F08A4B" strokeWidth={2} strokeLinecap="round" fill="none" />
              <Path d="M-3 -23C4 -25 12 -20 15 -11C8 -9 -1 -12 -3 -23z" fill="#5E4630" />
              <Path d="M0 -20Q7 -19 12 -12.500M-1 -17Q5 -15 9 -11.500" stroke="#97795A" strokeWidth={0.9} fill="none" />
              <Path d="M-18 -28.500L-24 -26.800L-18.200 -25.500z" fill="#3A2A1C" />
              <Circle cx={-12.6} cy={-29} r={1.9} fill="#17110B" />
              <Circle cx={-13.2} cy={-29.700} r={0.6} fill="#fff" />
            </G>
          </Art>
        </Part>
      </Part>
      <Poke box={[x - 34, y - 46, 68, 52]} onPoke={hop.poke} />
    </>
  );
});

/** A round dot, as part of a longer path. */
const disc = (x: number, y: number, r: number) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0`;

/** The verge at your feet: grass, buttercups, cow parsley and a foxglove, in front of the stone's foot. */
const Foreground = memo(function Foreground({ left, right, ground, bottom }: { left: number; right: number; ground: number; bottom: number }) {
  const grass = useMemo(() => {
    const blades = (k: number, y: number, tall: number, gap: number) => {
      let d = '';
      for (let x = left - 6, n = 0; x < right + 6; n++) {
        const high = tall * (0.45 + wobble(n, k) * 0.75);
        const lean = (wobble(n, k + 1) - 0.45) * high * 0.6;
        const w = 1.6 + wobble(n, k + 2) * 1.5;
        d += `M${f(x)} ${f(y)}Q${f(x + lean * 0.2)} ${f(y - high * 0.6)} ${f(x + lean)} ${f(y - high)}Q${f(x + lean * 0.35 + w)} ${f(y - high * 0.55)} ${f(x + w * 1.7)} ${f(y)}z`;
        x += gap * (0.6 + wobble(n, k + 3) * 0.8);
      }
      return d;
    };
    return { back: blades(91, ground + 16, 38, 5), mid: blades(95, ground + 26, 34, 5.5), front: blades(99, ground + 40, 27, 6.5) };
  }, [left, right, ground]);
  // One path to a colour, not one to a flower: the whole verge is painted again in the frame that turns to it.
  const { stems, rays, umbels, florets } = useMemo(() => {
    const made = { stems: '', rays: '', umbels: '', florets: '' };
    const plants = [[34, ground + 22, 122], [68, ground + 28, 78], ...(left < -60 ? [[-70, ground + 24, 104]] : [])];
    for (const [x, y, high] of plants) {
      made.stems += `M${x} ${y}V${y - high}M${x} ${f(y - high * 0.42)}Q${x - 6} ${f(y - high * 0.55)} ${x - 17} ${f(y - high * 0.72)}M${x} ${f(y - high * 0.3)}Q${x + 7} ${f(y - high * 0.42)} ${x + 15} ${f(y - high * 0.6)}`;
      for (const [dx, dy, s] of [[0, -high, 1], [-17, -high * 0.72, 0.72], [15, -high * 0.6, 0.62]]) {
        for (let n = 0; n < 7; n++) {
          const px = x + dx + (n - 3) * 6.2 * s;
          const py = y + dy - (6 - Math.abs(n - 3) * 1.5) * s;
          made.rays += `M${f(x + dx)} ${f(y + dy + 8 * s)}L${f(px)} ${f(py)}`;
          made.umbels += disc(px, py, 3.4 * s);
          made.florets += disc(px - 1.6 * s, py - 1.6 * s, 2 * s) + disc(px + 2 * s, py + 0.6 * s, 1.8 * s);
        }
      }
    }
    return made;
  }, [left, ground]);
  const cups = useMemo(() => {
    const made = { stalks: '', petals: '', lights: '' };
    for (let n = 0; n < Math.round((right - left) / 27); n++) {
      if (n % 3 === 1) continue;
      const x = left + 10 + n * 27 + wobble(n, 41) * 14;
      const y = ground + 4 + wobble(n, 42) * 22;
      made.stalks += `M${f(x)} ${f(y)}V${f(y + 22)}`;
      made.petals += disc(x, y, 3);
      made.lights += disc(x - 0.7, y - 0.8, 1.5);
    }
    return made;
  }, [left, right, ground]);
  return (
    <Art>
      <Defs>
        <LinearGradient id="mileBank" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4B6A2A" />
          <Stop offset="0.4" stopColor="#2F4A1E" />
          <Stop offset="1" stopColor="#1C3014" />
        </LinearGradient>
      </Defs>
      <Path d={`M${left} ${ground + 12}Q196 ${ground + 4} ${right} ${ground + 14}V${bottom}H${left}z`} fill="#6E8F3A" />
      <Ellipse cx={CX + 16} cy={ground + 13} rx={140} ry={7} fill="#1C3014" opacity={0.4} />
      <Path d={grass.back} fill="#7FA143" />
      <Path d={stems} stroke="#5E7F36" strokeWidth={1.7} fill="none" />
      <Path d={rays} stroke="#7C9A4A" strokeWidth={0.8} />
      <Path d={umbels} fill="#EFF1E2" />
      <Path d={florets} fill="#fff" />
      {/* A foxglove on the lane side. */}
      <Path d={`M352 ${ground + 26}Q350 ${ground - 40} 354 ${ground - 104}`} stroke="#5E7F36" strokeWidth={2.4} fill="none" />
      {Array.from({ length: 11 }, (_, n) => {
        const s = 1 - n * 0.065;
        const side = n % 2 ? 1 : -1;
        const [x, y] = [351.500 + n * 0.2, ground - 26 - n * 7.2];
        return (
          <G key={n}>
            <Path d={`M${f(x)} ${f(y)}q${f(side * 8 * s)} -2 ${f(side * 12 * s)} ${f(9 * s)}q${f(side * -4 * s)} ${f(5 * s)} ${f(side * -9 * s)} ${f(1 * s)}q${f(side * -3 * s)} ${f(-4 * s)} ${f(side * -3 * s)} ${f(-10 * s)}z`} fill={n % 3 ? '#B8508F' : '#C96AA4'} />
            <Path d={`M${f(x + side * 5 * s)} ${f(y + 9.500 * s)}q${f(side * 4 * s)} 2 ${f(side * 7 * s)} ${f(-0.8 * s)}`} stroke="#F6D5E6" strokeWidth={1.4 * s} strokeLinecap="round" fill="none" />
          </G>
        );
      })}
      <Path d={grass.mid} fill="#5C8233" />
      <Path d={`M${left} ${ground + 24}Q196 ${ground + 17} ${right} ${ground + 26}V${bottom}H${left}z`} fill="#4B6A2A" />
      <Path d={cups.stalks} stroke="#6E8F3A" strokeWidth={1} />
      <Path d={cups.petals} fill="#F7C928" />
      <Path d={cups.lights} fill="#FFE98A" />
      <Path d={grass.front} fill="#3C5D24" />
      <Path d={`M${left} ${ground + 37}H${right}V${bottom}H${left}z`} fill="url(#mileBank)" />
    </Art>
  );
});
