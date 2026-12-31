/**
 * A day on which two or more of you ticked something: a terrace of houses in
 * the blue hour, one house and one lit window for each of them, under its own
 * roof. The lights come on one after another. The cat on the kerb belongs to
 * nobody; poke it and it jumps.
 *
 * What it must not say, and does not:
 *  - that they were together. Nothing records that, so there is a wall between
 *    each of them and the next;
 *  - that anybody was missing. There are exactly as many houses as there are
 *    names in the engine's line, every one of them lit: the terrace ends where
 *    they end, in trees, and there is no dark window to wonder about.
 *
 * What is on a window sill goes by the kind of list that person ticked
 * something on, and never says which thing.
 *
 * How it copes with what a group can hold (see also the README):
 *  - two to four: one street. Up to eight: a second terrace up the hill. Up to
 *    twelve: a third. A whole group of twenty: four rows of five;
 *  - a long name shrinks to its house sign, then is cut;
 *  - a short phone: smaller houses, and less sky.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { GroupStatOf } from '@/core/wrapped';

import { Pool } from '../../bits';
import { Art, Card, OVER, Over, Part, Room, sentences, useStage, Words, type Box, type GroupCardProps, type Stage } from '../../Card';
import { Arrive, Poke, span, useArrive, usePoke, type Clock } from '../../motion';
import { face, ink, sizeToFit, wobble, wrapToFit } from '../../tokens';
import { topicsOf, type SceneTopic } from '../scenes';
import { Foot, footOf, letteredAll } from './saying';

export const SAME_DAY_INK = ink.onDark;
const NIGHT = '#17374F';
const ARRIVAL = 3400;

/** One house, in its own points: 100 wide, its doorstep at 0 and its ridge at -200. */
const HIGH = 200;
/** How much further up the page the terrace behind stands: enough to clear the roofs in front of its signs. */
const BEHIND = 140;
const STACK = 28;

/** Each house's paint: the wall, its lighter side, the door. */
const PAINT = [
  { wall: '#A9574B', lit: '#C06B5B', door: '#1F5B63', brick: true },
  { wall: '#C9C3B2', lit: '#DDD8C8', door: '#8E2F33', brick: false },
  { wall: '#5F8593', lit: '#7399A6', door: '#E0B04B', brick: false },
  { wall: '#B98A4E', lit: '#CC9F62', door: '#2D4A3A', brick: false },
  { wall: '#94504A', lit: '#AA625A', door: '#D9D2BF', brick: true },
  { wall: '#7C9A84', lit: '#91AD98', door: '#6A2F48', brick: false },
  { wall: '#C08E89', lit: '#D3A49E', door: '#24506B', brick: false },
] as const;

interface Home {
  name: string;
  topic: SceneTopic;
  x: number;
  y: number;
  at: number;
  front: boolean;
}

/** "Joss, Priya and you each ticked something that day": the part with the names in it. */
const whoIn = (line: string) => line.split(' each ticked something')[0];

export function SameDay({ stat, place, story }: GroupCardProps<'same-day'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  const homes = useMemo(() => {
    const topicOf = topicsOf(story);
    const names = letteredAll(stat.data.members, whoIn(stat.line));
    return stat.data.members.map(({ id }, at) => {
      const theirs = stat.data.things.find(({ by }) => by?.id === id);
      return { name: names[at], topic: theirs ? topicOf(theirs.thing) : ('other' as const) };
    });
  }, [stat, story]);
  return <Terrace stage={stage} clock={clock} stat={stat} homes={homes} />;
}

/** Twelve homes in three rows of four, twenty in four of five; five in a row of two behind a row of three. The front row is never the shorter. */
const rowsOf = (n: number) => {
  const rows = n <= 4 ? 1 : n <= 8 ? 2 : n <= 12 ? 3 : 4;
  return Array.from({ length: rows }, (_, at) => Math.floor((n + at) / rows));
};

