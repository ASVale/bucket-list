/**
 * The two places furthest apart: two hilltops, two tin cans and the string
 * pulled tight between them. A board on each post says which place it is and
 * who ticked it, the two the same size at the same reading. The string is run
 * across, and something said into one can arrives at the other. Poke a can and
 * it goes again.
 *
 * Who is named is read off the engine's line (see `saying.tsx`): when it names
 * nobody, the boards have only the places on them. Nobody is drawn at either
 * end.
 *
 * How it copes with what a group can hold (see also the README):
 *  - far apart, there is a sea between the hills with a ship on it; a few
 *    miles, and it is fields and a village. It is a picture, not a map;
 *  - a long place takes three lines on its board, shrinks, then is cut;
 *  - a short phone: shorter posts, and the hills come up.
 */
import { memo, useCallback, useMemo } from 'react';
import { Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { GroupStatOf } from '@/core/wrapped';
import { haptic } from '@/forms/shared/haptics';

import { Art, Card, OVER, Over, Part, Room, useOrigin, useStage, Words, type Box, type GroupCardProps, type Stage } from '../../Card';
import { Arrive, easeOut, Poke, span, Unroll, useArrive, type Clock } from '../../motion';
import { face, ink, sizeToFit, widthOf, wobble, wrapToFit } from '../../tokens';
import { Foot, footOf } from './saying';

export const REACH_INK = ink.onLight;
const SKY = '#F9C79A';
const ARRIVAL = 3600;
/** Further than this and there is a sea in between. */
const SEA = 300;

interface End {
  place: string;
  by: string;
}

/** What goes on the two boards: the places, and the names if the engine's line gives any. */
export function endsOf({ line, data: { a, b, aBy, bBy } }: Pick<GroupStatOf<'reach'>, 'line' | 'data'>): readonly [End, End] {
  const [first, second] = [` ticked ${a.title}, `, ` ticked ${b.title}: `];
  const at = line.indexOf(first);
  const to = at < 0 ? -1 : line.indexOf(second, at + first.length);
  if (!aBy || !bBy || to < 0) return [{ place: a.title, by: '' }, { place: b.title, by: '' }];
  const tidy = (said: string, name: string) => (said.toLowerCase() === 'you' ? 'You' : name);
  return [
    { place: a.title, by: tidy(line.slice(0, at), aBy.name) },
    { place: b.title, by: tidy(line.slice(at + first.length, to), bBy.name) },
  ];
}

export function Reach({ stat, place }: GroupCardProps<'reach'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Valley stage={stage} clock={clock} stat={stat} />;
}

/** A can on its side: how long and how wide, and the middle of the left one and the right one across the stage. */
const CAN = { w: 112, h: 78 };
const AT = [76, 317] as const;

const Valley = memo(function Valley({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: GroupStatOf<'reach'> }) {
  const caption = { lead: stat.line, size: 17, lines: 4 };
  const captionBottom = stage.bottom - 18;
  const captionTop = captionBottom - footOf(caption).height;
  const over = stage.top + OVER;
  const tight = stage.clear < 690;
  const [, figure = stat.headline, unit = ''] = /^([\d,.]+)\s+(k?m apart)$/.exec(stat.headline) ?? [];
  const big = sizeToFit(figure, face.book, 336, tight ? 68 : 116, 30);
  const wide = widthOf(figure, face.book, big);
  const small = Math.min(big * 0.42, 42);
  const beside = unit !== '' && wide + 12 + widthOf(unit, face.bookItalic, small) <= 340;
  const figureFoot = over + 14 + big * 0.82;
  const titleFoot = figureFoot + (unit && !beside ? small * 1.15 : 4);

  const room = captionTop - 40 - titleFoot;
  /** The middles of the two cans, and the brows of the two hills. */
  const drop = Math.min(74, room * 0.14);
  const y1 = titleFoot + 62 + Math.max(0, room - 330) * 0.5;
  const y2 = y1 + drop;
  const post = Math.min(190, Math.max(126, room * 0.42));
  const left = -stage.left;
  const right = left + stage.span;
  const boards = useMemo(() => endsOf(stat), [stat]);
  const lean = (Math.atan2(drop, AT[1] - AT[0]) * 180) / Math.PI;
  const from = [AT[0] + Math.cos((lean * Math.PI) / 180) * (CAN.w / 2), y1 + Math.sin((lean * Math.PI) / 180) * (CAN.w / 2)] as const;
  const to = [AT[1] - Math.cos((lean * Math.PI) / 180) * (CAN.w / 2), y2 - Math.sin((lean * Math.PI) / 180) * (CAN.w / 2)] as const;
  const call = useCall(clock);

  return (
    <Card stage={stage} spoken={stat.spoken} ground={SKY} grain={0.16} wall={<Between stage={stage} horizon={y2 + 34} sea={stat.data.km > SEA} left={left} right={right} foot={stage.h} />}>
      <Over y={over} color="#8A4A34">Can you hear me?</Over>
      <Words x={28} y={figureFoot} face={face.book} size={big} spacing={-big * 0.015} color="#1F4A4C">{figure}</Words>
      {unit ? <Words x={beside ? 28 + wide + 8 : 30} y={beside ? figureFoot : titleFoot} w={330} face={face.bookItalic} size={small} color="#B4502F">{unit}</Words> : null}

      <Art box={[left, y1 + post - 80, stage.span, stage.h - y1 - post + 80]}>
        <Hills y1={y1 + post} y2={y2 + post} left={left} right={right} foot={stage.h} clear={captionTop - 18} />
      </Art>

      <Twine clock={clock} from={from} to={to} />
      <Said call={call} from={from} to={to} lean={lean} />
      {boards.map((end, n) => (
        <Station key={n} end={end} side={n === 0 ? 1 : -1} x={AT[n]} y={n ? y2 : y1} lean={lean} post={post} clock={clock} at={200 + n * 260} call={call} onPoke={call.again} />
      ))}

      <Arrive clock={clock} kind="rise" at={2300} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Foot bottom={captionBottom} {...caption} color="#FFF3D6" soft="#BFD8C8" />
      </Arrive>
    </Card>
  );
});

const f = (n: number) => n.toFixed(1);

/** One thing said, there and back: 0 to 1 is across to the right, 1 to 2 is the answer. It is heard on arrival, and again on a poke. */
function useCall(clock: Clock) {
  const reduced = useReducedMotion();
  const poked = useSharedValue(2);
  const again = useCallback(() => {
    haptic.tap();
    if (reduced) return;
    poked.set(0);
    poked.set(withTiming(2, { duration: 1700, easing: Easing.linear }));
  }, [poked, reduced]);
  const at = useDerivedValue(() => (poked.value < 2 ? poked.value : span(clock.value, 1500, 1700) * 2));
  return { at, again };
}

function hills(left: number, right: number, y: number, rise: number, seed: number, foot: number) {
  let d = `M${f(left)} ${f(foot)}V${f(y)}`;
  for (let x = left, n = 0; x < right; x += 84, n++) {
    const lift = (wobble(n, seed) - 0.25) * rise;
    d += `C${f(x + 30)} ${f(y - lift)} ${f(x + 54)} ${f(y - lift)} ${f(x + 84)} ${f(y)}`;
  }
  return `${d}V${f(foot)}z`;
}

/** Early evening, and what lies between: a sea with islands in it, or fields and a village. */
const Between = memo(function Between({ stage, horizon, sea, left, right, foot }: { stage: Stage; horizon: number; sea: boolean; left: number; right: number; foot: number }) {
  const glints = useMemo(
    () =>
      Array.from({ length: Math.round(stage.span / 5) }, (_, n) => {
        const down = Math.pow(wobble(n, 16), 1.4);
        const near = n % 2 === 0;
        const x = near ? 206 + (wobble(n, 17) - 0.5) * (30 + down * 90) : left + wobble(n, 18) * stage.span;
        const long = 6 + down * 24;
        return `M${f(x - long / 2)} ${f(horizon + 4 + down * 150)}h${f(long)}`;
      }).join(''),
    [stage.span, left, horizon],
  );
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="reachSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F2A184" />
          <Stop offset="0.45" stopColor="#F8C596" />
          <Stop offset="1" stopColor="#FDF0CC" />
        </LinearGradient>
        <RadialGradient id="reachSun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFFBE2" />
          <Stop offset="0.3" stopColor="#FFF3C2" stopOpacity={0.8} />
          <Stop offset="1" stopColor="#FFF0B8" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="reachSea" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#CFE0C4" />
          <Stop offset="0.35" stopColor="#7FB5AC" />
          <Stop offset="1" stopColor="#2F7A80" />
        </LinearGradient>
        <LinearGradient id="reachMist" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FDF0CC" stopOpacity={0} />
          <Stop offset="1" stopColor="#FDF0CC" stopOpacity={0.9} />
        </LinearGradient>
      </Defs>
      <Rect x={left} width={stage.span} height={horizon + 4} fill="url(#reachSky)" />
      <Circle cx={206} cy={horizon - 26} r={150} fill="url(#reachSun)" />
      <Circle cx={206} cy={horizon - 20} r={24} fill="#FFFDF0" />
      <Path d={`M${left} ${horizon - 128}q70 -14 150 -5t150 -6q-60 14 -140 13t-160 -2zM228 ${horizon - 164}q60 -12 120 -4t${right - 348 + 20} -4v7q-70 9 -130 6t-110 -5z`} fill="#fff" opacity={0.42} />
      <Path d={`M${left} ${horizon - 124}q70 -8 150 -2t140 -4q-60 9 -130 9t-160 -3z`} fill="#E58A6C" opacity={0.28} />
      <Path d={`M118 ${horizon - 92}q5 -6 9 0q4 -6 9 0M140 ${horizon - 104}q4 -5 7 0q3 -5 7 0M262 ${horizon - 84}q4 -5 8 0q4 -5 8 0`} stroke="#7A4A44" strokeWidth={1.5} strokeLinecap="round" fill="none" />
      <Path d={hills(left, right, horizon + 2, 66, 5, horizon + 8)} fill="#DDA79A" />
      <Path d={hills(left - 40, right, horizon + 3, 40, 8, horizon + 8)} fill="#BC9BA0" />
      <Rect x={left} y={horizon - 40} width={stage.span} height={46} fill="url(#reachMist)" />
      {sea ? (
        <>
          <Rect x={left} y={horizon} width={stage.span} height={foot - horizon} fill="url(#reachSea)" />
          <Path d={glints} stroke="#FFFBE2" strokeOpacity={0.75} strokeWidth={1.5} strokeLinecap="round" />
          <Path d={`M150 ${horizon + 30}q14 -14 30 -11q9 -9 22 -2q12 2 20 13zM248 ${horizon + 13}q10 -8 22 -6q14 -4 24 6z`} fill="#6E9A8C" />
          <Path d={`M150 ${horizon + 30.5}q36 5 72 0M248 ${horizon + 13.5}q22 3 46 0`} stroke="#FFFBE2" strokeOpacity={0.8} strokeWidth={1.5} fill="none" />
          {/* A lighthouse on the nearer island, and a ship making for somewhere. */}
          <Path d={`M191 ${horizon + 17}l1.5 -19h5l1.5 19z`} fill="#FFFBEE" />
          <Path d={`M191.7 ${horizon + 10}h6.6l-.3 -4h-6zM192.2 ${horizon + 2}h5.6l-.3 -4h-5zM192.3 ${horizon - 2.5}h5.4v-3.5l-2.7 -2.5l-2.7 2.5z`} fill="#C8442F" />
          <G transform={`translate(214 ${horizon + 62})`}>
            <Path d="M-15 0h32l-6 8h-21z" fill="#7A3324" />
            <Path d="M-1 -1v-27l15 25zM-3 -2v-22l-11 20z" fill="#FFFBEE" />
            <Path d="M-2 0v-29" stroke="#5E2A1E" strokeWidth={1.3} />
            <Path d="M-19 11h12M-2 12h20" stroke="#FFFBE2" strokeOpacity={0.8} strokeWidth={1.5} strokeLinecap="round" />
          </G>
        </>
      ) : (
        <Fields horizon={horizon} left={left} right={right} foot={foot} />
      )}
    </Room>
  );
});

