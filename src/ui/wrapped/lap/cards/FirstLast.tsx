/**
 * The first thing of the year and the last: two bound volumes at either end
 * of a shelf, with the year between them, held by a pair of marble bookends,
 * A and Z.
 *
 * Between the two stand the months, one slim volume each, and as thick as
 * the month was full (the engine's own counts, from the year's months). When
 * the year is still running the Z stands a little way off, with room before
 * it.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a long title: two lines down the spine, smaller, then an ellipsis;
 *  - a month with nothing: the thinnest volume there is, with a 0;
 *  - one month that has nearly everything: the others keep a least width and
 *    share out what is left;
 *  - no count of the months: twelve plain volumes, all alike;
 *  - a short phone: the books are shorter, never narrower.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { monthName } from '@/core/wrapped/words';

import { Gold } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage, type Told } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { emsOf, face, ink, wobble, wrapToFit } from '../tokens';

export const FIRST_LAST_INK = ink.onDark;
const WALL = '#59664A';
const GILT = '#EBCB7E';
const ARRIVAL = 3400;

/** Across the shelf, in stage points. */
const LEFT = 12;
const RIGHT = 381;
const END = 36;
const BOUND = 45;
/** The room left before the Z while the year is still open. */
const GAP = 24;
const LEAST = 11.4;

interface Volume {
  name: string;
  count: number | null;
}

/** The year's months with their counts, when the engine made them; or twelve plain volumes. */
function volumesOf(wrapped: Told): Volume[] {
  const months = wrapped.candidates.find(({ stat }) => stat.kind === 'months')?.stat;
  if (months?.kind !== 'months' || months.data.months.length === 0) return Array.from({ length: 12 }, () => ({ name: '', count: null }));
  return months.data.months.map(({ month, count }) => ({ name: monthName(month), count }));
}

/** How thick each volume is: the least for every one, and what is left by its count. */
function thick(volumes: readonly Volume[], room: number): number[] {
  const least = Math.min(LEAST, (room / volumes.length) * 0.8);
  const spare = room - least * volumes.length;
  const all = volumes.reduce((sum, { count }) => sum + (count ?? 1), 0);
  return volumes.map(({ count }) => least + (all ? (spare * (count ?? 1)) / all : spare / volumes.length));
}

/** The date the engine gave a thing, out of its own words: what stands between "<title> on " and the full stop. */
function dateIn(line: string, title: string, from = 0): string {
  const at = line.indexOf(`${title} on `, from);
  if (at < 0) return '';
  const start = at + title.length + 4;
  const end = line.indexOf('.', start);
  return line.slice(start, end < 0 ? undefined : end);
}

export function FirstLast({ stat, place, wrapped }: CardProps<'first-last'>) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  const volumes = useMemo(() => volumesOf(wrapped), [wrapped]);
  return <Shelf stage={stage} clock={clock} stat={stat} volumes={volumes} />;
}

const CLOTH = ['#3E5B78', '#35506B', '#466685', '#3A5570'];

