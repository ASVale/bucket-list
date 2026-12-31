/**
 * The longest run: the date-due slip from the front of a library book, with a
 * stamp for every week of the run, inside a claret cloth cover. The slip is
 * glued in, the stamps come down one after another, and a poke on the dater
 * beside the ink pad stamps them all again.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a run of three weeks or of fifty-three: up to twelve stamps in two
 *    columns with the whole date; up to twenty-four in three, day and month;
 *    more than that in four narrow columns, stamped a row at a time;
 *  - a stamp is dated the Monday of its week, and the slip says so, because
 *    that is the one date known for every week of a run;
 *  - the week after the run, when it is known to have been empty, gets the
 *    pencilled "a week off" (where there is a box free for it);
 *  - when the app's own streak rule (one week off a month forgiven) makes a
 *    longer run, a handwritten line says so; otherwise there is no such line;
 *  - a short phone: the title and the rows close up; the slip keeps its width.
 */
import { memo, useCallback, useMemo } from 'react';
import { Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { dateOfDay, weekOfDay, weekStart } from '@/core/rewards/calendar';
import { monthName, num } from '@/core/wrapped';
import type { StatOf } from '@/core/wrapped';

import { Pool, Shade, Weave } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, wobble } from '../tokens';

export const STREAK_INK = ink.onDark;
const WALL = '#4A181D';
const VIOLET = '#44358A';
const BLACK = '#2B2B38';

interface Stamp {
  text: string;
  x: number;
  y: number;
  turn: number;
  colour: string;
  strength: number;
}

export function Streak({ stat, place, wrapped }: CardProps<'streak'>) {
  const stage = useStage(place);
  const per = Math.min(220, 2400 / stat.data.longest);
  const end = 950 + stat.data.longest * per + 1100;
  const clock = useArrive(place, end);
  return <Slip stage={stage} clock={clock} stat={stat} from={wrapped.period.from} per={per} end={end} />;
}

const short = (day: number, year: boolean) => {
  const date = dateOfDay(day);
  return `${date.day} ${monthName(date.month).slice(0, 3).toUpperCase()}${year ? ` ${date.year}` : ''}`;
};

