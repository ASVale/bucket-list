/**
 * The opening: the year's count on a station departure board, with a row for
 * every list that had something done on it.
 *
 * The board hangs from the roof on two rods. Each row rattles through the
 * alphabet and settles from left to right, while the big figure counts up to
 * the year's total. A poke on the figure sets the whole board turning again.
 *
 * How it copes with what a year can hold (see also the README):
 *  - any number of digits in the total: one big flap each, narrower from three;
 *  - one list or thirteen: the rows keep their pitch while they fit, close up
 *    to a least pitch when they do not, the big flaps shrink a little on a
 *    short phone, and past that the last row says "AND 3 MORE" with their sum;
 *  - a long list title: the board gets more, narrower flaps (up to twenty-one
 *    across), and a title still too long is cut at the end of a word;
 *  - a short board (a thin year) hangs lower, so it is not stranded at the top.
 */
import { Fragment, memo, useCallback, useMemo } from 'react';
import { Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Circle, Defs, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { num } from '@/core/wrapped';
import type { StatOf } from '@/core/wrapped';

import { Shade } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage, type Told } from '../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../motion';
import { emsOf, face, ink, wobble } from '../tokens';

export const OPENING_INK = ink.onDark;
const WALL = '#121517';
const ARRIVAL = 3100;

/** The board's own measures, in stage points: the prototype's. */
const ROW = 33.4;
const LEAST_ROW = 26.5;
/** The most flaps a name is given: past this a flap is too narrow for its letter. */
const MOST_CELLS = 21;
const CELL = 21.1;
const CELL_H = 27;
const LEFT = 30;
const RIGHT = 361;
const HEAD = 116;
/** How many scrambled faces a flap shows in turn before it settles. */
const FACES = 5;
const FLICK = 62;

interface Row {
  name: string;
  count: number;
}

/** Every list with something done on it, most first; or as many as the engine can say, and the rest as one row. */
function rowsOf(stat: StatOf<'opening'>, wrapped: Told): Row[] {
  const all = wrapped.candidates.find(({ stat: other }) => other.kind === 'top-list')?.stat;
  const lists: Row[] =
    all?.kind === 'top-list'
      ? all.data.lists.map(({ cast, added }) => ({ name: cast.listTitle, count: added }))
      : wrapped.summary.topLists.map(({ cast, count }) => ({ name: cast.listTitle, count }));
  const said = lists.reduce((sum, row) => sum + row.count, 0);
  const more = stat.data.lists - lists.length;
  return more > 0 && stat.data.total > said ? [...lists, { name: `and ${more} more`, count: stat.data.total - said }] : lists;
}

/** No more rows than there is room for: the last one becomes "and n more". */
function capped(rows: Row[], room: number): Row[] {
  if (rows.length <= room) return rows;
  const kept = rows.slice(0, Math.max(1, room - 1));
  const rest = rows.slice(kept.length);
  // A row that is already "and n more" stands for several lists.
  const lists = rest.reduce((sum, row) => sum + (Number(/^and (\d+) more$/.exec(row.name)?.[1]) || 1), 0);
  return [...kept, { name: `and ${lists} more`, count: rest.reduce((sum, row) => sum + row.count, 0) }];
}

const SMALL = new Set(['A', 'AN', 'AND', 'AT', 'FOR', 'IN', 'OF', 'ON', 'THE', 'TO', 'WITH', '&']);

/** A title as the board can show it: capitals, and no longer than its flaps. Cut at the end of a word, and never left hanging on "of the". */
function lettered(name: string, cells: number): string {
  const text = name.toUpperCase().replace(/\s+/g, ' ').trim();
  if ([...text].length <= cells) return text;
  const words = text.split(' ');
  const kept: string[] = [];
  for (const word of words) {
    if ([...kept, word].join(' ').length > cells) break;
    kept.push(word);
  }
  while (kept.length > 1 && SMALL.has(kept[kept.length - 1])) kept.pop();
  return kept.length > 0 ? kept.join(' ') : [...text].slice(0, cells).join('');
}

/** Letters of one width in the board's face, so a row of them sits a flap apart with nothing measured. */
const SAME = [...'BDGHNOPQRSU0689'].filter((ch) => Math.abs(emsOf(ch, face.over) - emsOf('H', face.over)) < 0.03);
const EVEN = SAME.length >= 6 ? SAME : ['H', 'N', 'U'];
const scramble = (length: number, seed: number) => Array.from({ length }, (_, at) => EVEN[Math.floor(wobble(seed * 37 + at, 11) * EVEN.length) % EVEN.length]).join('');

