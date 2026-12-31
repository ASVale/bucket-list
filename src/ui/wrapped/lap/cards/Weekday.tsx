/**
 * The day things get done: seven piles of beer mats on the bar, one for each
 * day of the week and a mat for every thing done on it, under a big mat on
 * the back-bar ledge that says which day won. The piles build a mat at a
 * time, the last mat lands, and its number is chalked over it. A poke at a
 * pile makes it wobble.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a tall pile: the mats get thinner to fit under the ledge, and when they
 *    would be too thin to read as mats, one mat stands for two (or three, or
 *    more) and the bar says so;
 *  - a day with nothing: the ring a glass left, and a nought;
 *  - the three things the engine can say (a day, the weekend, the working
 *    week): the big mat sets the headline in three lines or two, and the top
 *    mat of every day it is about is the red one;
 *  - a short phone: the big mat shrinks before the piles do.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { num, weekdayName } from '@/core/wrapped';
import type { StatOf } from '@/core/wrapped';

import { CardEdge, Pool, Shade, Tube } from '../bits';
import { Art, Card, OVER, Over, Part, Room, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, Unroll, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, stuff, wobble, wrapToFit } from '../tokens';

export const WEEKDAY_INK = ink.onDark;
const WALL = '#12281F';
const W = 45;
const RY = 5.4;
const PITCH = 9.4;
/** Thinner than this and a mat no longer reads as a mat: one then stands for several. */
const LEAST_PITCH = 3.4;
const RINGS = ['#A3162A', '#0B4F3C', '#1D3A6E', '#B57A00'];
const SHORT = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export function Weekday({ stat, place, wrapped }: CardProps<'weekday'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3400);
  return <Bar stage={stage} clock={clock} stat={stat} label={wrapped.period.label} year={wrapped.period.year} />;
}

/** The headline, set for the big mat: a small line, the big word, and a line under it. */
function matWords({ headline, data }: StatOf<'weekday'>): { over: string; big: string; under: string } {
  const name = data.mode === 'day' ? weekdayName(data.weekday ?? 0) : 'the weekend';
  const at = headline.toLowerCase().indexOf(name.toLowerCase());
  if (at < 0) return { over: '', big: headline, under: '' };
  const lower = (text: string) => text.trim().replace(/^./, (first) => first.toLowerCase());
  return { over: lower(headline.slice(0, at)), big: name, under: lower(headline.slice(at + name.length)) };
}

