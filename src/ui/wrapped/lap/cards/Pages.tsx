/**
 * Pages: the year's books in a pile on a window sill, seen from the side, the
 * thickest with its title on it and a ribbon in its place.
 *
 * They are put down one on another, a pair of reading glasses goes on top,
 * and the ribbon drops over the edge with its tag. Poked, the pile sways.
 *
 * The pile is to scale: the engine gives the pages of them all and of the
 * thickest, and how many there were. The rest share what is left between
 * them, near enough evenly, and carry no titles.
 *
 * How it copes with what a year can hold (see also the README):
 *  - two books: a short pile, with the flowers beside it to keep it company;
 *  - many: thinner books, and past thirty one is drawn for several, which a
 *    pencilled note says;
 *  - a long title: small capitals that shrink, then are cut; on a spine too
 *    thin for any, the tag carries it instead;
 *  - a short phone: a lower pile, all to its own scale.
 */
import { Fragment, memo, useMemo } from 'react';
import { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { count as counted, inWords } from '@/core/wrapped/words';

import { Pool, Weave } from '../bits';
import { Art, Caption, captionOf, Card, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, widthOf, wobble, wrapToFit } from '../tokens';

export const PAGES_INK = ink.onLight;
const WALL = '#DDAA9C';
const INK = '#4B1A22';
const MOST = 30;
const PILE = 158;

export function Pages({ stat, place }: CardProps<'pages'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3200);
  return <Sill stage={stage} clock={clock} stat={stat} />;
}

interface Book {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: number;
  thickest: boolean;
}

/** The pile from the sill up. */
function piled({ pages, count, thickest }: StatOf<'pages'>['data'], sill: number, room: number) {
  const each = Math.ceil(count / MOST);
  const drawn = Math.ceil(count / each);
  const scale = Math.min(room / pages, 84 / thickest.pages);
  const rest = drawn > 1 ? (pages - thickest.pages) / (drawn - 1) : 0;
  // Some a little thicker, some a little thinner, none thicker than the thickest, and all of them adding up.
  const lean = drawn > 1 ? Math.min(0.42, Math.max(0, thickest.pages / Math.max(rest, 1) - 1)) : 0;
  const waves = Array.from({ length: Math.max(0, drawn - 1) }, (_, at) => wobble(at, 51) - 0.5);
  const mean = waves.reduce((sum, one) => sum + one, 0) / Math.max(1, waves.length);
  const where = drawn > 2 ? 1 : 0;
  const books: Book[] = [];
  let y = sill;
  let other = 0;
  for (let at = 0; at < drawn; at++) {
    const top = at === where;
    const h = (top ? thickest.pages : rest * (1 + lean * (waves[other++] - mean))) * scale;
    const w = top ? 246 : 196 + wobble(at, 52) * 44;
    books.push({ x: PILE + (wobble(at, 53) - 0.5) * 22, y, w, h, kind: top ? -1 : at, thickest: top });
    y -= h;
  }
  return { books, each, top: y };
}

