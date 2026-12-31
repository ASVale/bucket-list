/**
 * What nobody in the group has ticked yet: a sign-up sheet in the village
 * hall. It is run off on the duplicator in purple and held on a clipboard by
 * the door, a row to each thing, with the list it is on, and the line for a
 * name left empty. The pencil is on a string so that nobody walks off with
 * it. Poke it and it swings.
 *
 * How it copes with what a group can hold (see also the README):
 *  - one thing to five: the sheet is as long as its rows need; with one or
 *    two there is wall over it, and the hall clock is on that;
 *  - a group that has ticked nothing at all: the same sheet with the engine's
 *    own heading for it, over two lines;
 *  - a long title takes two lines, shrinks, then is cut; so does a long list,
 *    on its one line;
 *  - a short phone: the rows close up.
 */
import { memo, useMemo } from 'react';
import { useDerivedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { GroupStatOf } from '@/core/wrapped';

import { Nail } from '../../bits';
import { Art, Card, OVER, Over, Part, Room, useStage, Words, type Box, type GroupCardProps, type Stage } from '../../Card';
import { Arrive, easeOut, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../../motion';
import { face, ink, sizeToFit, wobble, wrapToFit } from '../../tokens';
import { Foot, footOf } from './saying';

export const GROUP_NEXT_INK = ink.onLight;
const WALL = '#EFE3C2';
const ARRIVAL = 2900;
/** The duplicator's purple. */
const PURPLE = '#5B3A9E';
const FAINT = '#8E74C4';

export function GroupNext({ stat, place }: GroupCardProps<'group-next'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  return <Porch stage={stage} clock={clock} stat={stat} />;
}

/** The clipboard across the stage, and the sheet on it. */
const BOARD = { x: 20, w: 322 };
const SHEET = { x: 33, w: 296 };
/** Where the line for a name starts, and where the title has to stop. */
const NAME_X = 230;

const Porch = memo(function Porch({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: GroupStatOf<'group-next'> }) {
  const caption = { lead: stat.line, size: 17, lines: 4 };
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - footOf(caption).height;
  const over = stage.top + OVER;
  const { next } = stat.data;
  const tight = stage.clear < 690;
  const head = useMemo(() => wrapToFit(stat.headline, face.form, { width: SHEET.w - 40, size: tight ? 38 : 44, least: 22, lines: 2, single: 30 }), [stat.headline, tight]);

  // From the top of the board down: the clip, the heading, the column heads, the rows, the foot.
  const clip = tight ? 30 : 40;
  const heading = head.lines.length * head.size * 1.04;
  const fixed = clip + 12 + heading + 42 + 28;
  const from = over + 30;
  const room = captionTop - 30 - from;
  const row = Math.min(102, (room - fixed) / next.length);
  const tall = fixed + row * next.length;
  const spare = room - tall;
  const clockR = Math.min(56, (spare * 0.72 - 34) / 2);
  const ticking = clockR > 30;
  const top = from + (ticking ? spare * 0.72 : spare * 0.5);
  const foot = top + tall;
  const rows = top + clip + 12 + heading + 42;
  const dado = Math.min(captionTop - 24, foot - Math.min(110, tall * 0.24));
  const left = -stage.left;
  const right = left + stage.span;
  const swing = usePoke('swing');
  const open = useDerivedValue(() => easeOut(span(clock.value, 800, 1000)));
  const pencil: Box = [326, top + 6, 74, 330];
  const reach = Math.min(196, foot - top - 110);

  return (
    <Card stage={stage} spoken={stat.spoken} ground={WALL} grain={0.2} wall={<Hall stage={stage} dado={dado} left={left} right={right} />}>
      <Over y={over} color="#6B5A36">Put your name down</Over>
      {ticking ? <HallClock x={196} y={from + (top - from - 16) / 2} r={clockR} /> : null}

      <Arrive clock={clock} kind="sway" at={150} box={[8, top - 16, 350, tall + 40]} pivot={[181, top - 6]}>
        <Art>
          <Clipboard top={top} foot={foot} clip={clip} />
          <Path d={`M${SHEET.x + 20} ${rows - 38 + 5}h${SHEET.w - 40}M${SHEET.x + 20} ${rows - 38 + 8}h${SHEET.w - 40}`} stroke={PURPLE} strokeWidth={1.2} />
          <Path d={`M${SHEET.x + 14} ${rows}h${SHEET.w - 28}M${NAME_X - 10} ${rows - 24}V${foot - 26}`} stroke={PURPLE} strokeOpacity={0.7} strokeWidth={1} />
        </Art>
        {head.lines.map((line, n) => (
          <Words key={n} x={SHEET.x + SHEET.w / 2} y={top + clip + 12 + head.size * (0.82 + n * 1.04)} align="centre" w={SHEET.w} face={face.form} size={head.size} color={PURPLE}>
            {line}
          </Words>
        ))}
        <Words x={SHEET.x + 20} y={rows - 9} face={face.mono} size={12.5} color={PURPLE}>What</Words>
        <Words x={NAME_X} y={rows - 9} face={face.mono} size={12.5} color={PURPLE}>Who’s in</Words>
        <Unroll box={[SHEET.x, rows, SHEET.w, row * next.length + 6]} open={open} grow="down">
          {next.map((one, n) => (
            <Line key={`${one.itemId}${n}`} title={one.title} list={one.cast.listTitle} y={rows + n * row} h={row} n={n} />
          ))}
        </Unroll>
        <Art>
          <Clip top={top} />
        </Art>
      </Arrive>

      <Arrive clock={clock} kind="sway" at={700} box={pencil} pivot={[352, top + 10]}>
        <Part box={pencil} pivot={[352, top + 10]} style={swing.style}>
          <Art>
            <Pencil x={352} y={top + 10} reach={reach} />
          </Art>
        </Part>
      </Arrive>
      <Poke box={[286, top + reach - 6, 60, 104]} onPoke={swing.poke} />

      <Arrive clock={clock} kind="rise" at={1900} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Foot bottom={captionBottom} {...caption} color="#F6EFD6" soft="#C9D8BE" />
      </Arrive>
    </Card>
  );
});

const f = (n: number) => n.toFixed(1);

/** One row: the thing, its list, and the line nobody has written on. */
const Line = memo(function Line({ title, list, y, h, n }: { title: string; list: string; y: number; h: number; n: number }) {
  const w = NAME_X - 20 - SHEET.x - 20;
  const small = sizeToFit(list, face.monoLight, w, 12.5, 9.5);
  const under = wrapToFit(list, face.monoLight, { width: w, size: small, least: 9.5, lines: 1 });
  const text = useMemo(() => {
    const set = wrapToFit(title, face.mono, { width: w, size: h < 52 ? 13 : 18, least: 11.5, lines: h < 43 ? 1 : 2, single: 15 });
    // A third line before anything is cut, where the row is tall enough for it.
    return h >= 70 && set.lines.some((line) => line.endsWith('…')) ? wrapToFit(title, face.mono, { width: w, size: 14, least: 11.5, lines: 3 }) : set;
  }, [title, w, h]);
  const leading = text.size * 1.14;
  const all = text.lines.length * leading + 15;
  const first = y + (h - all) / 2 + text.size * 0.84;
  return (
    <>
      <Art box={[SHEET.x, y, SHEET.w, h + 4]}>
        <Path d={`M${SHEET.x + 14} ${f(y + h)}h${SHEET.w - 28}`} stroke={PURPLE} strokeOpacity={0.55} strokeWidth={0.9} />
        <Path d={`M${NAME_X} ${f(y + h * 0.64)}h${SHEET.x + SHEET.w - 20 - NAME_X}`} stroke={FAINT} strokeWidth={1.5} strokeDasharray="0.01 4" strokeLinecap="round" />
        {/* Where the drum has missed a bit. */}
        <Path d={`M${f(SHEET.x + 30 + wobble(n, 41) * 200)} ${f(y + h * 0.2)}h${f(8 + wobble(n, 42) * 20)}`} stroke="#FFFDF4" strokeOpacity={0.6} strokeWidth={2} />
      </Art>
      {text.lines.map((line, at) => (
        <Words key={at} x={SHEET.x + 20} y={first + at * leading} face={face.mono} size={text.size} color={PURPLE}>
          {line}
        </Words>
      ))}
      <Words x={SHEET.x + 20} y={first + (text.lines.length - 1) * leading + 16} face={face.monoLight} size={under.size} color={FAINT}>
        {under.lines[0]}
      </Words>
    </>
  );
});

/** The hall's porch: cream over green gloss, with a black line between, and boards of matchwood under it. */
const Hall = memo(function Hall({ stage, dado, left, right }: { stage: Stage; dado: number; left: number; right: number }) {
  const { seams, lights } = useMemo(() => {
    const made = { seams: '', lights: '' };
    for (let x = 196.5 - Math.ceil((196.5 - left) / 38) * 38; x < right; x += 38) {
      made.seams += `M${f(x)} ${f(dado + 14)}V${f(stage.h)}`;
      made.lights += `M${f(x + 3)} ${f(dado + 14)}V${f(stage.h)}`;
    }
    return made;
  }, [left, right, dado, stage.h]);
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="nextWall" x1="0" y1="0" x2="0.5" y2="1">
          <Stop offset="0" stopColor="#FAF1D6" />
          <Stop offset="0.6" stopColor="#EDDFB9" />
          <Stop offset="1" stopColor="#D8C694" />
        </LinearGradient>
        <LinearGradient id="nextGloss" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3F7A58" />
          <Stop offset="0.3" stopColor="#2C5F45" />
          <Stop offset="1" stopColor="#17392B" />
        </LinearGradient>
        <LinearGradient id="nextShine" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#fff" stopOpacity={0} />
          <Stop offset="0.5" stopColor="#fff" stopOpacity={0.2} />
          <Stop offset="1" stopColor="#fff" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={left} width={stage.span} height={dado + 4} fill="url(#nextWall)" />
      {/* The door is open, and the window in it is on the wall. */}
      <G fill="#FFFBEA" opacity={0.62}>
        <Path d="M214 40l58 -26v104l-58 26zM280 10l58 -26v104l-58 26zM214 154l58 -26v104l-58 26zM280 124l58 -26v104l-58 26z" />
      </G>
      <Path d={`M${left} 300q90 -8 170 3t190 -4M${left + 40} 214q50 5 96 -1M250 330q60 6 130 -2`} stroke="#B8A468" strokeOpacity={0.3} strokeWidth={1.2} fill="none" />
      <Rect x={left} y={dado} width={stage.span} height={stage.h - dado} fill="url(#nextGloss)" />
      <Path d={seams} stroke="#0F2A1F" strokeOpacity={0.6} strokeWidth={2} />
      <Path d={lights} stroke="#8FC0A0" strokeOpacity={0.3} strokeWidth={1.2} />
      <Rect x={250} y={dado + 14} width={120} height={stage.h - dado} fill="url(#nextShine)" />
      <Rect x={left} y={dado - 5} width={stage.span} height={5} fill="#23211C" />
      <Rect x={left} y={dado} width={stage.span} height={14} fill="#4C8A66" />
      <Rect x={left} y={dado} width={stage.span} height={2.5} fill="#A9D4B6" opacity={0.7} />
      <Rect x={left} y={dado + 12} width={stage.span} height={3} fill="#0F2A1F" opacity={0.6} />
    </Room>
  );
});

/** The board, and the sheet with one more behind it. */
function Clipboard({ top, foot, clip }: { top: number; foot: number; clip: number }) {
  const { x, w } = BOARD;
  const h = foot - top;
  const paper = top + clip * 0.55;
  return (
    <>
      <Defs>
        <LinearGradient id="nextBoard" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#B87D48" />
          <Stop offset="0.5" stopColor="#97602F" />
          <Stop offset="1" stopColor="#6E421D" />
        </LinearGradient>
        <LinearGradient id="nextSheet" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor="#FFFEF8" />
          <Stop offset="1" stopColor="#F3ECDA" />
        </LinearGradient>
      </Defs>
      <Rect x={x + 7} y={top + 11} width={w} height={h} rx={11} fill="#2A2010" opacity={0.2} />
      <Rect x={x + 3} y={top + 5} width={w} height={h} rx={11} fill="#2A2010" opacity={0.3} />
      <Rect x={x} y={top} width={w} height={h} rx={10} fill="url(#nextBoard)" />
      <Path d={Array.from({ length: 60 }, (_, n) => `M${f(x + 6 + wobble(n, 21) * (w - 16))} ${f(top + 6 + wobble(n, 22) * (h - 12))}l${f(1 + wobble(n, 23) * 4)} ${f((wobble(n, 24) - 0.5) * 3)}`).join('')} stroke="#4E2C10" strokeOpacity={0.45} strokeWidth={1} strokeLinecap="round" />
      <Rect x={x + 1} y={top + 1} width={w - 2} height={h - 2} rx={9} fill="none" stroke="#E5B583" strokeOpacity={0.7} strokeWidth={1.3} />
      <Path d={`M${SHEET.x - 4} ${paper + 4}l${SHEET.w + 3} -3l5 ${foot - paper - 12}l-${SHEET.w + 2} 4z`} fill="#D9CDB2" />
      <Path d={`M${SHEET.x} ${paper}h${SHEET.w}v${foot - paper - 34}q-8 14 -26 21h${-(SHEET.w - 26)}z`} fill="#2A1A08" opacity={0.28} transform="translate(2 4)" />
      <Path d={`M${SHEET.x} ${paper}h${SHEET.w}v${foot - paper - 34}q-8 14 -26 21h${-(SHEET.w - 26)}z`} fill="url(#nextSheet)" />
      {/* The corner everybody has picked it up by. */}
      <Path d={`M${SHEET.x + SHEET.w} ${foot - 34}q-15 -1 -21 3q1 9 -5 18q18 -7 26 -21z`} fill="#DCCFB2" />
      <Path d={`M${SHEET.x + SHEET.w} ${foot - 34}q-15 -1 -21 3q1 9 -5 18`} stroke="#fff" strokeWidth={1.2} fill="none" />
    </>
  );
}

/** The sprung clip, hung over a nail. */
function Clip({ top }: { top: number }) {
  const x = BOARD.x + BOARD.w / 2;
  return (
    <>
      <Defs>
        <LinearGradient id="nextSteel" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F4F7F8" />
          <Stop offset="0.4" stopColor="#AEB9BF" />
          <Stop offset="0.6" stopColor="#DCE4E7" />
          <Stop offset="1" stopColor="#6F7C84" />
        </LinearGradient>
      </Defs>
      <Path d={`M${x - 62} ${top + 9}h124q5 0 5 5v12q0 4 -5 4h-124q-5 0 -5 -4v-12q0 -5 5 -5z`} fill="#2A1A08" opacity={0.35} transform="translate(2 4)" />
      <Path d={`M${x - 34} ${top + 10}q2 -22 22 -23h24q20 1 22 23z`} fill="url(#nextSteel)" stroke="#5E6A72" strokeWidth={0.9} />
      <Circle cx={x} cy={top - 3} r={6} fill="#EDDFB9" />
      <Circle cx={x} cy={top - 3} r={6} fill="none" stroke="#5E6A72" strokeWidth={1.4} />
      <Path d={`M${x - 62} ${top + 7}h124q5 0 5 5v12q0 4 -5 4h-124q-5 0 -5 -4v-12q0 -5 5 -5z`} fill="url(#nextSteel)" stroke="#5E6A72" strokeWidth={0.9} />
      <Path d={`M${x - 60} ${top + 10}h120`} stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
      <Circle cx={x - 48} cy={top + 18} r={3.4} fill="#7E8A92" />
      <Circle cx={x + 48} cy={top + 18} r={3.4} fill="#7E8A92" />
      <Path d={`M${x - 50} ${top + 18}h4M${x + 46} ${top + 18}h4`} stroke="#333D44" strokeWidth={1.1} />
      <Nail cx={x} cy={top - 5} r={4} />
    </>
  );
}

/** A pencil stub on a length of string, tied to a drawing pin in the wall. */
function Pencil({ x, y, reach }: { x: number; y: number; reach: number }) {
  const tied = y + reach;
  const body = 74;
  return (
    <>
      <Path d={`M${x} ${y}Q${x + 5} ${y + reach * 0.5} ${x} ${tied}`} stroke="#2A2010" strokeOpacity={0.22} strokeWidth={2.4} fill="none" transform="translate(5 5)" />
      <Rect x={x - 1} y={tied - 6} width={12} height={body + 12} rx={2} fill="#2A2010" opacity={0.24} />
      <Path d={`M${x} ${y}Q${x + 5} ${y + reach * 0.5} ${x} ${tied}`} stroke="#8A7442" strokeWidth={2.4} fill="none" />
      <Path d={`M${x} ${y}Q${x + 5} ${y + reach * 0.5} ${x} ${tied}`} stroke="#FFF6DC" strokeWidth={1.3} strokeDasharray="3 2" fill="none" />
      <Path d={`M${x - 6.5} ${tied - 9}h13v${body}h-13z`} fill="#D9402F" />
      <Path d={`M${x - 6.5} ${tied - 9}h4v${body}h-4z`} fill="#F47C66" />
      <Path d={`M${x + 2.5} ${tied - 9}h4v${body}h-4z`} fill="#9C2418" />
      <Path d={`M${x - 6.5} ${tied + body - 9}l2.2 -3l2.2 3l2.1 -3l2.2 3l2.1 -3l2.2 3l-5.5 18h-2z`} fill="#F0CF9A" />
      <Path d={`M${x - 2.4} ${tied + body + 3}h4.8l-2.4 8z`} fill="#2B2B30" />
      <Path d={`M${x - 6.5} ${tied - 9}q6.5 -4 13 0`} fill="#F0CF9A" />
      <Path d={`M${x - 7.5} ${tied - 2}h15M${x - 7.5} ${tied + 1}h15M${x - 7.5} ${tied + 4}h15`} stroke="#FFF6DC" strokeWidth={2} strokeLinecap="round" />
      <Path d={`M${x - 7.5} ${tied - 0.5}h15M${x - 7.5} ${tied + 2.5}h15`} stroke="#8A7442" strokeWidth={0.7} />
      <Path d={`M${x + 6} ${tied + 3}q9 4 8 14M${x + 6} ${tied}q12 0 14 8`} stroke="#FFF6DC" strokeWidth={1.5} strokeLinecap="round" fill="none" />
      <Circle cx={x + 1.5} cy={y + 2.5} r={6} fill="#2A2010" opacity={0.3} />
      <Circle cx={x} cy={y} r={6} fill="#E3BF62" />
      <Circle cx={x - 1.5} cy={y - 1.8} r={2} fill="#FFF6D0" />
    </>
  );
}

/** The clock over the door, which nobody has put forward. */
const HallClock = memo(function HallClock({ x, y, r }: { x: number; y: number; r: number }) {
  const marks = Array.from({ length: 12 }, (_, n) => { const a = (n * Math.PI) / 6; const q = n % 3 ? 0.68 : 0.6; return `M${f(x + Math.sin(a) * r * q)} ${f(y - Math.cos(a) * r * q)}L${f(x + Math.sin(a) * r * 0.78)} ${f(y - Math.cos(a) * r * 0.78)}`; }).join('');
  return (
    <Art box={[x - r - 8, y - r - 8, r * 2 + 24, r * 2 + 30]}>
      <Circle cx={x + 5} cy={y + 8} r={r} fill="#2A2010" opacity={0.24} />
      <Circle cx={x} cy={y} r={r} fill="#4A2A14" />
      <Circle cx={x} cy={y} r={r * 0.95} fill="none" stroke="#A9713F" strokeWidth={r * 0.05} />
      <Circle cx={x} cy={y} r={r * 0.85} fill="#E3BF62" />
      <Circle cx={x} cy={y} r={r * 0.82} fill="#FFFCF0" />
      <Path d={marks} stroke="#23211C" strokeWidth={r * 0.05} />
      <Path d={`M${x} ${y}L${f(x - r * 0.4)} ${f(y - r * 0.22)}`} stroke="#23211C" strokeWidth={r * 0.09} strokeLinecap="round" />
      <Path d={`M${x} ${y}L${f(x + r * 0.34)} ${f(y - r * 0.58)}`} stroke="#23211C" strokeWidth={r * 0.06} strokeLinecap="round" />
      <Circle cx={x} cy={y} r={r * 0.07} fill="#D9402F" />
      <Ellipse cx={x - r * 0.3} cy={y - r * 0.46} rx={r * 0.34} ry={r * 0.16} fill="#fff" opacity={0.7} transform={`rotate(-34 ${f(x - r * 0.3)} ${f(y - r * 0.46)})`} />
    </Art>
  );
});