const Bar = memo(function Bar({ stage, clock, stat, label, year }: { stage: Stage; clock: Clock; stat: StatOf<'weekday'>; label: string; year?: number }) {
  const { counts, mode, weekday, count, total } = stat.data;
  const hot = (day: number) => (mode === 'day' ? day === weekday : mode === 'weekend' ? day >= 5 : day < 5);
  const said = wrapToFit(stat.line, face.hand, { width: 345, size: 25, least: 20, lines: 2 });
  const saidLeading = said.size * 1.12;

  const plan = useMemo(() => {
    const captionTop = stage.bottom - 24 - said.lines.length * saidLeading;
    const most = Math.max(1, ...counts);
    const mark = stage.top + OVER;
    const layout = (k: number) => {
      const towel = captionTop - 18 - 50;
      const base = towel - 20;
      const ledge = mark + 28 + 228 * k;
      // What a pile has to stand in: from under the ledge, less its number, to the bar.
      const room = base - (ledge + 26) - 38;
      return { towel, base, ledge, room };
    };
    // The big mat gives way first, so that the tallest pile can keep its mats thick.
    let k = 1;
    while (k > 0.66 && layout(k).room < Math.min(most * 7, 190)) k -= 0.02;
    const { towel, base, ledge, room } = layout(k);
    const each = Math.max(1, Math.ceil((most * LEAST_PITCH) / Math.max(40, room)));
    const piles = counts.map((n) => Math.ceil(n / each));
    const pitch = Math.max(LEAST_PITCH, Math.min(PITCH, room / Math.max(1, ...piles)));
    return { k, towel, base, ledge, each, piles, pitch, mark, captionTop, bar: Math.max(ledge + 60, base - 82) };
  }, [stage, counts, said.lines.length, saidLeading]);
  const { k, towel, base, ledge, each, piles, pitch } = plan;

  const words = matWords(stat);
  const foot = `${num(count)} OF YOUR ${num(total)}${year === undefined ? '' : ` · SERVED ${year}`}`;
  const big = sizeToFit(words.big, face.display, 176, 43, 18);
  const sign: { box: Box; view: Box } = { box: [196.5 - 122 * k, ledge - 236 * k, 244 * k, 244 * k], view: [72, 194, 244, 244] };

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.22}
      wall={
        <Room stage={stage}>
          <Defs>
            <Pattern id="weekdayTile" width={62} height={60} patternUnits="userSpaceOnUse">
              <Rect width={62} height={60} fill="#0E4A39" />
              <Path d="M0 .7h62M0 30.7h62M15 0v30M46 30v30" stroke="#062A20" strokeWidth={1.8} fill="none" />
              <Path d="M0 2.2h62M0 32.2h62M16.5 1.5v29M47.5 31.5v29" stroke="#3D8A72" strokeOpacity={0.55} strokeWidth={1} fill="none" />
            </Pattern>
            <RadialGradient id="weekdayLit" cx="18%" cy="8%" r="105%">
              <Stop offset="0" stopColor="#9FE0C4" stopOpacity={0.3} />
              <Stop offset="0.5" stopColor="#0E4A39" stopOpacity={0} />
              <Stop offset="1" stopColor="#000" stopOpacity={0.46} />
            </RadialGradient>
            <LinearGradient id="weekdayBar" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#3E2513" />
              <Stop offset="0.1" stopColor="#6B4427" />
              <Stop offset="0.5" stopColor="#5A3A22" />
              <Stop offset="1" stopColor="#4C2F1A" />
            </LinearGradient>
            <LinearGradient id="weekdaySheen" x1="0" y1="0" x2="1" y2="0.3">
              <Stop offset="0" stopColor="#FFDCAA" stopOpacity={0.16} />
              <Stop offset="0.45" stopColor="#FFDCAA" stopOpacity={0} />
              <Stop offset="1" stopColor="#000" stopOpacity={0.25} />
            </LinearGradient>
            <Pattern id="weekdayGrain" width={240} height={11} patternUnits="userSpaceOnUse">
              <Path d="M0 3q60-2.4 120 0t120 0M0 8.5q50 1.8 110 0t130 .4" stroke="#2A1608" strokeOpacity={0.3} strokeWidth={0.9} fill="none" />
            </Pattern>
            <Tube />
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={plan.bar + 8} fill="url(#weekdayTile)" />
          <Rect x={-stage.left} width={stage.span} height={plan.bar + 8} fill="url(#weekdayLit)" />
          {/* The back-bar ledge. */}
          <Rect x={-stage.left} y={ledge + 2} width={stage.span} height={22} fill="#000" opacity={0.16} />
          <Rect x={-stage.left} y={ledge + 2} width={stage.span} height={15} fill="#000" opacity={0.16} />
          <Rect x={-stage.left} y={ledge} width={stage.span} height={11} fill="#7A4E2C" />
          <Rect x={-stage.left} y={ledge} width={stage.span} height={2} fill="#C99A66" opacity={0.8} />
          <Rect x={-stage.left} y={ledge + 9} width={stage.span} height={3} fill="url(#lapTube)" />
          {/* The bar top. */}
          <Rect x={-stage.left} y={plan.bar - 12} width={stage.span} height={12} fill="#000" opacity={0.18} />
          <Rect x={-stage.left} y={plan.bar - 6} width={stage.span} height={6} fill="#000" opacity={0.18} />
          <Rect x={-stage.left} y={plan.bar} width={stage.span} height={stage.h - plan.bar} fill="url(#weekdayBar)" />
          <Rect x={-stage.left} y={plan.bar} width={stage.span} height={stage.h - plan.bar} fill="url(#weekdayGrain)" />
          <Rect x={-stage.left} y={plan.bar} width={stage.span} height={stage.h - plan.bar} fill="url(#weekdaySheen)" />
          <Rect x={-stage.left} y={plan.bar} width={stage.span} height={2} fill="#B5855A" opacity={0.8} />
        </Room>
      }>
      <Over y={plan.mark} color="#E7C873" align="centre" x={196.5}>The day you get things done</Over>
      <Art box={[140, plan.mark + 6, 113, 10]}>
        <Path d={`M150 ${plan.mark + 11}h93`} stroke="#E7C873" strokeWidth={1} opacity={0.7} />
      </Art>

      {/* The mat stood on the ledge. */}
      <Arrive clock={clock} kind="drop" at={150} turn={-4.5} pivot={[196, 430]} {...sign}>
        <Art>
          <Defs>
            <LinearGradient id="weekdayFace" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FBF1D6" />
              <Stop offset="1" stopColor="#EBDCB6" />
            </LinearGradient>
          </Defs>
          <Shade x={82} y={203} w={228} h={228} rx={22} far={9} strength={0.5} />
          <Rect x={82} y={205} width={228} height={228} rx={22} fill="#B9A474" />
          <Rect x={80} y={202} width={228} height={228} rx={22} fill="url(#weekdayFace)" />
          <Rect x={89} y={211} width={210} height={210} rx={15} fill="none" stroke="#A3162A" strokeWidth={5} />
          <Rect x={97} y={219} width={194} height={194} rx={9} fill="none" stroke="#A3162A" strokeWidth={1} />
          <Path d="M124 262h54M210 262h54" stroke="#0B4F3C" strokeWidth={1} />
          <Path d="M194 256l6 6-6 6-6-6z" fill="#B57A00" />
        </Art>
        <Words x={195.8} y={250} align="centre" face={face.poster} size={12.5} spacing={3.6} color="#0B4F3C">EVERY WEEK HAS ITS DAY</Words>
        {words.over ? <Words x={194} y={words.under ? 302 : 308} align="centre" face={face.italic} size={sizeToFit(words.over, face.italic, 170, 25, 14)} color="#0B4F3C">{words.over}</Words> : null}
        <Words x={196} y={(words.under ? 345 : 358) - (43 - big) * 0.3} align="centre" face={face.display} size={big} color="#D9B25A">{words.big}</Words>
        <Words x={194} y={(words.under ? 343 : 356) - (43 - big) * 0.3} align="centre" face={face.display} size={big} color="#A3162A">{words.big}</Words>
        {words.under ? <Words x={194} y={384} align="centre" face={face.italic} size={sizeToFit(words.under, face.italic, 170, 40, 16)} color="#0B4F3C">{words.under}</Words> : null}
        <Words x={195.3} y={405} align="centre" face={face.over} size={sizeToFit(foot, face.over, 178, 11.5, 8, 0.23)} spacing={2.6} color="#5B4A22">{foot}</Words>
      </Arrive>

      {piles.map((mats, day) => (
        <Pile key={day} clock={clock} day={day} mats={mats} count={counts[day]} hot={hot(day)} pitch={pitch} base={base} />
      ))}

      {/* The bar towel that names the days. */}
      <Arrive clock={clock} kind="rise" at={200} box={[8, towel - 4, 381, 64]}>
        <Art>
          <Defs>
            <Pattern id="weekdayTerry" width={4} height={4} patternUnits="userSpaceOnUse">
              <Ellipse cx={1} cy={1} rx={0.9} ry={0.9} fill="#fff" opacity={0.1} />
              <Ellipse cx={3} cy={3} rx={0.9} ry={0.9} fill="#000" opacity={0.16} />
            </Pattern>
          </Defs>
          <Shade x={12} y={towel} w={369} h={50} far={5} strength={0.42} />
          <Rect x={12} y={towel} width={369} height={50} fill="#1F5F4A" />
          <Rect x={12} y={towel + 5} width={369} height={4} fill="#F1E4C0" />
          <Rect x={12} y={towel + 41} width={369} height={4} fill="#F1E4C0" />
          <Rect x={12} y={towel} width={369} height={50} fill="url(#weekdayTerry)" />
        </Art>
        {SHORT.map((name, day) => (
          <Words key={name} x={40.8 + day * 52.2} y={towel + 31} align="centre" w={52} face={face.poster} size={15} spacing={1.6} color={hot(day) ? '#FFE9A8' : '#F6EBCB'}>{name}</Words>
        ))}
      </Arrive>

      <Arrive clock={clock} kind="rise" at={1700} box={[0, towel + 52, 393, stage.bottom - towel - 52]}>
        {each > 1 ? <Words x={198} y={towel + 66} align="centre" face={face.over} size={10.5} spacing={2.6} color="#D8C28E">{`ONE MAT FOR EVERY ${each} THINGS`}</Words> : null}
        {said.lines.map((line, at) => (
          <Words key={at} x={196.5} y={plan.captionTop + (each > 1 ? 8 : 0) + at * saidLeading + said.size * 0.82} align="centre" face={face.hand} size={said.size} color="#FFE9A8">{line}</Words>
        ))}
      </Arrive>
    </Card>
  );
});

