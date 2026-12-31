/**
 * Month by month: a scarf on a brass rail, a stripe for every month, each as
 * deep as the month was full. It is knitted on from the top, the needles
 * riding the row in hand, and when it is cast off the fringe drops. A poke at
 * the fringed end sets it swinging.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a big year or a small one: the scarf is as long as the card has room for
 *    and never shorter than a scarf, and a thing's share of it follows;
 *  - a month with nothing in it is a plain undyed ridge, not a stripe;
 *  - stripes too thin for their names: the names keep to a least spacing and
 *    a dotted leader runs from each to its stripe;
 *  - no one busiest month (a steady year, or a tie): the woven label carries
 *    the headline and sits in the middle of the scarf.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { Circle, Defs, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import { monthName, num } from '@/core/wrapped';
import type { StatOf } from '@/core/wrapped';

import { Knit, Shade, Stud, Tube } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, stuff, wobble } from '../tokens';

export const MONTHS_INK = ink.onLight;
const WALL = '#DDD1B0';
const START = 350;
/** A plain ridge for a month with nothing in it. */
const RIDGE = 5;
const UNDYED = '#E8DEC4';
const X = 180;
const W = 150;

export function Months({ stat, place, wrapped }: CardProps<'months'>) {
  const stage = useStage(place);
  const total = stat.data.months.reduce((sum, month) => sum + month.count, 0);
  const knitting = Math.min(2100, Math.max(900, total * 46));
  const clock = useArrive(place, START + knitting + 1500);
  return <Scarf stage={stage} clock={clock} stat={stat} total={total} knitting={knitting} label={wrapped.period.label} year={wrapped.period.year !== undefined} />;
}

/** Where each month's stripe and its name go. */
function planOf({ months, busiest, steady }: StatOf<'months'>['data'], total: number, knitting: number, top: number, captionTop: number) {
  const ridges = months.filter(({ count }) => count === 0).length;
  const room = captionTop - 26 - 46 - top;
  const length = Math.min(room, 508, Math.max(260, total * 40 + ridges * RIDGE));
  const unit = (length - ridges * RIDGE) / Math.max(1, total);
  let y = top;
  let done = 0;
  let dyed = 0;
  const stripes = months.map((month) => {
    const h = month.count === 0 ? RIDGE : month.count * unit;
    const stripe = {
      month,
      y,
      h,
      cy: y + h / 2,
      colour: month.count === 0 ? UNDYED : dyed++ % 2 ? stuff.woolClaret : stuff.woolSky,
      at: START + ((done + month.count / 2) / Math.max(1, total)) * knitting,
      busy: !steady && busiest !== null && month.month === busiest.month && month.year === busiest.year,
      label: 0,
    };
    y += h;
    done += month.count;
    return stripe;
  });
  // The names keep a least spacing: pushed down where stripes are thin, then back up if that runs past the end.
  const gap = Math.min(16, (length + 24) / Math.max(1, months.length));
  stripes.forEach((stripe, at) => (stripe.label = at === 0 ? Math.max(stripe.cy, top + 11) : Math.max(stripe.cy, stripes[at - 1].label + gap)));
  for (let at = stripes.length - 1; at >= 0; at--) {
    stripes[at].label = Math.min(stripes[at].label, at === stripes.length - 1 ? y + 12 : stripes[at + 1].label - gap);
  }
  return { stripes, end: y, length, gap };
}