/** Patchwork, a lane, and a village with a church in it. */
function Fields({ horizon, left, right, foot }: { horizon: number; left: number; right: number; foot: number }) {
  return (
    <>
      <Rect x={left} y={horizon} width={right - left} height={foot - horizon} fill="#A9B868" />
      <Path d={`M${left} ${horizon + 18}Q196 ${horizon - 2} ${right} ${horizon + 16}V${horizon + 60}H${left}z`} fill="#C9C877" />
      <Path d={`M120 ${horizon + 14}l70 -5l-14 34l-74 4zM206 ${horizon + 9}l66 4l24 30l-80 2z`} fill="#DDBC5E" />
      <Path d={`M96 ${horizon + 52}l78 -6l-8 56l-90 6zM214 ${horizon + 48}l84 -2l30 60l-104 -4z`} fill="#8AA654" />
      <Path d={`M196 ${horizon + 6}Q178 ${horizon + 40} 204 ${horizon + 66}T190 ${horizon + 170}`} stroke="#F3E4BC" strokeWidth={5} fill="none" />
      <Path d={`M120 ${horizon + 14}l-18 33M190 ${horizon + 9}l-24 93M206 ${horizon + 9}l10 36M272 ${horizon + 13}l56 93M100 ${horizon + 48}l76 -5M216 ${horizon + 46}l82 -2`} stroke="#5E7F3E" strokeWidth={3} strokeDasharray="4 2" strokeLinecap="round" />
      <Path d={`M208 ${horizon + 40}v-10l6 -5l6 5v10zM222 ${horizon + 42}v-9l7 -5l7 5v9zM180 ${horizon + 42}v-9l6 -5l6 5v9zM238 ${horizon + 40}v-8l5 -4l5 4v8z`} fill="#FBF3E0" />
      <Path d={`M207 ${horizon + 31}l7 -6.5l7 6.5zM221 ${horizon + 34}l8 -6.5l8 6.5zM179 ${horizon + 34}l7 -6.5l7 6.5zM237 ${horizon + 33}l6 -5.5l6 5.5zM196 ${horizon + 18}l4.5 -14l4.5 14z`} fill="#B4502F" />
      <Path d={`M196 ${horizon + 40}v-22h9v22z`} fill="#E3D6BA" />
    </>
  );
}