interface Plan {
  rows: { name: string; count: string }[];
  /** Flaps across for a name, and for a count. */
  cells: number;
  digits: number;
  pitch: number;
  /** A row's pitch, and how much smaller than the prototype's that makes a flap. */
  row: number;
  s: number;
  /** How much the big flaps have shrunk. */
  k: number;
  top: number;
  rowsTop: number;
  bottom: number;
  countsLeft: number;
}

function planOf(stage: Stage, rows: Row[], captionTop: number): Plan {
  const least = stage.top + OVER + 14;
  const most = captionTop - 26;
  const fixed = 16 + 33 + 30.6;
  // The big flaps give way first, then the rows close up, then rows are folded into one.
  const k = Math.max(0.7, Math.min(1, (most - least - fixed - rows.length * LEAST_ROW) / HEAD));
  const room = most - least - fixed - HEAD * k;
  const shown = capped(rows, Math.max(2, Math.floor(room / LEAST_ROW)));
  const row = Math.max(LEAST_ROW, Math.min(ROW, room / shown.length));
  const s = row / ROW;
  const height = fixed + HEAD * k + (shown.length - 1) * row + CELL_H * s;
  // A short board hangs lower: a third of the way down what is spare, and half way with only a row or two.
  const top = least + Math.max(0, most - least - height) * (rows.length <= 2 ? 0.5 : 0.34);
  const digits = Math.max(2, ...shown.map(({ count }) => String(count).length));
  const countsLeft = RIGHT + 2.1 - digits * CELL;
  const across = countsLeft - 16.5 - LEFT;
  const longest = Math.max(...shown.map(({ name }) => [...name].length));
  const cells = Math.max(13, Math.min(MOST_CELLS, longest));
  return {
    rows: shown.map(({ name, count }) => ({ name: lettered(name, cells), count: String(count).padStart(digits, ' ') })),
    cells,
    digits,
    pitch: across / cells,
    row,
    s,
    k,
    top,
    rowsTop: top + 16 + HEAD * k + 33,
    bottom: top + height,
    countsLeft,
  };
}

export function Opening({ stat, place, wrapped }: CardProps<'opening'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  const rows = useMemo(() => rowsOf(stat, wrapped), [stat, wrapped]);
  return <Board stage={stage} clock={clock} stat={stat} rows={rows} label={wrapped.period.label} />;
}

