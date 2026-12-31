/**
 * What time of day it all gets done: a wind-up alarm clock on a bedside table,
 * in the dark or at first light by which it is.
 *
 * The dial goes round once in a day, midnight at the top, and carries a dot of
 * luminous paint for each thing done, at its hour. The hands run on to the
 * latest of the year (or the earliest, for an early bird), and the bells go.
 * Two cards stood against its feet say what was earliest and what was latest;
 * a sun and a moon on the rim mark when. A poke sets the bells off again.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a busy hour: the dots close up, and from ten in one hour they become a
 *    bar of paint, all to one scale;
 *  - an evening that ran past midnight: the dial has no seam, so it is only
 *    a little past the top;
 *  - long titles: two lines on a card, smaller, then cut with an ellipsis;
 *  - a short phone: the clock and its cards shrink together, and on a tall one
 *    they grow.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { clock as clockText } from '@/core/wrapped/words';

import { Pool } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, wrapToFit } from '../tokens';

export const TIME_OF_DAY_INK = ink.onDark;

type Data = StatOf<'time-of-day'>['data'];

/** The two rooms: the same table, before dawn or long after dark. */
const LOOK = {
  late: {
    ground: '#151A3A', wall: ['#1A2048', '#141936', '#0D1026'], stripe: '#8FA2E8', light: '#A9BEFF', lightAt: 0.13,
    wood: ['#3A2A3C', '#221829'], woodEdge: '#7C6484', drawer: ['#2C2032', '#1A121F'],
    case: ['#F0826B', '#C2402F', '#6E1B1A'], over: '#9FB0EA', head: '#D9F2C0', lead: '#F2ECDD', soft: '#B9B4CC',
    dial: '#12161F', dialEdge: '#05070C', figure: '#CFEFB0', paint: '#CFF5A2', halo: '#A8F07A', tick: '#7E9A74', hand: '#D8F3B8', arc: '#5E6FB8',
  },
  early: {
    ground: '#6A4A62', wall: ['#54415F', '#8E5A66', '#D08B68'], stripe: '#FFE3B8', light: '#FFD99A', lightAt: 0.34,
    wood: ['#C98E62', '#8D5636'], woodEdge: '#FFE0B2', drawer: ['#8A5238', '#5E3426'],
    case: ['#B9E3DC', '#5DA39C', '#24605E'], over: '#FFD9A8', head: '#FFF1D2', lead: '#FFF4E0', soft: '#F0CFB4',
    dial: '#FBF3DE', dialEdge: '#D9C79C', figure: '#33302C', paint: '#D8562F', halo: '#F3B08A', tick: '#8C7D62', hand: '#26313A', arc: '#E8A15C',
  },
} as const;
type Look = (typeof LOOK)[keyof typeof LOOK];

/** The clock's own drawing: its middle, the case, the dial. */
const CX = 196.5;
const CY = 190;
const R = 112;
const FACE = 93;
const VIEW: Box = [20, 22, 353, 322];
/** How far back the table's top goes, in stage points: the clock at the back, the cards at the front. */
const DEEP = 106;
/** Where its feet are, in its own points. */
const FOOT = 322;

const round = (minute: number) => (minute / 1440) * 360;
const at = (r: number, degrees: number): [number, number] => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
};
const f = (n: number) => n.toFixed(2);
const arc = (r: number, from: number, to: number) => {
  const [[x1, y1], [x2, y2]] = [at(r, from), at(r, to)];
  return `M${f(x1)} ${f(y1)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${f(x2)} ${f(y2)}`;
};

export function TimeOfDay({ stat, place }: CardProps<'time-of-day'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3400);
  return <Bedside stage={stage} clock={clock} stat={stat} />;
}