const Terrace = memo(function Terrace({ stage, clock, stat, homes }: { stage: Stage; clock: Clock; stat: GroupStatOf<'same-day'>; homes: readonly { name: string; topic: SceneTopic }[] }) {
  const caption = { ...sentences(stat.line), size: 17, lines: homes.length > 12 ? 6 : 4 };
  const captionBottom = stage.bottom - 16;
  const captionTop = captionBottom - footOf(caption).height;
  const over = stage.top + OVER;
  const parts = /^(.+?) (on .+)$/.exec(stat.headline);
  const size = parts ? Math.min(sizeToFit(parts[1], face.display, 333, 46, 26), stage.clear < 690 ? 38 : 46) : 34;
  const title = parts ? [parts[1], parts[2]] : wrapToFit(stat.headline, face.display, { width: 333, size: 38, least: 24, lines: 2 }).lines;
  const titleFoot = over + size * 1.02 + (title.length - 1) * size * 1.02;

  /** The kerb the front row stands on. */
  const kerb = captionTop - 52;
  const rows = useMemo(() => rowsOf(homes.length), [homes.length]);
  const across = Math.max(...rows);
  const tall = HIGH + STACK + (rows.length - 1) * BEHIND;
  const k = Math.min(376 / (across * 100), 1.42, (kerb - titleFoot - 14) / tall);
  const street = useMemo(() => {
    const placed: Home[] = [];
    rows.forEach((many, row) => {
      const y = kerb - (rows.length - 1 - row) * BEHIND * k;
      for (let n = 0; n < many; n++) {
        const at = placed.length;
        placed.push({ ...homes[at], at, x: 196.5 + (n - many / 2) * 100 * k, y, front: row === rows.length - 1 });
      }
    });
    return placed;
  }, [rows, homes, kerb, k]);
  const left = -stage.left;
  const right = left + stage.span;
  const lamp = across * 50 * k > 178 ? null : 196.5 + across * 50 * k + 22;
  const catX = 58;

  return (
    <Card stage={stage} spoken={stat.spoken} ground={NIGHT} grain={0.14} wall={<Dusk stage={stage} kerb={kerb} rise={(rows.length - 1) * BEHIND * k} high={HIGH * k} words={titleFoot} left={left} right={right} />}>
      <Over y={over} color="#9CC9D2">On the same day</Over>
      {title.map((line, n) => (
        <Words key={n} x={29} y={over + size * 1.12 + n * size * 1.02} face={face.display} size={size} color={n ? '#FFD27A' : '#FBF1DA'}>
          {line}
        </Words>
      ))}

      {rows.map((many, row) => (
        <Row key={row} homes={street.filter(({ y }) => Math.abs(y - (kerb - (rows.length - 1 - row) * BEHIND * k)) < 1)} k={k} stacks={row === 0} many={many} clock={clock} gap={Math.min(420, 1900 / homes.length)} />
      ))}

      <Art box={[left, kerb - 150, stage.span, 210]}>
        <Kerbside kerb={kerb} left={left} right={right} lamp={lamp} />
      </Art>
      <Cat clock={clock} x={catX} y={kerb + 13} />

      <Arrive clock={clock} kind="rise" at={2500} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Foot bottom={captionBottom} {...caption} color="#FFF3D6" soft="#A9CBD3" />
      </Arrive>
    </Card>
  );
});

const f = (n: number) => n.toFixed(1);

/** A clump of round-headed trees along a line: what the terrace ends in. */
function trees(left: number, right: number, y: number, size: number, seed: number) {
  let d = '';
  for (let x = left, n = 0; x < right; n++) {
    const r = size * (0.55 + wobble(n, seed) * 0.7);
    d += `M${f(x - r)} ${f(y + 8)}C${f(x - r * 1.25)} ${f(y - r * 1.1)} ${f(x - r * 0.5)} ${f(y - r * 2)} ${f(x)} ${f(y - r * 1.9)}S${f(x + r * 1.25)} ${f(y - r)} ${f(x + r)} ${f(y + 8)}z`;
    x += r * (1 + wobble(n, seed + 1) * 0.5);
  }
  return d;
}