const Board = memo(function Board({ stage, clock, stat, rows, label }: { stage: Stage; clock: Clock; stat: StatOf<'opening'>; rows: Row[]; label: string }) {
  const { total, lists } = stat.data;
  // The board says the headline when the headline is the count; otherwise the words go under it.
  const counted = stat.headline.startsWith(num(total));
  const words = counted ? sentences(stat.line) : { lead: stat.headline, rest: stat.line };
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(words).height;
  const plan = useMemo(() => planOf(stage, rows, captionTop), [stage, rows, captionTop]);
  const { k, s, top } = plan;

  // A poke winds the board back and lets it run again.
  const again = useSharedValue(ARRIVAL);
  const now = useDerivedValue(() => Math.min(clock.value, again.value));
  const swing = usePoke('swing');
  const { poke } = swing;
  const onPoke = useCallback(() => {
    poke();
    again.set(0);
    again.set(withTiming(ARRIVAL, { duration: ARRIVAL, easing: Easing.linear }));
  }, [again, poke]);

  const figures = String(total);
  const flapW = Math.min(86, (178 - (figures.length - 1) * 6) / figures.length) * k;
  const flapH = HEAD * k;
  const figure = 122 * k * Math.min(1, flapW / (80 * k));
  const wordsLeft = LEFT + figures.length * (flapW + 6 * k) + 14 * k;
  const wordsWide = RIGHT - wordsLeft;
  const big = Math.min(35, wordsWide / 4.1) * Math.max(k, 0.8);
  // On a short board the line under the figures closes up with them, and the rule stays half way between.
  const under = Math.min(18.5 * Math.max(k, 0.82), wordsWide / 7.4);
  const rule = 91 * k - under * 0.37;
  const letter = Math.min(19.5 * s, plan.pitch * 1.12);
  const base = (y: number, size: number) => y + (CELL_H * s) / 2 + size * 0.35;
  const cellW = plan.pitch - 2.1 * (plan.pitch / CELL);
  const board: Box = [0, 0, 393, plan.bottom + 12];

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.14}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="openWall" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#2B3236" />
              <Stop offset="0.55" stopColor="#1A1F22" />
              <Stop offset="1" stopColor="#0F1214" />
            </LinearGradient>
            <Pattern id="openBrick" width={58} height={26} patternUnits="userSpaceOnUse">
              <Path d="M0 .6h58M0 13.6h58M14 0v13M43 13v13" stroke="#000" strokeOpacity={0.34} strokeWidth={1.6} fill="none" />
              <Path d="M0 2h58M0 15h58M15.4 1.4v11.6M44.4 14.4v11.6" stroke="#fff" strokeOpacity={0.06} strokeWidth={1} fill="none" />
            </Pattern>
            <RadialGradient id="openLit" cx="50%" cy="2%" r="80%">
              <Stop offset="0" stopColor="#FFE2A6" stopOpacity={0.2} />
              <Stop offset="0.6" stopColor="#FFE2A6" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#openWall)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#openBrick)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#openLit)" />
        </Room>
      }>
      <Over y={stage.top + OVER} color="#E7C873">{`All departures, ${label}`}</Over>

      <Part box={board} pivot={[196.5, 0]} style={swing.style}>
        <Art>
          <Defs>
            <Flaps />
            <LinearGradient id="openCase" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#15171A" />
              <Stop offset="1" stopColor="#08090A" />
            </LinearGradient>
            <Cells id="openNames" x={LEFT} y={plan.rowsTop} pitch={plan.pitch} row={plan.row} w={cellW} h={CELL_H * s} />
            <Cells id="openCounts" x={plan.countsLeft} y={plan.rowsTop} pitch={CELL} row={plan.row} w={19} h={CELL_H * s} />
          </Defs>
          {/* Two rods from the roof, out at the ends so that they pass clear of the words, and the casing they carry. */}
          <Path d={`M21 0h5v${top + 6}h-5zM367 0h5v${top + 6}h-5z`} fill="#3B4044" />
          <Path d={`M21 0h1.4v${top + 6}h-1.4zM367 0h1.4v${top + 6}h-1.4z`} fill="#6E767B" opacity={0.7} />
          <Shade x={14} y={top} w={365} h={plan.bottom - top} rx={9} far={8} strength={0.5} />
          <Rect x={14} y={top} width={365} height={plan.bottom - top} rx={9} fill="url(#openCase)" />
          <Rect x={14.5} y={top + 0.5} width={364} height={plan.bottom - top - 1} rx={8.5} fill="none" stroke="#4A4F54" strokeWidth={1} />
          <Rect x={18} y={top + 2} width={357} height={1.4} fill="#8A9298" opacity={0.5} />
          {[
            [24, top + 10],
            [369, top + 10],
            [24, plan.bottom - 10],
            [369, plan.bottom - 10],
          ].map(([cx, cy], at) => (
            <Circle key={at} cx={cx} cy={cy} r={2.2} fill="#565C61" />
          ))}
          <Rect x={15.5} y={top - 4} width={16} height={10} rx={2} fill="#2A2E31" />
          <Rect x={361.5} y={top - 4} width={16} height={10} rx={2} fill="#2A2E31" />
          {[...figures].map((_, at) => {
            const x = LEFT + at * (flapW + 6 * k);
            return (
              <Rect key={at} x={x} y={top + 16} width={flapW} height={flapH} rx={6 * k} fill="url(#openFlap)" />
            );
          })}
          <Path d={`M${wordsLeft} ${top + 16 + rule}h${wordsWide - 5}`} stroke="#E7C873" strokeWidth={1} opacity={0.7} />
          <Rect x={LEFT} y={plan.rowsTop} width={plan.cells * plan.pitch} height={plan.rows.length * plan.row} fill="url(#openNames)" />
          <Rect x={plan.countsLeft} y={plan.rowsTop} width={plan.digits * CELL} height={plan.rows.length * plan.row} fill="url(#openCounts)" />
        </Art>

        <Words x={wordsLeft} y={top + 16 + 38 * k} face={face.poster} size={big} spacing={big * 0.07} color="#F6EBCB">{total === 1 ? 'THING' : 'THINGS'}</Words>
        <Words x={wordsLeft} y={top + 16 + 74 * k} face={face.poster} size={big} spacing={big * 0.07} color="#F6EBCB">DONE</Words>
        <Words x={wordsLeft} y={top + 16 + 108 * k} face={face.over} size={under} spacing={2.2} color="#E7C873">{lists === 1 ? 'ON ONE LIST' : `ON ${lists} LISTS`}</Words>
        <Words x={LEFT + 1} y={plan.rowsTop - 8} face={face.over} size={10.5} spacing={3} color="#8D959A">LIST</Words>
        <Words x={RIGHT} y={plan.rowsTop - 8} align="right" w={80} face={face.over} size={10.5} spacing={3} color="#8D959A">DONE</Words>
        <Words x={196.5} y={plan.bottom - 13} align="centre" face={face.over} size={10.5} spacing={3.4} color="#8D959A">ALL RAN TO TIME · NONE CANCELLED</Words>

        {/* Every letter in its place from the start: the covers over them do the turning. */}
        {plan.rows.map((row, at) => {
          const y = plan.rowsTop + at * plan.row;
          return (
            <Line key={at} y={base(y, letter)} name={row.name} count={row.count} pitch={plan.pitch} cellW={cellW} letter={letter} countsLeft={plan.countsLeft} s={s} countBase={base(y, 19.5 * s)} />
          );
        })}

        {[...figures].map((_, at) => (
          <Reel key={at} now={now} box={[LEFT + at * (flapW + 6 * k), top + 16, flapW, flapH]} size={figure} base={top + 16 + flapH / 2 + figure * 0.35} total={total} place={figures.length - 1 - at} />
        ))}
        <Art>
          {[...figures].map((_, at) => {
            const x = LEFT + at * (flapW + 6 * k);
            const mid = top + 16 + flapH / 2;
            return (
              <Path
                key={at}
                d={`M${x} ${mid - 1.2}h${flapW}v2.4h-${flapW}z`}
                fill="#000"
              />
            );
          })}
          {[...figures].map((_, at) => {
            const x = LEFT + at * (flapW + 6 * k);
            const mid = top + 16 + flapH / 2;
            return <Path key={at} d={`M${x - 2} ${mid - 6}h4v12h-4zM${x + flapW - 2} ${mid - 6}h4v12h-4z`} fill="#4A4F54" />;
          })}
        </Art>

        {plan.rows.map((row, at) => (
          <Cover key={at} now={now} at={at} y={plan.rowsTop + at * plan.row} plan={plan} name={row.name} count={row.count} cellW={cellW} letter={letter} />
        ))}
      </Part>

      <Arrive clock={clock} kind="rise" at={2300} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...words} color="#F1E8D0" soft="#B4B6AA" />
      </Arrive>
      <Poke box={[24, top + 8, 190, flapH + 16]} onPoke={onPoke} />
    </Card>
  );
});