const Bedside = memo(function Bedside({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'time-of-day'> }) {
  const { data } = stat;
  const look = LOOK[data.mode];
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 18;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;
  const head = over + 46;
  /** The front edge of the table's top. */
  const table = captionTop - 26;
  const stand = table - DEEP + 14;
  const room = stand - (head + 14);
  const k = Math.max(0.7, Math.min(1.3, room / (FOOT - VIEW[1])));
  // On a tall phone the clock does not grow for ever: the spare goes above it.
  const box: Box = [CX - (VIEW[2] / 2) * k, stand - (FOOT - VIEW[1]) * k, VIEW[2] * k, VIEW[3] * k];
  const patch = head + 34;

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={look.ground}
      grain={0.16}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id={`clockWall${data.mode}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={look.wall[0]} />
              <Stop offset="0.45" stopColor={look.wall[1]} />
              <Stop offset="0.85" stopColor={look.wall[2]} />
            </LinearGradient>
            <Pattern id={`clockPaper${data.mode}`} width={44} height={44} patternUnits="userSpaceOnUse">
              <Path d="M22 0v44" stroke={look.stripe} strokeOpacity={0.05} strokeWidth={14} />
              <Path d="M0 0v44M44 0v44" stroke={look.stripe} strokeOpacity={0.07} strokeWidth={0.8} />
              <Path d="M22 13.500q1.200 5.300 6.500 6.500q-5.300 1.200-6.500 6.500q-1.200-5.300-6.500-6.500q5.300-1.200 6.500-6.500z" fill={look.stripe} fillOpacity={0.12} />
              <Circle cx={0} cy={42} r={1.4} fill={look.stripe} fillOpacity={0.16} />
              <Circle cx={44} cy={42} r={1.4} fill={look.stripe} fillOpacity={0.16} />
            </Pattern>
            <LinearGradient id={`clockTop${data.mode}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={look.wood[1]} />
              <Stop offset="1" stopColor={look.wood[0]} />
            </LinearGradient>
            <LinearGradient id={`clockDrawer${data.mode}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={look.drawer[0]} />
              <Stop offset="1" stopColor={look.drawer[1]} />
            </LinearGradient>
            <RadialGradient id={`clockDim${data.mode}`} cx="50%" cy="48%" r="75%">
              <Stop offset="0.45" stopColor="#000" stopOpacity={0} />
              <Stop offset="1" stopColor="#0A0716" stopOpacity={0.45} />
            </RadialGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill={`url(#clockWall${data.mode})`} />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill={`url(#clockPaper${data.mode})`} />
          {/* The window across the room, thrown on the wall: four panes of moonlight, or of the first sun. */}
          {[-3, 0, 3].map((d) => (
            <Path key={d} d={PANES.map((pane) => pane(patch, table - DEEP + 30, d)).join('')} fill={look.light} opacity={look.lightAt / 2.4} />
          ))}
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill={`url(#clockDim${data.mode})`} />
          {/* The table: its top, the moulded edge, the drawer the words are on. */}
          <Rect x={-stage.left} y={table - DEEP} width={stage.span} height={DEEP} fill={`url(#clockTop${data.mode})`} />
          <Path d={[0.14, 0.3, 0.5, 0.74].map((n) => `M${-stage.left} ${f(table - DEEP * (1 - n))}h${f(stage.span)}`).join('')} stroke="#000" strokeOpacity={0.14} strokeWidth={0.9} />
          <Rect x={-stage.left} y={table - DEEP} width={stage.span} height={1.2} fill={look.woodEdge} opacity={0.35} />
          <Rect x={-stage.left} y={table} width={stage.span} height={stage.h - table} fill={`url(#clockDrawer${data.mode})`} />
          <Rect x={-stage.left} y={table} width={stage.span} height={9} fill={look.wood[0]} />
          <Rect x={-stage.left} y={table} width={stage.span} height={1.6} fill={look.woodEdge} opacity={0.8} />
          <Rect x={-stage.left} y={table + 9} width={stage.span} height={5} fill="#000" opacity={0.3} />
          <Rect x={-stage.left} y={table + 14} width={stage.span} height={5} fill="#000" opacity={0.13} />
        </Room>
      }>
      <Over y={over} color={look.over}>{data.mode === 'late' ? 'By the bedside clock' : 'Up before the alarm'}</Over>
      <Words x={29} y={head} face={face.display} size={40} spacing={-0.4} color={look.head}>{stat.headline}</Words>

      <Clockwork box={box} clock={clock} data={data} look={look} />
      <Art box={[140, table - 60, 116, 56]}>
        <Spectacles x={198} y={table - 30} />
      </Art>
      <Stood clock={clock} from={1300} x={24} foot={table - 12} word="Earliest" thing={data.earliest} sun />
      <Stood clock={clock} from={1500} x={255} foot={table - 9} word="Latest" thing={data.latest} />

      <Arrive clock={clock} kind="rise" at={2500} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color={look.lead} soft={look.soft} />
      </Arrive>
    </Card>
  );
});

/** The window's four panes on the wall, leaning with the light. */
const PANES = [0, 1, 2, 3].map((n) => (top: number, bottom: number, grow: number) => {
  const high = Math.min(330, bottom - top - 16);
  const [col, row] = [n % 2, Math.floor(n / 2)];
  const x = 150 + col * 104 - row * 34 - grow;
  const y = top + row * (high / 2 + 8) - grow + col * -14;
  const [w, h] = [94 + grow * 2, high / 2 + grow * 2];
  return `M${f(x)} ${f(y)}l${f(w)} -13l-32 ${f(h)}l${f(-w)} 13z`;
});

const Clockwork = memo(function Clockwork({ box, clock, data, look }: { box: Box; clock: Clock; data: Data; look: Look }) {
  const wob = usePoke('wob');
  const { poked } = wob;
  const aim = data.mode === 'late' ? data.latest.minute : data.earliest.minute;
  // The bells: a quick shiver when the hands get there, and again when poked.
  const shiver = useAnimatedStyle(() => {
    const k = span(clock.value, 2300, 700);
    const again = poked.value;
    const by = k > 0 && k < 1 ? (1 - k) * Math.sin(k * 75) : again < 1 ? (1 - again) * Math.sin(again * 80) : 0;
    return { transform: [{ rotate: `${by * 2.4}deg` }] };
  });
  const hammer = useAnimatedStyle(() => {
    const k = span(clock.value, 2300, 700);
    const again = poked.value;
    const by = k > 0 && k < 1 ? Math.sin(k * 75) : again < 1 ? Math.sin(again * 80) * (1 - again) : 0;
    return { transform: [{ rotate: `${by * 13}deg` }] };
  });
  // Four hours of running to get there: the hour hand a sixth of the way round, the minute hand four times.
  const hour = useAnimatedStyle(() => {
    const now = aim - 240 * (1 - easeOut(span(clock.value, 250, 2050)));
    return { transform: [{ rotate: `${(now / 1440) * 360}deg` }] };
  });
  const minute = useAnimatedStyle(() => {
    const now = aim - 240 * (1 - easeOut(span(clock.value, 250, 2050)));
    return { transform: [{ rotate: `${(now / 60) * 360}deg` }] };
  });
  const whole: Box = [CX - R - 20, VIEW[1], 2 * R + 40, FOOT - VIEW[1] + 4];
  const hands: Box = [CX - 90, CY - 90, 180, 180];

  return (
    <Part box={box} view={VIEW}>
      <Art>
        {/* Its shadow on the wall and on the table. */}
        {[0, 1, 2].map((n) => (
          <Circle key={n} cx={CX + 20 + n * 2} cy={CY + 10 + n * 2} r={R - 2 + n * 4} fill="#05040F" opacity={0.13} />
        ))}
        <Pool cx={CX + 6} cy={FOOT} rx={104} ry={7} color="#05040F" strength={0.7} />
      </Art>
      <Part box={whole} pivot={[CX, FOOT]} style={shiver}>
        {/* The hammer, behind the bells. */}
        <Part box={[CX - 14, 58, 28, 62]} pivot={[CX, 118]} style={hammer}>
          <Art>
            <Path d={`M${CX} 118V72`} stroke="#5E6266" strokeWidth={3.4} />
            <Path d={`M${CX - 0.8} 118V72`} stroke="#D9DEE2" strokeWidth={1} />
            <Rect x={CX - 9} y={62} width={18} height={13} rx={3.5} fill="#8D9398" />
            <Rect x={CX - 9} y={62} width={18} height={4} rx={2} fill="#EDF1F3" opacity={0.7} />
          </Art>
        </Part>
        <Art>
          <Body look={look} />
        </Art>
        <Art box={[CX - FACE - 2, CY - FACE - 2, 2 * FACE + 4, 2 * FACE + 4]}>
          <Dial data={data} look={look} />
        </Art>
        {[24, 3, 6, 9, 12, 15, 18, 21].map((n) => {
          const size = n % 6 === 0 ? 19 : 13.5;
          const [x, y] = at(n % 6 === 0 ? 69 : 71, (n % 24) * 15);
          return (
            <Words key={n} x={x} y={y + size * 0.35} align="centre" w={40} face={face.poster} size={size} color={look.figure}>{n}</Words>
          );
        })}
        <Arrive clock={clock} kind="fade" at={1500} box={[CX - FACE, CY - FACE, 2 * FACE, 2 * FACE]}>
          <Art>
            <Paint hours={data.hours} look={look} />
          </Art>
        </Arrive>
        <Part box={hands} style={hour}>
          <Art>
            <Path d={`M${CX - 3} ${CY + 14}L${CX - 4.600} ${CY - 34}L${CX} ${CY - 52}L${CX + 4.600} ${CY - 34}L${CX + 3} ${CY + 14}z`} fill="#000" opacity={0.25} transform="translate(1.6 2)" />
            <Path d={`M${CX - 3} ${CY + 14}L${CX - 4.600} ${CY - 34}L${CX} ${CY - 52}L${CX + 4.600} ${CY - 34}L${CX + 3} ${CY + 14}z`} fill={look.hand} stroke="#0B0D10" strokeOpacity={0.6} strokeWidth={0.7} />
          </Art>
        </Part>
        <Part box={hands} style={minute}>
          <Art>
            <Path d={`M${CX - 1.8} ${CY + 18}L${CX - 1.200} ${CY - 82}h2.400L${CX + 1.8} ${CY + 18}z`} fill="#000" opacity={0.22} transform="translate(1.800 2.200)" />
            <Path d={`M${CX - 1.8} ${CY + 18}L${CX - 1.200} ${CY - 82}h2.400L${CX + 1.8} ${CY + 18}z`} fill={look.hand} stroke="#0B0D10" strokeOpacity={0.5} strokeWidth={0.5} />
          </Art>
        </Part>
        <Art box={hands}>
          <Circle cx={CX} cy={CY} r={5.6} fill="#8C661C" />
          <Circle cx={CX - 0.6} cy={CY - 0.6} r={4.6} fill="#E3BF62" />
          <Circle cx={CX - 1.6} cy={CY - 1.8} r={1.5} fill="#FFF3C4" />
          {/* The glass: one long reflection. */}
          <Path d={`${arc(86, 285, 338)}L${at(74, 334).map(f).join(' ')}A74 74 0 0 0 ${at(74, 289).map(f).join(' ')}z`} fill="#fff" opacity={data.mode === 'late' ? 0.07 : 0.3} />
        </Art>
      </Part>

      <Poke box={[CX - R, 40, 2 * R, 230]} onPoke={wob.poke} />
    </Part>
  );
});

/** The case, its bells, its handle and its feet. */
function Body({ look }: { look: Look }) {
  const id = look === LOOK.late ? 'late' : 'early';
  const bell = (side: 1 | -1) => (
    <G key={side} transform={`rotate(${side * 33} ${CX} ${CY})`}>
      <Rect x={CX - 3} y={CY - R - 16} width={6} height={20} fill="#6B7075" />
      <Path d={`M${CX - 43} ${CY - R - 13}q0 -39 43 -39t43 39q-43 9 -86 0z`} fill="url(#clockBell)" />
      <Path d={`M${CX - 43} ${CY - R - 13}q43 9 86 0v3.200q-43 9 -86 0z`} fill="#6E4D10" />
      <Path d={`M${CX - 33} ${CY - R - 20}q3 -22 24 -26`} stroke="#FFF9DC" strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.75} />
      <Path d={`M${CX + 36} ${CY - R - 18}q-2 -18 -17 -26`} stroke="#5B3E0C" strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.35} />
      <Circle cx={CX} cy={CY - R - 53} r={5} fill="#8C661C" />
      <Circle cx={CX - 1} cy={CY - R - 54} r={3.6} fill="#F6E6A8" />
    </G>
  );
  return (
    <>
      <Defs>
        <LinearGradient id="clockBell" x1="0" y1="0" x2="1" y2="0.5">
          <Stop offset="0" stopColor="#C39536" />
          <Stop offset="0.25" stopColor="#FBEBB0" />
          <Stop offset="0.55" stopColor="#DDB450" />
          <Stop offset="1" stopColor="#7E5A16" />
        </LinearGradient>
        <RadialGradient id={`clockCase${id}`} cx="34%" cy="26%" r="85%">
          <Stop offset="0" stopColor={look.case[0]} />
          <Stop offset="0.45" stopColor={look.case[1]} />
          <Stop offset="1" stopColor={look.case[2]} />
        </RadialGradient>
        <LinearGradient id="clockChrome" x1="0.1" y1="0" x2="0.9" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.3" stopColor="#AEB6BB" />
          <Stop offset="0.5" stopColor="#5B6268" />
          <Stop offset="0.7" stopColor="#D5DADD" />
          <Stop offset="1" stopColor="#70777C" />
        </LinearGradient>
      </Defs>
      {/* Feet: turned brass, splayed. */}
      {[-1, 1].map((side) => (
        <G key={side} transform={`rotate(${side * -31} ${CX} ${CY})`}>
          <Path d={`M${CX - 7} ${CY + R - 6}h14l-3 28h-8z`} fill="url(#clockBell)" />
          <Circle cx={CX} cy={CY + R + 26} r={7} fill="url(#clockBell)" />
          <Circle cx={CX - 2} cy={CY + R + 24} r={2} fill="#FFF9DC" opacity={0.8} />
        </G>
      ))}
      {/* The handle, over the top of both bells. */}
      <Path d={`M${CX - 27} 66q0 -31 27 -31t27 31`} stroke="#4C5156" strokeWidth={6.5} fill="none" />
      <Path d={`M${CX - 27} 66q0 -31 27 -31t27 31`} stroke="url(#clockChrome)" strokeWidth={4.8} fill="none" />
      {bell(-1)}
      {bell(1)}
      <Circle cx={CX} cy={CY} r={R} fill={`url(#clockCase${id})`} />
      <Circle cx={CX} cy={CY} r={R - 0.7} fill="none" stroke="#000" strokeOpacity={0.25} strokeWidth={1.4} />
      <Path d={arc(R - 5, 292, 352)} stroke="#fff" strokeOpacity={0.6} strokeWidth={3.6} strokeLinecap="round" fill="none" />
      <Path d={arc(R - 5, 357, 362)} stroke="#fff" strokeOpacity={0.5} strokeWidth={3.6} strokeLinecap="round" fill="none" />
      <Path d={arc(R - 5, 105, 170)} stroke="#fff" strokeOpacity={0.14} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Circle cx={CX} cy={CY} r={FACE + 6.5} fill="url(#clockChrome)" />
      <Circle cx={CX} cy={CY} r={FACE + 1.6} fill="#15181B" />
    </>
  );
}

