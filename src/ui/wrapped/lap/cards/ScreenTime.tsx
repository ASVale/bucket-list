/**
 * Screen time: a picture house at night, with the year's hours of film spelled
 * out on its sign in letters that slide on to the rails, a can of film by the
 * doors for every one watched, and the longest of them at the foot of the bill.
 *
 * The rows go up one at a time while the bulbs chase round the sign; then they
 * all stay lit. Poked, they chase again.
 *
 * How it copes with what a year can hold (see also the README):
 *  - four hours or four thousand: the letters are as large as the rail allows;
 *  - a long film title: two rows, smaller letters, then cut;
 *  - three films or a hundred: cans in one pile, then two; past two dozen one
 *    can stands for several and a chalked note says so;
 *  - a short phone: less of the street, and a closer sign.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { duration, inWords } from '@/core/wrapped/words';
import { haptic } from '@/forms/shared/haptics';

import { Pool, Tube } from '../bits';
import { Art, Caption, captionOf, Card, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, type Clock } from '../motion';
import { face, ink, sizeToFit, widthOf, wobble, wrapToFit } from '../tokens';

export const SCREEN_TIME_INK = ink.onDark;
const NIGHT = '#1C1130';
const ARRIVAL = 3300;
const [X, W] = [17, 359];

export function ScreenTime({ stat, place }: CardProps<'screen-time'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <PictureHouse stage={stage} clock={clock} stat={stat} />;
}

const PictureHouse = memo(function PictureHouse({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'screen-time'> }) {
  const { count, longest } = stat.data;
  const caption = { ...sentences(stat.line), size: 17, softSize: 15 };
  const captionBottom = stage.bottom - 14;
  const kerb = captionBottom - captionOf(caption).height - 22;
  const tight = stage.clear < 690;
  // "11 h 9 min of film": the time on the first rail, the rest on the second.
  const [, time = stat.headline, rest = ''] = /^(.*?)\s+(of film)$/.exec(stat.headline) ?? [];
  const film = wrapToFit(longest.title.toUpperCase(), face.tall, { width: 296, size: tight ? 25 : 28, least: 14.5, lines: 2, single: 18, spacing: 0.04 });
  const rows = useMemo(() => {
    const big = sizeToFit(time.toUpperCase(), face.tall, 300, tight ? 60 : 72, 26, 0.03);
    return [
      { text: time.toUpperCase(), size: big, high: big * 1.3, color: '#181014', loose: true },
      ...(rest ? [{ text: rest.toUpperCase(), size: tight ? 30 : 36, high: tight ? 42 : 51, color: '#B51F2B', loose: true }] : []),
      ...film.lines.map((text) => ({ text, size: film.size, high: film.size * 1.4, color: '#181014', loose: false })),
    ];
  }, [time, rest, film.lines, film.size, tight]);
  const split = rows.length - film.lines.length;
  const inner = rows.reduce((sum, { high }) => sum + high, 0) + 27;
  const board = inner + 46;
  const above = tight ? 48 : 104;
  const free = kerb - stage.top - above - board;
  // The doors take what is left; a tall phone gives some of it to the sky.
  const doors = Math.min(214, free);
  const y = kerb - doors - board;
  let at = y + 23;
  const placed = rows.map((row, n) => {
    if (n === split) at += 27;
    const top = at;
    at += row.high;
    return { ...row, y: top };
  });
  const bill = placed[split]?.y ?? at;
  const lights = useChase(clock);

  return (
    <Card stage={stage} spoken={stat.spoken} ground={NIGHT} grain={0.12} wall={<Street stage={stage} sign={y} under={y + board} kerb={kerb} />}>
      <Crest y={y} room={y - stage.top} />
      <Entrance top={y + board} kerb={kerb} />
      <Cans clock={clock} count={count} kerb={kerb} room={doors} />
      <Sign y={y} h={board} rails={placed.map((row) => row.y + row.high - 3)} bill={bill} />
      <Bulbs y={y} h={board} lights={lights} />

      <Part box={[X + 22, y + 22, W - 44, board - 44]} clip>
        {placed.map((row, n) => (
          <Slide key={n} clock={clock} at={350 + n * 330} box={[X + 22, row.y, W - 44, row.high]}>
            {row.loose ? <Letters {...row} /> : <Words x={196.5} y={row.y + row.high - 6} align="centre" face={face.tall} size={row.size} spacing={row.size * 0.04} color={row.color}>{row.text}</Words>}
          </Slide>
        ))}
        <Slide clock={clock} at={350 + split * 330 - 120} box={[X + 22, bill - 25, W - 44, 25]}>
          <Words x={X + 32} y={bill - 6} w={160} face={face.poster} size={13.5} spacing={2.2} color="#B51F2B">THE LONGEST</Words>
          <Words x={X + W - 32} y={bill - 6} w={160} align="right" face={face.poster} size={14.5} spacing={0.8} color="#181014">{duration(longest.minutes).toUpperCase()}</Words>
        </Slide>
      </Part>
      <Poke box={[X + 24, y + 10, W - 48, board - 20]} onPoke={lights.poke} />

      <Arrive clock={clock} kind="rise" at={2300} box={[0, kerb + 12, 393, stage.h - kerb - 12]}>
        <Caption bottom={captionBottom} {...caption} color="#FFEFCF" soft="#D9BFC9" />
      </Arrive>
    </Card>
  );
});

/** The bulbs run round the sign while it is being set, and again when it is poked. */
function useChase(clock: Clock) {
  const reduced = useReducedMotion();
  const again = useSharedValue(1);
  const poke = () => {
    haptic.tap();
    if (reduced) return;
    again.set(0);
    again.set(withTiming(1, { duration: 1900, easing: Easing.linear }));
  };
  return { clock, again, poke };
}