const mat = (x: number, y: number, h: number) => `M${x} ${y}v${h}a${W / 2} ${RY} 0 0 0 ${W} 0v-${h}a${W / 2} ${RY} 0 0 1 -${W} 0z`;

/** One day's pile. Every mat is drawn from the start; a window on them opens a mat at a time, under a mat that rides the top. */
const Pile = memo(function Pile({ clock, day, mats, count, hot, pitch, base }: { clock: Clock; day: number; mats: number; count: number; hot: boolean; pitch: number; base: number }) {
  const { u } = useOrigin();
  const cx = 40 + day * 52.2;
  const h = pitch * 0.81;
  const top = base - mats * pitch;
  const start = 450 + day * 70;
  const per = Math.min(50, 1500 / Math.max(1, mats));
  const window: Box = [cx - 30, top - RY - 3, 60, mats * pitch + 2 * RY + 12];
  const whole: Box = [cx - 34, top - 52, 68, base - top + 70];
  const wob = usePoke('wob');

  const open = useDerivedValue(() => {
    const landed = Math.max(0, Math.min(mats, Math.floor((clock.value - start) / per)));
    if (landed <= 0) return 0;
    if (landed >= mats) return 1;
    // Down to the middle of the top mat's edge: the riding mat hides the cut.
    return (window[1] + window[3] - (base - landed * pitch + h / 2)) / window[3];
  });
  const riding = useAnimatedStyle(() => {
    const landed = Math.max(0, Math.min(mats, Math.floor((clock.value - start) / per)));
    return { opacity: landed >= 1 && landed < mats ? 1 : 0, transform: [{ translateY: -(landed - 1) * pitch * u }] };
  });

  const drawn = useMemo(
    () =>
      Array.from({ length: mats }, (_, at) => {
        const x = +(cx - W / 2 + (wobble(day * 20 + at, 1) - 0.5) * 6.5).toFixed(1);
        const y = +(base - (at + 1) * pitch).toFixed(1);
        return { x, y, faint: 0.25 + wobble(day * 9 + at, 7) * 0.4 };
      }),
    [mats, cx, day, base, pitch],
  );
  const last = drawn[drawn.length - 1];

  return (
    <>
      <Part box={whole} pivot="bottom" style={wob.style}>
        <Art>
          {mats > 0 ? (
            <Pool cx={cx + 5} cy={base + 4} rx={W / 2 + 4} ry={6.5} strength={0.4} />
          ) : (
            <>
              {/* Nothing on this day: only the ring a glass left on the bar. */}
              <Ellipse cx={cx} cy={base - 2} rx={17} ry={4.6} fill="none" stroke="#2A1608" strokeOpacity={0.5} strokeWidth={1.6} />
              <Ellipse cx={cx} cy={base - 1.2} rx={17} ry={4.6} fill="none" stroke="#E0B98A" strokeOpacity={0.22} strokeWidth={0.8} />
            </>
          )}
        </Art>
        {mats > 0 ? (
          <>
            <Unroll box={window} open={open} grow="up">
              <Art>
                <Defs>
                  <CardEdge />
                </Defs>
                {drawn.map(({ x, y, faint }, at) => (
                  <G key={at}>
                    <Path d={mat(x, y, +h.toFixed(2))} fill="url(#lapCard)" />
                    {pitch > 6 ? <Path d={`M${x} ${y + h * 0.5}a${W / 2} ${RY} 0 0 0 ${W} 0`} fill="none" stroke="#8A7446" strokeWidth={0.6} opacity={faint} /> : null}
                    <Path d={`M${x} ${y + h}a${W / 2} ${RY} 0 0 0 ${W} 0`} fill="none" stroke="#6A5428" strokeWidth={0.8} opacity={0.8} />
                    <Ellipse cx={x + W / 2} cy={y} rx={W / 2} ry={RY} fill={at === mats - 1 ? (hot ? stuff.matRed : '#F6E9C9') : '#EBDCB6'} />
                  </G>
                ))}
                {last ? <Ellipse cx={last.x + W / 2} cy={last.y} rx={W / 2 - 4.5} ry={RY - 1.3} fill="none" stroke={hot ? '#F6E9C9' : RINGS[day % 4]} strokeWidth={1.1} /> : null}
              </Art>
            </Unroll>
            <Part box={[cx - 26, base - pitch - RY - 2, 52, h + 2 * RY + 6]} style={riding}>
              <Art>
                <Defs>
                  <CardEdge />
                </Defs>
                <Path d={mat(cx - W / 2, base - pitch, +h.toFixed(2))} fill="url(#lapCard)" />
                <Path d={`M${cx - W / 2} ${base - pitch + h}a${W / 2} ${RY} 0 0 0 ${W} 0`} fill="none" stroke="#6A5428" strokeWidth={0.8} opacity={0.8} />
                <Ellipse cx={cx} cy={base - pitch} rx={W / 2} ry={RY} fill="#EBDCB6" />
              </Art>
            </Part>
          </>
        ) : null}
        <Arrive clock={clock} kind="rise" at={start + mats * per + 120} box={[cx - 30, top - 50, 60, 46]}>
          <Words x={cx} y={top - 13} align="centre" w={60} face={face.hand} size={hot ? 34 : count === 0 ? 21 : 25} color="#FFE9A8" opacity={count === 0 ? 0.6 : 1}>{num(count)}</Words>
        </Arrive>
      </Part>
      <Poke box={[cx - 26, top - 44, 52, base - top + 52]} onPoke={wob.poke} />
    </>
  );
});
