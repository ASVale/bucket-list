/**
 * Furthest apart: a folded sea chart with its land in gold leaf, a pin in each
 * of the two places, and a red thread pulled tight between them.
 *
 * The first pin goes in, then the second; the thread runs from one to the
 * other, twangs, and lies still, and a tag with the distance swings from it.
 * Poked, the thread twangs again.
 *
 * The chart is a true one (`chart.ts`): real coasts, centred half way between
 * the pins, in a projection where the straight thread is the shortest way.
 * Everything else that was done somewhere has a small brass stud.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a few kilometres or the far side of the earth: the chart is drawn at the
 *    scale the two places ask for. Close to, it is all land: a sheet of leaf
 *    laid in squares, with finer ruled lines and a scale to match. Very far,
 *    the whole round of the world is on it, rim and all;
 *  - one place north of the other: the names stand beside the pins;
 *  - long names: two lines on a slip of paper, smaller, then cut;
 *  - a short phone: the chart is less tall.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { Circle, ClipPath, Defs, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { kmText } from '@/core/wrapped/words';

import { Gold, Stud } from '../bits';
import { Art, Card, Part, Room, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, widthOf, wobble, wrapToFit } from '../tokens';
import { chartOf, type XY } from './chart';

export const FURTHEST_APART_INK = ink.onDark;
const SEA = '#101926';
const ARRIVAL = 3300;

type Data = StatOf<'furthest-apart'>['data'];

export function FurthestApart({ stat, place }: CardProps<'furthest-apart'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Sheet stage={stage} clock={clock} stat={stat} />;
}

const Sheet = memo(function Sheet({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'furthest-apart'> }) {
  const { a, b, km, north, south, spanKm, places } = stat.data;
  const reach = north.itemId !== south.itemId || north.collectionId !== south.collectionId;
  const two = wrapToFit(stat.line, face.chart, { width: 326, size: 21, least: 16.5, lines: 2 });
  const line = two.lines.at(-1)?.endsWith('…') ? wrapToFit(stat.line, face.chart, { width: 333, size: 17, least: 13.5, lines: 3 }) : two;
  const lineHigh = line.lines.length * line.size * 1.2;
  // Everything under the chart: the distance, the sentence, and the ledger of north and south.
  const under = 138 + lineHigh + (reach ? 82 : 0);
  const top = stage.top + 6;
  const high = Math.max(210, Math.min(430, stage.clear - 6 - under));
  // A tall phone shares what is left between the lines of lettering.
  const spare = Math.max(0, stage.clear - 6 - under - high);
  const view = useMemo<Box>(() => [-stage.left, top, stage.span, high], [stage.left, stage.span, top, high]);
  const chart = useMemo(() => {
    const own = new Set([`${a.collectionId}/${a.itemId}`, `${b.collectionId}/${b.itemId}`]);
    return chartOf(a, b, places.filter((one) => !own.has(`${one.collectionId}/${one.itemId}`)), view, [68, top + high * 0.27, 257, high * 0.5]);
  }, [a, b, places, view, top, high]);
  const foot = top + high;
  // The thread runs from left to right, whichever the engine named first.
  const [from, to] = chart.a.x <= chart.b.x ? [chart.a, chart.b] : [chart.b, chart.a];
  const [first, second] = chart.a.x <= chart.b.x ? [a, b] : [b, a];
  const overAt = foot + 30 + spare * 0.2;
  const kmAt = overAt + 64 + spare * 0.1;
  const lineAt = kmAt + 32 + spare * 0.08;
  const ledger = lineAt + lineHigh + 12 + spare * 0.3;

  return (
    <Card stage={stage} spoken={stat.spoken} ground={SEA} grain={0.2} wall={<Paper stage={stage} view={view} chart={chart} />}>
      <Words x={26} y={foot - 14} w={90} face={face.chart} size={9.5} color="#E9CE80">{kmText(chart.bar.km)}</Words>
      <Studs clock={clock} view={view} others={chart.others} a={chart.a} b={chart.b} />
      <Thread clock={clock} a={from} b={to} km={km} view={view} />
      <Pin clock={clock} at={250} point={from} />
      <Pin clock={clock} at={620} point={to} />
      <Name clock={clock} at={500} title={first.title} point={from} other={to} view={view} />
      <Name clock={clock} at={870} title={second.title} point={to} other={from} view={view} />

      <Arrive clock={clock} kind="rise" at={2000} box={[0, foot + 6, 393, kmAt - foot + 16]}>
        <Words x={196.5} y={overAt} align="centre" face={face.engraved} size={11.5} spacing={3.9} color="#D9B863">FURTHEST APART</Words>
        <Distance y={kmAt} km={km} />
      </Arrive>
      <Arrive clock={clock} kind="rise" at={2200} box={[0, lineAt - 24, 393, lineHigh + 12]}>
        {line.lines.map((text, at) => (
          <Words key={at} x={196.5} y={lineAt + at * line.size * 1.2} align="centre" face={face.chart} size={line.size} color="#EFE5CB">{text}</Words>
        ))}
      </Arrive>
      {reach ? <Ledger clock={clock} y={ledger} north={north.title} south={south.title} spanKm={spanKm} /> : null}
    </Card>
  );
});

/** The number in gold capitals with its unit in italic, sized to fit the stage. */
function Distance({ y, km }: { y: number; km: number }) {
  const [value, unit] = kmText(km).split(' ');
  const size = Math.min(68, sizeToFit(value, face.engraved, 208, 68, 40));
  const small = size * 0.52;
  const after = `${unit} apart`;
  const [w, w2] = [widthOf(value, face.engraved, size), widthOf(after, face.chart, small)];
  const x = 196.5 - (w + 11 + w2) / 2;
  return (
    <>
      {/* Struck in gold: a dark edge below, a bright one above, and the leaf between. */}
      <Words x={x + 1.2} y={y + 2} face={face.engraved} size={size} color="#05080D" opacity={0.8}>{value}</Words>
      <Words x={x - 0.5} y={y - 0.8} face={face.engraved} size={size} color="#FFF3C4">{value}</Words>
      <Words x={x + 0.4} y={y + 0.5} face={face.engraved} size={size} color="#A87B27">{value}</Words>
      <Words x={x} y={y} face={face.engraved} size={size} color="#E6C36C">{value}</Words>
      <Words x={x + w + 11} y={y} face={face.chart} size={small} color="#E6C36C">{after}</Words>
    </>
  );
}