/** The two hills in front, their brows lit from behind. */
const Hills = memo(function Hills({ y1, y2, left, right, foot, clear }: { y1: number; y2: number; left: number; right: number; foot: number; clear: number }) {
  const one = `M${left} ${y1 - 8}Q${40} ${y1 - 16} ${112} ${y1 + 2}C${176} ${y1 + 22} ${206} ${y1 + 84} ${270} ${y1 + 132}V${foot}H${left}z`;
  // The nearer hill, the wall and the sheep all keep above the words; with no room for those two, there are none.
  const deep = Math.min(168, clear - y2);
  const at = (part: number) => (y2 + deep * part).toFixed(1);
  const two = `M${right} ${y2 - 6}Q${354} ${y2 - 16} ${290} ${y2}C${224} ${at(0.11)} ${190} ${at(0.35)} ${120} ${at(0.58)}Q${40} ${at(0.83)} ${left} ${at(0.88)}V${foot}H${right}z`;
  const brow = (d: string) => d.slice(0, d.indexOf('V'));
  const wall = `M${right} ${at(0.5)}C340 ${at(0.44)} 306 ${at(0.56)} 262 ${at(0.72)}S150 ${at(0.98)} 100 ${at(0.98)}S${Math.min(20, left + 40)} ${at(0.9)} ${left} ${at(0.92)}`;
  const tufts = useMemo(() => {
    let d = '';
    const blade = (x: number, y: number, n: number) => { const tall = 6 + wobble(n, 91) * 11; const bend = (wobble(n, 92) - 0.35) * 9; d += `M${f(x)} ${f(y + 3)}Q${f(x + bend * 0.2)} ${f(y - tall * 0.6)} ${f(x + bend)} ${f(y - tall)}Q${f(x + bend * 0.3 + 2)} ${f(y - tall * 0.4)} ${f(x + 3)} ${f(y + 3)}z`; };
    for (let x = left, n = 0; x < 128; x += 5.5, n++) blade(x, x < 40 ? y1 - 11 : y1 - 11 + (x - 40) * 0.15, n);
    for (let x = 282, n = 400; x < right; x += 5.5, n++) blade(x, x > 354 ? y2 - 11 : y2 + 1 - (x - 282) * 0.16, n);
    return d;
  }, [left, right, y1, y2]);
  return (
    <>
      <Defs>
        <LinearGradient id="reachNear" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4F8A5E" />
          <Stop offset="0.35" stopColor="#2A6456" />
          <Stop offset="1" stopColor="#133E40" />
        </LinearGradient>
        <LinearGradient id="reachNearer" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5E9A5E" />
          <Stop offset="0.3" stopColor="#2F6C56" />
          <Stop offset="1" stopColor="#113838" />
        </LinearGradient>
      </Defs>
      <Path d={tufts} fill="#4F8A5E" />
      <Path d={one} fill="url(#reachNear)" />
      <Path d={brow(one)} stroke="#F3DC8A" strokeWidth={2.4} fill="none" />
      <Path d={two} fill="#0F3838" opacity={0.25} transform="translate(-5 -5)" />
      <Path d={two} fill="url(#reachNearer)" />
      <Path d={brow(two)} stroke="#F3DC8A" strokeWidth={2.4} fill="none" />
      {/* A dry-stone wall over the nearer hill, and sheep that keep out of it. */}
      {deep < 120 ? null : (
        <>
          <Path d={wall} stroke="#0F3838" strokeOpacity={0.5} strokeWidth={9} fill="none" transform="translate(1 3)" />
          <Path d={wall} stroke="#8FA08C" strokeWidth={7} fill="none" />
          <Path d={wall} stroke="#D9DCC0" strokeWidth={2.4} strokeDasharray="5 2" fill="none" transform="translate(0 -2.5)" />
          <Path d={wall} stroke="#4E6658" strokeWidth={5} strokeDasharray="1 6" fill="none" transform="translate(0 1)" />
          {([[206, 0.5, 1, 1], [236, 0.43, 0.86, -1], [168, 0.68, 1.12, -1], [40, 0.5, 0.95, 1], [84, 0.44, 0.8, -1]] as const).map(([x, down, k, way], n) => (
            <G key={n} transform={`translate(${x} ${(n < 3 ? y2 : y1) + deep * down}) scale(${way * k} ${k})`}>
              <Path d="M-6 4v7M-2 5v7M5 5v7M8 4v7" stroke="#1F2E2C" strokeWidth={1.8} strokeLinecap="round" />
              <Path d="M-11 0q-2 -5 3 -6q2 -5 7 -3q5 -4 8 0q6 -1 5 4q3 5 -2 7q-3 4 -7 2q-5 3 -8 0q-6 1 -6 -4z" fill="#FBF3DF" />
              <Path d="M-10 2q2 3 5 2q3 3 8 0q4 2 7 -2" stroke="#C9BE9C" strokeWidth={1.5} fill="none" />
              <Path d="M-10 -5q-6 -1 -8 5q1 4 5 2q4 -2 3 -7z" fill="#1F2E2C" />
            </G>
          ))}
        </>
      )}
      {/* Heather. */}
      <Path d={Array.from({ length: 34 }, (_, n) => { const near = n % 2; const x = near ? 292 + wobble(n, 61) * (right - 292) : left + wobble(n, 61) * (118 - left); const y = (near ? y2 : y1) + 14 + wobble(n, 62) * 46; return `M${f(x)} ${f(y)}h.01`; }).join('')} stroke="#C27A9A" strokeWidth={4.6} strokeLinecap="round" />
      <Path d={Array.from({ length: 34 }, (_, n) => { const near = n % 2; const x = near ? 292 + wobble(n, 61) * (right - 292) : left + wobble(n, 61) * (118 - left); const y = (near ? y2 : y1) + 14 + wobble(n, 62) * 46; return `M${f(x - 1)} ${f(y - 1.2)}h.01`; }).join('')} stroke="#F0B9CC" strokeWidth={1.8} strokeLinecap="round" />
    </>
  );
});