/** The sky a quarter of an hour after sunset, the hill the terraces climb, and the wet road. */
const Dusk = memo(function Dusk({ stage, kerb, rise, high, words, left, right }: { stage: Stage; kerb: number; rise: number; high: number; words: number; left: number; right: number }) {
  const ridge = kerb - rise - high;
  /** The valley shows over the roofs, as far as the words leave room for it. */
  const horizon = Math.max(words + 34, ridge - Math.min(74, (ridge - words) * 0.42));
  const stars = useMemo(
    () =>
      Array.from({ length: Math.round(stage.span / 9) }, (_, n) => [left + wobble(n, 81) * stage.span, 8 + Math.pow(wobble(n, 82), 1.3) * horizon * 0.76])
        // None among the letters.
        .filter(([x, y]) => x < 16 || x > 350 || y > words + 12 || y < words - 118)
        .map(([x, y]) => `M${f(x)} ${f(y)}h.01`),
    [stage.span, left, horizon, words],
  );
  const moon = horizon - words > 90 ? { x: 306, y: words + (horizon - words) * 0.4 } : null;
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="sameSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#0F2C49" />
          <Stop offset="0.38" stopColor="#1F5874" />
          <Stop offset="0.7" stopColor="#5A9CA3" />
          <Stop offset="0.9" stopColor="#D9CE9C" />
          <Stop offset="1" stopColor="#F5B978" />
        </LinearGradient>
        <RadialGradient id="sameMoon" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFF3CF" stopOpacity={0.42} />
          <Stop offset="1" stopColor="#FFF3CF" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="sameRoad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2B4A5C" />
          <Stop offset="0.45" stopColor="#1A3347" />
          <Stop offset="1" stopColor="#102436" />
        </LinearGradient>
        <LinearGradient id="sameHill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2F5A5C" />
          <Stop offset="1" stopColor="#1D3E48" />
        </LinearGradient>
      </Defs>
      <Rect x={left} width={stage.span} height={horizon + 30} fill="url(#sameSky)" />
      <Path d={stars.filter((_, n) => n % 3).join('')} stroke="#fff" strokeOpacity={0.55} strokeWidth={1.2} strokeLinecap="round" />
      <Path d={stars.filter((_, n) => n % 3 === 0).join('')} stroke="#FFF6D8" strokeOpacity={0.85} strokeWidth={1.9} strokeLinecap="round" />
      {moon ? (
        <>
          <Circle cx={moon.x} cy={moon.y} r={64} fill="url(#sameMoon)" />
          <Path d={`M${moon.x + 5} ${moon.y - 20}a21 21 0 1 0 15 26a17.5 17.5 0 0 1 -15 -26z`} fill="#FFF3CF" />
          <Path d={`M${moon.x - 9} ${moon.y - 5}h.01M${moon.x - 5} ${moon.y + 9}h.01`} stroke="#E9D9A6" strokeWidth={4} strokeLinecap="round" />
        </>
      ) : null}
      {/* Long thin cloud, still catching the light from under the edge of the world. */}
      {moon ? (
        <>
      <Path d={`M${left} ${horizon - 46}q60 -9 130 -3t120 -4q-50 9 -118 9t-132 -2zM214 ${horizon - 74}q50 -8 104 -3t${right - 318 + 20} -4v5q-60 8 -120 5t-84 -3z`} fill="#F3B98A" opacity={0.55} />
      <Path d={`M${left} ${horizon - 44}q60 -5 130 0t100 -3q-50 6 -98 6t-132 0z`} fill="#8C6A7C" opacity={0.35} />
        </>
      ) : null}
      {/* The far side of the valley: a mill chimney, a spire, a line of trees. */}
      <Path d={`M${left} ${horizon + 4}Q${left + stage.span * 0.25} ${horizon - 26} ${left + stage.span * 0.5} ${horizon - 6}T${right} ${horizon - 16}V${ridge + 90}H${left}z`} fill="#7FA79E" />
      <Path d={`M92 ${horizon + 4}l1.5 -40h4l1.5 40zM238 ${horizon + 6}v-20l6 -24l6 24v20zM250 ${horizon + 6}v-12h20v12zM102 ${horizon + 6}v-15l6 -4v4l6 -4v4l6 -4v19z`} fill="#4F7F84" />
      <Path d={`M95.5 ${horizon - 40}q4 -14 16 -17q13 -2 22 -11`} stroke="#4F7F84" strokeOpacity={0.4} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d={trees(left, right, horizon + 12, 9, 31)} fill="#4F7F84" />
      <Path d={`M${left} ${horizon + 26}Q196 ${horizon + 2} ${right} ${horizon + 22}V${kerb + 10}H${left}z`} fill="url(#sameHill)" />
      <Path d={trees(left, right, horizon + 44, 17, 35)} fill="#336369" />
      <Path d={trees(left, right, ridge + high * 0.4, 26, 36)} fill="#28505A" />
      {rise > 0 ? <Path d={trees(left, right, kerb - rise * 0.45, 28, 37)} fill="#224752" /> : null}
      <Path d={trees(left, right, kerb - 10, 30, 39)} fill="#1C3C49" />
      <Rect x={left} y={kerb} width={stage.span} height={stage.h - kerb} fill="url(#sameRoad)" />
    </Room>
  );
});

