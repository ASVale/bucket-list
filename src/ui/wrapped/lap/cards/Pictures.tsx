/**
 * The pictures kept: a darkroom under its red lamp, the prints pegged up to
 * dry. None of them is the person's own, and none could be mistaken for it:
 * they are drawn, all from the same nine plates, whatever was photographed.
 * Their own stay with the things they belong to.
 *
 * The prints come up out of white paper, one after another, as prints do. A
 * poke sets a line swinging.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a print for every picture, up to nine: one or two hang large, three or
 *    four in pairs, and then in threes;
 *  - more than nine: eight prints, and a ninth sheet that says "and 32 more";
 *  - a short phone with the Back and Next buttons showing hangs six at most, the same way.
 */
import { Fragment, memo, useMemo, type ReactNode } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { num } from '@/core/wrapped';

import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, wobble, wrapToFit } from '../tokens';

export const PICTURES_INK = ink.onDark;
const DARK = '#2A0706';
const BENCH = 92;

export function Pictures({ stat, place }: CardProps<'pictures'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 2900);
  return <Darkroom stage={stage} clock={clock} stat={stat} />;
}

interface Line {
  y: number;
  prints: { plate: number; x: number; more: boolean }[];
}

const Darkroom = memo(function Darkroom({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'pictures'> }) {
  const { pictures } = stat.data;
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;
  const bench = captionTop - 22;

  const plan = useMemo(() => {
    const title = wrapToFit(stat.headline, face.poster, { width: 276, size: 46, least: 30, lines: 2, single: 33 });
    const from = over + 12 + title.lines.length * title.size * 0.98 + 14;
    const to = bench - BENCH * 0.62;
    const most = stage.clear > 620 ? 9 : 6;
    const places = Math.min(most, pictures);
    const across = places < 3 ? (most === 9 ? 1 : places) : places < 5 ? 2 : 3;
    const down = Math.ceil(places / across);
    const each = (to - from) / down;
    // A print, with its white border, a little wider than it is tall enough for.
    const w = Math.min(across === 1 ? 250 : across === 2 ? 160 : 113, (each - 26) * (across === 1 ? 1.1 : 0.86));
    const h = Math.min(each - 26, w * (across === 1 ? 1.16 : 1.24));
    const gap = Math.min(26, (393 - 16 - across * w) / across);
    const slack = Math.max(0, each - 26 - h);
    const lines = Array.from({ length: down }, (_, row): Line => {
      const inRow = Math.min(across, places - row * across);
      return {
        y: from + row * each + 8 + slack * 0.35,
        prints: Array.from({ length: inRow }, (__, col) => {
          const at = row * across + col;
          return { plate: at, x: 196.5 + (col - (inRow - 1) / 2) * (w + gap) + (across === 1 && down === 2 ? (row ? 42 : -42) : 0), more: pictures > most && at === most - 1 };
        }),
      };
    });
    return { title, lines, w, h, shown: pictures > most ? most - 1 : places };
  }, [stat.headline, over, bench, pictures, stage]);
  const { title, lines, w, h, shown } = plan;

  return (
    <Card stage={stage} spoken={stat.spoken} ground={DARK} grain={0.3} wall={<Walls stage={stage} bench={bench} />}>
      <Over y={over} color="#FF9C7E">Hung up to dry</Over>
      {title.lines.map((line, at) => (
        <Words key={at} x={29} y={over + 12 + title.size * (0.8 + at * 0.98)} face={face.poster} size={title.size} color="#FFE3D3">{line}</Words>
      ))}

      {lines.map((line, at) => (
        <Hanging key={at} clock={clock} at={at} line={line} w={w} h={h} left={-stage.left} span={stage.span} more={pictures - shown} />
      ))}

      <Bench y={bench} />
      <Arrive clock={clock} kind="rise" at={2150} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#FFE3D3" soft="#E3988A" />
      </Arrive>
    </Card>
  );
});

/** How far the line sags at `x`, tied off a little beyond both edges of the screen, `wide` apart. */
const sag = (x: number, wide: number) => 13 * (1 - ((x - 196.5) / (wide / 2 + 44)) ** 2);