/** The dial without its figures: the day's ring, the stretch the headline is about, and the sun and moon that mark the two ends. */
function Dial({ data, look }: { data: Data; look: Look }) {
  const id = data.mode;
  const [from, to] = data.mode === 'late' ? [300, 435] : [75, 135];
  const [sun, moon] = [at(FACE - 7, round(data.earliest.minute)), at(FACE - 7, round(data.latest.minute))];
  return (
    <>
      <Defs>
        <RadialGradient id={`clockDial${id}`} cx="45%" cy="40%" r="65%">
          <Stop offset="0.5" stopColor={look.dial} />
          <Stop offset="1" stopColor={look.dialEdge} />
        </RadialGradient>
      </Defs>
      <Circle cx={CX} cy={CY} r={FACE} fill={`url(#clockDial${id})`} />
      <Path d={arc(FACE - 7, from, to)} stroke={look.arc} strokeWidth={10} strokeOpacity={0.75} fill="none" />
      <Path d={Array.from({ length: 96 }, (_, n) => (n % 4 === 0 ? '' : `M${at(FACE - 2.5, n * 3.75).map(f).join(' ')}L${at(FACE - 5.5, n * 3.75).map(f).join(' ')}`)).join('')} stroke={look.tick} strokeWidth={0.7} />
      <Path d={Array.from({ length: 24 }, (_, n) => `M${at(FACE - 2.5, n * 15).map(f).join(' ')}L${at(FACE - 11.5, n * 15).map(f).join(' ')}`).join('')} stroke={look.figure} strokeWidth={1.3} />
      <Circle cx={CX} cy={CY} r={FACE - 12} fill="none" stroke={look.tick} strokeOpacity={0.6} strokeWidth={0.7} />
      <Sun x={sun[0]} y={sun[1]} r={4.4} />
      <Moon x={moon[0]} y={moon[1]} r={7} />
    </>
  );
}