const Row = memo(function Row({ homes, k, stacks, many, clock, gap }: { homes: readonly Home[]; k: number; stacks: boolean; many: number; clock: Clock; gap: number }) {
  if (homes.length === 0) return null;
  const [{ x, y }] = homes;
  const box: Box = [x - 14, y - (HIGH + STACK) * k - 4, many * 100 * k + 28, (HIGH + STACK) * k + 12];
  return (
    <>
      <Art box={box}>
        <Defs>
          <Pattern id="sameBrick" width={12} height={8} patternUnits="userSpaceOnUse">
            <Path d="M0 .4h12M0 4.4h12M3 .4v4M9 4.4v3.6" stroke="#3A1F26" strokeOpacity={0.32} strokeWidth={0.8} />
          </Pattern>
          <Pattern id="sameSlate" width={10} height={12} patternUnits="userSpaceOnUse">
            <Path d="M0 .5h10M0 6.5h10M2.5 .5v6M7.5 6.5v5.5" stroke="#101D2C" strokeOpacity={0.6} strokeWidth={0.9} />
            <Path d="M0 1.5h10M0 7.5h10" stroke="#9FC3CF" strokeOpacity={0.16} strokeWidth={0.8} />
          </Pattern>
          <LinearGradient id="sameRoof" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#5F7F92" />
            <Stop offset="1" stopColor="#36506A" />
          </LinearGradient>
          <LinearGradient id="sameShade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#12304A" stopOpacity={0.5} />
            <Stop offset="0.3" stopColor="#12304A" stopOpacity={0.24} />
            <Stop offset="1" stopColor="#12304A" stopOpacity={0.5} />
          </LinearGradient>
          <LinearGradient id="samePane" x1="0" y1="0" x2="0.5" y2="1">
            <Stop offset="0" stopColor="#4F7F90" />
            <Stop offset="1" stopColor="#1B3850" />
          </LinearGradient>
        </Defs>
        {homes.map((home, n) => (
          <G key={home.at} transform={`translate(${home.x} ${home.y}) scale(${k})`}>
            <House at={home.at} stack={stacks} last={n === homes.length - 1} first={n === 0} />
          </G>
        ))}
      </Art>
      {homes.map((home) => (
        <Lit key={home.at} home={home} k={k} clock={clock} at={450 + home.at * gap} />
      ))}
      {homes.map((home) => (
        <Sign key={home.at} home={home} k={k} />
      ))}
    </>
  );
});

/** The upstairs window: the one that is lit. */
const PANE = { x: 24, y: -146, w: 52, h: 56 };