/** One line across the room and what is pegged to it. */
const Hanging = memo(function Hanging({ clock, at, line, w, h, left, span: wide, more }: { clock: Clock; at: number; line: Line; w: number; h: number; left: number; span: number; more: number }) {
  const swing = usePoke('swing');
  const { y, prints } = line;
  const rope = `M${left - 44} ${y}Q196.5 ${y + 26} ${left + wide + 44} ${y}`;
  const all: Box = [0, y - 12, 393, h + 46];
  return (
    <>
      <Art box={[left, y - 14, wide, 40]}>
        <Path d={rope} stroke="#120202" strokeOpacity={0.6} strokeWidth={2} fill="none" transform="translate(3 5)" />
        <Path d={rope} stroke="#F2A98C" strokeWidth={1.4} fill="none" />
      </Art>
      {prints.map(({ plate, x, more: rest }) => (
        <Print key={plate} clock={clock} at={plate} x={x} y={y + sag(x, wide)} w={w} h={h} more={rest ? more : 0} swing={swing.style} />
      ))}
      <Poke box={all} onPoke={swing.poke} />
      {/* Pegs go over the line and the prints alike, and do not swing. */}
      <Art box={[0, y - 10, 393, 46]}>
        {prints.map(({ plate, x }) => (
          <Fragment key={plate}>
            {[-0.32, 0.32].map((off) => {
              const px = x + off * w;
              return (
                <G key={off} transform={`translate(${px.toFixed(1)} ${(y + sag(px, wide)).toFixed(1)})`}>
                  <Path d="M-3.4 -7h6.8l-.8 19h-5.2z" fill="#140202" opacity={0.45} transform="translate(2 2)" />
                  <Path d="M-3.4 -7h6.8l-.8 19h-5.2z" fill="#D9805E" />
                  <Path d="M-.2 -7v19" stroke="#6A2015" strokeWidth={0.9} />
                  <Path d="M-2.9 -6.4l.6 17.5" stroke="#FFC6A6" strokeWidth={0.9} />
                  <Path d="M-3.6 1h7.2" stroke="#5A1A12" strokeWidth={1.7} />
                </G>
              );
            })}
          </Fragment>
        ))}
      </Art>
    </>
  );
});

/** One print. It is white paper until its picture comes up. */
const Print = memo(function Print({ clock, at, x, y, w, h, more, swing }: { clock: Clock; at: number; x: number; y: number; w: number; h: number; more: number; swing: ReturnType<typeof usePoke>['style'] }) {
  const turn = (wobble(at, 21) - 0.5) * 3.2;
  const start = 300 + at * 130;
  const blank = useAnimatedStyle(() => ({ opacity: 1 - span(clock.value, start, 1250) }));
  const edge = Math.max(5, w * 0.055);
  const [pw, ph] = [w - edge * 2, h - edge * 2 - (w > 180 ? 10 : 3)];
  const [px, py] = [x - pw / 2, y + 4 + edge];
  const box: Box = [x - w / 2 - 6, y - 2, w + 18, h + 22];
  return (
    <Part box={box} pivot="top" style={{ transform: [{ rotate: `${turn}deg` }] }}>
      <Part box={box} pivot="top" style={swing}>
        <Art>
          <Defs>
            <Plates />
            <ClipPath id="picEdge">
              <Rect width={pw} height={ph} />
            </ClipPath>
          </Defs>
          <Rect x={x - w / 2 + 5} y={y + 11} width={w} height={h} fill="#0C0101" opacity={0.36} />
          <Rect x={x - w / 2 + 2} y={y + 7} width={w} height={h} fill="#0C0101" opacity={0.4} />
          <Rect x={x - w / 2} y={y + 4} width={w} height={h} fill="#F9B79C" />
          <Path d={`M${x - w / 2} ${y + 4.5}h${w}`} stroke="#FFE0CF" strokeWidth={1} />
          {more ? null : (
            <G transform={`translate(${px} ${py})`} clipPath="url(#picEdge)">
              <Plate kind={at % PLATES} w={pw} h={ph} />
            </G>
          )}
          {/* The bottom corner lifts as it dries, and a drip leaves it. */}
          <Path d={`M${x + w / 2} ${y + 4 + h - w * 0.14}L${x + w / 2 - w * 0.14} ${y + 4 + h}L${x + w / 2 - w * 0.12} ${y + 4 + h - w * 0.12}Z`} fill="#FFD9C6" />
          <Path d={`M${x + w / 2 - w * 0.14} ${y + 4 + h}L${x + w / 2} ${y + 4 + h - w * 0.14}V${y + 5 + h}Z`} fill="#3A0A08" />
          {at % 3 === 1 ? <Path d={`M${x - w * 0.3} ${y + 4 + h}q-2.6 5 0 7q2.6 -2 0 -7z`} fill="#FFC6A6" opacity={0.9} /> : null}
        </Art>
        {more ? (
          <>
            <Words x={x} y={y + 4 + h * 0.52} align="centre" w={w} face={face.hand} size={w * 0.36} color="#7C1812">{`+${num(more)}`}</Words>
            <Words x={x} y={y + 4 + h * 0.52 + w * 0.2} align="centre" w={w} face={face.hand} size={w * 0.17} color="#7C1812">more</Words>
          </>
        ) : (
          <Part box={[px, py, pw, ph]} style={blank}>
            <Art>
              <Rect x={px} y={py} width={pw} height={ph} fill="#FBBFA5" />
            </Art>
          </Part>
        )}
      </Part>
    </Part>
  );
});