/** One dot of paint for each thing, at its hour, from the middle out; or a bar of paint when there are too many to dot. */
function Paint({ hours, look }: { hours: readonly number[]; look: Look }) {
  const most = Math.max(...hours, 1);
  const inner = 15;
  const outer = 58;
  const step = Math.min(8, (outer - inner) / most);
  const dots = useMemo(
    () => hours.flatMap((count, hour) => Array.from({ length: step >= 3.6 ? count : 0 }, (_, n) => at(outer - step / 2 - n * step, hour * 15 + 7.5))),
    [hours, step],
  );
  if (step < 3.6) {
    const bars = hours.map((count, hour) => (count ? `M${at(outer, hour * 15 + 7.5).map(f).join(' ')}L${at(outer - count * step, hour * 15 + 7.5).map(f).join(' ')}` : '')).join('');
    return (
      <>
        <Path d={bars} stroke={look.halo} strokeOpacity={0.25} strokeWidth={8} strokeLinecap="round" />
        <Path d={bars} stroke={look.paint} strokeWidth={4.2} strokeLinecap="round" />
      </>
    );
  }
  const r = Math.min(3.4, step * 0.47);
  return (
    <>
      {dots.map(([x, y], n) => (
        <Circle key={`h${n}`} cx={x} cy={y} r={r * 2.1} fill={look.halo} opacity={0.2} />
      ))}
      {dots.map(([x, y], n) => (
        <Circle key={n} cx={x} cy={y} r={r} fill={look.paint} />
      ))}
    </>
  );
}