/** Something that slides along its rail from the right. */
function Slide({ clock, at, box, children }: { clock: Clock; at: number; box: Box; children: ReactNode }) {
  const { u } = useOrigin();
  const far = W * u;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - easeOut(span(clock.value, at, 620))) * far }] }));
  return (
    <Part box={box} style={style}>
      {children}
    </Part>
  );
}

/** Loose letters, hung one by one by somebody on a ladder: none quite straight. */
function Letters({ text, size, y, high, color }: { text: string; size: number; y: number; high: number; color: string }) {
  const chars = [...text];
  const gap = size * 0.03;
  const widths = chars.map((ch) => widthOf(ch, face.tall, size) + gap);
  let x = 196.5 - (widths.reduce((sum, w) => sum + w, 0) - gap) / 2;
  return (
    <>
      {chars.map((ch, at) => {
        const left = x;
        x += widths[at];
        if (ch === ' ') return null;
        const seed = at + text.length * 7;
        return (
          <Words key={at} x={left} y={y + high - 6 - wobble(seed, 5) * 1.6} w={widths[at] + 6} face={face.tall} size={size} color={color} turn={(wobble(seed, 6) - 0.5) * 2.6}>{ch}</Words>
        );
      })}
    </>
  );
}

const Street = memo(function Street({ stage, sign, under, kerb }: { stage: Stage; sign: number; under: number; kerb: number }) {
  const [x, w] = [-stage.left, stage.span];
  const mid = 196.5;
  const all = Array.from({ length: Math.round(w / 9) }, (_, at): [number, number] => [x + wobble(at, 31) * w, wobble(at, 32) * (sign + 40)]);
  const stars = [0, 1, 2].map((size) => dots(all.filter((_, at) => at % 3 === size)));
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="cineSky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#150C2A" />
          <Stop offset="0.45" stopColor="#33184A" />
          <Stop offset="1" stopColor="#6B2C54" />
        </LinearGradient>
        <LinearGradient id="cineFront" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2A1636" />
          <Stop offset="1" stopColor="#4A2140" />
        </LinearGradient>
        <LinearGradient id="cineWet" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3B1D3A" />
          <Stop offset="0.4" stopColor="#23122A" />
          <Stop offset="1" stopColor="#150B1D" />
        </LinearGradient>
        <RadialGradient id="cineGlow" gradientUnits="userSpaceOnUse" cx={mid} cy={(sign + under) / 2} r={330}>
          <Stop offset="0" stopColor="#FFB65C" stopOpacity={0.5} />
          <Stop offset="0.55" stopColor="#FF8A4C" stopOpacity={0.16} />
          <Stop offset="1" stopColor="#FF8A4C" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="cineShine" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFC976" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#FFC976" stopOpacity={0} />
        </LinearGradient>
        <Pattern id="cineTiles" width={30} height={15} patternUnits="userSpaceOnUse">
          <Path d="M0 .5h30M0 8h30M7.500 0v8M22.500 8v7" stroke="#1A0B20" strokeOpacity={0.55} strokeWidth={1} />
          <Path d="M0 1.600h30M0 9.100h30" stroke="#fff" strokeOpacity={0.06} strokeWidth={0.8} />
        </Pattern>
      </Defs>
      <Rect x={x} width={w} height={stage.h} fill="url(#cineSky)" />
      {[0, 1, 2].map((size) => (
        <Path key={size} d={stars[size]} stroke="#FFF3DD" strokeOpacity={0.35 + size * 0.24} strokeWidth={1.1 + size * 0.7} strokeLinecap="round" />
      ))}
      {/* Roofs either side, a window or two still lit. */}
      {Array.from({ length: Math.ceil(stage.left / 92) + 1 }, (_, n) => n).flatMap((n) =>
        [-1, 1].map((side) => {
          const cx = mid + side * (222 + n * 92);
          const roof = sign + 20 + wobble(n + (side > 0 ? 20 : 0), 8) * 90;
          return (
            <G key={`${side}${n}`}>
              <Path d={`M${cx - 47} ${kerb}V${roof}l47-30 47 30V${kerb}z`} fill="#1D1030" />
              <Path d={`M${cx + 14} ${roof - 14}v-26h12v34z`} fill="#1D1030" />
              <Rect x={cx - 26} y={roof + 28} width={17} height={25} fill="#F6B458" opacity={wobble(n, 9 + side) > 0.45 ? 0.75 : 0.1} />
              <Rect x={cx + 10} y={roof + 28} width={17} height={25} fill="#F6B458" opacity={wobble(n, 12 + side) > 0.6 ? 0.6 : 0.1} />
            </G>
          );
        }),
      )}
      {/* The front of the house, below the sign. */}
      <Rect x={2} y={sign + 40} width={389} height={kerb - sign - 40} fill="url(#cineFront)" />
      <Rect x={2} y={under} width={389} height={kerb - under} fill="url(#cineTiles)" />
      <Rect x={x} width={w} height={stage.h} fill="url(#cineGlow)" />
      <Rect x={x} y={kerb} width={w} height={stage.h - kerb} fill="url(#cineWet)" />
      {/* The sign and the doors in the wet pavement. */}
      {[
        [54, 30, 0.3],
        [98, 14, 0.18],
        [150, 92, 0.62],
        [262, 16, 0.2],
        [306, 34, 0.28],
      ].map(([rx, rw, o]) => (
        <Rect key={rx} x={rx} y={kerb + 6} width={rw} height={Math.min(84, stage.h - kerb - 6)} fill="url(#cineShine)" opacity={o * 0.62} />
      ))}
      <Rect x={x} y={kerb} width={w} height={6} fill="#8C6A7A" />
      <Rect x={x} y={kerb} width={w} height={1.6} fill="#FFD9A8" opacity={0.75} />
      <Rect x={x} y={kerb + 6} width={w} height={2.4} fill="#0C0612" opacity={0.6} />
    </Room>
  );
});

