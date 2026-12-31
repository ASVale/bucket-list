/**
 * When a list would be finished at this year's rate: the dashboard of an old
 * car, at dusk. The speedometer reads things a year, the fuel gauge how much
 * of the list is done, the trip counter what is still to go, and the odometer
 * turns over, a year at a time, to the year the engine worked out. The
 * headline is on the road sign the headlamps pick up ahead.
 *
 * Every reading is the stat's own number. Poke the dial and it runs again.
 *
 * How it copes with what a year can hold (see also the README):
 *  - two a year or two hundred: the dial's scale is chosen to put the needle
 *    past the middle, and always starts at nought;
 *  - seventy years to go: the odometer runs through all of them in the same
 *    time;
 *  - a long list title: three lines on the sign, smaller, then an ellipsis;
 *  - a short phone: the dials shrink a little, and there is less sky.
 */
import { memo, useCallback, useMemo } from 'react';
import { Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { num, type StatOf } from '@/core/wrapped';
import { haptic } from '@/forms/shared/haptics';

import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, type Clock } from '../motion';
import { face, ink, sizeToFit, wobble, wrapToFit } from '../tokens';

export const PACE_INK = ink.onDark;
const DUSK = '#1B2347';
const ARRIVAL = 3500;

/** The instruments' own drawing: the big dial's middle and size, and the box that holds all three. */
const CX = 196.5;
const CY = 128;
const R = 112;
const PANEL: Box = [6, 8, 381, 240];
/** The dials sweep from here to here, in degrees either side of straight up. */
const SWEEP = 102;

const f = (n: number) => n.toFixed(2);
const at = (cx: number, cy: number, r: number, degrees: number): [number, number] => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};
const arc = (cx: number, cy: number, r: number, from: number, to: number) => {
  const [[x1, y1], [x2, y2]] = [at(cx, cy, r, from), at(cx, cy, r, to)];
  return `M${f(x1)} ${f(y1)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${f(x2)} ${f(y2)}`;
};

/** A scale that starts at nought, goes up in round steps, and has room above `value`. */
function scaleFor(value: number): { step: number; steps: number } {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find((one) => one * 8 >= value * 1.25) ?? Math.ceil(value / 6);
  return { step, steps: Math.max(5, Math.min(8, Math.ceil((value * 1.25) / step))) };
}

export function Pace({ stat, place }: CardProps<'pace'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Dashboard stage={stage} clock={clock} stat={stat} />;
}