// ---------------------------------------------------------------------------
// The nine plates, in what red light leaves of black and white.
// ---------------------------------------------------------------------------

const PLATES = 9;
const TONE = { ink: '#2B0605', deep: '#521110', mid: '#8E2A20', soft: '#C75A42', pale: '#EE9477', white: '#FFCDB6' } as const;

function Plates() {
  return (
    <>
      <LinearGradient id="picSky" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={TONE.mid} />
        <Stop offset="0.7" stopColor={TONE.pale} />
      </LinearGradient>
      <LinearGradient id="picNight" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={TONE.ink} />
        <Stop offset="1" stopColor={TONE.mid} />
      </LinearGradient>
      <LinearGradient id="picWater" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={TONE.pale} />
        <Stop offset="1" stopColor={TONE.deep} />
      </LinearGradient>
    </>
  );
}

/** A picture filling `w` by `h`, drawn 100 across. */
const Plate = memo(function Plate({ kind, w, h }: { kind: number; w: number; h: number }) {
  const k = w / 100;
  const t = h / k;
  return <G transform={`scale(${k})`}>{DRAWN[kind](t)}</G>;
});

const DRAWN: ((t: number) => ReactNode)[] = [
  // A summit, with its cairn.
  (t) => (
    <>
      <Rect width={100} height={t} fill="url(#picSky)" />
      <Path d={`M0 ${t * 0.55}L20 ${t * 0.4}L34 ${t * 0.48}L58 ${t * 0.26}L76 ${t * 0.43}L88 ${t * 0.37}L100 ${t * 0.46}V${t}H0Z`} fill={TONE.soft} />
      <Path d={`M58 ${t * 0.26}L76 ${t * 0.43}L100 ${t * 0.6}V${t * 0.7}L70 ${t * 0.52}L62 ${t * 0.4}Z`} fill={TONE.mid} />
      <Path d={`M0 ${t * 0.68}Q30 ${t * 0.56} 52 ${t * 0.64}T100 ${t * 0.62}V${t}H0Z`} fill={TONE.mid} />
      <Path d={`M0 ${t * 0.86}Q26 ${t * 0.72} 60 ${t * 0.78}T100 ${t * 0.86}V${t}H0Z`} fill={TONE.deep} />
      {[[0, 11], [3.8, 9.5], [7.2, 7.6], [10.5, 6.4], [13.5, 4.4], [16, 2.6]].map(([up, r], at) => (
        <Ellipse key={up} cx={36 + (wobble(at, 5) - 0.5) * 2.6} cy={t * 0.79 - up} rx={r} ry={2.3} fill={at % 2 ? TONE.white : TONE.pale} stroke={TONE.deep} strokeWidth={0.8} />
      ))}
      <Path d={`M66 ${t * 0.2}q3 -3 5 0q2 -3 5 0M80 ${t * 0.14}q2 -2 3.5 0q1.5 -2 3.5 0`} stroke={TONE.ink} strokeWidth={1} fill="none" />
    </>
  ),
  // A lighthouse at dusk.
  (t) => (
    <>
      <Rect width={100} height={t} fill="url(#picNight)" />
      <Path d={`M62 ${t * 0.24}L0 ${t * 0.08}V${t * 0.34}Z`} fill={TONE.white} opacity={0.32} />
      <Path d={`M66 ${t * 0.24}L100 ${t * 0.16}V${t * 0.31}Z`} fill={TONE.white} opacity={0.2} />
      <Rect y={t * 0.68} width={100} height={t} fill="url(#picWater)" />
      <Path d={`M8 ${t * 0.75}h22M20 ${t * 0.81}h30M4 ${t * 0.87}h18M36 ${t * 0.92}h22`} stroke={TONE.white} strokeOpacity={0.6} strokeWidth={1.2} />
      <Path d={`M100 ${t}V${t * 0.6}Q78 ${t * 0.58} 60 ${t * 0.66}T40 ${t * 0.76}Q56 ${t * 0.78} 60 ${t * 0.86}T76 ${t}Z`} fill={TONE.ink} />
      <Path d={`M56 ${t * 0.66}L59.5 ${t * 0.29}h9L72 ${t * 0.66}Z`} fill={TONE.white} />
      <Path d={`M57.2 ${t * 0.55}h13.7l-.9 ${-t * 0.08}h-11.9zM59 ${t * 0.38}h10.2l-.7 ${-t * 0.05}h-9z`} fill={TONE.mid} />
      <Path d={`M66 ${t * 0.29}h2.5L72 ${t * 0.66}h-5z`} fill={TONE.deep} opacity={0.4} />
      <Rect x={57} y={t * 0.29 - 2} width={14} height={2.6} fill={TONE.ink} />
      <Rect x={60.5} y={t * 0.29 - 9} width={7} height={7} fill={TONE.white} />
      <Path d={`M59 ${t * 0.29 - 9}l5 -6 5 6z`} fill={TONE.ink} />
    </>
  ),
  // A pint, half drunk, by a window.
  (t) => (
    <>
      <Rect width={100} height={t} fill={TONE.deep} />
      <Rect x={8} y={t * 0.08} width={52} height={t * 0.52} fill={TONE.pale} />
      <Path d={`M8 ${t * 0.46}q14 -8 26 -2t26 -3v${t * 0.19}h-52z`} fill={TONE.soft} />
      <Path d={`M34 ${t * 0.08}v${t * 0.52}M8 ${t * 0.33}h52M8 ${t * 0.08}h52v${t * 0.52}h-52z`} stroke={TONE.ink} strokeWidth={3} fill="none" />
      <Rect y={t * 0.76} width={100} height={t} fill={TONE.ink} />
      <Path d={`M0 ${t * 0.76}h100`} stroke={TONE.soft} strokeWidth={1.4} />
      <Path d={`M46 ${t * 0.34}h34l-4 ${t * 0.5}h-26z`} fill={TONE.white} opacity={0.34} />
      <Path d={`M47.6 ${t * 0.5}h30.8l-2.8 ${t * 0.32}h-25.2z`} fill={TONE.mid} />
      <Path d={`M47.4 ${t * 0.46}q8 -4 16 -1t15.3 0l-.6 ${t * 0.07}h-30z`} fill={TONE.white} />
      <Path d={`M52 ${t * 0.4}l2.2 ${t * 0.38}`} stroke={TONE.white} strokeWidth={2} strokeLinecap="round" opacity={0.8} />
      <Path d={`M46 ${t * 0.34}h34l-4 ${t * 0.5}h-26z`} stroke={TONE.white} strokeWidth={1.2} fill="none" />
    </>
  ),
  // A dog on a beach.
  (t) => (
    <>
      <Rect width={100} height={t} fill="url(#picSky)" />
      <Rect y={t * 0.42} width={100} height={t * 0.2} fill={TONE.mid} />
      <Path d={`M0 ${t * 0.6}q16 -4 32 0t34 0 34 0V${t}H0Z`} fill={TONE.white} />
      <Path d={`M0 ${t * 0.66}q20 -4 40 0t60 -1V${t}H0Z`} fill={TONE.pale} />
      <Path d={`M8 ${t * 0.47}h20M44 ${t * 0.5}h26M20 ${t * 0.55}h16`} stroke={TONE.pale} strokeWidth={1.1} />
      <Ellipse cx={52} cy={t * 0.87} rx={28} ry={3} fill={TONE.soft} />
      <Path d={`M34 ${t * 0.86}l2 -${t * 0.14}q-2 -8 4 -10h20q3 -1 5 -7l1 -6 4 3 7 2q3 1 2 4 -2 4 -7 4l-3 7q-1 6 -3 8l1 ${t * 0.13}h-4l-2 -${t * 0.1}h-15l-6 1 -1 ${t * 0.09}z`} fill={TONE.ink} />
      <Path d={`M37 ${t * 0.86 - t * 0.14 - 7}q-10 -2 -11 -13`} stroke={TONE.ink} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Circle cx={84} cy={t * 0.87} r={3.4} fill={TONE.white} stroke={TONE.mid} strokeWidth={0.8} />
    </>
  ),
  // A cake with its candles.
  (t) => (
    <>
      <Rect width={100} height={t} fill={TONE.ink} />
      <Circle cx={50} cy={t * 0.36} r={40} fill={TONE.mid} opacity={0.5} />
      <Circle cx={50} cy={t * 0.34} r={26} fill={TONE.soft} opacity={0.5} />
      <Rect y={t * 0.8} width={100} height={t} fill={TONE.deep} />
      <Ellipse cx={50} cy={t * 0.82} rx={42} ry={5} fill={TONE.pale} />
      <Path d={`M18 ${t * 0.5}h64v${t * 0.3}q-32 8 -64 0z`} fill={TONE.soft} />
      <Path d={`M18 ${t * 0.65}q32 7 64 0v4q-32 7 -64 0z`} fill={TONE.white} />
      <Ellipse cx={50} cy={t * 0.5} rx={32} ry={6} fill={TONE.white} />
      <Path d={`M18 ${t * 0.5}q0 11 6 11t6 -6 6 9 7 4 7 -5 7 8 7 -5 7 3 5 -8 6 -11z`} fill={TONE.white} />
      {[32, 41, 50, 59, 68].map((x, at) => (
        <G key={x} transform={`translate(${x} ${t * 0.5 - (at % 2)})`}>
          <Rect x={-1.4} y={-14} width={2.8} height={14} fill={at % 2 ? TONE.pale : TONE.mid} />
          <Path d="M0 -24q4 5 0 9q-4 -4 0 -9z" fill={TONE.white} />
        </G>
      ))}
    </>
  ),
  // A street of roofs, and washing.
  (t) => (
    <>
      <Rect width={100} height={t} fill="url(#picSky)" />
      <Path d={`M0 ${t}V${t * 0.42}l14 -9 14 9v${-t * 0.07}l16 -10 16 10v${t * 0.1}l13 -8 13 8v${-t * 0.05}l14 -8V${t}Z`} fill={TONE.mid} />
      <Path d={`M6 ${t * 0.4 - 9}v12h6v-15zM52 ${t * 0.32 - 8}v12h6v-10z`} fill={TONE.deep} />
      <Path d={`M0 ${t}V${t * 0.62}l22 -13 22 13V${t}ZM56 ${t}V${t * 0.66}l22 -13 22 13V${t}Z`} fill={TONE.ink} />
      {[[10, 0.7], [26, 0.7], [66, 0.74], [82, 0.74], [10, 0.86], [82, 0.89]].map(([x, y]) => (
        <Path key={`${x}${y}`} d={`M${x} ${t * y}h9v11h-9zM${x + 4.5} ${t * y}v11M${x} ${t * y + 5.5}h9`} fill={TONE.pale} stroke={TONE.ink} strokeWidth={1.1} />
      ))}
      <Path d={`M36 ${t * 0.6}q14 7 30 2`} stroke={TONE.white} strokeWidth={0.8} fill="none" />
      <Path d={`M42 ${t * 0.6 + 2.5}l7 1.5v11l-8 -1zM51 ${t * 0.6 + 4}l8 -.4 .5 8h-8z`} fill={TONE.white} />
    </>
  ),
  // A tent under stars.
  (t) => (
    <>
      <Rect width={100} height={t} fill="url(#picNight)" />
      {Array.from({ length: 26 }, (_, at) => (
        <Circle key={at} cx={3 + wobble(at, 41) * 94} cy={3 + wobble(at, 42) * t * 0.52} r={0.5 + wobble(at, 43) * 0.9} fill={TONE.white} />
      ))}
      <Path d={`M0 ${t * 0.66}l8 -12 6 9 7 -16 8 17 6 -10 9 13 9 -14 7 9 9 -18 8 17 7 -9 8 14 8 -12V${t}H0Z`} fill={TONE.ink} />
      <Path d={`M0 ${t * 0.74}q50 -8 100 0V${t}H0Z`} fill={TONE.deep} />
      <Path d={`M16 ${t * 0.88}L48 ${t * 0.5}L84 ${t * 0.88}Z`} fill={TONE.pale} />
      <Path d={`M48 ${t * 0.5}L84 ${t * 0.88}H62Z`} fill={TONE.soft} />
      <Path d={`M48 ${t * 0.5}L38 ${t * 0.88}H60Z`} fill={TONE.white} />
      <Path d={`M48 ${t * 0.56}L46 ${t * 0.88}H60Z`} fill={TONE.mid} />
      <Path d={`M16 ${t * 0.88}l-7 3M84 ${t * 0.88}l7 3M48 ${t * 0.5}v-4`} stroke={TONE.white} strokeWidth={1.1} />
    </>
  ),
  // A bridge, and the river under it.
  (t) => (
    <>
      <Rect width={100} height={t} fill="url(#picSky)" />
      <Path d={`M0 ${t * 0.5}q16 -16 32 -8t30 -7 38 6V${t}H0Z`} fill={TONE.soft} />
      <Rect y={t * 0.66} width={100} height={t} fill="url(#picWater)" />
      <Path d={`M0 ${t * 0.52}Q50 ${t * 0.33} 100 ${t * 0.52}V${t * 0.72}H88Q86 ${t * 0.54} 72 ${t * 0.54}T57 ${t * 0.72}H43Q42 ${t * 0.54} 28 ${t * 0.54}T12 ${t * 0.72}H0Z`} fill={TONE.deep} />
      <Path d={`M0 ${t * 0.52}Q50 ${t * 0.33} 100 ${t * 0.52}`} stroke={TONE.white} strokeWidth={2.2} fill="none" />
      <Path d={`M10 ${t * 0.72}Q12 ${t * 0.52} 28 ${t * 0.52}T45 ${t * 0.72}M55 ${t * 0.72}Q56 ${t * 0.52} 72 ${t * 0.52}T90 ${t * 0.72}`} stroke={TONE.pale} strokeWidth={1.6} strokeDasharray="3 1" fill="none" />
      <Path d={`M12 ${t * 0.72}Q14 ${t * 0.84} 28 ${t * 0.84}T43 ${t * 0.72}zM57 ${t * 0.72}Q58 ${t * 0.84} 72 ${t * 0.84}T88 ${t * 0.72}z`} fill={TONE.white} opacity={0.35} />
      <Path d={`M8 ${t * 0.8}h20M44 ${t * 0.78}h14M60 ${t * 0.88}h26M22 ${t * 0.93}h24`} stroke={TONE.white} strokeOpacity={0.7} strokeWidth={1.1} />
    </>
  ),
  // A plate of something good.
  (t) => (
    <>
      <Rect width={100} height={t} fill={TONE.mid} />
      <Path d={Array.from({ length: 8 }, (_, at) => `M${at * 14} 0v${t}`).join('')} stroke={TONE.deep} strokeOpacity={0.6} strokeWidth={5} />
      <Circle cx={53} cy={t * 0.52 + 3} r={37} fill={TONE.ink} opacity={0.5} />
      <Circle cx={50} cy={t * 0.52} r={37} fill={TONE.white} />
      <Circle cx={50} cy={t * 0.52} r={27} fill="none" stroke={TONE.pale} strokeWidth={1.4} />
      <Path d={`M34 ${t * 0.52}c-3 -14 12 -20 20 -14s18 4 16 16 -10 15 -20 13 -14 -4 -16 -15z`} fill={TONE.soft} />
      <Path d={`M38 ${t * 0.52}q7 -10 15 -2t14 -3M40 ${t * 0.52 + 7}q8 -8 14 0t12 -2M42 ${t * 0.52 - 8}q8 -5 14 1`} stroke={TONE.white} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d={`M54 ${t * 0.52 - 6}q8 -11 14 -5 -4 8 -14 5zM52 ${t * 0.52 - 5}q-8 -8 -12 -2 4 6 12 2z`} fill={TONE.deep} />
      <Path d={`M6 ${t * 0.3}v${t * 0.46}M3 ${t * 0.3}v9q3 4 6 0v-9M94 ${t * 0.3}q-6 8 -3 ${t * 0.2}h3v${t * 0.26}`} stroke={TONE.white} strokeWidth={2} strokeLinecap="round" fill="none" />
    </>
  ),
];