/** The stepped front above the sign, its ribs lit from below, and the name of the house in a tube of neon. */
function Crest({ y, room }: { y: number; room: number }) {
  const high = Math.min(150, room - 4);
  const top = y - high;
  const step = high * 0.2;
  const name = high > 88;
  const front = `M40 ${y + 8}V${y - high * 0.36}h42V${y - high * 0.62}h34V${top + step * 0.7}h30V${top + 4}h101v${step * 0.7 - 4}h30V${y - high * 0.62}h34v${high * 0.26}h42V${y + 8}z`;
  return (
    <>
      <Art box={[0, Math.max(0, top - 10), 393, high + 30]}>
        <Defs>
          <LinearGradient id="cineCrest" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#3A1B48" />
            <Stop offset="0.6" stopColor="#7A3350" />
            <Stop offset="1" stopColor="#E08A56" />
          </LinearGradient>
          <RadialGradient id="cineNeon" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FF5C9A" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#FF5C9A" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Path d={front} fill="url(#cineCrest)" />
        <Path d={front} fill="none" stroke="#FFC98C" strokeOpacity={0.5} strokeWidth={1.2} />
        {[58, 70, 98, 128, 265, 295, 323, 335].map((rx) => {
          const lip = rx < 82 || rx > 311 ? y - high * 0.36 : rx < 116 || rx > 277 ? y - high * 0.62 : top + step * 0.7;
          return (
            <G key={rx}>
              <Path d={`M${rx} ${y}V${lip + 7}`} stroke="#1D0C28" strokeOpacity={0.55} strokeWidth={3} />
              <Path d={`M${rx + 2.2} ${y}V${lip + 7}`} stroke="#FFD9A8" strokeOpacity={0.35} strokeWidth={1} />
            </G>
          );
        })}
        {name ? (
          <>
            <Rect x={98} y={y - 62} width={197} height={44} rx={22} fill="#1D0C28" opacity={0.86} />
            <Rect x={98} y={y - 62} width={197} height={44} rx={22} fill="none" stroke="#54D6D0" strokeOpacity={0.3} strokeWidth={6} />
            <Rect x={98} y={y - 62} width={197} height={44} rx={22} fill="none" stroke="#C9FFFB" strokeWidth={1.8} />
            <Ellipse cx={196.5} cy={y - 40} rx={96} ry={24} fill="url(#cineNeon)" />
          </>
        ) : null}
      </Art>
      {name ? (
        <>
          <Words x={196.5} y={y - 31.5} align="centre" face={face.italic} size={25} color="#FF4F93" opacity={0.75}>Picture House</Words>
          <Words x={196.5} y={y - 32.5} align="centre" face={face.italic} size={25} color="#FFE3EF">Picture House</Words>
        </>
      ) : null}
    </>
  );
}