const Slip = memo(function Slip({ stage, clock, stat, from, per, end }: { stage: Stage; clock: Clock; stat: StatOf<'streak'>; from: number; per: number; end: number }) {
  const { longest, withRests, weeks, fromDay } = stat.data;
  // How much of the prototype's height there is: 1 on a tall phone, 0 on the shortest.
  const tall = Math.max(0, Math.min(1, (stage.clear - 590) / 190));
  const over = stage.top + OVER + 8;
  const title = 40 + 12 * tall;
  const found = /^(.*\bweeks?)\s+(.+)$/i.exec(stat.headline);
  const [big, rest] = found ? [found[1], found[2]] : [stat.headline, ''];
  const bigSize = sizeToFit(big, face.italic, 328, title, 24);
  const slipTop = over + 22 + bigSize * 0.92 + (rest ? title * 0.74 : 0) + 18;

  const words = sentences(stat.line);
  const more = withRests > longest ? `Forgive the odd week off and it ran to ${num(withRests)}.` : '';
  const foot = stage.bottom - 18;
  const said = captionOf({ ...words, w: 206, size: 16.5 });
  const pad = foot - (more ? 30 : 6) - 76;
  const saidBottom = foot - (more ? 32 : 4);
  const slipBottom = Math.min(pad, saidBottom - said.height) - 34;

  const plan = useMemo(() => {
    const [cols, rows] = longest <= 12 ? [2, 6] : longest <= 24 ? [3, 8] : [4, Math.ceil(longest / 4)];
    const head = 97;
    const row = Math.min(51, (slipBottom - slipTop - head - 20) / rows);
    const gridTop = slipTop + head;
    const wide = 237 / cols;
    const first = weekOfDay(fromDay);
    const size = cols === 2 ? 12.5 : cols === 3 ? 10.5 : Math.min(8.5, row * 0.55);
    const stamps: Stamp[] = Array.from({ length: longest }, (_, at) => {
      // Down the first column, then the next.
      const [col, line] = [Math.floor(at / rows), at % rows];
      const loose = cols === 2 ? 8 : cols === 3 ? 4 : 1.5;
      return {
        text: short(weekStart(first + at), cols === 2),
        x: 78 + wide * (col + 0.5) + (wobble(at, 2) - 0.5) * loose,
        y: gridTop + row * (line + 0.5) + size * 0.36 + (wobble(at, 3) - 0.5) * Math.min(loose, row * 0.16),
        turn: (wobble(at, 4) - 0.5) * (cols === 4 ? 3 : Math.max(3, Math.min(9, (row - 20) * 0.6))),
        colour: wobble(at, 8) > 0.74 ? BLACK : VIOLET,
        strength: 0.68 + wobble(at, 6) * 0.26,
      };
    });
    // The week after the run: pencilled in when it is known to have had nothing in it.
    const after = first - weekOfDay(from) + longest;
    const off = weeks[after] === false && longest < cols * rows && cols < 4;
    const note = off
      ? { text: cols === 2 ? `${short(weekStart(first + longest), false).replace(/[A-Z]+/, (m) => m[0] + m.slice(1).toLowerCase())}: a week off` : 'a week off', x: 78 + wide * (Math.floor(longest / rows) + 0.5), y: gridTop + row * ((longest % rows) + 0.5) + 5 }
      : null;
    return { cols, rows, row, gridTop, wide, size, stamps, note, bottom: gridTop + rows * row + 22 };
  }, [longest, weeks, fromDay, from, slipTop, slipBottom]);
  const { cols, rows, row, gridTop, wide, stamps } = plan;

  // A poke on the dater winds the stamping back and lets it run again.
  const again = useSharedValue(end);
  const now = useDerivedValue(() => Math.min(clock.value, again.value));
  const hop = usePoke('hop');
  const { poke } = hop;
  const onPoke = useCallback(() => {
    poke();
    again.set(700);
    again.set(withTiming(end, { duration: end - 700, easing: Easing.linear }));
  }, [again, end, poke]);

  // Few enough, and each stamp comes down by itself; a long run is stamped a row at a time.
  const groups = useMemo(() => {
    if (longest <= 24) return stamps.map((stamp, at) => ({ at: 950 + at * per, stamps: [stamp] }));
    return Array.from({ length: rows }, (_, line) => ({ at: 950 + line * (2400 / rows), stamps: stamps.filter((_, at) => at % rows === line) }));
  }, [stamps, longest, per, rows]);

  const slip: Box = [52, slipTop - 6, 300, plan.bottom - slipTop + 24];
  const rule = cols === 2 ? 49 : cols === 3 ? 30 : 0;

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.2}
      wall={
        <Room stage={stage}>
          <Defs>
            <RadialGradient id="streakCloth" cx="26%" cy="10%" r="120%">
              <Stop offset="0" stopColor="#6E2A31" />
              <Stop offset="0.55" stopColor="#551E24" />
              <Stop offset="1" stopColor="#3A1217" />
            </RadialGradient>
            <Weave />
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#streakCloth)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#lapWeave)" />
          {/* A blind-stamped border, as on the board of a book. */}
          <Rect x={13} y={stage.top - 2} width={367} height={stage.bottom - stage.top - 2} rx={3} fill="none" stroke="#2A0B0F" strokeWidth={2} />
          <Rect x={14.5} y={stage.top - 0.5} width={367} height={stage.bottom - stage.top - 2} rx={3} fill="none" stroke="#fff" strokeOpacity={0.08} strokeWidth={1} />
          <Rect x={19} y={stage.top + 4} width={355} height={stage.bottom - stage.top - 14} rx={2} fill="none" stroke="#2A0B0F" strokeWidth={0.8} opacity={0.8} />
        </Room>
      }>
      <Arrive clock={clock} kind="rise" at={100} box={[20, over - 20, 353, slipTop - over + 10]}>
        <Over x={32} y={over} color="#E7C873">The longest run</Over>
        <Words x={31} y={over + 22 + bigSize * 0.62 + 1.5} face={face.italic} size={bigSize} spacing={-0.5} color="#22080B">{big}</Words>
        <Words x={31} y={over + 22 + bigSize * 0.62} face={face.italic} size={bigSize} spacing={-0.5} color="#E9CB7C">{big}</Words>
        {rest ? <Words x={33} y={over + 22 + bigSize * 0.62 + title * 0.76} face={face.italic} size={sizeToFit(rest, face.italic, 320, title * 0.65, 18)} color="#F1E3C0">{rest}</Words> : null}
      </Arrive>

      {/* The slip, glued in at its top edge. */}
      <Arrive clock={clock} kind="land" at={350} turn={1.4} box={slip}>
        <Art>
          <Shade x={61} y={slipTop + 1} w={273} h={plan.bottom - slipTop} far={8} color="#150406" strength={0.5} />
          <Rect x={60} y={slipTop} width={273} height={plan.bottom - slipTop} fill="#F1E7C8" />
          <Rect x={60} y={slipTop} width={273} height={15} fill="#D9C99C" />
          <Path d={`M60 ${slipTop + 15}h273`} stroke="#B9A677" strokeWidth={0.7} />
          <Path d={`M78 ${slipTop + 58}h237M78 ${slipTop + 61}h237`} stroke="#5B1F24" strokeWidth={0.8} />
          <Rect x={78} y={gridTop} width={237} height={rows * row} fill="none" stroke="#8A7A52" strokeWidth={0.8} />
          <Path
            d={[
              ...Array.from({ length: cols - 1 }, (_, at) => `M${78 + wide * (at + 1)} ${gridTop}v${rows * row}`),
              ...Array.from({ length: rows - 1 }, (_, at) => `M78 ${gridTop + row * (at + 1)}h237`),
            ].join('')}
            fill="none"
            stroke="#8A7A52"
            strokeWidth={cols === 4 ? 0.5 : 0.8}
          />
          <Rect x={60} y={slipTop} width={273} height={plan.bottom - slipTop} fill="url(#streakFoxed)" />
          <Defs>
            <LinearGradient id="streakFoxed" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#7A5A2A" stopOpacity={0} />
              <Stop offset="0.7" stopColor="#7A5A2A" stopOpacity={0.04} />
              <Stop offset="1" stopColor="#7A5A2A" stopOpacity={0.2} />
            </LinearGradient>
          </Defs>
        </Art>
        <Words x={200} y={slipTop + 48} align="centre" face={face.form} size={21} spacing={7} color="#5B1F24">DATE DONE</Words>
        <Words x={196.5} y={slipTop + 75} align="centre" face={face.formItalic} size={9.6} color="#5B4A32">A stamp for every week with something in it,</Words>
        <Words x={196.5} y={slipTop + 87} align="centre" face={face.formItalic} size={9.6} color="#5B4A32">dated the Monday it began.</Words>
        {groups.map((group, at) => (
          <Stamps key={at} clock={now} at={group.at} stamps={group.stamps} size={plan.size} rule={rule} tall={Math.min(row, 40)} />
        ))}
        {plan.note ? (
          <Arrive clock={clock} kind="fade" at={950 + longest * per + 350} box={[plan.note.x - wide / 2, plan.note.y - 20, wide, 30]}>
            <Words x={plan.note.x} y={plan.note.y} align="centre" w={wide + 20} face={face.handLight} size={sizeToFit(plan.note.text, face.handLight, wide - 10, 16, 11)} color="#7A7262" turn={-3}>{plan.note.text}</Words>
          </Arrive>
        ) : null}
      </Arrive>

      {/* The ink pad, and the dater standing on its corner. */}
      <Arrive clock={clock} kind="rise" at={500} box={[24, pad - 6, 140, 92]}>
        <Art>
          <Defs>
            <LinearGradient id="streakPad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#5A47B0" />
              <Stop offset="1" stopColor="#33266E" />
            </LinearGradient>
            <Weave />
          </Defs>
          <Shade x={31} y={pad + 1} w={120} h={76} rx={9} far={6} color="#150406" strength={0.5} />
          <Rect x={30} y={pad} width={120} height={76} rx={9} fill="#24242B" />
          <Rect x={30.5} y={pad + 0.5} width={119} height={75} rx={8.5} fill="none" stroke="#6A6A76" strokeWidth={1} />
          <Rect x={40} y={pad + 10} width={100} height={56} rx={3} fill="url(#streakPad)" />
          <Rect x={40} y={pad + 10} width={100} height={56} rx={3} fill="url(#lapWeave)" />
          <Path d={`M46 ${pad + 16}h60`} stroke="#fff" strokeOpacity={0.18} strokeWidth={2} strokeLinecap="round" />
        </Art>
      </Arrive>
      <Arrive clock={clock} kind="drop" at={600} pivot="bottom" box={[108, pad - 20, 64, 108]}>
        <Part box={[108, pad - 20, 64, 108]} view={[108, 702, 64, 108]} pivot="bottom" style={hop.style}>
          <Art>
            <Defs>
              <LinearGradient id="streakSteel" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#6F767B" />
                <Stop offset="0.3" stopColor="#E9EDEE" />
                <Stop offset="0.6" stopColor="#A9B0B4" />
                <Stop offset="1" stopColor="#5B6166" />
              </LinearGradient>
              <LinearGradient id="streakWood" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#7A4A22" />
                <Stop offset="0.35" stopColor="#C58B4E" />
                <Stop offset="1" stopColor="#6A3D1A" />
              </LinearGradient>
            </Defs>
            <G transform="translate(-30 2)">
              <Pool cx={170} cy={803} rx={24} ry={4.4} color="#150406" strength={0.6} />
              <Rect x={150} y={778} width={40} height={22} rx={2} fill="url(#streakSteel)" />
              <Rect x={150} y={795} width={40} height={5} rx={1} fill="#3F2F86" />
              <Rect x={153} y={752} width={34} height={27} rx={2} fill="#2B2B33" />
              <Path d="M159 754v23M165 754v23M171 754v23M177 754v23M183 754v23" stroke="#8E8E9A" strokeWidth={1} />
              <Rect x={166} y={730} width={8} height={23} fill="url(#streakSteel)" />
              <Ellipse cx={170} cy={722} rx={17} ry={13} fill="url(#streakWood)" />
              <Ellipse cx={164} cy={717} rx={6} ry={3.5} fill="#fff" opacity={0.22} />
            </G>
          </Art>
        </Part>
      </Arrive>

      <Arrive clock={clock} kind="rise" at={950 + longest * per + 150} box={[150, saidBottom - said.height - 6, 226, said.height + 12]}>
        <Caption x={366} bottom={saidBottom} align="right" w={206} size={16.5} {...words} color="#F1E3C0" soft="#D6C29A" />
      </Arrive>
      {more ? (
        <Arrive clock={clock} kind="rise" at={950 + longest * per + 700} box={[20, foot - 26, 353, 34]}>
          <Words x={366} y={foot - 4} align="right" w={340} face={face.hand} size={sizeToFit(more, face.hand, 330, 20.5, 15)} color="#E7C873">{more}</Words>
        </Arrive>
      ) : null}
      <Poke box={[104, pad - 24, 72, 112]} onPoke={onPoke} />
    </Card>
  );
});