const Shelf = memo(function Shelf({ stage, clock, stat, volumes }: { stage: Stage; clock: Clock; stat: StatOf<'first-last'>; volumes: Volume[] }) {
  const { first, last, open } = stat.data;
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;
  const title = wrapToFit(stat.headline, face.form, { width: 333, size: 34, least: 27, lines: 2 });
  const leading = title.size * 1.06;
  const head = over + 18 + title.size * 0.74;
  const headBottom = head + (title.lines.length - 1) * leading + 10;
  /** The shelf's top, where the books stand, and how thick its front is. */
  const shelf = captionTop - 66;
  const high = Math.max(150, Math.min(384, shelf - headBottom - 34));
  const spacious = shelf - headBottom - high > 90;

  const books = LEFT + END + 2;
  const booksRight = RIGHT - END - 2 - (open ? GAP : 0);
  const widths = useMemo(() => thick(volumes, booksRight - books - BOUND * 2 - 4), [volumes, booksRight, books]);
  const lefts = useMemo(() => widths.map((_, at) => books + BOUND + 2 + widths.slice(0, at).reduce((a, b) => a + b, 0)), [widths, books]);
  const lastX = booksRight - BOUND;
  const firstDate = dateIn(stat.line, first.title);
  const lastDate = dateIn(stat.line, last.title, stat.line.indexOf(`${first.title} on `) + first.title.length);

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.2}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="shelfWall" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#6E7C5B" />
              <Stop offset="0.6" stopColor="#55634A" />
              <Stop offset="1" stopColor="#39452F" />
            </LinearGradient>
            <Pattern id="shelfBeads" width={56} height={56} patternUnits="userSpaceOnUse">
              <Path d="M.8 0v56" stroke="#1C2414" strokeOpacity={0.42} strokeWidth={1.4} />
              <Path d="M2.300 0v56" stroke="#fff" strokeOpacity={0.13} strokeWidth={1.1} />
              <Path d="M5.500 0v56" stroke="#1C2414" strokeOpacity={0.2} strokeWidth={0.9} />
            </Pattern>
            <RadialGradient id="shelfLamp" cx="26%" cy="16%" r="75%">
              <Stop offset="0" stopColor="#FFE9B0" stopOpacity={0.36} />
              <Stop offset="0.6" stopColor="#FFE9B0" stopOpacity={0} />
              <Stop offset="1" stopColor="#10160A" stopOpacity={0.35} />
            </RadialGradient>
            <LinearGradient id="shelfOak" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#B07A42" />
              <Stop offset="1" stopColor="#7E5128" />
            </LinearGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#shelfWall)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#shelfBeads)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#shelfLamp)" />
          {/* The shelf, and the shade under it. */}

          <Rect x={-stage.left} y={shelf + 38} width={stage.span} height={20} fill="#10160A" opacity={0.16} />
          <Rect x={-stage.left} y={shelf + 38} width={stage.span} height={10} fill="#10160A" opacity={0.28} />
          <Rect x={-stage.left} y={shelf - 4} width={stage.span} height={10} fill="#C99659" />
          <Rect x={-stage.left} y={shelf - 4} width={stage.span} height={5} fill="#3B2410" opacity={0.35} />
          <Rect x={-stage.left} y={shelf + 6} width={stage.span} height={32} fill="url(#shelfOak)" />
          <Rect x={-stage.left} y={shelf + 6} width={stage.span} height={1.6} fill="#F0CB95" opacity={0.8} />
          <Rect x={-stage.left} y={shelf + 36.400} width={stage.span} height={1.600} fill="#3B2410" opacity={0.7} />
          <Path d={`M${-stage.left} ${shelf + 14}q${stage.span * 0.3} 5 ${stage.span * 0.6} 0t${stage.span * 0.4} 3M${-stage.left} ${shelf + 25}q${stage.span * 0.25} -5 ${stage.span * 0.5} 1t${stage.span * 0.5} -2M${-stage.left} ${shelf + 31}q${stage.span * 0.4} 3 ${stage.span} -1`} stroke="#4E2F14" strokeOpacity={0.35} strokeWidth={1} fill="none" />
        </Room>
      }>
      <Over y={over} color="#E9CF8C">The year on one shelf</Over>
      {title.lines.map((line, n) => (
        <Words key={n} x={30} y={head + n * leading} w={350} face={face.form} size={title.size} spacing={-0.3} color="#F8EFD6">{line}</Words>
      ))}
      {spacious ? (
        <Art box={[30, headBottom + 6, 120, 16]}>
          <Path d={`M30 ${headBottom + 14}h40M80 ${headBottom + 14}h40`} stroke={GILT} strokeWidth={1} opacity={0.7} />
          <Path d={`M75 ${headBottom + 10}l4 4l-4 4l-4 -4z`} fill={GILT} />
        </Art>
      ) : null}

      {/* The books' shadow on the boards comes as they do. */}
      <Shadow clock={clock} box={[0, shelf - high - 8, 393, high + 4]}>
        <Path d={`M${LEFT + 12} ${shelf - 4}V${shelf - high * 0.42}h${END}V${shelf - high - 2}h${booksRight - books + 6}V${shelf - 4}z`} fill="#10160A" opacity={0.28} />
        <Path d={`M${LEFT + 18} ${shelf - 4}V${shelf - high * 0.42 + 6}h${END}V${shelf - high + 5}h${booksRight - books + 10}V${shelf - 4}z`} fill="#10160A" opacity={0.16} />
      </Shadow>
      <Arrive clock={clock} kind="drop" at={150} pivot="bottom" box={[LEFT, shelf - 150, END, 152]}>
        <Marble x={LEFT} foot={shelf} high={Math.min(142, high * 0.56)} letter="A" />
      </Arrive>

      <Bound clock={clock} at={450} box={[books, shelf - high, BOUND, high]} title={first.title} word="First" colour={['#7C2B2A', '#A23E38', '#5A1B1C']} />
      {volumes.map((volume, n) => (
        <Month key={n} clock={clock} at={700 + n * (1100 / volumes.length)} n={n} volume={volume} box={[lefts[n], shelf - high * 0.86 - wobble(n, 3) * 3, widths[n], high * 0.86 + wobble(n, 3) * 3]} />
      ))}
      <Bound clock={clock} at={1850} box={[lastX, shelf - high, BOUND, high]} title={last.title} word={open ? 'Latest' : 'Last'} colour={['#1F4B3F', '#2F6A59', '#12332A']} />
      <Held clock={clock} box={[RIGHT - END, shelf - 150, END, 152]}>
        <Marble x={RIGHT - END} foot={shelf} high={Math.min(142, high * 0.56)} letter="Z" />
      </Held>

      {/* The tickets on the edge of the shelf, in their brass holders. */}
      <Ticket x={LEFT + 8} y={shelf + 9} text={firstDate} />
      <Ticket x={RIGHT - 134} y={shelf + 9} text={lastDate} />

      <Arrive clock={clock} kind="rise" at={2500} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#F8EFD6" soft="#C9CDB2" />
      </Arrive>
    </Card>
  );
});