/** The light box itself: a red and brass case, ivory glass, and the rails the letters stand on. */
const Sign = memo(function Sign({ y, h, rails, bill }: { y: number; h: number; rails: readonly number[]; bill: number }) {
  return (
    <Art box={[0, y - 8, 393, h + 36]}>
      <Defs>
        <LinearGradient id="cineCase" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#D23A3A" />
          <Stop offset="0.5" stopColor="#A31D28" />
          <Stop offset="1" stopColor="#6B0F1C" />
        </LinearGradient>
        <LinearGradient id="cineTrim" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFE9A6" />
          <Stop offset="0.4" stopColor="#D9A441" />
          <Stop offset="0.7" stopColor="#8F6119" />
          <Stop offset="1" stopColor="#F0CB70" />
        </LinearGradient>
        <RadialGradient id="cineGlass" cx="50%" cy="44%" r="72%">
          <Stop offset="0" stopColor="#FFFBEA" />
          <Stop offset="0.6" stopColor="#FFEFC4" />
          <Stop offset="1" stopColor="#F2C982" />
        </RadialGradient>
      </Defs>
      {/* The underside of the canopy, stepping back to the doors. */}
      <Path d={`M${X + 6} ${y + h - 2}h${W - 12}l-22 22h${-(W - 56)}z`} fill="#3B1520" />
      <Path d={`M${X + 10} ${y + h}h${W - 20}l-5 5h${-(W - 30)}z`} fill="#000" opacity={0.35} />
      {Array.from({ length: 9 }, (_, at) => (
        <G key={at}>
          <Ellipse cx={X + 50 + at * 32.400} cy={y + h + 12} rx={11} ry={5} fill="#FFC45E" opacity={0.3} />
          <Ellipse cx={X + 50 + at * 32.400} cy={y + h + 12} rx={5} ry={2.4} fill="#FFF3C9" />
        </G>
      ))}
      <Rect x={X} y={y} width={W} height={h} rx={9} fill="url(#cineTrim)" />
      <Rect x={X + 2.200} y={y + 2.200} width={W - 4.400} height={h - 4.400} rx={7.500} fill="url(#cineCase)" />
      <Rect x={X + 17} y={y + 17} width={W - 34} height={h - 34} rx={4} fill="url(#cineTrim)" />
      <Rect x={X + 19.500} y={y + 19.500} width={W - 39} height={h - 39} rx={2.500} fill="url(#cineGlass)" />
      {/* Joins in the glass, and the rails with their shadows. */}
      {[0.333, 0.666].map((k) => (
        <Rect key={k} x={X + 20 + (W - 40) * k} y={y + 20} width={0.8} height={h - 40} fill="#A9792E" opacity={0.35} />
      ))}
      {rails.map((rail) => (
        <G key={rail}>
          <Rect x={X + 20} y={rail} width={W - 40} height={2.200} fill="#C9A46A" />
          <Rect x={X + 20} y={rail} width={W - 40} height={0.8} fill="#fff" opacity={0.9} />
          <Rect x={X + 20} y={rail + 2.200} width={W - 40} height={2} fill="#7A4B14" opacity={0.18} />
        </G>
      ))}
      <Rect x={X + 20} y={bill - 27} width={W - 40} height={1.400} fill="#B51F2B" opacity={0.75} />
      <Rect x={X + 20} y={bill - 2} width={W - 40} height={1} fill="#C9A46A" />
      <Rect x={X + 19.500} y={y + 19.500} width={W - 39} height={5} fill="#7A4B14" opacity={0.2} />
    </Art>
  );
});