const Dashboard = memo(function Dashboard({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'pace'> }) {
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 18;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;
  /** The foot of the walnut, and the top of the padded roll under the windscreen. */
  const fascia = captionTop - 20;
  const k = Math.max(0.78, Math.min(1, (stage.clear - 330) / 400));
  const panel: Box = [CX - (PANEL[2] / 2) * k, fascia - 12 - PANEL[3] * k, PANEL[2] * k, PANEL[3] * k];
  const walnut = panel[1] - 8;
  const roll = walnut - 30;
  const horizon = roll - Math.min(74, (roll - over) * 0.24);
  const left = -stage.left;
  const right = left + stage.span;

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={DUSK}
      grain={0.14}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="paceSky" x1="0" y1="0" x2="0" y2={horizon} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#141B3C" />
              <Stop offset="0.45" stopColor="#3A3565" />
              <Stop offset="0.74" stopColor="#A2506A" />
              <Stop offset="0.92" stopColor="#F0884F" />
              <Stop offset="1" stopColor="#FFC46B" />
            </LinearGradient>
            <LinearGradient id="paceRoad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#4A3F58" />
              <Stop offset="1" stopColor="#24222F" />
            </LinearGradient>
            <LinearGradient id="paceWalnut" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#A8652F" />
              <Stop offset="0.5" stopColor="#7C421B" />
              <Stop offset="1" stopColor="#56290E" />
            </LinearGradient>
            <LinearGradient id="paceRoll" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#6B2A24" />
              <Stop offset="0.3" stopColor="#4A1A17" />
              <Stop offset="1" stopColor="#1E0A09" />
            </LinearGradient>
            <LinearGradient id="paceLeather" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#3D1614" />
              <Stop offset="1" stopColor="#230B0A" />
            </LinearGradient>
            <LinearGradient id="paceTrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" />
              <Stop offset="0.45" stopColor="#9AA3A8" />
              <Stop offset="0.6" stopColor="#4F565B" />
              <Stop offset="1" stopColor="#C6CCD0" />
            </LinearGradient>
            <Pattern id="paceHide" width={13} height={11} patternUnits="userSpaceOnUse">
              <Path d="M1 3q2 -2 4 0t4 -1M7 8q2 -2 5 0M0 9q2 1 4 -1" stroke="#000" strokeOpacity={0.26} strokeWidth={0.9} fill="none" />
              <Path d="M1 4q2 -2 4 0t4 -1M7 9q2 -2 5 0" stroke="#fff" strokeOpacity={0.05} strokeWidth={0.8} fill="none" />
            </Pattern>
          </Defs>
          <Rect x={left} width={stage.span} height={horizon + 2} fill="url(#paceSky)" />
          {Array.from({ length: Math.round(stage.span / 14) }, (_, n) => (
            <Circle key={n} cx={left + wobble(n, 3) * stage.span} cy={wobble(n, 5) * horizon * 0.45} r={0.5 + wobble(n, 7) * 0.8} fill="#FFF3D8" opacity={0.25 + wobble(n, 9) * 0.6} />
          ))}
          <Path d={`M${left} ${horizon - 40}q60 -10 120 -3t120 -2q90 -8 190 1v5q-90 -5 -180 1t-130 -1t-120 3z`} fill="#F6A46A" opacity={0.3} />
          <Path d={ridge(left, right, horizon - 12, 24, 4)} fill="#5B3B63" />
          <Path d={ridge(left, right, horizon - 2, 13, 8)} fill="#35294E" />
          <Rect x={left} y={horizon} width={stage.span} height={roll - horizon + 6} fill="#2B2A3A" />
          <Path d={`M${left} ${horizon}H${right}V${horizon + 8}Q196 ${horizon - 3} ${left} ${horizon + 9}z`} fill="#3B3650" />
          {/* The road, running up to the last of the light. */}
          <Path d={`M316 ${horizon}h8L492 ${roll + 6}H142z`} fill="url(#paceRoad)" />
          <Path d={`M316.500 ${horizon}L152 ${roll + 6}h7L318 ${horizon}zM323.500 ${horizon}L482 ${roll + 6}h-7L322 ${horizon}z`} fill="#E9DDC4" opacity={0.7} />
          <Path d={DASHES.map(([a, b]) => {
            const y = (q: number) => horizon + (roll + 6 - horizon) * q;
            const x = (q: number) => 320 - 3 * q;
            return `M${f(x(a) - 5 * a)} ${f(y(a))}h${f(10 * a)}L${f(x(b) + 5 * b)} ${f(y(b))}h${f(-10 * b)}z`;
          }).join('')} fill="#FFF3D8" opacity={0.85} />

          {/* The car: the padded roll, the walnut, a line of chrome, and leather below. */}
          <Rect x={left} y={roll + 26} width={stage.span} height={fascia - roll} fill="url(#paceWalnut)" />
          <Path d={grain(left, right, walnut, fascia)} stroke="#2F1405" strokeOpacity={0.35} strokeWidth={1.2} fill="none" />
          <Path d={grain(left, right, walnut + 5, fascia, 3)} stroke="#E0A05E" strokeOpacity={0.2} strokeWidth={1} fill="none" />
          <Rect x={left} y={walnut} width={stage.span} height={16} fill="#000" opacity={0.3} />
          <Rect x={left} y={walnut} width={stage.span} height={7} fill="#000" opacity={0.3} />
          <Path d={`M${left} ${walnut + 1}V${roll + 9}Q196 ${roll - 9} ${right} ${roll + 9}V${walnut + 1}z`} fill="url(#paceRoll)" />
          <Path d={`M${left} ${walnut + 1}V${roll + 9}Q196 ${roll - 9} ${right} ${roll + 9}V${walnut + 1}z`} fill="url(#paceHide)" />
          <Path d={`M${left} ${roll + 10}Q196 ${roll - 8} ${right} ${roll + 10}`} stroke="#F2986A" strokeOpacity={0.6} strokeWidth={1.6} fill="none" />
          <Path d={`M${left} ${walnut - 6}H${right}`} stroke="#E8B98A" strokeOpacity={0.7} strokeWidth={1.2} strokeDasharray="5 3.500" />
          <Rect x={left} y={fascia - 1} width={stage.span} height={5} fill="url(#paceTrim)" />
          <Rect x={left} y={fascia + 4} width={stage.span} height={stage.h - fascia} fill="url(#paceLeather)" />
          <Rect x={left} y={fascia + 4} width={stage.span} height={stage.h - fascia} fill="url(#paceHide)" />
          <Rect x={left} y={fascia + 4} width={stage.span} height={6} fill="#000" opacity={0.35} />
        </Room>
      }>
      <Over y={over} color="#FFC98F">At this rate</Over>

      <Sign clock={clock} headline={stat.headline} top={over + 20} foot={horizon + 14} />
      {/* The wipers, parked. */}
      <Art box={[0, roll - 26, 393, 40]}>
        <Path d={`M30 ${roll + 4}L176 ${roll - 6}M214 ${roll - 2}L366 ${roll - 1}`} stroke="#0E0A12" strokeWidth={4} strokeLinecap="round" />
        <Path d={`M30 ${roll + 2.500}L176 ${roll - 7.500}M214 ${roll - 3.500}L366 ${roll - 2.500}`} stroke="#8D93A0" strokeWidth={1.2} strokeLinecap="round" />
        <Path d={`M96 ${roll + 8}L104 ${roll - 1.500}M280 ${roll + 8}L290 ${roll - 1.500}`} stroke="#0E0A12" strokeWidth={5} strokeLinecap="round" />
      </Art>

      <Instruments box={panel} clock={clock} stat={stat} />

      <Arrive clock={clock} kind="rise" at={2500} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#FBEBD2" soft="#D9AE93" />
      </Arrive>
    </Card>
  );
});