function Sun({ x, y, r }: { x: number; y: number; r: number }) {
  const rays = Array.from({ length: 8 }, (_, n) => {
    const a = (n * Math.PI) / 4;
    return `M${f(x + Math.cos(a) * r * 1.35)} ${f(y + Math.sin(a) * r * 1.35)}L${f(x + Math.cos(a) * r * 1.9)} ${f(y + Math.sin(a) * r * 1.9)}`;
  }).join('');
  return (
    <>
      <Circle cx={x} cy={y} r={r * 2.1} fill="#3A2A12" opacity={0.55} />
      <Path d={rays} stroke="#FFC94A" strokeWidth={r * 0.36} strokeLinecap="round" />
      <Circle cx={x} cy={y} r={r} fill="#FFC94A" />
    </>
  );
}

function Moon({ x, y, r }: { x: number; y: number; r: number }) {
  const q = r * 0.78;
  return (
    <>
      <Circle cx={x} cy={y} r={r * 1.3} fill="#20264E" />
      <Path d={`M${f(x + q * 0.35)} ${f(y - q)}A${f(q)} ${f(q)} 0 1 0 ${f(x + q)} ${f(y + q * 0.35)}A${f(q * 0.82)} ${f(q * 0.82)} 0 0 1 ${f(x + q * 0.35)} ${f(y - q)}z`} fill="#F3EFD8" />
    </>
  );
}

