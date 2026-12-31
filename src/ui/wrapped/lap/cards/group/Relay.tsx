/**
 * Weeks one after another with something in each: a paper chain across the
 * room, a link to a week, each looped through the one before. It is hung from
 * pins, swag under swag, with the day the run began on a tag at one end and
 * the day it ended on a tag at the other. Poke it and it swings.
 *
 * The engine knows which weeks had something in them, not whose week each was,
 * so nothing here says so: the colours of the links go round in turn and stand
 * for nobody, and who kept it going is said once, in the engine's words.
 *
 * How it copes with what a group can hold (see also the README):
 *  - three weeks: three large links;
 *  - up to ten in one swag, then two, three and four; a whole year of 52
 *    hangs as four swags of thirteen;
 *  - a whole group of twenty names takes five lines under it;
 *  - a short phone: the swags hang closer and the links are smaller, and a
 *    long run has the table cleared away under it.
 */
import { memo, useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import type { GroupStatOf } from '@/core/wrapped';

import { Pool } from '../../bits';
import { Art, Card, OVER, Over, Part, Room, sentences, useStage, Words, type Box, type GroupCardProps, type Stage } from '../../Card';
import { Arrive, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../../motion';
import { face, ink, sizeToFit, wobble } from '../../tokens';
import { Foot, footOf } from './saying';

export const RELAY_INK = ink.onLight;
const WALL = '#C9BDE6';
const ARRIVAL = 3600;

export function Relay({ stat, place }: GroupCardProps<'relay'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Hall stage={stage} clock={clock} stat={stat} />;
}

/** The strips: the printed side, its lit edge, and the plain back that shows inside the loop. */
const STRIPS = [
  { out: '#D9402F', lit: '#F0705C', back: '#F0BDB2', dark: '#9E2520' },
  { out: '#F2B632', lit: '#FFD977', back: '#FBE9BD', dark: '#B97C12' },
  { out: '#1F7A74', lit: '#4BA69C', back: '#B5D9D2', dark: '#0F4F4C' },
  { out: '#F7EFDD', lit: '#FFFFFF', back: '#E3D8C0', dark: '#B5A582' },
  { out: '#2B4C8C', lit: '#557CC0', back: '#B9C8E6', dark: '#172F60' },
] as const;

interface Link {
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
  n: number;
}

interface Swag {
  links: Link[];
  from: readonly [number, number];
  to: readonly [number, number];
  box: Box;
}

/** The day the run began and the day it ended, as the engine says them. */
export function daysOfRun(line: string): readonly [string, string] {
  const found = /^From (.+?) to (.+?) no week went by/.exec(line);
  return found ? [found[1], found[2]] : ['', ''];
}

/** `many` links along a hanging curve between two pins, evenly by the length of it. */
function hang(many: number, from: readonly [number, number], to: readonly [number, number], sag: number, first: number): Link[] {
  const at = (t: number) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + 4 * sag * t * (1 - t)] as const;
  const steps = 200;
  const along = [0];
  for (let n = 1; n <= steps; n++) {
    const [a, b] = [at((n - 1) / steps), at(n / steps)];
    along.push(along[n - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const whole = along[steps];
  return Array.from({ length: many }, (_, n) => {
    const want = ((n + 0.5) / many) * whole;
    const t = along.findIndex((far) => far >= want) / steps;
    const [x, y] = at(t);
    const [ax, ay] = at(Math.max(0, t - 0.01));
    const [bx, by] = at(Math.min(1, t + 0.01));
    return { x, y, turn: (Math.atan2(by - ay, bx - ax) * 180) / Math.PI, n: first + n };
  });
}

const EDGE = 26;
/** How much longer a link is than its share of the chain: the rest is looped through its neighbours. */
const LOOPED = 1.34;

/** The whole chain between `top` and `foot`: how many swags, how large its links, and where each goes. */
function chainOf(weeks: number, top: number, foot: number): { swags: Swag[]; size: number } {
  const rows = weeks <= 10 ? 1 : weeks <= 22 ? 2 : weeks <= 36 ? 3 : 4;
  const each = (foot - top) / rows;
  const least = Math.floor(weeks / rows);
  // A few links are made large, and hung from pins no further apart than they can reach.
  const largest = rows === 1 ? Math.min(132, Math.max(92, 160 - weeks * 9)) : 92;
  const swags: Swag[] = [];
  let first = 0;
  let size = largest;
  for (let row = 0; row < rows; row++) {
    const many = least + (row < weeks % rows ? 1 : 0);
    const back = row % 2 === 1;
    const slope = rows > 1 ? each * 0.16 : 0;
    let inset = rows === 1 ? 40 : EDGE;
    let sag = Math.min(each * (rows === 1 ? 0.56 : 0.36), rows === 1 ? Math.min(190, 25 * weeks) : 78);
    let y = 0;
    let links: Link[] = [];
    let from: readonly [number, number] = [0, 0];
    let to: readonly [number, number] = [0, 0];
    for (;;) {
      y = top + row * each + (rows === 1 ? Math.max(0, each - sag - largest) * 0.3 : 0);
      const ends = [[inset, y], [393 - inset, y + slope]] as const;
      [from, to] = back ? [[393 - inset, y], [inset, y + slope]] : ends;
      links = hang(many, from, to, sag, first);
      const pitch = Math.hypot(links[1].x - links[0].x, links[1].y - links[0].y);
      if (pitch * LOOPED <= largest * 1.02 || inset > 130) {
        size = Math.min(size, pitch * LOOPED);
        break;
      }
      inset += 4;
      sag *= 0.985;
    }
    first += many;
    swags.push({ links, from, to, box: [-24, y - 40, 441, sag + size + 80] });
  }
  return { swags, size };
}

const Hall = memo(function Hall({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: GroupStatOf<'relay'> }) {
  const caption = { ...sentences(stat.line), size: 17, softLines: 5 };
  const captionBottom = stage.bottom - 18;
  const captionTop = captionBottom - footOf(caption).height;
  const over = stage.top + OVER;
  const tight = stage.clear < 690;
  const floor = captionTop - 26;
  // "Eight weeks running": how many, large; what of, under it.
  const [, count = stat.headline, rest = ''] = /^(.+?) (weeks running)$/i.exec(stat.headline) ?? [];
  const big = sizeToFit(count.toUpperCase(), face.tall, 336, tight ? 56 : 74, 30, 0.01);
  const small = sizeToFit(rest.toUpperCase(), face.tall, 300, tight ? 26 : 34, 18, 0.02);
  const countFoot = over + 16 + big * 0.9;
  const titleFoot = countFoot + (rest ? small * 1.3 : 0);
  const [began, ended] = useMemo(() => daysOfRun(stat.line), [stat.line]);
  /** A long run on a short phone takes the whole wall: the table is put away. */
  const bare = tight && stat.data.longest > 22;
  const { swags, size } = useMemo(() => chainOf(stat.data.longest, titleFoot + 54, floor - (bare ? 22 : tight ? 76 : 100)), [stat.data.longest, titleFoot, floor, tight, bare]);
  const each = Math.min(900, 2300 / swags.length);
  const left = -stage.left;
  const right = left + stage.span;
  const start = swags[0].from;
  const end = swags[swags.length - 1].to;

  return (
    <Card stage={stage} spoken={stat.spoken} ground={WALL} grain={0.2} wall={<Wall stage={stage} floor={floor} left={left} right={right} />}>
      <Over y={over} color="#5B3F94">A link for every week</Over>
      <Words x={28} y={countFoot} face={face.tall} size={big} spacing={big * 0.01} color="#D9402F">{count.toUpperCase()}</Words>
      {rest ? <Words x={29} y={titleFoot} face={face.tall} size={small} spacing={small * 0.02} color="#2F2358">{rest.toUpperCase()}</Words> : null}

      {bare ? null : <Table floor={floor} k={swags.length === 1 && !tight ? 1.36 : 1} />}
      {swags.map((swag, row) => (
        <Hanging key={row} swag={swag} size={size} clock={clock} at={300 + row * each} ms={each} back={row % 2 === 1} />
      ))}
      <Pins swags={swags} />
      <Tag clock={clock} at={500} pin={start} text={began} side={1} />
      <Tag clock={clock} at={2500} pin={end} text={ended} side={end[0] > 196 ? -1 : 1} />

      <Arrive clock={clock} kind="rise" at={2400} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Foot bottom={captionBottom} {...caption} color="#FFF6E2" soft="#E9CFB4" />
      </Arrive>
    </Card>
  );
});

const f = (n: number) => n.toFixed(1);

/** A room got ready: a papered wall, a picture rail, a polished floor. */
const Wall = memo(function Wall({ stage, floor, left, right }: { stage: Stage; floor: number; left: number; right: number }) {
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="relayWall" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor="#DCD2F2" />
          <Stop offset="0.55" stopColor="#C6B9E4" />
          <Stop offset="1" stopColor="#A999CF" />
        </LinearGradient>
        <Pattern id="relayPaper" width={36} height={62} patternUnits="userSpaceOnUse">
          <Rect width={18} height={62} fill="#fff" fillOpacity={0.13} />
          <Path d="M9 12q-5 -5 0 -10q5 5 0 10zM9 12q-6 1 -8 7q7 0 8 -7zM9 12q6 1 8 7q-7 0 -8 -7zM27 43q-5 -5 0 -10q5 5 0 10zM27 43q-6 1 -8 7q7 0 8 -7zM27 43q6 1 8 7q-7 0 -8 -7z" fill="#6E54A6" fillOpacity={0.17} />
        </Pattern>
        <LinearGradient id="relayFloor" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8A5230" />
          <Stop offset="1" stopColor="#54301C" />
        </LinearGradient>
      </Defs>
      <Rect x={left} width={stage.span} height={stage.h} fill="url(#relayWall)" />
      <Rect x={left} width={stage.span} height={stage.h} fill="url(#relayPaper)" />
      <Path d={`M${left + stage.span * 0.55} 0h${stage.span * 0.2}L${left + stage.span * 0.3} ${floor}h${-stage.span * 0.24}z`} fill="#FFF6E0" opacity={0.18} />
      <Rect x={left} y={floor - 21} width={stage.span} height={21} fill="#F4EEE0" />
      <Rect x={left} y={floor - 21} width={stage.span} height={2} fill="#fff" />
      <Rect x={left} y={floor - 15} width={stage.span} height={1.3} fill="#B8AB90" />
      <Rect x={left} y={floor} width={stage.span} height={stage.h - floor} fill="url(#relayFloor)" />
      <Rect x={left} y={floor} width={stage.span} height={5} fill="#2B1509" opacity={0.45} />
      <Path d={Array.from({ length: Math.ceil(stage.span / 62) + 6 }, (_, n) => { const x = 196 + (n - Math.ceil(stage.span / 124) - 3) * 62; return `M${f(x)} ${floor}L${f(196 + (x - 196) * 1.8)} ${stage.h}`; }).join('')} stroke="#38200F" strokeOpacity={0.55} strokeWidth={1.4} />
      <Path d={`M${left} ${floor + 44}H${right}`} stroke="#E2A878" strokeOpacity={0.14} strokeWidth={26} />
    </Room>
  );
});

/** Half of a loop of paper: an arc, and the same arc moved by the width of the strip. */
function band(rx: number, ry: number, deep: number, upper: boolean) {
  const sweep = upper ? 1 : 0;
  return `M${f(-rx)} 0A${f(rx)} ${f(ry)} 0 0 ${sweep} ${f(rx)} 0V${f(-deep)}A${f(rx)} ${f(ry)} 0 0 ${1 - sweep} ${f(-rx)} ${f(-deep)}z`;
}

/**
 * One link, in two halves, drawn about its middle. Every other one is seen
 * more from its side, as the links of a chain are. The upper half shows the
 * outside of the paper and the lower half the inside.
 */
function shapeOf(n: number, size: number) {
  const edge = n % 2 === 1;
  const rx = size / 2;
  return { rx, ry: size * (edge ? 0.2 : 0.37), deep: size * (edge ? 0.36 : 0.24) };
}

const Half = memo(function Half({ link, size, upper }: { link: Link; size: number; upper: boolean }) {
  const { rx, ry, deep } = shapeOf(link.n, size);
  const strip = STRIPS[link.n % STRIPS.length];
  const d = band(rx, ry, deep, upper);
  const y0 = deep / 2;
  // The strip's own shading: darker where it turns away at either end.
  const end = `M${f(-rx)} 0A${f(rx)} ${f(ry)} 0 0 ${upper ? 1 : 0} ${f(-rx * 0.62)} ${f((upper ? -1 : 1) * ry * 0.785)}v${f(-deep)}A${f(rx)} ${f(ry)} 0 0 ${upper ? 0 : 1} ${f(-rx)} ${f(-deep)}z`;
  const rim = `M${f(-rx)} 0A${f(rx)} ${f(ry)} 0 0 ${upper ? 1 : 0} ${f(rx)} 0`;
  return (
    <G transform={`translate(${f(link.x)} ${f(link.y)}) rotate(${f(link.turn)}) translate(0 ${f(y0)})`}>
      <Path d={d} fill={upper ? strip.out : strip.back} />
      {upper ? <Pattern_ n={link.n} rx={rx} ry={ry} deep={deep} color={strip.lit} /> : null}
      <Path d={end} fill={strip.dark} opacity={upper ? 0.42 : 0.3} />
      <Path d={end} fill={strip.dark} opacity={upper ? 0.5 : 0.36} transform="scale(-1 1)" />
      <Path d={rim} stroke={strip.dark} strokeOpacity={0.55} strokeWidth={Math.max(0.5, size * 0.014)} fill="none" />
      <Path d={rim} stroke="#fff" strokeOpacity={upper ? 0.75 : 0.5} strokeWidth={Math.max(0.5, size * 0.018)} fill="none" transform={`translate(0 ${f(-deep)})`} />
    </G>
  );
});

/** What is printed on a strip: stripes along it, spots, or nothing. */
function Pattern_({ n, rx, ry, deep, color }: { n: number; rx: number; ry: number; deep: number; color: string }) {
  const arc = (lift: number) => `M${f(-rx * 0.97)} ${f(-ry * 0.24 - deep * lift)}A${f(rx)} ${f(ry)} 0 0 1 ${f(rx * 0.97)} ${f(-ry * 0.24 - deep * lift)}`;
  if (n % 5 === 0) return <Path d={arc(0.5)} stroke={color} strokeWidth={deep * 0.3} fill="none" />;
  if (n % 5 === 1) return <Path d={arc(0.5)} stroke="#fff" strokeOpacity={0.9} strokeWidth={deep * 0.36} strokeDasharray={`0.01 ${f(deep * 0.75)}`} strokeDashoffset={-deep * 0.3} strokeLinecap="round" fill="none" />;
  if (n % 5 === 2) return <Path d={`${arc(0.28)}${arc(0.72)}`} stroke={color} strokeWidth={deep * 0.13} fill="none" />;
  if (n % 5 === 3) return <Path d={arc(0.5)} stroke="#D9402F" strokeOpacity={0.75} strokeWidth={deep * 0.24} strokeDasharray={`${f(deep * 0.26)} ${f(deep * 0.34)}`} fill="none" />;
  return <Path d={arc(0.5)} stroke="#F2B632" strokeOpacity={0.9} strokeWidth={deep * 0.24} strokeDasharray={`0.01 ${f(deep * 0.62)}`} strokeDashoffset={-deep * 0.3} strokeLinecap="round" fill="none" />;
}

/** One swag. It is looped on link by link from the pin it starts at. */
const Hanging = memo(function Hanging({ swag, size, clock, at, ms, back }: { swag: Swag; size: number; clock: Clock; at: number; ms: number; back: boolean }) {
  const swing = usePoke('swing');
  const open: SharedValue<number> = useDerivedValue(() => span(clock.value, at, ms));
  const { links, box, from, to } = swag;
  const low = Math.max(...links.map(({ y }) => y));
  return (
    <>
      <Unroll box={box} open={open} grow={back ? 'left' : 'right'}>
        <Part box={box} pivot={[196, (from[1] + to[1]) / 2]} style={swing.style}>
          <Art>
            {/* Its shadow on the wall. */}
            <Path
              d={links.map(({ x, y, turn, n }) => { const { rx, ry, deep } = shapeOf(n, size); const a = (turn * Math.PI) / 180; const [dx, dy] = [Math.cos(a) * rx, Math.sin(a) * rx]; const tall = ry + deep / 2; return `M${f(x - dx + 9)} ${f(y - dy + 13)}A${f(rx)} ${f(tall)} ${f(turn)} 1 1 ${f(x + dx + 9)} ${f(y + dy + 13)}A${f(rx)} ${f(tall)} ${f(turn)} 1 1 ${f(x - dx + 9)} ${f(y - dy + 13)}z`; }).join('')}
              stroke="#4A3480"
              strokeOpacity={0.2}
              strokeWidth={size * 0.14}
              fill="none"
            />
            {/* The lower halves go under the link before, the upper halves over it: that is what loops them. */}
            {[...links].reverse().map((link) => (
              <Half key={`b${link.n}`} link={link} size={size} upper={false} />
            ))}
            {links.map((link) => (
              <Half key={`t${link.n}`} link={link} size={size} upper />
            ))}
          </Art>
        </Part>
      </Unroll>
      <Poke box={[60, low - size * 0.9, 273, Math.max(44, size * 1.5)]} onPoke={swing.poke} />
    </>
  );
});

function Pins({ swags }: { swags: readonly Swag[] }) {
  return (
    <Art>
      {swags.flatMap(({ from, to }, row) =>
        [from, to].map(([x, y], n) => (
          <G key={`${row}${n}`}>
            <Circle cx={x + 2} cy={y - 1} r={6} fill="#4A3480" opacity={0.3} />
            <Circle cx={x} cy={y - 4} r={6} fill={n ? '#2B4C8C' : '#D9402F'} />
            <Circle cx={x - 1.8} cy={y - 6} r={1.9} fill="#fff" opacity={0.75} />
          </G>
        )),
      )}
    </Art>
  );
}

/** A tag tied to an end of the chain with the day on it. */
const Tag = memo(function Tag({ clock, at, pin: [px, py], text, side }: { clock: Clock; at: number; pin: readonly [number, number]; text: string; side: 1 | -1 }) {
  if (!text) return null;
  const size = sizeToFit(text, face.hand, 76, 18, 12);
  const w = 92;
  const x = side === 1 ? px - 12 : px + 12 - w;
  const y = py - 44;
  const box: Box = [x - 4, y - 4, w + 8, 48];
  return (
    <Arrive clock={clock} kind="slap" at={at} turn={side * -3} box={box}>
      <Art>
        <Rect x={x + 3} y={y + 4} width={w} height={26} rx={2} fill="#4A3480" opacity={0.26} />
        <Rect x={x} y={y} width={w} height={26} rx={2} fill="#FFFBEF" />
        <Path d={`M${x + 4} ${y + 3.5}h${w - 8}M${x + 4} ${y + 22.5}h${w - 8}`} stroke="#D9402F" strokeOpacity={0.6} strokeWidth={0.9} />
      </Art>
      <Words x={x + w / 2} y={y + 13 + size * 0.3} align="centre" w={w} face={face.hand} size={size} color="#2F2358">
        {text}
      </Words>
    </Arrive>
  );
});

/** Where it was made: the end of a table, with the paste, the scissors and the strips there were left. */
const Table = memo(function Table({ floor, k }: { floor: number; k: number }) {
  const y = floor - 58;
  const strips = Array.from({ length: 7 }, (_, n) => ({ x: 214 + n * 9 + wobble(n, 91) * 7, turn: -10 + wobble(n, 92) * 24, color: STRIPS[(n * 2) % 5] }));
  return (
    <Part box={[196.5 - 150 * k, floor + 6 - 134 * k, 300 * k, 134 * k]} view={[46.5, y - 70, 300, 134]}>
      <Art>
        <Defs>
          <LinearGradient id="relayTop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#F2E3C4" />
            <Stop offset="1" stopColor="#D9C08E" />
          </LinearGradient>
          <LinearGradient id="relayGlass" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#fff" stopOpacity={0.75} />
            <Stop offset="0.3" stopColor="#fff" stopOpacity={0.15} />
            <Stop offset="1" stopColor="#8A7AB8" stopOpacity={0.45} />
          </LinearGradient>
        </Defs>
        {/* The table, its leg and the shade under it. */}
        <Rect x={62} y={y + 16} width={270} height={14} fill="#2F2358" opacity={0.2} />
        <Path d={`M72 ${y + 10}h13l-3 52h-7zM308 ${y + 10}h13l-3 52h-7z`} fill="#A9834E" />
        <Path d={`M72 ${y + 10}h4l0 52h-1z M308 ${y + 10}h4l0 52h-1z`} fill="#E6C893" />
        <Rect x={56} y={y} width={282} height={9} rx={2} fill="url(#relayTop)" />
        <Rect x={62} y={y + 9} width={270} height={9} fill="#B8935A" />
        <Rect x={56} y={y} width={282} height={1.6} fill="#fff" opacity={0.8} />
        {/* Strips in a jar. */}
        {strips.map(({ x, turn, color }, n) => (
          <Path key={n} d={`M${f(x)} ${y - 4}v-52h7.5v52z`} fill={color.out} stroke={color.dark} strokeOpacity={0.4} strokeWidth={0.6} transform={`rotate(${f(turn)} ${f(246)} ${y - 4})`} />
        ))}
        <Pool cx={246} cy={y} rx={26} ry={2.5} strength={0.3} />
        <Path d={`M222 ${y - 36}h48v30q0 5 -5 5h-38q-5 0 -5 -5z`} fill="#EDE8F8" opacity={0.5} />
        <Path d={`M222 ${y - 36}h48v30q0 5 -5 5h-38q-5 0 -5 -5z`} fill="url(#relayGlass)" />
        <Path d={`M220 ${y - 36.5}h52`} stroke="#fff" strokeWidth={3} strokeLinecap="round" />
        <Path d={`M227 ${y - 30}v20`} stroke="#fff" strokeOpacity={0.9} strokeWidth={2.4} strokeLinecap="round" />
        {/* The paste pot, with its brush standing in it. */}
        <Pool cx={122} cy={y} rx={24} ry={2.5} strength={0.3} />
        <Path d={`M125 ${y - 26}L144 ${y - 66}`} stroke="#7A4A22" strokeWidth={5} strokeLinecap="round" />
        <Path d={`M125 ${y - 27}L143 ${y - 65}`} stroke="#D9A25E" strokeWidth={2.2} strokeLinecap="round" />
        <Path d={`M101 ${y - 30}h42l-3 26q-.5 3 -4 3h-28q-3.5 0 -4 -3z`} fill="#2B4C8C" />
        <Path d={`M101 ${y - 30}h10l2 29h-5q-3.5 0 -4 -3z`} fill="#fff" opacity={0.25} />
        <Ellipse cx={122} cy={y - 30} rx={21} ry={4.6} fill="#FBF6E8" />
        <Path d={`M108 ${y - 27.5}q1 9 4 9t3 -8`} fill="#FBF6E8" />
        <Path d={`M107.5 ${y - 18}h29v10h-29z`} fill="#F4EEE0" />
        {/* Round-ended scissors, laid flat. */}
        <Path d={`M158 ${y - 3.5}l42 -4.5M160 ${y - 7.5}l40 5.5`} stroke="#8C97A8" strokeWidth={3} strokeLinecap="round" />
        <Path d={`M160 ${y - 4.5}l38 -4`} stroke="#EEF3FA" strokeWidth={1.1} strokeLinecap="round" />
        <Ellipse cx={206} cy={y - 8.6} rx={7} ry={3.8} stroke="#D9402F" strokeWidth={3} fill="none" />
        <Ellipse cx={206} cy={y - 2.5} rx={7} ry={3} stroke="#D9402F" strokeWidth={3} fill="none" />
      </Art>
    </Part>
  );
});