/** The dashes down the middle of the road, near ones longer, as shares of the way from the horizon. */
const DASHES: [number, number][] = [[0.1, 0.15], [0.21, 0.29], [0.38, 0.5], [0.64, 0.82]];

function ridge(left: number, right: number, y: number, rise: number, seed: number) {
  let d = `M${left} ${y + 30}V${y}`;
  for (let x = left, n = 0; x < right; n++) {
    const wide = 46 + wobble(n, seed + 1) * 90;
    const [lift, next] = [(0.3 + wobble(n, seed)) * rise, y - wobble(n, seed + 2) * rise * 0.35];
    d += `C${f(x + wide * 0.3)} ${f(y - lift)} ${f(x + wide * 0.62)} ${f(y - lift)} ${f(x + wide)} ${f(next)}`;
    x += wide;
  }
  return `${d}V${y + 30}z`;
}

/** Figured walnut: long lines that bow round a burr here and there. */
function grain(left: number, right: number, top: number, foot: number, seed = 1) {
  let d = '';
  for (let y = top + 4, n = 0; y < foot; n++) {
    d += `M${left} ${f(y)}`;
    for (let x = left, m = 0; x < right; x += 90, m++) {
      const bow = (wobble(m, seed) - 0.5) * 26 * Math.sin(((y - top) / (foot - top)) * 3.1);
      d += `q45 ${f(bow + wobble(n, seed + 1) * 4)} 90 ${f((wobble(m + n, seed + 2) - 0.5) * 3)}`;
    }
    y += 5 + wobble(n, seed + 3) * 9;
  }
  return d;
}

/** Rough grass round the foot of a post. */
const turf = (x: number, y: number, seed = 1) =>
  Array.from({ length: 9 }, (_, n) => `M${f(x - 12 + n * 3)} ${f(y)}l${f((n - 4) * 0.9 + (wobble(n, seed) - 0.5) * 3)} ${f(-3 - wobble(n, seed + 2) * 8 * (1 - Math.abs(n - 4) / 7))}`).join('');