/** `url(#openFlap)`: one flap, with the dark line where its two halves meet. */
function Flaps() {
  return (
    <LinearGradient id="openFlap" x1="0" y1="0" x2="0" y2="1">
      <Stop offset="0" stopColor="#303236" />
      <Stop offset="0.47" stopColor="#1E2023" />
      <Stop offset="0.5" stopColor="#050506" />
      <Stop offset="0.54" stopColor="#26282B" />
      <Stop offset="1" stopColor="#191A1D" />
    </LinearGradient>
  );
}

/** A sheet of flaps as one fill: a flap every `pitch` across and every `row` down, from (`x`, `y`). Needs `Flaps` declared. */
function Cells({ id, x, y, pitch, row, w, h }: { id: string; x: number; y: number; pitch: number; row: number; w: number; h: number }) {
  return (
    <Pattern id={id} x={x} y={y} width={pitch} height={row} patternUnits="userSpaceOnUse">
      <Rect width={w} height={h} rx={2.2} fill="url(#openFlap)" />
      <Rect x={0.5} y={0.5} width={w - 1} height={1} fill="#fff" opacity={0.09} />
    </Pattern>
  );
}

/** One row's letters and its count, each in the middle of its own flap. */
const Line = memo(function Line({ y, name, count, pitch, cellW, letter, countsLeft, s, countBase }: { y: number; name: string; count: string; pitch: number; cellW: number; letter: number; countsLeft: number; s: number; countBase: number }) {
  return (
    <>
      {[...name].map((ch, at) =>
        ch === ' ' ? null : (
          <Words key={at} x={LEFT + at * pitch + cellW / 2} y={y} align="centre" w={pitch * 2} face={face.over} size={letter} color="#F2E8C6">{ch}</Words>
        ),
      )}
      {[...count].map((ch, at) =>
        ch === ' ' ? null : (
          <Words key={`n${at}`} x={countsLeft + at * CELL + 9.5} y={countBase} align="centre" w={CELL * 2} face={face.poster} size={19.5 * s} color="#F3C551">{ch}</Words>
        ),
      )}
    </>
  );
});