/** The person's reading glasses, folded and put down for the night. */
function Spectacles({ x, y }: { x: number; y: number }) {
  const lens = (cx: number) => `M${cx - 17} ${y - 5}q1 -8 17 -8t17 8q0 15 -16 15q-17 0 -18 -15z`;
  return (
    <>
      <Path d={`M${x - 41} ${y + 14}q41 7 84 -1`} stroke="#05040F" strokeOpacity={0.32} strokeWidth={6} strokeLinecap="round" fill="none" />
      <Path d={`M${x - 37} ${y - 8}q30 -9 66 -3M${x + 37} ${y - 8}q-26 -14 -60 -7`} stroke="#5A3115" strokeWidth={2.6} strokeLinecap="round" fill="none" />
      {[x - 20, x + 20].map((cx) => (
        <G key={cx}>
          <Path d={lens(cx)} fill="#DCE8FF" fillOpacity={0.14} stroke="#4A260F" strokeWidth={4} />
          <Path d={lens(cx)} fill="none" stroke="#A8672F" strokeWidth={2.2} />
          <Path d={`M${cx - 10} ${y - 7}q6 -3 12 -2.600`} stroke="#fff" strokeOpacity={0.5} strokeWidth={1.6} strokeLinecap="round" fill="none" />
        </G>
      ))}
      <Path d={`M${x - 4.500} ${y - 4}q4.500 -5 9 0`} stroke="#A8672F" strokeWidth={2.8} fill="none" />
    </>
  );
}