const Sill = memo(function Sill({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'pages'> }) {
  const { thickest } = stat.data;
  const caption = { ...sentences(stat.line), size: 17, softSize: 15.5 };
  const captionBottom = stage.bottom - 14;
  const sill = captionBottom - captionOf(caption).height - 74;
  const title = stage.top + (stage.clear > 690 ? 92 : 76);
  const room = sill - title - 72;
  const { books, each, top } = useMemo(() => piled(stat.data, sill, room), [stat.data, sill, room]);
  const sway = usePoke('wob');
  const soft = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.sin(sway.poked.value * Math.PI * 5) * (1 - sway.poked.value) * 1.3}deg` }] }));
  const lot = Math.ceil(books.length / 9);
  const lots = useMemo(() => Array.from({ length: Math.ceil(books.length / lot) }, (_, at) => books.slice(at * lot, at * lot + lot)), [books, lot]);
  const pace = Math.min(230, 1500 / lots.length);
  const last = 300 + lots.length * pace;
  const fat = books.find((book) => book.thickest)!;
  const crown = books[books.length - 1];

  return (
    <Card stage={stage} spoken={stat.spoken} ground={WALL} grain={0.24} wall={<Window stage={stage} sill={sill} />}>
      <Title clock={clock} y={title} headline={stat.headline} />
      <Flowers clock={clock} sill={sill} room={sill - title - 30} />
      <Part box={[PILE - 140, top - 30, 280, sill - top + 34]} pivot="bottom" style={soft}>
        {lots.map((some, at) => {
          const [low, high] = [some[0], some[some.length - 1]];
          return (
            <Arrive key={at} clock={clock} kind="drop" at={300 + at * pace} box={[PILE - 140, high.y - high.h - 3, 280, low.y - high.y + high.h + 8]}>
              <Art>
                <Defs>
                  <Weave />
                  <LinearGradient id="pagesRound" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#fff" stopOpacity={0.34} />
                    <Stop offset="0.24" stopColor="#fff" stopOpacity={0.08} />
                    <Stop offset="0.6" stopColor="#000" stopOpacity={0} />
                    <Stop offset="1" stopColor="#000" stopOpacity={0.42} />
                  </LinearGradient>
                  <LinearGradient id="pagesEdge" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor="#D9C6A0" />
                    <Stop offset="0.1" stopColor="#F6EBD0" />
                    <Stop offset="0.85" stopColor="#EFE1C0" />
                    <Stop offset="1" stopColor="#BFA777" />
                  </LinearGradient>
                </Defs>
                {some.map((book) => (
                  <Bound key={book.y} book={book} />
                ))}
              </Art>
              {some.includes(fat) ? <Spine book={fat} title={thickest.title} /> : null}
            </Arrive>
          );
        })}
        <Arrive clock={clock} kind="drop" at={last + 80} box={[crown.x - 50, top - 28, 100, 34]}>
          <Glasses x={crown.x} y={top} />
        </Arrive>
      </Part>
      <Ribbon clock={clock} at={last + 150} book={fat} sill={sill} pages={counted(thickest.pages, 'page')} title={fat.h < 13 ? thickest.title : null} />
      <Poke box={[PILE - 90, Math.max(top - 20, title + 20), 180, Math.max(70, sill - Math.max(top - 20, title + 20))]} onPoke={sway.poke} />
      {each > 1 ? <Words x={34} y={sill + 42} w={200} face={face.hand} size={15.5} color={INK}>{`one drawn for every ${inWords(each)}`}</Words> : null}
      <Arrive clock={clock} kind="rise" at={last + 300} box={[0, captionBottom - 100, 393, 108]}>
        <Caption bottom={captionBottom} {...caption} color={INK} soft="#6B343A" />
      </Arrive>
    </Card>
  );
});

/** The headline set like a title page: the figure large, the words under a swelled rule. */
function Title({ clock, y, headline }: { clock: Clock; y: number; headline: string }) {
  const [, value = headline, rest = ''] = /^([\d,]+)\s+(.*)$/.exec(headline) ?? [];
  const size = sizeToFit(value, face.form, 210, 92, 48);
  const small = 27;
  const [w, w2] = [widthOf(value, face.form, size), widthOf(rest, face.formItalic, small)];
  const beside = w + 14 + w2 <= 340;
  const x = 30;
  return (
    <Arrive clock={clock} kind="rise" at={0} box={[20, y - size, 353, size + 50]}>
      <Words x={x + 1.4} y={y + 1.8} face={face.form} size={size} color="#F6D9CB" opacity={0.75}>{value}</Words>
      <Words x={x} y={y} face={face.form} size={size} color={INK}>{value}</Words>
      <Words x={x + w + 14} y={y} w={200} face={face.formItalic} size={beside ? small : sizeToFit(rest, face.formItalic, 330 - w, small, 15)} color="#7A2B34">{rest}</Words>
      <Art box={[20, y + 8, 353, 24]}>
        <Path d={`M32 ${y + 20}q80-2.600 156-.6 80-2 172 .6-92 2.600-172 .8-76 1.800-156-.8z`} fill={INK} />
        <Path d={`M196 ${y + 13.500}l6.500 6.500-6.500 6.500-6.500-6.500z`} fill={WALL} stroke={INK} strokeWidth={1.3} />
        <Circle cx={196} cy={y + 20} r={1.8} fill={INK} />
      </Art>
    </Arrive>
  );
}

const Window = memo(function Window({ stage, sill }: { stage: Stage; sill: number }) {
  const [x, w] = [-stage.left, stage.span];
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="pagesWall" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#D79C8E" />
          <Stop offset="0.5" stopColor="#E3B5A5" />
          <Stop offset="1" stopColor="#C98C80" />
        </LinearGradient>
        <LinearGradient id="pagesSill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F8F0E2" />
          <Stop offset="1" stopColor="#DCCBB6" />
        </LinearGradient>
      </Defs>
      <Rect x={x} width={w} height={stage.h} fill="url(#pagesWall)" />
      {/* Late sun through the panes opposite, and the shadow of a branch in it. */}
      <G transform={`translate(${60} ${sill - 470}) skewY(12)`}>
        {[0, 1].flatMap((i) => [0, 1, 2].map((j) => <Rect key={`${i}${j}`} x={i * 150} y={j * 138} width={138} height={126} fill="#FFE9C4" opacity={0.36} />))}
        {[
          [20, 330, -52, 1.1],
          [66, 292, -20, 1],
          [104, 236, -64, 1.15],
          [148, 208, -18, 0.95],
          [186, 150, -70, 1.1],
          [226, 126, -26, 1],
          [256, 70, -66, 0.9],
          [52, 344, 34, 0.95],
          [128, 260, 40, 1.05],
          [206, 180, 34, 0.95],
        ].map(([lx, ly, turn, k]) => (
          <Path key={lx} d="M0 0Q14-17 46-12 32 9 0 0z" fill="#A9594C" opacity={0.24} transform={`translate(${lx} ${ly}) rotate(${turn}) scale(${k})`} />
        ))}
        <Path d="M-10 368Q120 268 290 40" stroke="#A9594C" strokeOpacity={0.24} strokeWidth={4} fill="none" />
      </G>
      {/* The sill, its nosing, and the shadow under it. */}
      <Rect x={x} y={sill - 14} width={w} height={14} fill="#7A3A34" opacity={0.12} />
      <Rect x={x} y={sill} width={w} height={26} fill="url(#pagesSill)" />
      <Rect x={x} y={sill} width={w} height={1.8} fill="#fff" />
      <Rect x={x} y={sill + 14} width={w} height={1} fill="#B79F86" opacity={0.6} />
      <Rect x={x} y={sill + 24} width={w} height={3} fill="#A58B74" />
      <Rect x={x} y={sill + 27} width={w} height={12} fill="#6B2F2C" opacity={0.2} />
      <Rect x={x} y={sill + 27} width={w} height={6} fill="#6B2F2C" opacity={0.2} />
    </Room>
  );
});

/** Cloths and papers the unnamed ones are bound in: the board, and what is stamped on it. */
const BINDINGS: [cloth: string, tool: string][] = [
  ['#2F5D50', '#E0BE6A'],
  ['#8C2F39', '#F0D9A0'],
  ['#E3D3AE', '#7A2B34'],
  ['#24486B', '#D9C48A'],
  ['#C9822F', '#4A2408'],
  ['#5B3A5E', '#E0BE6A'],
  ['#3E4A3A', '#D9C48A'],
  ['#B7553D', '#F8E7C6'],
];

/** One book lying flat, its spine to the room or its pages. */
function Bound({ book: { x, y, w, h, kind, thickest } }: { book: Book }) {
  const [l, t] = [x - w / 2, y - h];
  const [cloth, tool] = thickest ? ['#7A1524', '#EFCB74'] : BINDINGS[kind % BINDINGS.length];
  const board = Math.min(3.4, h * 0.14);
  const shadow = <Rect x={l + 5} y={y - 1} width={w} height={3.4} fill="#2C0D10" opacity={0.28} />;
  // One in three lies with its pages to the room.
  if (!thickest && kind % 3 === 2) {
    const leaves = Math.max(2, Math.floor((h - board * 2) / 2.3));
    return (
      <G>
        {shadow}
        <Rect x={l} y={t} width={w} height={h} rx={1.2} fill={cloth} />
        <Rect x={l + 3.500} y={t + board} width={w - 5} height={h - board * 2} fill="url(#pagesEdge)" />
        {Array.from({ length: leaves }, (_, at) => (
          <Path key={at} d={`M${l + 4} ${(t + board + ((at + 0.6) * (h - board * 2)) / leaves).toFixed(1)}q${w * 0.3} ${((wobble(at, 61) - 0.5) * 1.1).toFixed(1)} ${w * 0.5} 0t${w * 0.48} 0`} stroke="#A58A58" strokeOpacity={0.5} strokeWidth={0.6} fill="none" />
        ))}
        <Rect x={l} y={t} width={w} height={0.9} fill="#fff" opacity={0.4} />
        <Rect x={l + 3.500} y={t + board} width={w - 5} height={Math.min(2, h * 0.1)} fill="#3A2208" opacity={0.24} />
      </G>
    );
  }
  const bands = h > 15 ? [0.09, 0.14, 0.86, 0.91] : [0.1, 0.9];
  return (
    <G>
      {shadow}
      <Rect x={l} y={t} width={w} height={h} rx={Math.min(3, h * 0.18)} fill={cloth} />
      <Rect x={l} y={t} width={w} height={h} rx={Math.min(3, h * 0.18)} fill="url(#lapWeave)" opacity={0.8} />
      {bands.map((k) => (
        <Rect key={k} x={l + w * k} y={t + 0.4} width={thickest ? 2.6 : 1.6} height={h - 0.8} fill={tool} opacity={0.92} />
      ))}
      {thickest ? (
        <>
          {/* Raised bands and a little gilt between them. */}
          {[0.025, 0.955].map((k) => (
            <Rect key={k} x={l + w * k} y={t} width={5} height={h} fill="#A3303C" />
          ))}
          <Rect x={l + w * 0.165} y={t + h * 0.12} width={w * 0.67} height={h * 0.76} rx={1.4} fill="#3F0913" opacity={0.5} />
          <Rect x={l + w * 0.165} y={t + h * 0.12} width={w * 0.67} height={h * 0.76} rx={1.4} fill="none" stroke={tool} strokeWidth={h > 24 ? 1.2 : 0.7} />
          {h > 30 ? <Path d={`M${l + w * 0.063} ${y - h / 2}l4.500-7 4.500 7-4.500 7zM${l + w * 0.898} ${y - h / 2}l4.500-7 4.500 7-4.500 7z`} transform="translate(-1.400 0)" fill={tool} /> : null}
        </>
      ) : h > 11 ? (
        <Tooling x={x} y={y - h / 2} h={h} kind={kind} color={tool} />
      ) : null}
      <Rect x={l} y={t} width={w} height={h} rx={Math.min(3, h * 0.18)} fill="url(#pagesRound)" />
    </G>
  );
}

/** What stands where a title would be on the ones the engine does not name. */
function Tooling({ x, y, h, kind, color }: { x: number; y: number; h: number; kind: number; color: string }) {
  const r = Math.min(8, h * 0.3);
  switch (kind % 5) {
    case 0:
      return <Path d={`M${x - 42} ${y}h28M${x + 14} ${y}h28M${x} ${y - r}l${r} ${r}-${r} ${r}-${r}-${r}z`} stroke={color} strokeWidth={1.3} fill="none" />;
    case 1:
      return <Path d={`M${x - 54} ${y - r * 0.5}h108M${x - 54} ${y + r * 0.5}h108`} stroke={color} strokeWidth={1.5} />;
    case 3:
      return (
        <G>
          {[-44, -22, 0, 22, 44].map((dx) => (
            <Circle key={dx} cx={x + dx} cy={y} r={r * 0.42} fill={dx ? 'none' : color} stroke={color} strokeWidth={1.2} />
          ))}
        </G>
      );
    case 4:
      return <Path d={`M${x - 58} ${y}${`q7.250-${r.toFixed(1)} 14.500 0t14.500 0`.repeat(4)}`} stroke={color} strokeWidth={1.4} fill="none" />;
    default:
      return <Rect x={x - 48} y={y - r} width={96} height={r * 2} fill={color} opacity={0.85} />;
  }
}

/** The thickest one's title, in gilt. */
function Spine({ book: { x, y, w, h }, title }: { book: Book; title: string }) {
  if (h < 13) return null;
  const two = h > 50;
  const text = wrapToFit(title.toUpperCase(), face.engravedBold, { width: w * 0.6, size: Math.min(23, h * 0.42), least: 7.5, lines: h > 62 ? 3 : two ? 2 : 1, spacing: 0.07, single: 13 });
  const leading = text.size * 1.14;
  const base = y - h / 2 + text.size * 0.36 - ((text.lines.length - 1) * leading) / 2;
  return (
    <>
      {text.lines.map((line, at) => (
        <Fragment key={at}>
          <Words x={x + 0.6} y={base + at * leading + 1} align="centre" w={w} face={face.engravedBold} size={text.size} spacing={text.size * 0.07} color="#1F0408" opacity={0.8}>{line}</Words>
          <Words x={x} y={base + at * leading} align="centre" w={w} face={face.engravedBold} size={text.size} spacing={text.size * 0.07} color="#F4D584">{line}</Words>
        </Fragment>
      ))}
    </>
  );
}

/** The ribbon that keeps the place, over the edge of the sill, with a tag on the end of it. */
function Ribbon({ clock, at, book, sill, pages, title }: { clock: Clock; at: number; book: Book; sill: number; pages: string; title: string | null }) {
  const x = book.x + book.w / 2 - 34;
  const from = book.y - 1;
  const end = sill + 38;
  const box: Box = [x - 8, from, 28, end - from + 8];
  const open = useDerivedValue(() => easeOut(span(clock.value, at, 520)));
  const swing = usePoke('swing');
  const name = title ? wrapToFit(title, face.hand, { width: 116, size: 16, least: 11, lines: 1 }) : null;
  const w = Math.max(widthOf(pages, face.hand, 19), 62, name ? widthOf(name.lines[0], face.hand, name.size) : 0) + 34;
  const left = Math.min(x + 6 - 14, 378 - w);
  const tag: Box = [left, end - 6, w, name ? 52 : 40];
  return (
    <>
      <Unroll box={box} open={open} grow="down">
        <Art>
          <Path d={`M${x + 3} ${from}V${end}h9V${from}z`} fill="#2C0D10" opacity={0.2} />
          <Path d={`M${x} ${from}V${end + 4}l5-5 5 5V${from}z`} fill="#D9A22E" />
          <Path d={`M${x + 1.500} ${from}V${end}`} stroke="#FFE9A6" strokeWidth={1.4} opacity={0.85} />
          <Path d={`M${x + 8.500} ${from}V${end}`} stroke="#8A5C0E" strokeWidth={1.2} opacity={0.6} />
          <Rect x={x} y={from} width={10} height={3} fill="#5B3A06" opacity={0.35} />
          <Rect x={x} y={sill + 1} width={10} height={3} fill="#fff" opacity={0.35} />
          <Rect x={x} y={sill + 25} width={10} height={7} fill="#5B3A06" opacity={0.22} />
        </Art>
      </Unroll>
      <Arrive clock={clock} kind="fade" at={at + 380} box={tag} pivot={[x + 5, end - 6]}>
        <Part box={tag} pivot={[x + 5, end - 6]} style={swing.style}>
          <Art box={[left - 4, end - 10, w + 14, tag[3] + 14]}>
            <Rect x={left + 2.500} y={end - 1.500} width={w} height={tag[3] - 6} rx={2} fill="#2C0D10" opacity={0.24} />
            <Rect x={left} y={end - 5} width={w} height={tag[3] - 6} rx={2} fill="#FBF3DF" />
            <Rect x={left + 2.500} y={end - 2.500} width={w - 5} height={tag[3] - 11} rx={1} fill="none" stroke="#B3202F" strokeOpacity={0.5} strokeWidth={0.7} />
            <Circle cx={x + 5} cy={end - 1} r={2.4} fill="#7A3A34" />
          </Art>
          <Words x={left + w / 2 + 6} y={end + 8} align="centre" w={w} face={face.over} size={8} spacing={1.3} color="#8E2F27">THE THICKEST</Words>
          <Words x={left + w / 2} y={end + 24} align="centre" w={w + 6} face={face.hand} size={19} color="#33230E">{pages}</Words>
          {name ? <Words x={left + w / 2} y={end + 37} align="centre" w={w + 6} face={face.hand} size={name.size} color="#5C4326">{name.lines[0]}</Words> : null}
        </Part>
      </Arrive>
      <Poke box={[left, end - 6, w, tag[3]]} onPoke={swing.poke} />
    </>
  );
}

/** Reading glasses, folded, left on the last one. */
function Glasses({ x, y }: { x: number; y: number }) {
  return (
    <Art>
      <Ellipse cx={x + 2} cy={y - 0.5} rx={40} ry={2.2} fill="#2C0D10" opacity={0.3} />
      <Path d={`M${x - 36} ${y - 14}q30 9 66 8M${x + 36} ${y - 14}q-24 10-60 9`} stroke="#5B2A12" strokeWidth={2} strokeLinecap="round" fill="none" />
      {[-18, 18].map((dx) => (
        <G key={dx}>
          <Rect x={x + dx - 15} y={y - 21} width={30} height={20} rx={9.500} fill="#EAF4F2" opacity={0.42} />
          <Rect x={x + dx - 15} y={y - 21} width={30} height={20} rx={9.500} fill="none" stroke="#7A3F1C" strokeWidth={3.2} />
          <Path d={`M${x + dx - 13} ${y - 14}q1.500-6 8-6`} stroke="#E2A463" strokeWidth={1.1} strokeLinecap="round" fill="none" />
          <Path d={`M${x + dx - 6} ${y - 5}l9-12M${x + dx - 1} ${y - 5}l6-8`} stroke="#fff" strokeOpacity={0.75} strokeWidth={1.7} strokeLinecap="round" />
        </G>
      ))}
      <Path d={`M${x - 3.500} ${y - 13}q3.500-4 7 0`} stroke="#7A3F1C" strokeWidth={3} fill="none" />
    </Art>
  );
}

/** A jug with three stems in it. */
function Flowers({ clock, sill, room }: { clock: Clock; sill: number; room: number }) {
  const k = Math.min(1, room / 262);
  const swing = usePoke('wob');
  const box: Box = [338 - 60 * k, sill + 6 - 256 * k, 104 * k, 256 * k];
  return (
    <>
      <Arrive clock={clock} kind="fade" at={0} box={box} view={[0, 0, 104, 256]} pivot="bottom">
        <Part box={[0, 0, 104, 180]} pivot="bottom" style={swing.style}>
          <Art box={[-20, -10, 144, 200]}>
            <Path d="M54 184Q50 110 34 58M58 184q2-70 14-128M56 184q-2-90 2-160" stroke="#5E6F42" strokeWidth={2.2} fill="none" strokeLinecap="round" />
            {[
              [44, 104, -148, 1],
              [62, 118, -34, 1.1],
              [49, 134, 156, 0.9],
              [66, 88, -52, 0.8],
              [57, 74, -140, 0.8],
            ].map(([lx, ly, turn, s]) => (
              <Path key={lx} d="M0 0Q14-13 38-7 24 9 0 0z" fill="#6F8250" transform={`translate(${lx} ${ly}) rotate(${turn}) scale(${s})`} />
            ))}
            {/* Heads of cow parsley: fine stalks, and white at the end of each. */}
            {[
              [34, 58, -12, 1],
              [72, 56, 14, 0.9],
              [58, 26, 2, 1.1],
            ].map(([hx, hy, turn, s]) => (
              <G key={hx} transform={`translate(${hx} ${hy}) rotate(${turn}) scale(${s})`}>
                {[-60, -40, -20, 0, 20, 40, 60].map((a, n) => (
                  <G key={a} transform={`rotate(${a})`}>
                    <Path d="M0 0v-20" stroke="#7F9060" strokeWidth={0.9} />
                    {[
                      [0, -22, 3],
                      [-4, -20, 2.3],
                      [4, -20, 2.3],
                      [-2, -25, 2.2],
                      [2.500, -24.500, 2.2],
                    ].map(([dx, dy, r], m) => (
                      <Circle key={m} cx={dx} cy={dy} r={r} fill={(n + m) % 3 ? '#FFFBEF' : '#F1E3CB'} />
                    ))}
                  </G>
                ))}
              </G>
            ))}
          </Art>
        </Part>
        <Art box={[-10, 160, 130, 104]}>
          <Defs>
            <LinearGradient id="pagesJug" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#2E5F78" />
              <Stop offset="0.3" stopColor="#6FA3B5" />
              <Stop offset="0.62" stopColor="#4A8199" />
              <Stop offset="1" stopColor="#1F4459" />
            </LinearGradient>
            <RadialGradient id="pagesGlaze" cx="35%" cy="30%" r="40%">
              <Stop offset="0" stopColor="#fff" stopOpacity={0.7} />
              <Stop offset="1" stopColor="#fff" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Pool cx={62} cy={249} rx={36} ry={5} color="#2C0D10" strength={0.5} />
          <Path d="M80 188q24-4 21 20-3 20-25 24" stroke="#2E5F78" strokeWidth={6.5} fill="none" strokeLinecap="round" />
          <Path d="M81 187q21-3 18.500 19-2 14-15 20" stroke="#8FBCC9" strokeWidth={1.4} fill="none" strokeLinecap="round" />
          <Path d="M36 178q-6-4-9-3 5 6 7 16-14 14-14 32 0 26 22 26h28q22 0 22-26 0-20-14-34V178z" fill="url(#pagesJug)" />
          <Path d="M22 213q34 8 69 0M23 219q34 8 68 0" stroke="#F3E6CF" strokeWidth={2.2} fill="none" opacity={0.85} />
          <Path d="M36 178q-6-4-9-3 5 6 7 16-14 14-14 32 0 26 22 26h28q22 0 22-26 0-20-14-34V178z" fill="url(#pagesGlaze)" />
          <Path d="M29 176q26 7 49 2" stroke="#BCD9E0" strokeWidth={2.2} fill="none" strokeLinecap="round" />
        </Art>
      </Arrive>
      <Poke box={[338 - 40 * k, sill - 240 * k, 70 * k, 236 * k]} onPoke={swing.poke} />
    </>
  );
}