const House = memo(function House({ at, stack, first, last }: { at: number; stack: boolean; first: boolean; last: boolean }) {
  const { wall, lit, door, brick } = PAINT[at % PAINT.length];
  // The door is on the left in every other house, as terraces are built in pairs.
  const flip = at % 2 === 1;
  const d = flip ? 10 : 62;
  const w = flip ? 48 : 12;
  return (
    <>
      {/* Chimneys stand on the walls between the houses. */}
      {stack ? (
        <>
          {first ? <Stack x={0} /> : null}
          <Stack x={100} />
        </>
      ) : null}
      <Path d="M0 -158V-198H100V-158z" fill="url(#sameRoof)" />
      <Path d="M0 -158V-198H100V-158z" fill="url(#sameSlate)" />
      <Path d="M0 -199.5H100V-195.5H0z" fill="#8E5A4E" />
      <Path d="M8 -199.5v4M22 -199.5v4M36 -199.5v4M50 -199.5v4M64 -199.5v4M78 -199.5v4M92 -199.5v4" stroke="#4A2A2C" strokeWidth={0.8} />
      <Path d="M0 -199.5H100" stroke="#D9A08A" strokeOpacity={0.7} strokeWidth={0.9} />
      <Rect y={-158} width={100} height={158} fill={wall} />
      <Path d="M0 -158H100V-152H0z" fill="#0F2438" opacity={0.42} />
      {brick ? <Rect y={-158} width={100} height={158} fill="url(#sameBrick)" /> : <Path d="M0 -62H100" stroke="#fff" strokeOpacity={0.3} strokeWidth={2.4} />}
      <Rect x={2} y={-152} width={2.4} height={152} fill={lit} opacity={0.7} />
      {/* Plinth, party line and gutter. */}
      <Rect y={-9} width={100} height={9} fill="#22384A" opacity={0.55} />
      <Rect y={-161} width={100} height={4.4} fill="#E6E2D2" />
      <Rect y={-157.5} width={100} height={1.2} fill="#0F2438" opacity={0.6} />
      <Path d={`M98.5 -157V-2`} stroke="#1B2F40" strokeWidth={2.6} />
      <Path d="M97.7 -157V-2" stroke="#6E8C9B" strokeOpacity={0.7} strokeWidth={0.7} />
      {last ? null : <Path d="M100 -198V-158" stroke="#1B2F40" strokeOpacity={0.7} strokeWidth={1.6} />}
      {/* Upstairs: a stone surround, and the window before the light goes on. */}
      <Rect x={PANE.x - 5} y={PANE.y - 6} width={PANE.w + 10} height={7} fill="#E2DCC8" />
      <Rect x={PANE.x - 6} y={PANE.y + PANE.h} width={PANE.w + 12} height={5} fill="#E2DCC8" />
      <Rect x={PANE.x - 6} y={PANE.y + PANE.h + 5} width={PANE.w + 12} height={2} fill="#0F2438" opacity={0.4} />
      <Rect x={PANE.x - 1.5} y={PANE.y} width={PANE.w + 3} height={PANE.h} fill="#EFEADB" />
      <Rect x={PANE.x + 2} y={PANE.y + 3} width={PANE.w - 4} height={PANE.h - 5} fill="url(#samePane)" />
      {/* Downstairs: the shutters are closed. */}
      <Rect x={w - 3} y={-54} width={46} height={4} fill="#E2DCC8" />
      <Rect x={w} y={-50} width={40} height={33} fill="#EFEADB" />
      <Path d={`M${w + 2} -48h17v29h-17zM${w + 21} -48h17v29h-17z`} fill={door} />
      <Path d={[0, 1, 2, 3, 4, 5].map((n) => `M${w + 4} ${-44.5 + n * 4.3}h13M${w + 23} ${-44.5 + n * 4.3}h13`).join('')} stroke="#0B1B2A" strokeOpacity={0.35} strokeWidth={1.3} />
      <Path d={`M${w - 1} -17h42v7h-42z`} fill="#6A4A38" />
      <Path d={Array.from({ length: 9 }, (_, n) => `M${f(w + 1 + n * 4.7)} ${f(-18.5 - wobble(n, at + 3) * 3)}h.01`).join('')} stroke="#3F6B4F" strokeWidth={6.5} strokeLinecap="round" />
      <Path d={Array.from({ length: 8 }, (_, n) => `M${f(w + 3 + n * 4.9)} ${f(-19.5 - wobble(n, at + 8) * 4)}h.01`).join('')} stroke={['#E8A0A8', '#F2D27A', '#EFE6DC'][at % 3]} strokeWidth={2.6} strokeLinecap="round" />
      {/* The door, its fanlight and its step. */}
      <Rect x={d - 4} y={-61} width={36} height={61} fill="#E2DCC8" />
      <Path d={`M${d} -48a14 10 0 0 1 28 0z`} fill="#1B3850" />
      <Path d={`M${d + 14} -48v-10M${d + 14} -48l-9 -7M${d + 14} -48l9 -7`} stroke="#E2DCC8" strokeWidth={1.2} />
      <Rect x={d} y={-46} width={28} height={46} fill={door} />
      <Path d={`M${d + 4} -42h8.5v16h-8.5zM${d + 15.5} -42h8.5v16h-8.5zM${d + 4} -18h8.5v12h-8.5zM${d + 15.5} -18h8.5v12h-8.5z`} fill="#0B1B2A" fillOpacity={0.16} stroke="#fff" strokeOpacity={0.25} strokeWidth={0.7} />
      <Rect x={d + 9} y={-23.5} width={10} height={3} rx={0.6} fill="#E3BF62" />
      <Circle cx={flip ? d + 24.5 : d + 3.5} cy={-22} r={1.5} fill="#F6E6A8" />
      <Path d={`M${d - 5} 0h38v-4h-38z`} fill="#CFC9B8" />
      <Rect y={-158} width={100} height={158} fill="url(#sameShade)" />
    </>
  );
});

function Stack({ x }: { x: number }) {
  return (
    <>
      <Path d={[-7, 0, 7].map((dx) => `M${x + dx - 2.4} -216l0.6 -10h3.6l0.6 10z`).join('')} fill="#B5694F" />
      <Path d={[-7, 0, 7].map((dx) => `M${x + dx - 2.8} -226.5h5.6`).join('')} stroke="#D98B6B" strokeWidth={1.6} />
      <Rect x={x - 11} y={-216} width={22} height={24} fill="#7E4540" />
      <Rect x={x - 11} y={-216} width={22} height={24} fill="url(#sameBrick)" />
      <Rect x={x - 12.5} y={-217} width={25} height={3.6} fill="#A05E50" />
      <Rect x={x + 3} y={-213} width={8} height={21} fill="#12304A" opacity={0.3} />
    </>
  );
}