/** A road sign on two posts. It is dull until the headlamps find it. */
const Sign = memo(function Sign({ clock, headline, top, foot }: { clock: Clock; headline: string; top: number; foot: number }) {
  const parts = /^(.+): (done by .+)$/i.exec(headline);
  const [name, by] = parts ? [parts[1], parts[2]] : [headline, ''];
  const wide = 304;
  const x = 26;
  const room = foot - top - 26;
  // The whole headline has to go on the board, so a long title is set smaller until it does.
  const { title, leading, size, tall } = useMemo(() => {
    const set = (from: number) => {
      const made = wrapToFit(name, face.poster, { width: wide - 44, size: from, least: Math.min(from, 15), lines: 3, single: Math.min(from, 34) });
      const line = made.size * 1.02;
      const under = Math.min(33, Math.max(18, made.size * 0.72));
      return { title: made, leading: line, size: under, tall: made.size * 0.72 + (made.lines.length - 1) * line + (by ? under + 10 : 0) };
    };
    let from = Math.min(58, room * 0.4);
    let made = set(from);
    while (made.tall + 34 > room && from > 15) made = set((from -= 1));
    return made;
  }, [name, by, room]);
  const high = Math.min(room, tall + 44);
  const board = Math.max(top, top + (room - high) * 0.45);
  const first = board + (high - tall) / 2 + title.size * 0.72;
  const lit = useAnimatedStyle(() => {
    const k = span(clock.value, 250, 420);
    // The lamps catch, falter, and hold.
    return { opacity: k === 0 ? 0 : k < 0.3 ? 0.7 : k < 0.45 ? 0.25 : 0.4 + 0.6 * k };
  });
  const box: Box = [-60, board - 90, 470, foot - board + 130];
  const shape = `M${x + 12} ${board}h${wide - 24}q12 0 12 12v${high - 24}q0 12 -12 12h-${wide - 24}q-12 0 -12 -12v-${high - 24}q0 -12 12 -12z`;
  const words = (dull: boolean) => (
    <>
      {title.lines.map((line, n) => (
        <Words key={n} x={x + 22} y={first + n * leading} w={wide} face={face.poster} size={title.size} spacing={0.2} color={dull ? '#7E93A0' : '#FFFDF2'}>{line}</Words>
      ))}
      {by ? <Words x={x + 22} y={first + (title.lines.length - 1) * leading + size + 10} w={wide} face={face.poster} size={size} spacing={0.3} color={dull ? '#8F8765' : '#FFD84A'}>{by}</Words> : null}
    </>
  );
  return (
    <>
      <Art box={box}>
        <Path d={`M${x + 58} ${board + 10}h9v${foot - board}h-9zM${x + wide - 67} ${board + 10}h9v${foot - board}h-9z`} fill="#25223A" />
        <Path d={`M${x + 58} ${board + 10}h2.500v${foot - board}h-2.500zM${x + wide - 67} ${board + 10}h2.500v${foot - board}h-2.500z`} fill="#8B7F9A" opacity={0.6} />
        <Path d={shape} fill="#1B3B3A" />
        <Path d={shape} fill="none" stroke="#6B8285" strokeWidth={3} transform={`translate(${(x + wide / 2) * 0.03} ${(board + high / 2) * 0.05}) scale(0.97 0.95)`} />
      </Art>
      {words(true)}
      <Part box={box} style={lit}>
        <Art>
          <Defs>
            <RadialGradient id="paceBeam" cx="50%" cy="50%" r="50%">
              <Stop offset="0.3" stopColor="#FFEFC0" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#FFEFC0" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id="paceSign" x1="0" y1="0" x2="0.6" y2="1">
              <Stop offset="0" stopColor="#0C6B53" />
              <Stop offset="1" stopColor="#07503F" />
            </LinearGradient>
          </Defs>
          <Ellipse cx={x + wide / 2} cy={board + high / 2} rx={wide * 0.7} ry={high * 0.5 + 84} fill="url(#paceBeam)" />
          <Path d={`M${x + 58} ${board + high - 2}h9v${Math.max(0, foot - board - high + 12)}h-9zM${x + wide - 67} ${board + high - 2}h9v${Math.max(0, foot - board - high + 12)}h-9z`} fill="#B9B3B8" />
          <Path d={shape} fill="url(#paceSign)" />
          <Path d={`M${x + 14} ${board + 5}h${wide - 28}q9 0 9 9v${high - 28}q0 9 -9 9h-${wide - 28}q-9 0 -9 -9v-${high - 28}q0 -9 9 -9z`} fill="none" stroke="#FFFDF2" strokeWidth={3} />
        </Art>
        {words(false)}
      </Part>
      {/* The verge the posts stand in. */}
      <Art box={[x, foot - 14, wide, 40]}>
        {[x + 62.5, x + wide - 62.5].map((post) => (
          <G key={post}>
            <Ellipse cx={post} cy={foot + 11} rx={24} ry={3.4} fill="#2B2A3A" />
            <Path d={turf(post, foot + 11)} stroke="#2B2A3A" strokeWidth={2.4} strokeLinecap="round" />
            <Path d={turf(post + 1, foot + 12, 9)} stroke="#4A4660" strokeWidth={1} strokeLinecap="round" />
          </G>
        ))}
      </Art>
    </>
  );
});