/** A folded card stood against the clock: when, and what. */
function Stood({ clock, from, x, foot, word, thing, sun }: { clock: Clock; from: number; x: number; foot: number; word: string; thing: Data['earliest']; sun?: boolean }) {
  const w = 114;
  const top = foot - 76;
  const title = wrapToFit(thing.title, face.hand, { width: w - 16, size: 19, least: 12.5, lines: 2, single: 15 });
  const two = title.lines.length > 1;
  return (
    <Arrive clock={clock} kind="drop" at={from} turn={sun ? -2.5 : 2} pivot="bottom" box={[x, top, w, 76]}>
      <Art>
        <Path d={`M${x + 4} ${top + 5}h${w}l4 71h-${w}z`} fill="#05040F" opacity={0.24} />
        <Path d={`M${x + 3} ${top - 3}h${w - 6}l3 4h-${w}z`} fill="#CFC3A2" />
        <Rect x={x} y={top + 1} width={w} height={75} fill="#FAF4E2" />
        <Rect x={x} y={top + 1} width={w} height={1.2} fill="#fff" />
        <Path d={`M${x + 8} ${top + 29.500}h${w - 16}`} stroke="#B9AE90" strokeWidth={0.8} />
        {sun ? <Sun x={x + 17} y={top + 16} r={3.900} /> : <Moon x={x + 17} y={top + 16} r={6.400} />}
      </Art>
      <Words x={x + 30} y={top + 13.5} face={face.over} size={8.2} spacing={1.3} color="#7C6E50">{word.toUpperCase()}</Words>
      <Words x={x + 30} y={top + 25.5} face={face.poster} size={13.5} spacing={0.6} color="#2A2620">{clockText(thing.minute)}</Words>
      {title.lines.map((line, n) => (
        <Words key={n} x={x + w / 2} y={(two ? top + 47 : top + 56) + n * title.size} align="centre" w={w} face={face.hand} size={title.size} color="#26305C">{line}</Words>
      ))}
    </Arrive>
  );
}