/** The light in the window: it catches, dips and stays. With it come its glow on the wall and, from the front row, its gleam on the wet road. */
const Lit = memo(function Lit({ home, k, clock, at }: { home: Home; k: number; clock: Clock; at: number }) {
  const style = useAnimatedStyle(() => ({ opacity: interpolate(span(clock.value, at, 420), [0, 0.18, 0.34, 0.5, 1], [0, 0.75, 0.25, 0.9, 1]) }));
  const { x, y, topic, front } = home;
  const box: Box = [x - 20 * k, y - 178 * k, 140 * k, 178 * k + (front ? 84 : 0)];
  const { x: px, y: py, w, h } = PANE;
  return (
    <Part box={box} style={style}>
      <Art>
        <Defs>
          <RadialGradient id="sameGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FFC45E" stopOpacity={0.62} />
            <Stop offset="0.45" stopColor="#FFB04A" stopOpacity={0.26} />
            <Stop offset="1" stopColor="#FFB04A" stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="sameLamp" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFF1BE" />
            <Stop offset="0.55" stopColor="#FFD477" />
            <Stop offset="1" stopColor="#F5A645" />
          </LinearGradient>
          <LinearGradient id="sameGleam" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFCB6E" stopOpacity={0.5} />
            <Stop offset="1" stopColor="#FFB04A" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <G transform={`translate(${x} ${y}) scale(${k})`}>
          <Ellipse cx={50} cy={py + h / 2} rx={66} ry={58} fill="url(#sameGlow)" />
          <Rect x={px + 2} y={py + 3} width={w - 4} height={h - 5} fill="url(#sameLamp)" />
          {/* The curtains are open. */}
          <Path d={`M${px + 2} ${py + 3}h14q-1 22 -11 32q1 9 -1 19h-2zM${px + w - 2} ${py + 3}h-14q1 22 11 32q-1 9 1 19h2z`} fill={['#C8553D', '#8E5A78', '#5E8A6C', '#C98A3C'][home.at % 4]} opacity={0.92} />
          <Path d={`M${px + 6} ${py + 3}q0 20 -3 32M${px + 11} ${py + 3}q-1 20 -7 31M${px + w - 6} ${py + 3}q0 20 3 32M${px + w - 11} ${py + 3}q1 20 7 31`} stroke="#4A1F22" strokeOpacity={0.4} strokeWidth={1} fill="none" />
          <G transform={`translate(50 ${py + h - 2})`}>{SILL[topic]}</G>
          <Path d={`M${px} ${py + h * 0.46}h${w}`} stroke="#EFEADB" strokeWidth={2.8} />
          <Path d={`M50 ${py + 2}v${h * 0.44}`} stroke="#EFEADB" strokeWidth={1.8} />
          <Path d={`M${px + 1} ${py + 2}h${w - 2}v${h - 3}h${-(w - 2)}z`} fill="none" stroke="#FFF6DC" strokeWidth={2.4} />
          <Path d={`M${px - 6} ${py + h + 0.8}h${w + 12}`} stroke="#FFE7A8" strokeWidth={1.8} />
        </G>
        {front ? (
          <Path d={[0, 1, 2, 3, 4, 5].map((n) => { const wide = (20 + wobble(n, home.at + 5) * 22) * k * (1 - n * 0.07); return `M${f(x + 50 * k - wide / 2 + (wobble(n, 9 + home.at) - 0.5) * 12)} ${f(y + 21 + n * 7)}q${f(wide / 2)} -2.5 ${f(wide)} 0q${f(-wide / 2)} 4.5 ${f(-wide)} 0z`; }).join('')} fill="url(#sameGleam)" />
        ) : null}
      </Art>
    </Part>
  );
});