const Instruments = memo(function Instruments({ box, clock, stat }: { box: Box; clock: Clock; stat: StatOf<'pace'> }) {
  const { added, done, total, left, years, finishYear } = stat.data;
  const { step, steps } = useMemo(() => scaleFor(added), [added]);
  const angle = -SWEEP + (Math.min(added, step * steps) / (step * steps)) * SWEEP * 2;
  const full = -52 + (done / Math.max(1, total)) * 104;
  const again = useSharedValue(ARRIVAL);
  const now = useDerivedValue(() => Math.min(clock.value, again.value));
  const reduced = useReducedMotion();
  const onPoke = useCallback(() => {
    haptic.tap();
    if (reduced) return;
    again.set(350);
    again.set(withTiming(ARRIVAL, { duration: ARRIVAL - 350, easing: Easing.linear }));
  }, [again, reduced]);
  const needle = useAnimatedStyle(() => {
    const k = span(now.value, 500, 1500);
    const settle = Math.sin(k * 15) * (1 - k) * 5 * (k > 0.35 ? 1 : 0);
    return { transform: [{ rotate: `${-SWEEP + (angle + SWEEP) * easeOut(k) + settle}deg` }] };
  });
  const fuel = useAnimatedStyle(() => ({ transform: [{ rotate: `${-52 + (full + 52) * easeOut(span(now.value, 600, 1300))}deg` }] }));
  const [gx, gy, gr] = [50, 170, 38];
  const [tx, ty] = [343, 170];
  const year = String(finishYear);
  const cell = 33;
  const oy = CY + 32;
  const ox = CX - (year.length * cell) / 2;
  const trip = String(left);
  const tripCell = Math.min(17, 58 / trip.length);

  return (
    <Part box={box} view={PANEL}>
      <Art>
        <Defs>
          <LinearGradient id="paceChrome" x1="0.1" y1="0" x2="0.9" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.28" stopColor="#B3BABF" />
            <Stop offset="0.5" stopColor="#565D63" />
            <Stop offset="0.72" stopColor="#DDE1E4" />
            <Stop offset="1" stopColor="#6B7277" />
          </LinearGradient>
          <RadialGradient id="paceDial" cx="45%" cy="38%" r="68%">
            <Stop offset="0" stopColor="#2C2F33" />
            <Stop offset="1" stopColor="#0C0D0F" />
          </RadialGradient>
          <RadialGradient id="paceGlow" cx="50%" cy="0%" r="90%">
            <Stop offset="0" stopColor="#FFD79A" stopOpacity={0.24} />
            <Stop offset="1" stopColor="#FFD79A" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {[[CX, CY, R], [gx, gy, gr], [tx, ty, gr]].map(([x, y, r]) => (
          <G key={x}>
            <Circle cx={x + 3} cy={y + 6} r={r + 3} fill="#000" opacity={0.28} />
            <Circle cx={x + 1.5} cy={y + 3} r={r + 2} fill="#000" opacity={0.3} />
            <Circle cx={x} cy={y} r={r} fill="url(#paceChrome)" />
            <Circle cx={x} cy={y} r={r * 0.945} fill="#24282B" />
            <Circle cx={x} cy={y} r={r * 0.925} fill="url(#paceDial)" />
            <Circle cx={x} cy={y} r={r * 0.925} fill="url(#paceGlow)" />
            <Path d={arc(x, y, r * 0.972, 298, 352)} stroke="#fff" strokeOpacity={0.9} strokeWidth={r * 0.022} strokeLinecap="round" fill="none" />
          </G>
        ))}
        {/* The speedometer's scale. */}
        <Path d={arc(CX, CY, 96, -SWEEP, SWEEP)} stroke="#F3E7C8" strokeWidth={1} strokeOpacity={0.8} fill="none" />
        <Path d={Array.from({ length: steps * 5 + 1 }, (_, n) => {
          const a = -SWEEP + (n / (steps * 5)) * SWEEP * 2;
          return `M${at(CX, CY, 96, a).map(f).join(' ')}L${at(CX, CY, n % 5 ? 91 : 85, a).map(f).join(' ')}`;
        }).join('')} stroke="#F3E7C8" strokeWidth={1.1} />
        <Path d={Array.from({ length: steps + 1 }, (_, n) => {
          const a = -SWEEP + (n / steps) * SWEEP * 2;
          return `M${at(CX, CY, 96, a).map(f).join(' ')}L${at(CX, CY, 84, a).map(f).join(' ')}`;
        }).join('')} stroke="#F3E7C8" strokeWidth={2.4} />
        {/* The odometer's window. */}
        <Rect x={ox - 6} y={oy - 5} width={year.length * cell + 12} height={52} rx={5} fill="url(#paceChrome)" />
        <Rect x={ox - 3} y={oy - 2} width={year.length * cell + 6} height={46} rx={3} fill="#050506" />
        {/* The fuel gauge's quarter turn, and the trip counter's window. */}
        <Path d={arc(gx, gy + 8, 25, -52, 52)} stroke="#F3E7C8" strokeWidth={1.4} fill="none" />
        <Path d={arc(gx, gy + 8, 25, -52, -36)} stroke="#D9432F" strokeWidth={3.4} fill="none" />
        <Path d={[-52, -26, 0, 26, 52].map((a, n) => `M${at(gx, gy + 8, 27, a).map(f).join(' ')}L${at(gx, gy + 8, n % 2 ? 22 : 19, a).map(f).join(' ')}`).join('')} stroke="#F3E7C8" strokeWidth={1.5} />
        <Rect x={tx - (tripCell * trip.length) / 2 - 3} y={ty - 16} width={tripCell * trip.length + 6} height={27} rx={2.5} fill="url(#paceChrome)" />
        <Rect x={tx - (tripCell * trip.length) / 2 - 1} y={ty - 14} width={tripCell * trip.length + 2} height={23} rx={1.5} fill="#050506" />
      </Art>
      {Array.from({ length: steps + 1 }, (_, n) => {
        const [x, y] = at(CX, CY, 71, -SWEEP + (n / steps) * SWEEP * 2);
        return (
          <Words key={n} x={x} y={y + 5.6} align="centre" w={50} face={face.poster} size={step * steps >= 1000 ? 12 : 16} color="#F7ECCF">{num(n * step)}</Words>
        );
      })}
      <Words x={CX + 0.8} y={CY + 23} align="centre" w={120} face={face.over} size={8.6} spacing={1.3} color="#C9BC98">THINGS A YEAR</Words>
      <Words x={CX + 0.6} y={oy + 60} align="centre" w={120} face={face.over} size={9} spacing={1.4} color="#C9BC98">YEAR FINISHED</Words>

      {[...year].map((_, n) => (
        <Drum key={n} now={now} box={[ox + n * cell + 0.6, oy, cell - 1.2, 42]} from={finishYear - years} years={years} place={year.length - 1 - n} last={n === year.length - 1} />
      ))}
      {[...trip].map((digit, n) => (
        <Words key={n} x={tx + (n - (trip.length - 1) / 2) * tripCell} y={ty + 4.5} align="centre" w={40} face={face.poster} size={Math.min(20, tripCell * 1.7)} color="#F7ECCF">{digit}</Words>
      ))}
      <Art box={[tx - 34, ty - 18, 68, 30]}>
        <Path d={Array.from({ length: trip.length - 1 }, (_, n) => `M${tx + (n + 1 - trip.length / 2) * tripCell} ${ty - 14}v23`).join('') || 'M0 0'} stroke="#000" strokeWidth={1.4} />
        <Rect x={tx - (tripCell * trip.length) / 2 - 1} y={ty - 14} width={tripCell * trip.length + 2} height={6} fill="#000" opacity={0.5} />
        <Rect x={tx - (tripCell * trip.length) / 2 - 1} y={ty + 4} width={tripCell * trip.length + 2} height={5} fill="#000" opacity={0.45} />
      </Art>
      <Words x={tx + 0.6} y={ty + 24} align="centre" w={80} face={face.over} size={9} spacing={1.2} color="#C9BC98">TO GO</Words>
      <Words x={gx - 27} y={gy + 5} align="centre" w={20} face={face.poster} size={9.5} color="#F7ECCF">E</Words>
      <Words x={gx + 27} y={gy + 5} align="centre" w={20} face={face.poster} size={9.5} color="#F7ECCF">F</Words>
      <Words x={gx + 0.5} y={gy + 28} align="centre" w={80} face={face.over} size={sizeToFit(`${num(done)} OF ${num(total)}`, face.over, 44, 10, 7, 0.06)} spacing={0.6} color="#C9BC98">{`${num(done)} OF ${num(total)}`}</Words>

      <Part box={[gx - 30, gy + 8 - 30, 60, 60]} style={fuel}>
        <Art>
          <Path d={`M${gx - 1.6} ${gy + 12}L${gx} ${gy - 16}L${gx + 1.6} ${gy + 12}z`} fill="#F0512F" />
        </Art>
      </Part>
      <Part box={[CX - 96, CY - 96, 192, 192]} style={needle}>
        <Art>
          <Path d={`M${CX - 3} ${CY + 14}L${CX - 0.9} ${CY - 59}h1.800L${CX + 3} ${CY + 14}z`} fill="#000" opacity={0.4} transform="translate(2 3)" />
          <Path d={`M${CX - 3.200} ${CY + 14}L${CX - 0.9} ${CY - 59}h1.800L${CX + 3.200} ${CY + 14}z`} fill="#F0512F" />
          <Path d={`M${CX - 2.200} ${CY + 12}L${CX - 0.6} ${CY - 54}`} stroke="#FFB08F" strokeWidth={0.8} />
        </Art>
      </Part>
      <Art>
        <Circle cx={gx} cy={gy + 8} r={4.6} fill="url(#paceChrome)" />
        <Circle cx={CX + 1} cy={CY + 2} r={13} fill="#000" opacity={0.4} />
        <Circle cx={CX} cy={CY} r={12} fill="url(#paceChrome)" />
        <Circle cx={CX} cy={CY} r={8.500} fill="#1A1D20" />
        <Circle cx={CX - 2.500} cy={CY - 3} r={2.200} fill="#fff" opacity={0.55} />
        {/* Glass over all three. */}
        {[[CX, CY, R], [gx, gy, gr], [tx, ty, gr]].map(([x, y, r]) => (
          <Path key={x} d={`${arc(x, y, r * 0.88, 290, 345)}A${r * 1.5} ${r * 1.5} 0 0 0 ${at(x, y, r * 0.88, 290).map(f).join(' ')}z`} fill="#fff" opacity={0.1} />
        ))}
      </Art>
      <Poke box={[CX - R, CY - R, 2 * R, 2 * R]} onPoke={onPoke} />
    </Part>
  );
});