/** Round dots, all in one path: strokes with next to no length and round ends. */
const dots = (all: readonly [number, number][]) => all.map(([cx, cy]) => `M${cx.toFixed(1)} ${cy.toFixed(1)}h.01`).join('');

/** Where the bulbs are: evenly round the case, a whole number of threes. */
function around(y: number, h: number): [number, number][] {
  const [x0, y0, w, t] = [X + 9.600, y + 9.600, W - 19.200, h - 19.200];
  const across = Math.round(w / 13.4);
  const down = Math.round(t / 13.4);
  const out: [number, number][] = [];
  for (let i = 0; i < across; i++) out.push([x0 + (w * i) / across, y0]);
  for (let i = 0; i < down; i++) out.push([x0 + w, y0 + (t * i) / down]);
  for (let i = 0; i < across; i++) out.push([x0 + w - (w * i) / across, y0 + t]);
  for (let i = 0; i < down; i++) out.push([x0, y0 + t - (t * i) / down]);
  return out.map(([px, py]) => [Math.round(px * 10) / 10, Math.round(py * 10) / 10]);
}

const Bulbs = memo(function Bulbs({ y, h, lights }: { y: number; h: number; lights: { clock: Clock; again: SharedValue<number> } }) {
  const all = useMemo(() => around(y, h), [y, h]);
  return (
    <>
      <Art box={[X - 4, y - 4, W + 8, h + 8]}>
        <Path d={dots(all)} stroke="#C59A4A" strokeWidth={8.5} strokeLinecap="round" />
        <Path d={dots(all)} stroke="#5B1310" strokeWidth={7.2} strokeLinecap="round" />
      </Art>
      {[0, 1, 2].map((third) => (
        <Third key={third} box={[X - 4, y - 4, W + 8, h + 8]} third={third} lights={lights} bulbs={all} />
      ))}
    </>
  );
});

function Third({ box, third, lights: { clock, again }, bulbs }: { box: Box; third: number; lights: { clock: Clock; again: SharedValue<number> }; bulbs: readonly [number, number][] }) {
  const mine = dots(bulbs.filter((_, at) => at % 3 === third));
  const style = useAnimatedStyle(() => {
    const running = clock.value < 2700 ? clock.value : again.value < 1 ? again.value * 1900 : -1;
    return { opacity: running < 0 ? 1 : Math.floor(running / 130) % 3 === third ? 0.12 : 1 };
  });
  return (
    <Part box={box} style={style}>
      <Art>
        <Path d={mine} stroke="#FFB040" strokeOpacity={0.26} strokeWidth={14} strokeLinecap="round" />
        <Path d={mine} stroke="#FFC95E" strokeOpacity={0.5} strokeWidth={9.800} strokeLinecap="round" />
        <Path d={mine} stroke="#FFF1BE" strokeWidth={6.600} strokeLinecap="round" />
        <Path d={mine} stroke="#fff" strokeWidth={2.400} strokeLinecap="round" transform="translate(-0.8 -0.9)" />
      </Art>
    </Part>
  );
}