/** The chart's paper across the whole wall: the sea, the land in leaf, the ruled lines, the rose and the scale. */
const Paper = memo(function Paper({ stage, view, chart }: { stage: Stage; view: Box; chart: ReturnType<typeof chartOf> }) {
  const [x, y, w, h] = view;
  const foot = y + h;
  const { left, span: wide } = stage;
  const right = wide - left;
  const cells = useMemo(() => leaves(view), [view]);
  const tints = useMemo(() => tinted(cells), [cells]);
  const rose = useMemo(() => roseSpot(chart, view), [chart, view]);
  return (
    <Room stage={stage}>
      <Defs>
        <Gold />
        <RadialGradient id="apartSea" gradientUnits="userSpaceOnUse" cx={70} cy={y + 20} r={Math.max(560, wide * 0.7)}>
          <Stop offset="0" stopColor="#22324A" />
          <Stop offset="0.55" stopColor="#141F2F" />
          <Stop offset="1" stopColor="#0B111B" />
        </RadialGradient>
        <LinearGradient id="apartLeaf" gradientUnits="userSpaceOnUse" x1={0} y1={y} x2={393} y2={foot}>
          <Stop offset="0" stopColor="#F0D68C" />
          <Stop offset="0.18" stopColor="#D7AB52" />
          <Stop offset="0.4" stopColor="#F3DE9A" />
          <Stop offset="0.58" stopColor="#C9A045" />
          <Stop offset="0.8" stopColor="#EACD7E" />
          <Stop offset="1" stopColor="#B98B31" />
        </LinearGradient>
        <LinearGradient id="apartFall" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#04070C" stopOpacity={0.5} />
          <Stop offset="0.12" stopColor="#04070C" stopOpacity={0} />
          <Stop offset="0.9" stopColor="#04070C" stopOpacity={0} />
          <Stop offset="1" stopColor="#04070C" stopOpacity={0.42} />
        </LinearGradient>
        <Pattern id="apartFleck" width={118} height={97} patternUnits="userSpaceOnUse">
          <Path d={FLECKS.dark} stroke="#5E400C" strokeOpacity={0.42} strokeWidth={0.8} strokeLinecap="round" />
          <Path d={FLECKS.light} stroke="#FFF6D2" strokeOpacity={0.6} strokeWidth={0.8} strokeLinecap="round" />
        </Pattern>
        <ClipPath id="apartView">
          <Rect x={x} y={y} width={w} height={h} />
        </ClipPath>
        <ClipPath id="apartLand">
          <Path d={chart.land} clipRule="evenodd" />
        </ClipPath>
      </Defs>
      <Rect x={-left} width={wide} height={stage.h} fill="url(#apartSea)" />
      <G clipPath="url(#apartView)">
        {chart.rim ? <Circle cx={chart.rim.x} cy={chart.rim.y} r={chart.rim.r + 3.5} fill="none" stroke="#D9B863" strokeOpacity={0.5} strokeWidth={0.7} /> : null}
        {chart.rim ? <Circle cx={chart.rim.x} cy={chart.rim.y} r={chart.rim.r} fill="none" stroke="#D9B863" strokeOpacity={0.8} strokeWidth={1.1} /> : null}
        <Path d={chart.grid} stroke="#D9B863" strokeOpacity={0.2} strokeWidth={0.6} fill="none" />
        {/* The engraver's lines along the shore, each a little fainter as it goes out to sea. */}
        <Path d={chart.shore} fill="none" stroke="#D9B863" strokeOpacity={0.22} strokeWidth={9.4} strokeLinejoin="round" />
        <Path d={chart.shore} fill="none" stroke="url(#apartSea)" strokeWidth={8.2} strokeLinejoin="round" />
        <Path d={chart.shore} fill="none" stroke="#D9B863" strokeOpacity={0.42} strokeWidth={5} strokeLinejoin="round" />
        <Path d={chart.shore} fill="none" stroke="url(#apartSea)" strokeWidth={3.9} strokeLinejoin="round" />
        <Path d={chart.land} fill="#000" fillRule="evenodd" opacity={0.5} transform="translate(1.6 2.6)" />
        <Path d={chart.land} fill="url(#apartLeaf)" fillRule="evenodd" />
        {/* Leaf goes on in squares: each takes the light its own way, and is twice as thick where it laps. */}
        <G clipPath="url(#apartLand)">
          <G transform={`rotate(-7 196 ${y + h / 2})`}>
            {tints.map(({ d, dark, light }) => (
              <Path key={d} d={d} fill={dark ? '#6B4A10' : '#FFF8DA'} opacity={light} />
            ))}
            <Path d={cells.map(({ cx, cy }) => `M${cx} ${cy + LEAF}V${cy}h${LEAF}`).join('')} stroke="#FFF3C4" strokeOpacity={0.5} strokeWidth={0.9} fill="none" />
            <Path d={cells.map(({ cx, cy }) => `M${cx + 1.6} ${cy + LEAF}V${cy + 1.6}h${LEAF - 1.6}`).join('')} stroke="#6B4A10" strokeOpacity={0.28} strokeWidth={0.7} fill="none" />
          </G>
          <Rect x={x} y={y} width={w} height={h} fill="url(#apartFleck)" />
          {CRACKS.map((d, at) => (
            <Path key={at} d={d} transform={`translate(${(wobble(at, 3) * 330).toFixed(0)} ${(y + wobble(at, 4) * h).toFixed(0)})`} stroke="#3A2708" strokeOpacity={0.4} strokeWidth={0.7} fill="none" />
          ))}
          <Path d={chart.grid} stroke="#5E400C" strokeOpacity={0.34} strokeWidth={0.6} fill="none" />
        </G>
        <Path d={chart.land} fill="none" stroke="#5B3D09" strokeWidth={0.9} strokeLinejoin="round" opacity={0.8} />
        <Rect x={x} y={y} width={w} height={h} fill="url(#apartFall)" />
        <Rose x={rose.x} y={rose.y} turn={chart.northAt(rose.x, rose.y)} />
      </G>
      {/* The neat line round the chart, a thick rule and a thin one. */}
      <Path d={`M${-left + 14} ${y}H${right - 14}M${-left + 14} ${foot}H${right - 14}`} stroke="#D9B863" strokeWidth={1.8} />
      <Path d={`M${-left + 14} ${y - 4}H${right - 14}M${-left + 14} ${foot + 4}H${right - 14}`} stroke="#D9B863" strokeWidth={0.6} opacity={0.8} />
      <Scale y={foot} bar={chart.bar} />
      {/* The chart was folded to be carried. */}
      {[0.335, 0.667].map((k) => {
        const fold = -left + wide * k;
        return (
          <G key={k}>
            <Rect x={fold - 7} width={7} height={stage.h} fill="#000" opacity={0.09} />
            <Rect x={fold} width={0.9} height={stage.h} fill="#fff" opacity={0.13} />
            <Rect x={fold + 0.9} width={9} height={stage.h} fill="#fff" opacity={0.022} />
          </G>
        );
      })}
    </Room>
  );
});