/**
 * One drum of the odometer: the numerals on a strip behind the window. The
 * units turn all the time; the others only as the one to their right goes
 * over from nine.
 */
const Drum = memo(function Drum({ now, box, from, years, place, last }: { now: SharedValue<number>; box: Box; from: number; years: number; place: number; last: boolean }) {
  const { u } = useOrigin();
  const [x, y, w, h] = box;
  const unit = Math.pow(10, place);
  const style = useAnimatedStyle(() => {
    const k = span(now.value, 700, 1900);
    const value = from + years * (k * k * (3 - 2 * k));
    const over = Math.max(0, (value % unit) - (unit - 1));
    const digit = place === 0 ? value % 10 : (Math.floor(value / unit) % 10) + over;
    return { transform: [{ translateY: -digit * h * u }] };
  });
  const id = last ? 'paceDrumLast' : 'paceDrum';
  return (
    <Part box={box} clip>
      <Art>
        <Rect x={x} y={y} width={w} height={h} fill={last ? '#EFE4C6' : '#1C1E21'} />
      </Art>
      <Part box={box} style={style}>
        <Words x={x + w / 2} y={y + h / 2 + 12.6} align="centre" w={w * 2} face={face.poster} size={36} leading={h} lines={11} color={last ? '#B3261B' : '#F7ECCF'}>{'0\n1\n2\n3\n4\n5\n6\n7\n8\n9\n0'}</Words>
      </Part>
      <Art>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity={last ? 0.55 : 0.85} />
            <Stop offset="0.3" stopColor="#000" stopOpacity={0} />
            <Stop offset="0.42" stopColor="#fff" stopOpacity={0.12} />
            <Stop offset="0.7" stopColor="#000" stopOpacity={0} />
            <Stop offset="1" stopColor="#000" stopOpacity={last ? 0.5 : 0.8} />
          </LinearGradient>
        </Defs>
        <Rect x={x} y={y} width={w} height={h} fill={`url(#${id})`} />
      </Art>
    </Part>
  );
});