const DARK = '#5A2B1C';
/** What stands on the sill, by the kind of list: dark against the light, feet at 0. */
const SILL: Record<SceneTopic, ReactNode> = {
  // A pair of boots.
  walk: <Path d="M-13 0v-3l1 -13h6l.5 7q5 1.5 6 5v4zM2 0v-3l1 -13h6l.5 7q5 1.5 6 5v4z" fill={DARK} />,
  // Two pints would be two people: one pint, with a head on it.
  pub: (
    <>
      <Path d="M-6 0L-7.5 -19H7.5L6 0z" fill={DARK} />
      <Path d="M-8 -19q0 -5 4 -4q3 -4 7 -1q5 0 5 5z" fill="#FFF8E0" />
    </>
  ),
  // A globe on its stand.
  country: (
    <>
      <Circle cy={-13} r={8.5} fill={DARK} />
      <Path d="M-5 -22.5a11 11 0 1 0 14.5 14M-6 0h12M0 -2v2" stroke={DARK} strokeWidth={2} fill="none" strokeLinecap="round" />
      <Path d="M-5 -17q4 -3 6 0t-3 4zM1 -10q4 -2 5 1q-2 3 -5 2z" fill="#FFD477" />
    </>
  ),
  // A reel of film.
  film: (
    <>
      <Circle cy={-10.5} r={10.5} fill={DARK} />
      <Path d="M0 -16.5h.01M5.7 -12.3h.01M3.5 -5.6h.01M-3.5 -5.6h.01M-5.7 -12.3h.01" stroke="#FFD477" strokeWidth={4.6} strokeLinecap="round" />
    </>
  ),
  // A television with its aerial up.
  series: (
    <>
      <Path d="M-13 -17h26v15h-26zM-9 -2v2M9 -2v2M0 -17l-6 -8M0 -17l7 -7" fill={DARK} stroke={DARK} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M-10 -14.5h15v10h-15z" fill="#FFE9AE" />
    </>
  ),
  // Books, one leaning.
  book: <Path d="M-14 0v-19h5v19zM-8 0v-16h4v16zM-3 0v-21h6v21zM5 0l4 -18l4.5 1l-4 17z" fill={DARK} />,
  // A pan with its lid.
  recipe: <Path d="M-11 0q-2 0 -2 -3v-9h26v9q0 3 -2 3zM-14 -13.5h28v-2h-28zM-2.5 -16v-3h5v3zM-13 -10h-4v3h4zM13 -10h4v3h-4z" fill={DARK} />,
  // A bottle with a candle in it.
  restaurant: (
    <>
      <Path d="M-5 0v-10q0 -3 3 -5v-3h4v3q3 2 3 5v10zM-1.5 -18v-5h3v5z" fill={DARK} />
      <Path d="M0 -23.5q-3 -3 0 -7q3 4 0 7z" fill="#FFFBE6" />
    </>
  ),
  // A shell and a jar of sea glass.
  swim: (
    <>
      <Path d="M-14 0q-3 -12 7 -13q10 1 7 13z" fill={DARK} />
      <Path d="M-7 -1l-4 -10M-7 -1v-11.5M-7 -1l4 -10" stroke="#FFD477" strokeWidth={0.9} />
      <Path d="M4 0v-13h2v-3h6v3h2v13z" fill={DARK} />
      <Path d="M7 -3h.01M11 -4h.01M8.5 -7h.01" stroke="#FFD477" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  // A football.
  ground: (
    <>
      <Circle cy={-9} r={9} fill={DARK} />
      <Path d="M0 -13l4 3l-1.5 4.5h-5l-1.5 -4.5zM0 -13v-4.5M4 -10l4 -1.5M2.5 -5.5l2.5 3.5M-2.5 -5.5l-2.5 3.5M-4 -10l-4 -1.5" fill="#FFD477" stroke="#FFD477" strokeWidth={1.1} />
    </>
  ),
  // A tin of paint, with the brush across it.
  diy: <Path d="M-9 0v-14h18v14zM-9 -14q9 -10 18 0M-3 -16l14 -5l1 2.5l-14 5z" fill={DARK} stroke={DARK} strokeWidth={1.2} fillRule="evenodd" />,
  // A parcel.
  gift: (
    <>
      <Path d="M-11 0v-14h22v14z" fill={DARK} />
      <Path d="M0 0v-14M-11 -8h22" stroke="#FFD477" strokeWidth={1.8} />
      <Path d="M0 -14q-8 -1 -6 -6q5 0 6 6q1 -6 6 -6q2 5 -6 6" fill={DARK} />
    </>
  ),
  // A gramophone.
  album: (
    <>
      <Path d="M-13 0v-7h20v7zM5 -7q5 -4 0 -8M-4 -14q-6 -6 -8 -13q12 -3 20 2q-2 7 -7 11z" fill={DARK} stroke={DARK} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M-8 -3.5h10" stroke="#FFD477" strokeWidth={1.3} strokeLinecap="round" />
    </>
  ),
  // A plant.
  other: <Path d="M-6 0l-1.5 -8h15l-1.5 8zM0 -8q-9 -1 -10 -10q8 0 10 8q-1 -10 4 -14q4 7 -2 14q3 -6 9 -5q-1 7 -9 7z" fill={DARK} />,
};

/** The board between the floors with the name on it. */
function Sign({ home: { x, y, name }, k }: { home: Home; k: number }) {
  const size = sizeToFit(name, face.poster, 76, 14.5, 8.4, 0.03);
  const said = wrapToFit(name, face.poster, { width: 78, size, least: size, lines: 1, spacing: 0.03 }).lines[0];
  const box: Box = [x + 7 * k, y - 84 * k, 86 * k, 20 * k];
  return (
    <Part box={box} view={[7, -84, 86, 20]}>
      <Art>
        <Rect x={9.5} y={-81} width={82} height={16.5} rx={2.5} fill="#0B1B2A" opacity={0.4} />
        <Rect x={8.5} y={-83} width={83} height={17} rx={2.5} fill="#1F4152" />
        <Rect x={8.5} y={-83} width={83} height={17} rx={2.5} fill="none" stroke="#F3E9CD" strokeWidth={1.2} />
        <Path d="M12 -74.5h.01M88 -74.5h.01" stroke="#E3BF62" strokeWidth={2.4} strokeLinecap="round" />
      </Art>
      <Words x={50} y={-74.5 + size * 0.35} w={100} align="centre" face={face.poster} size={size} spacing={size * 0.03} color="#FFF3D0">
        {said}
      </Words>
    </Part>
  );
}

/** The pavement's edge, a lamp post where there is room for one, and puddles. */
const Kerbside = memo(function Kerbside({ kerb, left, right, lamp }: { kerb: number; left: number; right: number; lamp: number | null }) {
  const slabs = useMemo(() => {
    let d = '';
    for (let x = left; x < right; x += 44) d += `M${x} ${kerb}l-4 11`;
    return d;
  }, [left, right, kerb]);
  return (
    <>
      <Defs>
        <RadialGradient id="sameHalo" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFE6A0" stopOpacity={0.75} />
          <Stop offset="0.35" stopColor="#FFC860" stopOpacity={0.26} />
          <Stop offset="1" stopColor="#FFC860" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={left} y={kerb} width={right - left} height={11} fill="#6F8A94" />
      <Rect x={left} y={kerb} width={right - left} height={1.4} fill="#C6D6D6" opacity={0.7} />
      <Path d={slabs} stroke="#2F4A5A" strokeOpacity={0.7} strokeWidth={1} />
      <Rect x={left} y={kerb + 11} width={right - left} height={4.5} fill="#3A5666" />
      <Rect x={left} y={kerb + 15.5} width={right - left} height={3} fill="#0B1B2A" opacity={0.5} />
      <Path d={`M34 ${kerb + 34}q30 -5 74 -2t40 4q-30 5 -70 3t-44 -5zM268 ${kerb + 27}q28 -4 60 -1t30 3q-26 4 -54 3t-36 -5z`} fill="#5E93A0" opacity={0.35} />
      {lamp ? (
        <>
          <Circle cx={lamp} cy={kerb - 112} r={46} fill="url(#sameHalo)" />
          <Path d={`M${lamp - 1.6} ${kerb + 8}V${kerb - 100}h3.2V${kerb + 8}zM${lamp - 4.5} ${kerb + 9}v-13h9v13zM${lamp - 3} ${kerb - 34}h6v-3h-6zM${lamp - 8} ${kerb - 92}h16v-1.8h-16z`} fill="#0F2233" />
          <Path d={`M${lamp - 4} ${kerb - 101}l-3 -17h14l-3 17z`} fill="#FFE9A8" />
          <Path d={`M${lamp - 4.5} ${kerb - 100}h9M${lamp - 7} ${kerb - 118}h14M${lamp - 7} ${kerb - 118}l3 17M${lamp + 7} ${kerb - 118}l-3 17`} stroke="#0F2233" strokeWidth={1.5} />
          <Path d={`M${lamp - 8} ${kerb - 118}q8 -10 16 0zM${lamp - 1} ${kerb - 123}h2v-4h-2z`} fill="#0F2233" />
        </>
      ) : null}
    </>
  );
});

/** A cat on the kerb, seeing to its own affairs. */
const Cat = memo(function Cat({ clock, x, y }: { clock: Clock; x: number; y: number }) {
  const hop = usePoke('hop');
  const box: Box = [x - 26, y - 40, 52, 44];
  return (
    <>
      <Arrive clock={clock} kind="fade" at={0} box={[x - 26, y - 6, 52, 12]}>
        <Art>
          <Pool cx={x} cy={y} rx={17} ry={2.6} />
        </Art>
      </Arrive>
      <Part box={box} pivot="bottom" style={hop.style}>
        <Art>
          <G transform={`translate(${x} ${y})`}>
            <Path d="M9 -2C20 -1 23 -8 18 -14C16 -17 20 -20 22 -17" stroke="#0D1D2C" strokeWidth={3.4} strokeLinecap="round" fill="none" />
            <Path d="M-9 0C-11 -8 -8 -15 -4 -18C-9 -20 -11 -25 -9.5 -29L-9.5 -35L-5 -31.5Q-2 -32.5 1 -31.5L5 -35L5.5 -28C6.5 -24 4.5 -20 1.5 -18.5C9 -15 12 -7 11 0z" fill="#0D1D2C" />
            <Path d="M3 -17C9 -14 11 -7 10.5 -1M5.3 -34L5.6 -28" stroke="#FFC860" strokeOpacity={0.7} strokeWidth={1.1} strokeLinecap="round" fill="none" />
            <Path d="M-6 -26.5h.01M0.5 -26.5h.01" stroke="#FFE27A" strokeWidth={2.3} strokeLinecap="round" />
            <Path d="M-4 0v-9M1 0v-9" stroke="#2A4358" strokeWidth={0.9} />
          </G>
        </Art>
      </Part>
      <Poke box={[x - 24, y - 40, 50, 46]} onPoke={hop.poke} />
    </>
  );
});