/**
 * What hides a row until it has settled: a strip of the row's own flaps,
 * blank at first, then showing one scrambled face after another, and drawn
 * back from the left a flap at a time. Two transforms, in steps; no letter is
 * changed while the card is on show.
 */
const Cover = memo(function Cover({ now, at, y, plan, name, count, cellW, letter }: { now: SharedValue<number>; at: number; y: number; plan: Plan; name: string; count: string; cellW: number; letter: number }) {
  const { u } = useOrigin();
  const { pitch, s, cells, digits, countsLeft, row } = plan;
  const wide = RIGHT - LEFT + 2;
  const high = CELL_H * s;
  const start = 420 + at * 105;
  const steps = cells + 1 + digits;
  const gap = countsLeft - LEFT;
  const outer = useAnimatedStyle(() => {
    const done = Math.max(0, Math.min(steps, Math.floor((now.value - start - 330) / 26)));
    const shut = done <= cells ? done * pitch : done >= steps ? wide + 4 : gap + (done - cells - 1) * CELL;
    return { transform: [{ translateX: shut * u }] };
  });
  const inner = useAnimatedStyle(() => {
    const t = now.value;
    const done = Math.max(0, Math.min(steps, Math.floor((t - start - 330) / 26)));
    const shut = done <= cells ? done * pitch : done >= steps ? wide + 4 : gap + (done - cells - 1) * CELL;
    const showing = t < start ? 0 : 1 + ((Math.floor(t / FLICK) + at * 2) % (FACES - 1));
    return { transform: [{ translateX: -shut * u }, { translateY: -showing * row * u }] };
  });
  const box: Box = [LEFT, y, wide, high];
  const length = [...name].length;
  const adv = emsOf('H', face.over) * letter;
  const figure = emsOf('0', face.poster) * 19.5 * s;
  const numbers = count.trim().length;
  return (
    <Part box={box} clip style={outer}>
      <Part box={box} style={inner}>
        <Art box={[LEFT, y, wide, row * FACES]}>
          <Defs>
            <Flaps />
            <Cells id={`openCoverNames${at}`} x={LEFT} y={y} pitch={pitch} row={row} w={cellW} h={high} />
            <Cells id={`openCoverCounts${at}`} x={countsLeft} y={y} pitch={CELL} row={row} w={19} h={high} />
          </Defs>
          <Rect x={LEFT} y={y} width={cells * pitch} height={FACES * row} fill={`url(#openCoverNames${at})`} />
          <Rect x={countsLeft} y={y} width={digits * CELL} height={FACES * row} fill={`url(#openCoverCounts${at})`} />
        </Art>
        {Array.from({ length: FACES - 1 }, (_, f) => {
          const base = y + (f + 1) * row + high / 2;
          return (
            <Fragment key={f}>
              <Words x={LEFT + (cellW - adv) / 2} y={base + letter * 0.35} w={wide + 40} face={face.over} size={letter} spacing={pitch - adv} color="#F2E8C6">{scramble(length, at * 5 + f + 1)}</Words>
              <Words x={countsLeft + (digits - numbers) * CELL + (19 - figure) / 2} y={base + 19.5 * s * 0.35} w={120} face={face.poster} size={19.5 * s} spacing={CELL - figure} color="#F3C551">
                {Array.from({ length: numbers }, (_, n) => String(Math.floor(wobble(at * 13 + f * 5 + n, 3) * 10) % 10)).join('')}
              </Words>
            </Fragment>
          );
        })}
      </Part>
    </Part>
  );
});

/**
 * One figure of the big count: the ten numerals on a strip behind the flap,
 * moved a whole numeral at a time as the count runs up.
 */
const Reel = memo(function Reel({ now, box, size, base, total, place }: { now: SharedValue<number>; box: Box; size: number; base: number; total: number; place: number }) {
  const { u } = useOrigin();
  const [x, , w, h] = box;
  const style = useAnimatedStyle(() => {
    const k = Math.max(0, Math.min(1, (now.value - 300) / 1900));
    const n = Math.round(total * (1 - Math.pow(1 - k, 2.2)));
    const digit = Math.floor(n / Math.pow(10, place)) % 10;
    return { transform: [{ translateY: -digit * h * u }] };
  });
  return (
    <Part box={box} clip>
      <Part box={box} style={style}>
        <Words x={x + w / 2} y={base} align="centre" w={w * 2} face={face.poster} size={size} leading={h} lines={10} color="#F6EBCB">{'0\n1\n2\n3\n4\n5\n6\n7\n8\n9'}</Words>
      </Part>
    </Part>
  );
});