function Shadow({ clock, box, children }: { clock: Clock; box: Box; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: span(clock.value, 700, 1500) }));
  return (
    <Part box={box} style={style}>
      <Art>{children}</Art>
    </Part>
  );
}

/** The Z comes in along the shelf and stops: against the last book, or short of it. */
function Held({ clock, box, children }: { clock: Clock; box: Box; children: ReactNode }) {
  const { u } = useOrigin();
  const style = useAnimatedStyle(() => {
    const k = easeOut(span(clock.value, 2150, 620));
    return { transform: [{ translateX: (1 - k) * 70 * u }] };
  });
  return (
    <Part box={box} style={style}>
      {children}
    </Part>
  );
}

/** A bookend: a slab of dark marble on a brass foot, with its letter let into the front. */
function Marble({ x, foot, high, letter }: { x: number; foot: number; high: number; letter: string }) {
  const top = foot - high;
  const size = 36;
  return (
    <>
      <Art>
        <Defs>
          <LinearGradient id="shelfMarble" x1="0" y1="0" x2="1" y2="0.3">
            <Stop offset="0" stopColor="#4C5452" />
            <Stop offset="0.35" stopColor="#2A302F" />
            <Stop offset="1" stopColor="#141817" />
          </LinearGradient>
          <LinearGradient id="shelfBrass" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#8C661C" />
            <Stop offset="0.3" stopColor="#FFF1BC" />
            <Stop offset="0.6" stopColor="#D9AE4E" />
            <Stop offset="1" stopColor="#6E4D10" />
          </LinearGradient>
        </Defs>
        <Path d={`M${x} ${foot - 5}V${top + 12}q0 -12 12 -12h${END - 24}q12 0 12 12V${foot - 5}z`} fill="url(#shelfMarble)" />
        <G transform={letter === 'Z' ? `translate(${2 * x + END} 0) scale(-1 1)` : undefined}>
          <Path d={`M${x + 1} ${top + 40}l7 -11l3 -14l9 -13M${x + 8} ${top + 29}l10 -3l6 -9l11 -2M${x + 1} ${foot - 22}l10 -9l4 -13l12 -8l8 -14M${x + 15} ${foot - 44}l-6 -9M${x + 11} ${foot - 31}l13 6l11 -3`} stroke="#EEF2EE" strokeOpacity={0.34} strokeWidth={0.7} fill="none" strokeLinejoin="round" />
          <Path d={`M${x + 1} ${top + 44}l8 -13l3 -14M${x + 3} ${foot - 21}l10 -9l4 -13`} stroke="#EEF2EE" strokeOpacity={0.12} strokeWidth={2.6} fill="none" strokeLinejoin="round" />
        </G>
        <Path d={`M${x + 1} ${foot - 8}V${top + 12}q0 -11 11 -11h${END - 24}q8 0 10.500 6`} stroke="#fff" strokeOpacity={0.45} strokeWidth={1.2} fill="none" />
        <Rect x={x - 2} y={foot - 6} width={END + 4} height={6} rx={1} fill="url(#shelfBrass)" />
        <Rect x={x - 2} y={foot - 6} width={END + 4} height={1.200} fill="#fff" opacity={0.6} />
      </Art>
      <Words x={x + END / 2 + 0.9} y={top + high * 0.5 + size * 0.36 + 1} align="centre" w={70} face={face.display} size={size} color="#000000">{letter}</Words>
      <Words x={x + END / 2} y={top + high * 0.5 + size * 0.36} align="centre" w={70} face={face.display} size={size} color="#E9C466">{letter}</Words>
    </>
  );
}