/** Glazed doors with the foyer lit behind them, and a poster in its case. */
const Entrance = memo(function Entrance({ top, kerb }: { top: number; kerb: number }) {
  const head = top + 30;
  const h = kerb - head;
  if (h < 40) return null;
  const post = Math.min(h - 26, 128);
  const [px, pw] = [36, Math.min(84, post * 0.7)];
  const py = head + Math.max(4, (h - post) * 0.42);
  return (
    <Art box={[0, top, 393, kerb - top + 8]}>
      <Defs>
        <Tube />
        <LinearGradient id="cineFoyer" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFE9B0" />
          <Stop offset="0.55" stopColor="#FFC263" />
          <Stop offset="1" stopColor="#D9782F" />
        </LinearGradient>
        <LinearGradient id="cinePoster" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#123B5C" />
          <Stop offset="0.6" stopColor="#2E7E8C" />
          <Stop offset="1" stopColor="#F0A45C" />
        </LinearGradient>
      </Defs>
      {/* The doors. */}
      <Rect x={140} y={head - 5} width={113} height={h + 5} fill="#5B1310" />
      <Rect x={140} y={head - 5} width={113} height={2.4} fill="#F0CB70" />
      {[145, 198.500].map((dx, n) => (
        <G key={dx}>
          <Rect x={dx} y={head} width={49.500} height={h} fill="url(#lapTube)" />
          <Rect x={dx + 3.500} y={head + 4} width={42.500} height={h - 9} fill="url(#cineFoyer)" />
          {/* Inside: a stair going up, and a curtain either side. */}
          <Path d={n ? `M${dx + 3.500} ${kerb - 5}v${-h * 0.2}h11v${-h * 0.07}h11v${-h * 0.07}h11v${-h * 0.07}h9.500V${kerb - 5}z` : `M${dx + 46} ${kerb - 5}v${-h * 0.2}h-11v${-h * 0.07}h-11v${-h * 0.07}h-11v${-h * 0.07}h-9.500V${kerb - 5}z`} fill="#B5452A" opacity={0.6} />
          <Path d={n ? `M${dx + 46} ${head + 4}q-16 ${h * 0.24}-9 ${h * 0.6}h9z` : `M${dx + 3.500} ${head + 4}q16 ${h * 0.24} 9 ${h * 0.6}h-9z`} fill="#9C1C28" opacity={0.85} />
          <Path d={`M${dx + 8} ${head + h * 0.5}l${22} ${-h * 0.42}h9l${-31} ${h * 0.58}z`} fill="#fff" opacity={0.2} />
          <Rect x={dx + 3.500} y={head + h * 0.56} width={42.500} height={3.400} fill="url(#lapTube)" />
          <Rect x={n ? dx + 7 : dx + 39.500} y={head + h * 0.36} width={3.200} height={h * 0.34} rx={1.600} fill="#6E4D10" />
          <Rect x={n ? dx + 6.500 : dx + 39} y={head + h * 0.36} width={2} height={h * 0.34} rx={1} fill="#FFF1BC" />
          <Rect x={dx + 3.500} y={kerb - 14} width={42.500} height={9} fill="#C39536" />
        </G>
      ))}
      <Path d={`M${128} ${kerb}l12-8h113l12 8z`} fill="#FFC263" opacity={0.5} />
      {/* A poster of nothing in particular: a ship, a moon, a long way to go. */}
      {post > 50 ? (
        <G>
          <Rect x={px - 7} y={py - 7} width={pw + 14} height={post + 14} fill="#000" opacity={0.3} transform="translate(3 4)" />
          <Rect x={px - 7} y={py - 7} width={pw + 14} height={post + 14} rx={2} fill="url(#lapTube)" />
          <Rect x={px - 3.500} y={py - 3.500} width={pw + 7} height={post + 7} fill="#2A0D14" />
          <Rect x={px} y={py} width={pw} height={post} fill="url(#cinePoster)" />
          <Circle cx={px + pw * 0.64} cy={py + post * 0.27} r={pw * 0.19} fill="#FFF3D2" />
          <Circle cx={px + pw * 0.58} cy={py + post * 0.24} r={pw * 0.03} fill="#E3CF9C" />
          <Path d={`M${px + pw * 0.2} ${py + post * 0.6}l${pw * 0.06} ${post * 0.07}h${pw * 0.42}l${pw * 0.08} ${-post * 0.07}zM${px + pw * 0.46} ${py + post * 0.58}V${py + post * 0.28}l${pw * 0.24} ${post * 0.28}zM${px + pw * 0.43} ${py + post * 0.57}V${py + post * 0.33}l${-pw * 0.17} ${post * 0.24}z`} fill="#0E1D30" />
          <Path d={`M${px} ${py + post * 0.67}q${pw * 0.12} ${-post * 0.03} ${pw * 0.25} 0t${pw * 0.25} 0 ${pw * 0.25} 0 ${pw * 0.25} 0v${post * 0.33}h${-pw}z`} fill="#0E1D30" />
          <Path d={`M${px + pw * 0.16} ${py + post * 0.79}h${pw * 0.68}M${px + pw * 0.28} ${py + post * 0.87}h${pw * 0.44}`} stroke="#F6C667" strokeWidth={Math.max(2, post * 0.028)} />
          <Path d={`M${px} ${py}h${pw * 0.5}l${-pw * 0.5} ${post * 0.55}z`} fill="#fff" opacity={0.1} />
        </G>
      ) : null}
    </Art>
  );
});