const Scarf = memo(function Scarf({ stage, clock, stat, total, knitting, label, year }: { stage: Stage; clock: Clock; stat: StatOf<'months'>; total: number; knitting: number; label: string; year: boolean }) {
  const caption = { lead: 'Every month a stripe, as deep as it was full.', rest: stat.line };
  const captionBottom = stage.bottom - 26;
  const captionTop = captionBottom - captionOf(caption).height;
  const rail = stage.top + OVER + 35;
  const top = rail + 9;

  const plan = useMemo(() => planOf(stat.data, total, knitting, top, captionTop), [stat.data, total, knitting, top, captionTop]);
  const { stripes, end } = plan;

  const box: Box = [150, top - 34, 220, end - top + 34 + 52];
  const open = useDerivedValue(() => {
    const edge = top + span(clock.value, START, knitting) * (end - top);
    const cast = span(clock.value, START + knitting + 120, 420);
    return Math.min(1, (edge - box[1] + cast * 62) / box[3]);
  });
  const swing = usePoke('swing');
  const busy = stripes.find((stripe) => stripe.busy);
  const sewn = Math.max(top + 44, Math.min(end - 44, busy ? busy.cy : top + (end - top) * 0.42));
  const name = busy ? monthName(busy.month.month) : '';
  const said = busy && stat.headline.startsWith(name) ? stat.headline.slice(name.length).trim() : stat.headline;
  const small = busy ? `${num(busy.month.count)} OF ${year ? 'THE YEAR’S' : 'ALL'} ${num(total)}` : `${num(total)} IN ${label.toUpperCase()}`;
  const fine = Math.min(15, plan.gap * 0.96);

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.3}
      wall={
        <Room stage={stage}>
          <Defs>
            <Pattern id="monthsBoards" width={38} height={stage.h} patternUnits="userSpaceOnUse">
              <Rect width={38} height={stage.h} fill="#E6DBBE" />
              <Rect width={1.4} height={stage.h} fill="#8A7A52" opacity={0.5} />
              <Rect x={1.4} width={1.6} height={stage.h} fill="#fff" opacity={0.55} />
              <Rect x={36} width={2} height={stage.h} fill="#5A4A22" opacity={0.08} />
            </Pattern>
            <LinearGradient id="monthsLit" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#fff" stopOpacity={0.35} />
              <Stop offset="0.5" stopColor="#fff" stopOpacity={0} />
              <Stop offset="1" stopColor="#3A2A08" stopOpacity={0.22} />
            </LinearGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#monthsBoards)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#monthsLit)" />
          <Rect x={-stage.left} y={stage.bottom - 12} width={stage.span} height={stage.h} fill="#D2C5A2" />
          <Rect x={-stage.left} y={stage.bottom - 12} width={stage.span} height={2} fill="#8A7A52" opacity={0.6} />
          <Rect x={-stage.left} y={stage.bottom - 10} width={stage.span} height={2} fill="#fff" opacity={0.5} />
        </Room>
      }>
      <Over y={stage.top + OVER} color="#14452F">{`Your ${label}, knitted`}</Over>

      {/* A brass rail on two iron brackets. */}
      <Art box={[10, rail - 30, 373, 56]}>
        <Defs>
          <Tube />
          <Stud />
        </Defs>
        <Rect x={28} y={rail + 4} width={349} height={9} rx={4.5} fill="#3A2A08" opacity={0.14} />
        <Rect x={27} y={rail + 2} width={349} height={9} rx={4.5} fill="#3A2A08" opacity={0.14} />
        <Path d={`M44 ${rail - 25}h14v30q0 8-7 8t-7-8zM335 ${rail - 25}h14v30q0 8-7 8t-7-8z`} fill="#2B2A28" />
        <Path d={`M44 ${rail - 25}h3v30h-3zM335 ${rail - 25}h3v30h-3z`} fill="#55524C" />
        <Circle cx={51} cy={rail - 17} r={2.2} fill="#8E8A80" />
        <Circle cx={342} cy={rail - 17} r={2.2} fill="#8E8A80" />
        <Rect x={22} y={rail - 5} width={349} height={10} rx={5} fill="url(#lapTube)" />
        <Circle cx={22} cy={rail} r={7} fill="url(#lapStud)" />
        <Circle cx={371} cy={rail} r={7} fill="url(#lapStud)" />
      </Art>

      <Part box={box} pivot={[255, rail]} style={swing.style}>
        <Unroll box={box} open={open} grow="down">
          <Art>
            <Defs>
              <Knit />
              <LinearGradient id="monthsRoll" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#000" stopOpacity={0.34} />
                <Stop offset="0.14" stopColor="#000" stopOpacity={0.06} />
                <Stop offset="0.3" stopColor="#fff" stopOpacity={0.1} />
                <Stop offset="0.7" stopColor="#000" stopOpacity={0.03} />
                <Stop offset="1" stopColor="#000" stopOpacity={0.4} />
              </LinearGradient>
              <Pattern id="monthsWeave" width={3} height={2} patternUnits="userSpaceOnUse">
                <Rect width={3} height={1} fill="#8A7A52" opacity={0.22} />
              </Pattern>
            </Defs>
            <Shade x={X + 2} y={top - 8} w={W} h={end - top + 12} rx={6} far={12} color="#3A2A08" strength={0.24} />
            <Path d={`M${X} ${top - 6}q0-14 14-14h${W - 28}q14 0 14 14v6h-${W}z`} fill={stripes[0]?.colour === stuff.woolSky ? stuff.woolSky : stuff.woolClaret} />
            {stripes.map((stripe, at) => (
              <Rect key={at} x={X} y={stripe.y} width={W} height={stripe.h + 0.6} fill={stripe.colour} />
            ))}
            {FRINGE.map((strand, at) => (
              <Path key={at} d={`M${strand.x} ${end - 1}q${strand.dx * 0.3} ${strand.len * 0.5} ${strand.dx} ${strand.len}`} stroke={at % 3 === 1 ? stuff.woolSky : stuff.woolClaret} strokeWidth={3.3} strokeLinecap="round" fill="none" />
            ))}
            <Rect x={X} y={top - 20} width={W} height={end - top + 20} fill="url(#lapKnit)" />
            <Rect x={X} y={top - 20} width={W} height={end - top + 20} fill="url(#monthsRoll)" />
            <Rect x={X} y={top - 20} width={W} height={20} fill="#fff" opacity={0.2} />
            <Rect x={X} y={top} width={W} height={7} fill="#000" opacity={0.2} />
            <Path d={`M${X + 6.5} ${top + 8}V${end - 2}M${X + W - 6.5} ${top + 8}V${end - 2}`} stroke="#000" strokeOpacity={0.16} strokeWidth={1} strokeDasharray="3 3" />
            {/* The woven label, sewn on. */}
            <G transform={`rotate(-2.2 255 ${sewn})`}>
              <Rect x={194.5} y={sewn - 31} width={124} height={66} rx={2} fill="#000" opacity={0.16} />
              <Rect x={195.5} y={sewn - 30} width={124} height={66} rx={2} fill="#000" opacity={0.14} />
              <Rect x={193} y={sewn - 33} width={124} height={66} rx={2} fill="#F4EAD0" />
              <Rect x={193} y={sewn - 33} width={124} height={66} rx={2} fill="url(#monthsWeave)" />
              <Rect x={197} y={sewn - 29} width={116} height={58} rx={1} fill="none" stroke={stuff.woolClaret} strokeWidth={1.1} strokeDasharray="3.2 2.2" />
            </G>
          </Art>
          <Part box={[193, sewn - 33, 124, 66]} style={SEWN}>
            {busy ? (
              <>
                <Words x={256.5} y={sewn - 5} align="centre" w={124} face={face.poster} size={sizeToFit(name.toUpperCase(), face.poster, 100, 22, 13, 0.15)} spacing={3} color={stuff.woolClaret}>{name.toUpperCase()}</Words>
                <Words x={255} y={sewn + 12} align="centre" w={124} face={face.italic} size={sizeToFit(said, face.italic, 106, 14.5, 9)} color="#14452F">{said}</Words>
              </>
            ) : (
              <Words x={255} y={sewn + 6} align="centre" w={124} face={face.italic} size={sizeToFit(said, face.italic, 106, 19, 10)} color="#14452F">{said}</Words>
            )}
            <Words x={255.6} y={sewn + 24} align="centre" w={124} face={face.mono} size={sizeToFit(small, face.mono, 104, 7.2, 5.5, 0.18)} spacing={1.3} color="#5B5340">{small}</Words>
          </Part>
        </Unroll>
        <Needles clock={clock} top={top} end={end} knitting={knitting} />
      </Part>

      {stripes.map((stripe, at) => (
        <Arrive key={at} clock={clock} kind="rise" at={stripe.at} box={[30, stripe.label - 12, 150, 24]}>
          <Words x={142} y={stripe.label + (stripe.busy ? 6 : 5)} align="right" w={112} face={stripe.busy ? face.poster : face.over} size={stripe.busy ? fine * 1.2 : fine} spacing={1.3} color={stripe.busy ? stuff.woolClaret : '#2B2416'}>
            {monthName(stripe.month.month).toUpperCase()}
          </Words>
          <Words x={stripe.busy ? 164 : 163} y={stripe.label + 4.5} align="right" w={24} face={face.mono} size={stripe.busy ? fine * 0.93 : fine * 0.83} color={stripe.busy ? stuff.woolClaret : '#4F452B'}>
            {num(stripe.month.count)}
          </Words>
          <Art>
            <Path d={`M168 ${stripe.label}L177 ${Math.max(stripe.label - 9, Math.min(stripe.label + 9, stripe.cy))}`} stroke="#4F452B" strokeWidth={1} strokeDasharray="2 1.6" />
          </Art>
        </Arrive>
      ))}

      <Arrive clock={clock} kind="rise" at={START + knitting + 350} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#2B2416" soft="#4F452B" />
      </Arrive>
      <Poke box={[172, Math.max(top, end - 80), 166, 130]} onPoke={swing.poke} />
    </Card>
  );
});