/** The first thing, or the last: leather, five raised bands, the title down the spine in gilt. */
const Bound = memo(function Bound({ clock, at, box, title, word, colour }: { clock: Clock; at: number; box: Box; title: string; word: string; colour: [string, string, string] }) {
  const hop = usePoke('hop');
  const [x, y, w, h] = box;
  const id = `shelfLeather-${word}`;
  const labelHigh = 25;
  const from = y + 26 + labelHigh + 8;
  const long = y + h - 34 - from;
  const text = wrapToFit(title, face.form, { width: long - 8, size: 21, least: 11, lines: 2, single: 16 });
  const leading = Math.min(text.size * 1.04, 18);
  const mid = x + w / 2;
  const band = (at_: number) => (
    <G key={at_}>
      <Rect x={x - 0.6} y={at_} width={w + 1.2} height={5} rx={2} fill={colour[1]} />
      <Rect x={x - 0.6} y={at_ + 3.4} width={w + 1.2} height={2} rx={1} fill="#000" opacity={0.35} />
      <Path d={`M${x + 2} ${at_ - 2.500}h${w - 4}M${x + 2} ${at_ + 7.500}h${w - 4}`} stroke={GILT} strokeWidth={0.9} />
    </G>
  );
  const word_ = word.toUpperCase();
  const size = Math.min(12, (w - 10) / (emsOf(word_, face.over) + word_.length * 0.1));
  return (
    <>
      <Arrive clock={clock} kind="drop" at={at} pivot="bottom" box={box}>
        <Part box={box} pivot="bottom" style={hop.style}>
          <Art box={[x - 2, y - 2, w + 4, h + 4]}>
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={colour[2]} />
                <Stop offset="0.28" stopColor={colour[1]} />
                <Stop offset="0.55" stopColor={colour[0]} />
                <Stop offset="1" stopColor={colour[2]} />
              </LinearGradient>
              <Gold />
            </Defs>
            <Path d={`M${x} ${y + 4}q${w / 2} -6 ${w} 0V${y + h}H${x}z`} fill={`url(#${id})`} />
            <Path d={`M${x + 1} ${y + 5}q${w / 2} -6 ${w - 2} 0`} stroke="#fff" strokeOpacity={0.4} strokeWidth={1} fill="none" />
            {band(y + 15)}
            {band(from - 5)}
            {band(y + h - 32)}
            <Rect x={x} y={y + 26} width={w} height={labelHigh - 2} fill="#1C1410" />
            <Path d={`M${x + 2} ${y + 28}h${w - 4}M${x + 2} ${y + 24 + labelHigh - 2}h${w - 4}`} stroke={GILT} strokeWidth={0.8} />
            <Path d={`M${mid} ${y + h - 21}l5 6l-5 6l-5 -6z`} fill="none" stroke={GILT} strokeWidth={1} />
            <Circle cx={mid} cy={y + h - 15} r={1.4} fill={GILT} />
            <Rect x={x + w * 0.2} y={y + 6} width={w * 0.1} height={h - 8} fill="#fff" opacity={0.1} />
          </Art>
          <Words x={mid + 0.5} y={y + 26 + (labelHigh - 2) / 2 + size * 0.35} align="centre" w={w + 20} face={face.over} size={size} spacing={size * 0.1} color={GILT}>{word_}</Words>
          {text.lines.map((line, n) => (
            <Words key={n} x={mid - text.size * 0.24 + ((text.lines.length - 1) / 2 - n) * leading} y={from + long / 2 + 3} align="centre" w={long + 30} face={face.form} size={text.size} turn={90} color="#F3D994">{line}</Words>
          ))}
        </Part>
      </Arrive>
      <Poke box={box} onPoke={hop.poke} />
    </>
  );
});