/** Stamps that come down together: one, or a row of them. */
const Stamps = memo(function Stamps({ clock, at, stamps, size, rule, tall }: { clock: Clock; at: number; stamps: Stamp[]; size: number; rule: number; tall: number }) {
  const [first, last] = [stamps[0], stamps[stamps.length - 1]];
  const single = stamps.length === 1;
  const box: Box = [first.x - 60, Math.min(first.y, last.y) - tall / 2 - 6, last.x - first.x + 120, tall + 12 + Math.abs(last.y - first.y)];
  const above = size * 1.2;
  return (
    <Arrive clock={clock} kind="thump" at={at} turn={single ? first.turn : 0} box={box}>
      {rule > 0 ? (
        <Art>
          {stamps.map((stamp, n) => (
            <Path key={n} d={`M${stamp.x - rule} ${stamp.y - above}h${rule * 2}v1.3h-${rule * 2}zM${stamp.x - rule} ${stamp.y + 4.5}h${rule * 2}v1.3h-${rule * 2}z`} fill={stamp.colour} opacity={stamp.strength} />
          ))}
        </Art>
      ) : null}
      {stamps.map((stamp, n) => (
        <Words key={n} x={stamp.x + 0.5} y={stamp.y} align="centre" w={120} face={face.mono} size={size} spacing={size > 10 ? 1 : 0.4} color={stamp.colour} opacity={stamp.strength} turn={single ? 0 : stamp.turn}>{stamp.text}</Words>
      ))}
    </Arrive>
  );
});