/** On the bench: a tray with a sheet in it, tongs, a bottle, and the clock. */
const Bench = memo(function Bench({ y }: { y: number }) {
  return (
    <Art box={[0, y - BENCH, 393, BENCH + 6]}>
      <Defs>
        <LinearGradient id="picBath" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#D2452F" />
          <Stop offset="0.45" stopColor="#7C1C15" />
          <Stop offset="1" stopColor="#E8664A" />
        </LinearGradient>
      </Defs>
      {/* The tray, from a little above. */}
      <Path d={`M22 ${y + 1}L10 ${y - 27}H214L202 ${y + 1}Z`} fill="#120202" opacity={0.5} transform="translate(4 3)" />
      <Path d={`M10 ${y - 27}L34 ${y - 41}H190L214 ${y - 27}Z`} fill="#A5382A" />
      <Path d={`M20 ${y - 28}L39 ${y - 38.5}H185L204 ${y - 28}Z`} fill="url(#picBath)" />
      <Path d={`M70 ${y - 30}L82 ${y - 36.5}H138L142 ${y - 30}Z`} fill="#FFC6A6" opacity={0.75} />
      <Path d={`M46 ${y - 33}h20M148 ${y - 35}h26M156 ${y - 31}h18`} stroke="#FFC6A6" strokeOpacity={0.7} strokeWidth={0.9} strokeLinecap="round" />
      <Path d={`M10 ${y - 27}H214L202 ${y}H22Z`} fill="#7A2119" />
      <Path d={`M10 ${y - 27}H214l-1.6 3.6H11.6Z`} fill="#F08C6C" />
      <Path d={`M196 ${y - 27}h18L202 ${y}h-10z`} fill="#3E0D0A" opacity={0.6} />
      {/* Tongs, resting in it. */}
      <Path d={`M128 ${y - 32}L186 ${y - 64}M134 ${y - 31}L186 ${y - 64}`} stroke="#120202" strokeOpacity={0.5} strokeWidth={5} strokeLinecap="round" transform="translate(3 3)" />
      <Path d={`M128 ${y - 32}L186 ${y - 64}M134 ${y - 31}Q168 ${y - 44} 186 ${y - 64}`} stroke="#F2A98C" strokeWidth={3.4} strokeLinecap="round" fill="none" />
      <Path d={`M127 ${y - 31}l8 -4.5`} stroke="#5A1A12" strokeWidth={5} strokeLinecap="round" />
      {/* A brown bottle. */}
      <Path d={`M240 ${y}v-44q0 -7 7 -10v-13h13v13q7 3 7 10v44z`} fill="#3E0D0A" />
      <Path d={`M244 ${y - 3}v-40q0 -4 4 -7`} stroke="#E8664A" strokeWidth={2.6} strokeLinecap="round" fill="none" />
      <Rect x={245} y={y - 73} width={17} height={8} rx={1.5} fill="#8E2A20" />
      <Rect x={240} y={y - 36} width={27} height={22} fill="#F9B79C" />
      <Path d={`M244 ${y - 30}h19M244 ${y - 25}h14M244 ${y - 20}h17`} stroke="#7C1812" strokeWidth={1.6} />
      {/* The timer. */}
      <Path d={`M300 ${y}l5 -9M360 ${y}l-5 -9`} stroke="#5A1A12" strokeWidth={5} strokeLinecap="round" />
      <Circle cx={333} cy={y - 37} r={34} fill="#120202" opacity={0.5} />
      <Circle cx={330} cy={y - 38} r={34} fill="#8E2A20" />
      <Circle cx={330} cy={y - 38} r={28} fill="#2B0605" />
      <Path d={`M303 ${y - 56}a32 32 0 0 1 32 -14`} stroke="#F5A183" strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path
        d={Array.from({ length: 12 }, (_, at) => {
          const a = (at * Math.PI) / 6;
          const from = at % 3 ? 23 : 20;
          return `M${(330 + Math.sin(a) * from).toFixed(1)} ${(y - 38 - Math.cos(a) * from).toFixed(1)}L${(330 + Math.sin(a) * 25.5).toFixed(1)} ${(y - 38 - Math.cos(a) * 25.5).toFixed(1)}`;
        }).join('')}
        stroke="#FFC6A6"
        strokeWidth={1.9}
      />
      <Path d={`M330 ${y - 38}L342 ${y - 54}M330 ${y - 38}L321 ${y - 34}`} stroke="#FFE3D3" strokeWidth={2.2} strokeLinecap="round" />
      <Circle cx={330} cy={y - 38} r={2.6} fill="#FFE3D3" />
    </Art>
  );
});