/** A can of film for every one watched, piled by the doors for the projectionist. */
function Cans({ clock, count, kerb, room }: { clock: Clock; count: number; kerb: number; room: number }) {
  const each = Math.ceil(count / 24);
  const drawn = Math.ceil(count / each);
  const piles = drawn > 12 ? 2 : 1;
  const tallest = Math.ceil(drawn / piles);
  const high = Math.min(12, (room - 62) / tallest);
  const wide = piles === 2 ? 47 : 66;
  const box: Box = [264, kerb - tallest * high - 22, 118, tallest * high + 30];
  return (
    <Arrive clock={clock} kind="drop" at={250} box={box}>
      <Art>
        <Defs>
          <LinearGradient id="cineCan" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#E9C9A0" />
            <Stop offset="0.16" stopColor="#FFF3DA" />
            <Stop offset="0.4" stopColor="#A8A2AE" />
            <Stop offset="0.8" stopColor="#6A6478" />
            <Stop offset="1" stopColor="#403A50" />
          </LinearGradient>
        </Defs>
        <Pool cx={322} cy={kerb + 2} rx={52} ry={5} strength={0.7} />
        {Array.from({ length: drawn }, (_, at) => {
          const pile = at % piles;
          const level = Math.floor(at / piles);
          const cx = (piles === 2 ? 298 + pile * 50 : 322) + (wobble(at, 41) - 0.5) * 5;
          const foot = kerb + 1 - level * high;
          const last = level === Math.ceil((drawn - pile) / piles) - 1;
          return (
            <G key={at}>
              <Rect x={cx - wide / 2} y={foot - high} width={wide} height={high} rx={Math.min(2, high / 4)} fill="url(#cineCan)" />
              <Rect x={cx - wide / 2 - 0.8} y={foot - high} width={wide + 1.6} height={high * 0.36} rx={1} fill="url(#cineCan)" />
              <Rect x={cx - wide / 2} y={foot - high * 0.64} width={wide} height={0.9} fill="#231A2E" opacity={0.6} />
              <Rect x={cx - wide / 2} y={foot - 0.9} width={wide} height={0.9} fill="#231A2E" opacity={0.65} />
              {high > 6.5 && at % 3 !== 2 ? <Rect x={cx - 12 + wobble(at, 42) * 10} y={foot - high * 0.54} width={19} height={high * 0.42} fill={at % 2 ? '#F6E9C9' : '#E07B26'} /> : null}
              {last ? (
                <>
                  <Ellipse cx={cx} cy={foot - high} rx={wide / 2 + 0.8} ry={5.4} fill="#D9D2DC" />
                  <Ellipse cx={cx} cy={foot - high} rx={wide / 2 - 3} ry={4} fill="none" stroke="#7E7890" strokeWidth={0.9} />
                  <Ellipse cx={cx - 5} cy={foot - high - 0.8} rx={wide / 4} ry={1.8} fill="#fff" opacity={0.6} />
                </>
              ) : null}
            </G>
          );
        })}
      </Art>
      {each > 1 ? <Words x={381} y={box[1] + 8} w={150} align="right" face={face.hand} size={14} color="#FFE3B8">{`a can for every ${inWords(each)}\u00A0`}</Words> : null}
    </Arrive>
  );
}