/** A compass rose, turned so that it points north where it is drawn. */
function Rose({ x, y, turn }: { x: number; y: number; turn: number }) {
  return (
    <G transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`}>
      <Circle r={21} fill="#101926" opacity={0.72} />
      <Circle r={18.5} fill="none" stroke="#D9B863" strokeWidth={0.8} />
      <Circle r={14} fill="none" stroke="#D9B863" strokeWidth={0.5} strokeDasharray="1 1.9" />
      <Path d="M0-15L2.600-2.600 15 0 2.600 2.600 0 15-2.600 2.600-15 0-2.600-2.600z" fill="#101926" stroke="#D9B863" strokeWidth={0.7} transform="rotate(45) scale(0.72)" />
      <Path d="M0-25L3.600-3.600 21 0 3.600 3.600 0 21-3.600 3.600-21 0-3.600-3.600z" fill="#1B283A" stroke="#E9CE80" strokeWidth={0.8} />
      <Path d="M0-25V0L3.600-3.600zM21 0H0l3.600 3.600zM0 21V0l-3.600 3.600zM-21 0H0l-3.600-3.600z" fill="#E9CE80" />
      <Path d="M0-34l3.400 7.500h-6.800z" fill="#C8312F" stroke="#7A1512" strokeWidth={0.4} />
    </G>
  );
}

/** The scale, in black and gold lengths, sat on the chart's bottom rule. */
function Scale({ y, bar }: { y: number; bar: { km: number; length: number } }) {
  const half = bar.length / 2;
  return (
    <>
      <Rect x={18} y={y - 25} width={bar.length + 16} height={21} rx={1} fill="#101926" opacity={0.86} />
      <Rect x={26} y={y - 10.5} width={half} height={3.4} fill="#E9CE80" />
      <Rect x={26} y={y - 10.5} width={bar.length} height={3.4} fill="none" stroke="#E9CE80" strokeWidth={0.7} />
    </>
  );
}

const LEAF = 47;
/** The squares the leaf was laid in, each with its own light. */
function leaves([x, y, w, h]: Box) {
  const out: { cx: number; cy: number; light: number; dark: boolean }[] = [];
  const [m, n] = [Math.ceil((w + 120) / LEAF), Math.ceil((h + 120) / LEAF)];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < m; i++) {
      const k = wobble(i + j * 41, 7);
      out.push({ cx: Math.round((x - 60 + i * LEAF) * 10) / 10, cy: Math.round((y - 60 + j * LEAF + (i % 2) * 3) * 10) / 10, light: Math.round((0.03 + Math.abs(k - 0.5) * 0.32) * 100) / 100, dark: k < 0.5 });
    }
  }
  return out;
}

/** The leaves gathered by how they take the light, four strengths of each: a path to a tint, not a square to a leaf. */
function tinted(cells: ReturnType<typeof leaves>) {
  const most = Math.max(...cells.map(({ light }) => light), 0.001);
  const sets = new Map<string, { d: string; dark: boolean; light: number }>();
  for (const { cx, cy, light, dark } of cells) {
    const step = Math.max(1, Math.ceil((light / most) * 4));
    const set = sets.get(`${dark}${step}`) ?? { d: '', dark: Boolean(dark), light: (most * (step - 0.5)) / 4 };
    set.d += `M${cx} ${cy}h${LEAF}v${LEAF}h${-LEAF}z`;
    sets.set(`${dark}${step}`, set);
  }
  return [...sets.values()];
}

/** Flecks in the leaf: dots, as strokes with next to no length. */
const flecks = (dark: boolean) =>
  Array.from({ length: 90 }, (_, i) => i)
    .filter((i) => wobble(i, 6) > 0.45 === dark)
    .map((i) => `M${(wobble(i, 1) * 118).toFixed(1)} ${(wobble(i, 2) * 97).toFixed(1)}h.01`)
    .join('');
const FLECKS = { dark: flecks(true), light: flecks(false) };
const CRACKS = Array.from({ length: 11 }, (_, i) => {
  let d = 'M0 0';
  for (let k = 0; k < 5; k++) d += `l${(4 + wobble(i * 7 + k, 8) * 9).toFixed(1)} ${((wobble(i * 7 + k, 9) - 0.5) * 12).toFixed(1)}`;
  return d;
});

/** Where the rose goes: clear of the thread and of the names at its ends, and where north is nearest to straight up. */
function roseSpot({ a, b, northAt }: ReturnType<typeof chartOf>, [, y, , h]: Box): XY {
  const spots: XY[] = [
    { x: 347, y: y + 48 },
    { x: 46, y: y + 48 },
    { x: 347, y: y + h - 40 },
    { x: 46, y: y + h - 66 },
    { x: 200, y: y + h - 44 },
    { x: 270, y: y + h - 48 },
  ];
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const score = (p: XY) => {
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / Math.max(1e-6, dx * dx + dy * dy)));
    const thread = Math.hypot(p.x - a.x - dx * k, p.y - a.y - dy * k);
    const names = Math.min(Math.hypot(p.x - a.x, p.y - a.y), Math.hypot(p.x - b.x, p.y - b.y));
    return Math.min(thread, 90) + Math.min(names, 100) * 0.6 - Math.abs(northAt(p.x, p.y)) * 1.1;
  };
  return spots.reduce((best, spot) => (score(spot) > score(best) ? spot : best));
}

/** A brass stud for everything else that was done somewhere, thinned where they would sit on top of each other. */
function Studs({ clock, view, others, a, b }: { clock: Clock; view: Box; others: readonly XY[]; a: XY; b: XY }) {
  const shown = useMemo(() => {
    const out: XY[] = [];
    for (const p of others) {
      if (p.x < 6 || p.x > 387 || p.y < view[1] + 6 || p.y > view[1] + view[3] - 6) continue;
      if ([a, b, ...out].every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 4.6)) out.push(p);
    }
    return out;
  }, [others, view, a, b]);
  if (shown.length === 0) return null;
  return (
    <Arrive clock={clock} kind="fade" at={150} box={[0, view[1], 393, view[3]]}>
      <Art>
        <Defs>
          <Stud />
        </Defs>
        {shown.map((p, at) => (
          <G key={at}>
            <Circle cx={p.x + 1} cy={p.y + 1.7} r={2.9} fill="#000" opacity={0.45} />
            <Circle cx={p.x} cy={p.y} r={2.7} fill="url(#lapStud)" stroke="#5B3D09" strokeWidth={0.6} />
          </G>
        ))}
      </Art>
    </Arrive>
  );
}

/** A glass-headed pin, its point in the place. */
function Pin({ clock, at, point: { x, y } }: { clock: Clock; at: number; point: XY }) {
  return (
    <Arrive clock={clock} kind="drop" at={at} box={[x - 16, y - 32, 40, 40]}>
      <Art>
        <Defs>
          <RadialGradient id="apartPin" cx="34%" cy="28%" r="80%">
            <Stop offset="0" stopColor="#FFB3A6" />
            <Stop offset="0.3" stopColor="#E2372F" />
            <Stop offset="1" stopColor="#8A0F14" />
          </RadialGradient>
        </Defs>
        <Path d={`M${x} ${y}L${x + 15} ${y + 5}`} stroke="#000" strokeOpacity={0.4} strokeWidth={2.4} strokeLinecap="round" />
        <Path d={`M${x} ${y}L${x + 4} ${y - 15}`} stroke="#E8EAED" strokeWidth={1.7} strokeLinecap="round" />
        <Path d={`M${x + 0.5} ${y}L${x + 4.5} ${y - 15}`} stroke="#7C848C" strokeWidth={0.6} />
        <Circle cx={x + 5.6} cy={y - 20.5} r={7.6} fill="url(#apartPin)" />
        <Path d={`M${x + 1} ${y - 23.5}q1.500-3 4.400-3.300`} stroke="#fff" strokeWidth={1.5} strokeLinecap="round" fill="none" opacity={0.85} />
        {/* The thread's turn round the pin. */}
        <Path d={`M${x - 2.4} ${y - 2.8}q2.600 2.200 6 .6M${x - 2} ${y - 4.4}q2.600 2.200 5.800 .7`} stroke="#C8312F" strokeWidth={1.5} strokeLinecap="round" fill="none" />
      </Art>
    </Arrive>
  );
}

/** The thread: it runs from the first pin to the second, twangs and lies still. */
function Thread({ clock, a, b, km, view }: { clock: Clock; a: XY; b: XY; km: number; view: Box }) {
  const long = Math.hypot(b.x - a.x, b.y - a.y);
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  // The thread goes round the pins just above their points.
  const [x, y] = [a.x + 0.6, a.y - 3];
  const box: Box = [x, y - 24, long, 48];
  const open = useDerivedValue(() => {
    const k = span(clock.value, 1050, 620);
    return k * k * (3 - 2 * k);
  });
  const twang = usePoke('wob');
  // How far the thread is from still: just after it is made fast, and after a poke.
  const loose = useDerivedValue(() => Math.max(0, Math.min(span(clock.value, 1640, 60), 1 - span(clock.value, 1700, 650)), 1 - twang.poked.value));
  const up = useAnimatedStyle(() => ({ opacity: loose.value * (0.5 + 0.5 * Math.sin(loose.value * 38)) }));
  const down = useAnimatedStyle(() => ({ opacity: loose.value * (0.5 - 0.5 * Math.sin(loose.value * 38)) }));
  const still = useAnimatedStyle(() => ({ opacity: 1 - 0.6 * loose.value }));
  const bow = (sag: number) => `M${x} ${y}Q${x + long / 2} ${y + sag} ${x + long} ${y}`;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 3 };
  const text = kmText(km);
  const w = widthOf(text, face.engravedBold, 11.5) + 30;
  const tag: Box = [mid.x - w / 2 + 6, mid.y, w, 52];
  // On a chart where the thread runs up and down, the tag hangs clear to its right.
  const steep = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
  const [tx, ty] = [steep ? mid.x + 10 : mid.x - w / 2 + 8, mid.y + (steep ? 14 : 17)];
  const hole = { x: steep ? tx + 8 : tx + w - 8, y: ty + 12 };
  return (
    <>
      <Part box={box} pivot={[x, y]} style={{ transform: [{ rotate: `${angle}deg` }] }}>
        <Unroll box={box} open={open} grow="right">
          <Part box={box} style={still}>
            <Art>
              <Path d={`M${x} ${y + 4.5}h${long}`} stroke="#000" strokeOpacity={0.34} strokeWidth={2.6} />
              <Path d={`M${x} ${y}h${long}`} stroke="#8E1716" strokeWidth={2.5} />
              <Path d={`M${x} ${y - 0.2}h${long}`} stroke="#D83A34" strokeWidth={1.7} />
              <Path d={`M${x} ${y - 0.3}h${long}`} stroke="#F7A89D" strokeWidth={0.8} strokeDasharray="2.400 2.800" />
            </Art>
          </Part>
          <Part box={box} style={up}>
            <Art>
              <Path d={bow(-15)} stroke="#D83A34" strokeWidth={1.7} fill="none" />
            </Art>
          </Part>
          <Part box={box} style={down}>
            <Art>
              <Path d={bow(15)} stroke="#D83A34" strokeWidth={1.7} fill="none" />
            </Art>
          </Part>
        </Unroll>
      </Part>
      <Arrive clock={clock} kind="fade" at={1700} box={tag} pivot={[mid.x, mid.y]}>
        <Arrive clock={clock} kind="sway" at={1700} box={tag} pivot={[mid.x, mid.y]}>
          <Art box={[Math.min(tx, mid.x) - 8, mid.y - 6, w + 40, 56]}>
            <Path d={`M${mid.x} ${mid.y}q${(hole.x - mid.x) * 0.15} ${(hole.y - mid.y) * 0.7} ${hole.x - mid.x} ${hole.y - mid.y}`} stroke="#EADDB8" strokeWidth={1} fill="none" />
            <G transform={`rotate(${steep ? 4 : -5} ${hole.x} ${hole.y})`}>
              {[
                [2.6, 4.2, '#000', 0.32],
                [1.4, 2.2, '#000', 0.28],
                [0, 0, '#F3E8CB', 1],
              ].map(([dx, dy, fill, opacity], at) => (
                <Path key={at} d={plate(tx + Number(dx), ty + Number(dy), w, 24, !steep)} fill={String(fill)} opacity={Number(opacity)} />
              ))}
              <Path d={plate(tx + 2, ty + 2, w - 4, 20, !steep)} fill="none" stroke="#B4433A" strokeOpacity={0.55} strokeWidth={0.6} />
              <Circle cx={hole.x} cy={hole.y} r={3.4} fill="#B4433A" />
              <Circle cx={hole.x} cy={hole.y} r={1.6} fill="#1B2536" />
            </G>
          </Art>
          <Part box={[tx, ty, w, 24]} pivot={[hole.x, hole.y]} style={{ transform: [{ rotate: `${steep ? 4 : -5}deg` }] }}>
            <Words x={tx + w / 2 + (steep ? 5 : -5)} y={ty + 16.2} align="centre" w={w} face={face.engravedBold} size={11.5} color="#2A1D0A">{text}</Words>
          </Part>
        </Arrive>
      </Arrive>
      <Poke box={[Math.max(4, mid.x - 62), Math.max(view[1], mid.y - 26), 124, 74]} onPoke={twang.poke} />
    </>
  );
}

/** A tag with two corners cut, at its right end or its left. */
const plate = (x: number, y: number, w: number, h: number, right: boolean) =>
  right ? `M${x} ${y}h${w - 6}l6 6v${h - 12}l-6 6h${-(w - 6)}z` : `M${x + w} ${y}h${-(w - 6)}l-6 6v${h - 12}l6 6h${w - 6}z`;

/** The name of a place on a slip of paper by its pin, on the side the thread does not go. */
function Name({ clock, at, title, point, other, view }: { clock: Clock; at: number; title: string; point: XY; other: XY; view: Box }) {
  const text = wrapToFit(title, face.chart, { width: 108, size: 14.5, least: 10.5, lines: 2, single: 12 });
  const w = Math.max(...text.lines.map((one) => widthOf(one, face.chart, text.size))) + 15;
  const h = text.lines.length * text.size * 1.08 + 6;
  const below = other.y <= point.y;
  const x = Math.max(12, Math.min(381 - w, point.x - w / 2));
  const y = Math.max(view[1] + 6, Math.min(view[1] + view[3] - h - 6, below ? point.y + 9 : point.y - 34 - h));
  const box: Box = [x, y, w, h];
  const turn = (wobble(Math.round(point.x), 3) - 0.5) * 3;
  return (
    <Arrive clock={clock} kind="slap" at={at} turn={turn} box={box}>
      <Art box={[x - 4, y - 4, w + 12, h + 12]}>
        <Rect x={x + 1.2} y={y + 2} width={w} height={h} fill="#000" opacity={0.3} />
        <Rect x={x + 2.2} y={y + 3.6} width={w} height={h} fill="#000" opacity={0.22} />
        <Rect x={x} y={y} width={w} height={h} fill="#F3E8CB" />
        <Path d={`M${x} ${y + 0.5}h${w}`} stroke="#fff" strokeOpacity={0.7} strokeWidth={1} />
        <Path d={`M${x} ${y + h - 0.5}h${w}`} stroke="#A38F60" strokeWidth={0.8} />
      </Art>
      {text.lines.map((one, n) => (
        <Words key={n} x={x + w / 2} y={y + text.size * (0.96 + n * 1.08) + 0.8} align="centre" w={w + 6} face={face.chart} size={text.size} color="#2A1D0A">{one}</Words>
      ))}
    </Arrive>
  );
}

/** The furthest north and south, and how far between. */
function Ledger({ clock, y, north, south, spanKm }: { clock: Clock; y: number; north: string; south: string; spanKm: Data['spanKm'] }) {
  const ends: [string, string, number][] = [
    ['Furthest north', north, 30],
    ['Furthest south', south, 206.5],
  ];
  return (
    <Arrive clock={clock} kind="rise" at={2500} box={[24, y - 6, 345, 96]}>
      <Art box={[24, y - 6, 345, 20]}>
        <Path d={`M30 ${y}h156.500M206.500 ${y}h156.500`} stroke="#D9B863" strokeOpacity={0.6} strokeWidth={0.9} />
      </Art>
      {ends.map(([label, title, x]) => {
        const text = wrapToFit(title, face.chart, { width: 156, size: 18, least: 13.5, lines: 1 });
        return (
          <Part key={label} box={[x, y, 160, 50]}>
            <Words x={x} y={y + 20} w={170} face={face.chartCaps} size={13} spacing={1.1} color="#E3C473">{label}</Words>
            <Words x={x} y={y + 41} w={170} face={face.chart} size={text.size} color="#EFE5CB">{text.lines[0]}</Words>
          </Part>
        );
      })}
      <Words x={196.5} y={y + 72} align="centre" face={face.chart} size={15.5} color="#C9BD9C">{`${kmText(spanKm)} from top to bottom.`}</Words>
    </Arrive>
  );
}