/** Tiled wall, a caged red lamp in the corner, and the light it gives. */
const Walls = memo(function Walls({ stage, bench }: { stage: Stage; bench: number }) {
  const [left, wide] = [-stage.left, stage.span];
  const lamp = stage.top + 48;
  return (
    <Room stage={stage}>
      <Defs>
        <Pattern id="picBoards" width={44} height={44} patternUnits="userSpaceOnUse">
          <Rect width={44} height={44} fill="#5E1411" />
          <Path d="M0 .5h44M.5 0v44" stroke="#330807" strokeWidth={1.6} />
          <Path d="M0 2h44M2 0v44" stroke="#8E2A20" strokeOpacity={0.7} strokeWidth={0.8} />
        </Pattern>
        <RadialGradient id="picLamp" gradientUnits="userSpaceOnUse" cx={336} cy={lamp} r={620}>
          <Stop offset="0" stopColor="#FF6A44" stopOpacity={0.95} />
          <Stop offset="0.14" stopColor="#F2432B" stopOpacity={0.62} />
          <Stop offset="0.5" stopColor="#A81E16" stopOpacity={0.26} />
          <Stop offset="1" stopColor="#1A0303" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="picGloom" gradientUnits="userSpaceOnUse" cx={336} cy={lamp} r={900}>
          <Stop offset="0.15" stopColor="#140202" stopOpacity={0} />
          <Stop offset="1" stopColor="#140202" stopOpacity={0.86} />
        </RadialGradient>
        <RadialGradient id="picBulb" cx="50%" cy="45%" r="60%">
          <Stop offset="0" stopColor="#FFE6CC" />
          <Stop offset="0.4" stopColor="#FF7A4E" />
          <Stop offset="1" stopColor="#C2210F" />
        </RadialGradient>
      </Defs>
      <Rect x={left} width={wide} height={stage.h} fill="url(#picBoards)" />
      <Rect x={left} width={wide} height={stage.h} fill="url(#picGloom)" />
      <Rect x={left} width={wide} height={stage.h} fill="url(#picLamp)" />
      {/* The lamp. */}
      <Path d={`M336 0V${lamp - 30}`} stroke="#1A0303" strokeWidth={3} />
      <Path d={`M322 ${lamp - 18}q0 -13 14 -13t14 13z`} fill="#1A0303" />
      <Path d={`M317 ${lamp - 18}h38l2 5h-42z`} fill="#4A100C" />
      <Path d={`M320 ${lamp - 13}h32v14q0 17 -16 17t-16 -17z`} fill="url(#picBulb)" />
      <Path d={`M328 ${lamp - 13}v27M344 ${lamp - 13}v27M336 ${lamp - 13}v31M319 ${lamp - 3}h34M321 ${lamp + 8}h30M320 ${lamp - 13}v14q0 17 16 17t16 -17v-14`} stroke="#2A0706" strokeWidth={1.5} fill="none" />
      {/* The bench. */}
      <Rect x={left} y={bench - 12} width={wide} height={stage.h} fill="#2A0706" />
      <Rect x={left} y={bench - 12} width={wide} height={16} fill="#8E2A20" />
      <Rect x={left} y={bench - 12} width={wide} height={1.6} fill="#F08C6C" />
      <Rect x={left} y={bench + 4} width={wide} height={9} fill="#120202" opacity={0.7} />
    </Room>
  );
});