/** The string, run out from the first can to the second. A swallow has found it already. */
const Twine = memo(function Twine({ clock, from, to }: { clock: Clock; from: readonly [number, number]; to: readonly [number, number] }) {
  const open = useDerivedValue(() => easeOut(span(clock.value, 650, 850)));
  const box: Box = [from[0] - 6, Math.min(from[1], to[1]) - 34, to[0] - from[0] + 12, Math.abs(to[1] - from[1]) + 60];
  const mid = [from[0] + (to[0] - from[0]) * 0.56, from[1] + (to[1] - from[1]) * 0.56] as const;
  return (
    <>
      <Unroll box={box} open={open} grow="right">
        <Art>
          <Path d={`M${from[0] - 6} ${from[1]}L${to[0] + 6} ${to[1]}`} stroke="#7A4A2A" strokeWidth={3} />
          <Path d={`M${from[0] - 6} ${from[1]}L${to[0] + 6} ${to[1]}`} stroke="#FFF6DC" strokeWidth={1.7} />
          <Path d={`M${from[0] - 6} ${from[1]}L${to[0] + 6} ${to[1]}`} stroke="#B4502F" strokeOpacity={0.6} strokeWidth={1.7} strokeDasharray="2 5" />
        </Art>
      </Unroll>
      <Arrive clock={clock} kind="drop" at={1700} box={[mid[0] - 24, mid[1] - 30, 52, 44]} pivot="bottom">
        <Art>
          <G transform={`translate(${f(mid[0])} ${f(mid[1])})`}>
            <Path d="M5 -3L17 13L11 1L22 9L8 -8z" fill="#1F3350" />
            <Path d="M-11 -19C-6 -25 2 -22 3 -15C9 -12 12 -5 9 0Q0 3 -5 -3C-9 -7 -8 -12 -11 -14L-16 -16z" fill="#1F3350" />
            <Path d="M-8 -14Q-9 -7 -4 -2Q0 2 6 0Q4 -9 -3 -12z" fill="#FFF3DC" />
            <Path d="M-11 -17Q-9 -11 -4 -13Q-5 -17 -8 -18z" fill="#C8553D" />
            <Path d="M0 -15Q8 -11 9 -1" stroke="#4A6EA0" strokeWidth={1.6} strokeLinecap="round" fill="none" />
            <Path d="M-7.5 -19h.01" stroke="#fff" strokeWidth={1.9} strokeLinecap="round" />
            <Path d="M-1 1v3M3 1v3" stroke="#5E2A1E" strokeWidth={1.2} />
          </G>
        </Art>
      </Arrive>
    </>
  );
});