const SEWN = { transform: [{ rotate: '-2.2deg' }] };

const FRINGE = Array.from({ length: 30 }, (_, at) => ({
  x: +(183 + at * 4.95).toFixed(1),
  dx: +((wobble(at, 2) - 0.5) * 7).toFixed(1),
  len: +(34 + wobble(at, 4) * 9).toFixed(1),
}));

/** The needles, at the row being knitted. They go when it is cast off. */
function Needles({ clock, top, end, knitting }: { clock: Clock; top: number; end: number; knitting: number }) {
  const { u } = useOrigin();
  const style = useAnimatedStyle(() => ({
    opacity: 1 - span(clock.value, START + knitting + 120, 420),
    transform: [{ translateY: (top + span(clock.value, START, knitting) * (end - top)) * u }],
  }));
  return (
    <Part box={[136, -24, 240, 48]} style={style}>
      <Art>
        <Path d="M153 -4L355 18" stroke="#3A2A08" strokeOpacity={0.3} strokeWidth={5} strokeLinecap="round" />
        <Path d="M150 -9L352 13" stroke="#D9B26A" strokeWidth={5} strokeLinecap="round" />
        <Path d="M152 -10L350 11.6" stroke="#F5E0A8" strokeWidth={1.2} strokeLinecap="round" />
        <Circle cx={148} cy={-9.2} r={6} fill={stuff.woolClaret} />
        <Circle cx={146.5} cy={-10.8} r={1.8} fill="#fff" opacity={0.5} />
        <Path d="M363 -3L161 19" stroke="#3A2A08" strokeOpacity={0.3} strokeWidth={5} strokeLinecap="round" />
        <Path d="M360 -8L158 14" stroke="#C99F55" strokeWidth={5} strokeLinecap="round" />
        <Path d="M358 -9L160 12.6" stroke="#F5E0A8" strokeWidth={1.2} strokeLinecap="round" />
        <Circle cx={362} cy={-8.2} r={6} fill={stuff.woolClaret} />
        <Circle cx={360.5} cy={-9.8} r={1.8} fill="#fff" opacity={0.5} />
      </Art>
    </Part>
  );
}