/** A month's volume: the set's blue cloth, its name down the spine and its count at the foot. */
const Month = memo(function Month({ clock, at, n, volume, box }: { clock: Clock; at: number; n: number; volume: Volume; box: Box }) {
  const [x, y, w, h] = box;
  const size = Math.min(12.5, w * 0.82);
  const figures = volume.count === null ? '' : String(volume.count);
  const figure = Math.min(13, (w - 2) / Math.max(0.9, emsOf(figures, face.poster)));
  return (
    <Arrive clock={clock} kind="drop" at={at} pivot="bottom" box={box}>
      <Art>
        <Rect x={x} y={y} width={w} height={h} rx={0.8} fill={CLOTH[n % 4]} />
        <Rect x={x} y={y} width={Math.min(3, w * 0.2)} height={h} fill="#000" opacity={0.26} />
        <Rect x={x + w * 0.3} y={y} width={w * 0.22} height={h} fill="#fff" opacity={0.13} />
        <Rect x={x + w - Math.min(2.4, w * 0.16)} y={y} width={Math.min(2.4, w * 0.16)} height={h} fill="#000" opacity={0.34} />
        <Rect x={x} y={y} width={w} height={1.4} fill="#fff" opacity={0.3} />
        <Path d={`M${x + 0.6} ${y + 9}h${w - 1.2}M${x + 0.6} ${y + 12}h${w - 1.2}M${x + 0.6} ${y + h - 27}h${w - 1.2}M${x + 0.6} ${y + h - 30}h${w - 1.2}`} stroke={GILT} strokeWidth={0.9} />
      </Art>
      {volume.name ? (
        <Words x={x + w / 2 - size * 0.33} y={y + 20} w={h} face={face.over} size={size} spacing={size * 0.16} turn={90} color={GILT}>{volume.name.toUpperCase()}</Words>
      ) : null}
      {figures ? <Words x={x + w / 2} y={y + h - 9} align="centre" w={w + 16} face={face.poster} size={figure} color="#F8E9BE">{figures}</Words> : null}
    </Arrive>
  );
});

/** A date on a card, in a brass holder pinned to the shelf. */
function Ticket({ x, y, text }: { x: number; y: number; text: string }) {
  if (!text) return null;
  const w = 126;
  const said = wrapToFit(text, face.hand, { width: w - 26, size: 18.5, least: 13, lines: 1 });
  return (
    <>
      <Art box={[x - 2, y - 1, w + 6, 30]}>
        <Defs>
          <LinearGradient id="shelfHolder" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFF1BC" />
            <Stop offset="0.5" stopColor="#D9AE4E" />
            <Stop offset="1" stopColor="#8C661C" />
          </LinearGradient>
        </Defs>
        <Rect x={x + 1.6} y={y + 2} width={w} height={24} rx={2} fill="#2A1808" opacity={0.45} />
        <Rect x={x} y={y} width={w} height={24} rx={2} fill="url(#shelfHolder)" />
        <Rect x={x + 9} y={y + 3} width={w - 18} height={18} fill="#8C661C" />
        <Rect x={x + 10} y={y + 4} width={w - 20} height={17} fill="#F8F0D9" />
        <Rect x={x + 10} y={y + 4} width={w - 20} height={2} fill="#000" opacity={0.18} />
        {[x + 4.5, x + w - 4.5].map((cx) => (
          <G key={cx}>
            <Circle cx={cx} cy={y + 12} r={2} fill="#8C661C" />
            <Path d={`M${cx - 1.200} ${y + 11.200}l2.400 1.600`} stroke="#4A3208" strokeWidth={0.7} />
          </G>
        ))}
      </Art>
      <Words x={x + w / 2} y={y + 18} align="centre" w={w} face={face.hand} size={said.size} color="#2B2A4C">{said.lines[0]}</Words>
    </>
  );
}