/** What was said, on its way along the string. */
function Said({ call, from, to, lean }: { call: { at: SharedValue<number> }; from: readonly [number, number]; to: readonly [number, number]; lean: number }) {
  const { u } = useOrigin();
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const style = useAnimatedStyle(() => {
    const now = call.at.value;
    const k = now <= 1 ? now : 2 - now;
    const shown = now > 0.02 && now < 1.98 && Math.abs(now - 1) > 0.02 ? 1 : 0;
    return { opacity: shown, transform: [{ translateX: dx * k * u }, { translateY: dy * k * u }, { rotate: `${lean}deg` }, { scaleX: now <= 1 ? 1 : -1 }] };
  });
  return (
    <Part box={[from[0] - 13, from[1] - 15, 26, 30]} style={style}>
      <Art>
        <Path d={`M${from[0] - 8} ${from[1] - 5}q4 5 0 10M${from[0] - 1} ${from[1] - 9}q7 9 0 18M${from[0] + 6} ${from[1] - 13}q10 13 0 26`} stroke="#C8442F" strokeWidth={2.6} strokeLinecap="round" fill="none" />
      </Art>
    </Part>
  );
}

const TINS = [
  { paper: '#C8442F', lit: '#E8705A', dark: '#8A2A1E', oval: '#FFF3DC' },
  { paper: '#2F7480', lit: '#5FA6AC', dark: '#174650', oval: '#FFF3DC' },
] as const;

/** One end: the post in its hilltop, the board nailed to it, and the can in the fork at the top. */
const Station = memo(function Station({ end, side, x, y, lean, post, clock, at, call, onPoke }: { end: End; side: 1 | -1; x: number; y: number; lean: number; post: number; clock: Clock; at: number; call: { at: SharedValue<number> }; onPoke: () => void }) {
  const tin = TINS[side === 1 ? 0 : 1];
  const [w, h] = [CAN.w, CAN.h];
  const box: Box = [x - w / 2 - 16, y - h / 2 - 8, w + 32, h + 16];
  // The can speaks as the message leaves it, and shakes when one arrives.
  const shake = useAnimatedStyle(() => {
    const now = call.at.value;
    const near = side === 1 ? Math.min(Math.abs(now), Math.abs(2 - now)) : Math.abs(now - 1);
    const how = now > 0.01 && now < 1.99 ? Math.max(0, 1 - near * 5) : 0;
    return { transform: [{ rotate: `${lean + Math.sin(now * 90) * 3.4 * how}deg` }] };
  });
  const wide = 136;
  const board = useMemo(() => {
    const text = wrapToFit(end.place, face.book, { width: wide - 22, size: 24, least: 12, lines: 3, single: 16 });
    return { ...text, leading: text.size * 1.1, by: end.by ? sizeToFit(end.by, face.hand, wide - 26, 20, 11) : 0 };
  }, [end]);
  const tall = Math.max(50, board.lines.length * board.leading + (end.by ? 26 : 0) + 18);
  const top = Math.min(y + h / 2 + 14, y + post - tall - 8);
  const bx = Math.max(8, Math.min(385 - wide, x - wide / 2));
  const first = top + (tall - (end.by ? 24 : 0) - board.lines.length * board.leading) / 2 + board.size * 0.86;
  return (
    <>
      <Arrive clock={clock} kind="drop" at={at} box={[bx - 6, y - 10, wide + 12, post + 16]} pivot="bottom">
        <Art>
          <Defs>
            <LinearGradient id="reachPost" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#D9A46E" />
              <Stop offset="0.45" stopColor="#8A5530" />
              <Stop offset="1" stopColor="#4E2C18" />
            </LinearGradient>
            <LinearGradient id="reachBoard" x1="0" y1="0" x2="0.3" y2="1">
              <Stop offset="0" stopColor="#FFF6E0" />
              <Stop offset="1" stopColor="#EAD3A6" />
            </LinearGradient>
          </Defs>
          <Path d={`M${x - 6} ${y + post + 2}V${y + h / 2 + 6}L${x - 26} ${y + h / 2 - 16}l7 -5l19 20l19 -20l7 5L${x + 6} ${y + h / 2 + 6}V${y + post + 2}z`} fill="url(#reachPost)" />
          <Rect x={bx + 3} y={top + 5} width={wide} height={tall} rx={3} fill="#0F3838" opacity={0.36} />
          <Path d={`M${bx} ${top + 3}q0 -3 3 -3h${wide - 6}q3 0 3 3l1.5 ${tall - 6}q0 3 -3 3h${-(wide - 4)}q-3 0 -3 -3z`} fill="url(#reachBoard)" />
          <Path d={`M${bx + 6} ${top + tall * 0.28}q40 3 70 0t52 1M${bx + 8} ${top + tall * 0.72}q30 -3 64 0t56 0`} stroke="#B98A4E" strokeOpacity={0.35} strokeWidth={0.9} fill="none" />
          <Path d={`M${bx + 0.5} ${top + tall - 1}V${top + 1}H${bx + wide}`} stroke="#fff" strokeWidth={1.3} fill="none" />
          <Path d={`M${bx + 2} ${top + tall - 0.5}h${wide - 2}`} stroke="#8A5530" strokeWidth={1.6} />
          <Path d={`M${bx + 6} ${top + 7}h.01M${bx + wide - 6} ${top + 7}h.01M${bx + 7} ${top + tall - 7}h.01M${bx + wide - 5} ${top + tall - 7}h.01`} stroke="#6B4322" strokeWidth={3} strokeLinecap="round" />
          {end.by ? <Path d={`M${x - 26} ${first + (board.lines.length - 1) * board.leading + 7}h52`} stroke={tin.paper} strokeOpacity={0.7} strokeWidth={1.2} /> : null}
        </Art>
        {board.lines.map((line, n) => (
          <Words key={n} x={bx + wide / 2} y={first + n * board.leading} align="centre" w={wide + 10} face={face.book} size={board.size} color="#1F4A4C">
            {line}
          </Words>
        ))}
        {end.by ? (
          <Words x={bx + wide / 2} y={top + tall - 9} align="centre" w={wide} face={face.hand} size={board.by} color={tin.dark}>
            {end.by}
          </Words>
        ) : null}
      </Arrive>
      <Arrive clock={clock} kind="drop" at={at + 180} box={box}>
        <Part box={box} style={shake}>
          <Art>
            <Defs>
              <LinearGradient id="reachTin" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#8E98A2" />
                <Stop offset="0.2" stopColor="#F7FAFB" />
                <Stop offset="0.5" stopColor="#B9C3CA" />
                <Stop offset="0.82" stopColor="#6E7A86" />
                <Stop offset="1" stopColor="#9AA6B0" />
              </LinearGradient>
              <LinearGradient id="reachRound" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#1A0D08" stopOpacity={0.38} />
                <Stop offset="0.2" stopColor="#fff" stopOpacity={0.4} />
                <Stop offset="0.45" stopColor="#fff" stopOpacity={0} />
                <Stop offset="1" stopColor="#1A0D08" stopOpacity={0.5} />
              </LinearGradient>
              <Pattern id="reachRibs" width={5} height={10} patternUnits="userSpaceOnUse">
                <Path d="M.8 0v10" stroke="#4E5A66" strokeOpacity={0.55} strokeWidth={1.2} />
                <Path d="M2.4 0v10" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.1} />
              </Pattern>
            </Defs>
            {/* Drawn with its open end to the left; the other one is its mirror. */}
            <G transform={`translate(${x} ${y}) scale(${side} 1)`}>
              <Path d={`M${-w / 2 + 10} ${-h / 2}H${w / 2 - 6}Q${w / 2 + 5} 0 ${w / 2 - 6} ${h / 2}H${-w / 2 + 10}z`} fill="url(#reachTin)" />
              <Path d={`M${-w / 2 + 14} ${-h / 2}h13v${h}h-13zM${w / 2 - 22} ${-h / 2}h13q8 ${h / 2} 0 ${h}h-13q8 ${-h / 2} 0 ${-h}z`} fill="url(#reachRibs)" />
              <Path d={`M${-w / 2 + 27} ${-h / 2}H${w / 2 - 22}Q${w / 2 - 14} 0 ${w / 2 - 22} ${h / 2}H${-w / 2 + 27}Q${-w / 2 + 19} 0 ${-w / 2 + 27} ${-h / 2}z`} fill={tin.paper} />
              <Path d={`M${-w / 2 + 32} ${-h / 2}q-8 ${h / 2} 0 ${h}M${w / 2 - 27} ${-h / 2}q8 ${h / 2} 0 ${h}`} stroke="#F3DC8A" strokeWidth={2} fill="none" />
              <Ellipse cx={2} rx={24} ry={25} fill={tin.oval} />
              <Ellipse cx={2} rx={21.5} ry={22.5} fill="none" stroke={tin.lit} strokeWidth={1} />
              {/* Peaches in one, pears in the other, to go by the label. */}
              {side === 1 ? (
                <>
                  <Circle cx={-4} cy={3} r={11} fill="#F0A04A" />
                  <Circle cx={8} cy={5} r={10} fill="#E88A3C" />
                  <Path d="M-4 -8q-6 11 0 22M8 -5q4 10 0 20" stroke="#B4502F" strokeWidth={1.2} fill="none" />
                  <Path d="M0 -7q3 -11 14 -10q-2 10 -14 10z" fill="#4F8A5E" />
                </>
              ) : (
                <>
                  <Path d="M-6 -11q7 0 7 9q7 6 3 13q-4 6 -10 6t-10 -6q-4 -7 3 -13q0 -9 7 -9z" fill="#C9C04A" />
                  <Path d="M10 -8q6 1 5 9q6 5 2 11q-3 5 -9 4q5 -5 1 -13q-4 -4 -3 -8q1 -3 4 -3z" fill="#A9A236" />
                  <Path d="M-6 -11q0 -5 4 -7M-3 -15q7 -5 12 0q-6 4 -12 0z" stroke="#4F8A5E" strokeWidth={1.5} fill="#4F8A5E" />
                </>
              )}
              <Path d={`M${-w / 2 + 10} ${-h / 2}H${w / 2 - 6}Q${w / 2 + 5} 0 ${w / 2 - 6} ${h / 2}H${-w / 2 + 10}z`} fill="url(#reachRound)" />
              <Path d={`M${w / 2 - 6} ${-h / 2}q11 ${h / 2} 0 ${h}`} stroke="#F7FAFB" strokeWidth={2.6} fill="none" />
              <Ellipse cx={-w / 2 + 10} rx={13} ry={h / 2 + 1} fill="#E9EFF2" />
              <Ellipse cx={-w / 2 + 10} rx={13} ry={h / 2 + 1} fill="none" stroke="#6E7A86" strokeWidth={1} />
              <Ellipse cx={-w / 2 + 10.5} rx={9.5} ry={h / 2 - 4} fill="#2B333C" />
              <Path d={`M${-w / 2 + 14} ${-h / 2 + 9}q8 ${h / 2 - 9} 0 ${h - 18}`} stroke="#8E98A2" strokeWidth={3} strokeLinecap="round" fill="none" />
              <Circle cx={w / 2 + 1} r={3.2} fill="#5E2A1E" />
            </G>
          </Art>
        </Part>
      </Arrive>
      <Poke box={[x - w / 2, y - h / 2, w, h]} onPoke={onPoke} />
    </>
  );
});
