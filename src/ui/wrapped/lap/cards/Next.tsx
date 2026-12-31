/**
 * What comes next: the things at the top of the person's lists, laid out by
 * the door as if for the morning. A shelf with a peg rail: a slate hung on a
 * peg, a scarf with a luggage label, a book with a ribbon and its tag, cards
 * stood on the shelf, and the doormat with the year on it. Everything on a
 * peg swings in, and swings again when poked.
 *
 * Nothing here is invented about a thing: each carries only its title and
 * the name of its list.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one thing or five: the slate always carries one; then the scarf's label,
 *    the book's tag, a card on the right of the shelf and a card on the left.
 *    What has nothing to carry is still there, plain: the scarf, the book and
 *    the keys are the hallway's own;
 *  - which thing goes where: something to eat or drink goes on the slate (or,
 *    with none, the first thing that suits nothing else), a ground on the
 *    scarf, a book on the book with its title on the spine, when those are
 *    in use; the rest fill what is left, in order;
 *  - a long title: two lines on a label, three on the slate, smaller before
 *    it is cut short;
 *  - no year in the headline: the mat says NEXT;
 *  - a short phone: the whole hallway wall shrinks together.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { Circle, Defs, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { inWords } from '@/core/wrapped/words';

import { Knit, Shade, Weave } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, stuff, wobble, wrapToFit } from '../tokens';

export const NEXT_INK = ink.onLight;
const WALL = '#73878D';

type Thing = StatOf<'next'>['data']['next'][number];
type Carrier = 'slate' | 'scarf' | 'book' | 'right' | 'left';
const ORDER: readonly Carrier[] = ['slate', 'scarf', 'book', 'right', 'left'];
const SUITS: Partial<Record<NonNullable<Thing['cast']['topic']>, Carrier>> = { restaurant: 'slate', recipe: 'slate', pub: 'slate', ground: 'scarf', book: 'book' };

/** Which thing goes on what. The slate is never left empty. */
function laidOut(things: readonly Thing[]): Partial<Record<Carrier, Thing>> {
  const out: Partial<Record<Carrier, Thing>> = {};
  const rest = things.slice(0, ORDER.length);
  const take = (at: number, carrier: Carrier) => {
    out[carrier] = rest[at];
    rest.splice(at, 1);
  };
  const suited = (carrier: Carrier) => rest.findIndex(({ cast }) => cast.topic !== null && SUITS[cast.topic] === carrier);
  // Something for the table if there is one; if not, the first thing that has no better place of its own.
  const plain = rest.findIndex(({ cast }) => cast.topic === null || SUITS[cast.topic] === undefined);
  if (rest.length > 0) take(suited('slate') >= 0 ? suited('slate') : Math.max(0, plain), 'slate');
  for (const carrier of ['scarf', 'book'] as const) {
    const at = suited(carrier);
    // Only when the plain order would have reached this carrier anyway, so nothing nearer the front is left bare.
    if (at >= 0 && rest.length >= ORDER.indexOf(carrier)) take(at, carrier);
  }
  for (const carrier of ORDER) if (!out[carrier] && rest.length > 0) take(0, carrier);
  return out;
}

export function Next({ stat, place }: CardProps<'next'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 2900);
  return <Hallway stage={stage} clock={clock} stat={stat} />;
}

const Hallway = memo(function Hallway({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'next'> }) {
  const { next, year } = stat.data;
  const on = useMemo(() => laidOut(next), [next]);
  const tall = Math.max(0, Math.min(1, (stage.clear - 620) / 170));
  const over = stage.top + OVER;
  const floor = stage.bottom - (74 + 26 * tall);
  const caption = { lead: stat.line, size: 16 };
  const captionBottom = floor - 28 - 16;
  const captionTop = captionBottom - captionOf(caption).height;
  const room = captionTop - 12 - (over + 84);
  const k = Math.max(0.62, Math.min(1, room / 436));
  // What is spare on a tall phone is shared above the shelf and below the scarf.
  const groupTop = over + 84 + Math.max(0, room - 436 * k) * 0.4;
  const wall: { box: Box; view: Box } = { box: [196.5 - 196.5 * k, groupTop, 393 * k, 436 * k], view: [0, 206, 393, 436] };
  const mat = { top: floor + 18, high: stage.bottom - floor - 30 };
  const lists = next.length;
  const sub = lists === 1 ? 'Top of its list, and still waiting.' : `Top of ${inWords(lists)} lists, and still waiting.`;
  const onMat = year === undefined ? 'NEXT' : String(year);
  const lettering = Math.min(34, mat.high * 0.52);

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.22}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="nextWall" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#A5B8BA" />
              <Stop offset="1" stopColor="#8296A0" />
            </LinearGradient>
            <RadialGradient id="nextLit" cx="14%" cy="4%" r="110%">
              <Stop offset="0" stopColor="#FFF7DA" stopOpacity={0.42} />
              <Stop offset="0.55" stopColor="#fff" stopOpacity={0} />
              <Stop offset="1" stopColor="#1D2C33" stopOpacity={0.3} />
            </RadialGradient>
            <Pattern id="nextBoards" width={393} height={26} patternUnits="userSpaceOnUse">
              <Rect width={393} height={26} fill="#8A6A48" />
              <Path d="M0 .7h393" stroke="#4A341C" strokeWidth={1.4} />
              <Path d="M0 2.100h393" stroke="#C9A77C" strokeOpacity={0.4} strokeWidth={1} />
            </Pattern>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#nextWall)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#nextLit)" />
          {/* Skirting and boards. */}
          <Rect x={-stage.left} y={floor - 28} width={stage.span} height={28} fill="#E9E3D2" />
          <Rect x={-stage.left} y={floor - 28} width={stage.span} height={2} fill="#fff" opacity={0.8} />
          <Rect x={-stage.left} y={floor - 20} width={stage.span} height={1.2} fill="#B5AB92" />
          <Rect x={-stage.left} y={floor - 2} width={stage.span} height={3} fill="#8F866E" />
          <Rect x={-stage.left} y={floor} width={stage.span} height={stage.h - floor} fill="url(#nextBoards)" />
          <Rect x={-stage.left} y={floor} width={stage.span} height={14} fill="#000" opacity={0.12} />
          <Rect x={-stage.left} y={floor} width={stage.span} height={7} fill="#000" opacity={0.12} />
        </Room>
      }>
      <Arrive clock={clock} kind="rise" at={100} box={[20, over - 18, 353, 100]}>
        <Over x={32} y={over} color="#1D2C33">{stat.headline}</Over>
        <Words x={31} y={over + 48} face={face.book} size={33} spacing={-0.8} color="#1D2C33">Laid out by the door.</Words>
        <Words x={32} y={over + 77} face={face.bookItalic} size={16.5} color="#2A3F46">{sub}</Words>
      </Arrive>

      <Part {...wall}>
        <Art>
          {/* Shadows thrown on the wall, then the shelf and the peg rail. */}
          <Rect x={66} y={312} width={58} height={300} fill="#1D2C33" opacity={0.14} />
          <Rect x={70} y={316} width={50} height={292} fill="#1D2C33" opacity={0.1} />
          <Rect x={12} y={290} width={369} height={14} fill="#1D2C33" opacity={0.14} />
          <Rect x={14} y={290} width={365} height={9} fill="#1D2C33" opacity={0.14} />
          <Rect x={18} y={288} width={357} height={32} rx={1.5} fill="#DDD6C2" />
          <Rect x={18} y={318} width={357} height={2.5} fill="#A89E84" />
          <Rect x={18} y={288} width={357} height={6} fill="#000" opacity={0.1} />
          <Rect x={8} y={278} width={377} height={10} rx={1.5} fill="#F1ECDD" />
          <Rect x={8} y={278} width={377} height={1.6} fill="#fff" />
          <Rect x={8} y={286} width={377} height={2} fill="#B5AB92" />
        </Art>

        {on.left ? <Propped clock={clock} at={900} thing={on.left} x={26} turn={-5} /> : null}
        {on.right ? <Propped clock={clock} at={800} thing={on.right} x={268} turn={4} /> : null}

        {/* A book flat on the shelf. */}
        <Arrive clock={clock} kind="drop" at={550} pivot="bottom" box={[118, 246, 142, 34]}>
          <Art>
            <Defs>
              <Weave />
            </Defs>
            <Rect x={122} y={251} width={134} height={27} rx={1.5} fill="#2F5D50" />
            <Rect x={122} y={251} width={134} height={27} rx={1.5} fill="url(#lapWeave)" />
            <Rect x={122} y={251} width={134} height={2} fill="#fff" opacity={0.25} />
            <Rect x={122} y={275} width={134} height={3} fill="#000" opacity={0.3} />
            <Path d="M134 252v25M138 252v25M240 252v25M244 252v25" stroke="#E0BE6A" strokeWidth={1.2} />
            {on.book?.cast.topic === 'book' ? null : <Path d="M189 259l5.500 5.500-5.500 5.500-5.500-5.500z" fill="none" stroke="#E0BE6A" strokeWidth={1.1} />}
          </Art>
          {on.book?.cast.topic === 'book' ? <Spine title={on.book.title} /> : null}
        </Arrive>
        {on.book ? (
          <Hung clock={clock} at={700} box={[112, 276, 100, 130]} pivot={[151, 278]} hit={[116, 352, 92, 52]}>
            <Art>
              <Path d="M148 278v62l3 -6 3 6v-62z" fill="#B3202F" />
              <Path d="M148 278v62" stroke="#fff" strokeOpacity={0.25} strokeWidth={1} />
              <Path d="M151 338q-2 12 2 22" stroke="#E6D8B4" strokeWidth={1} fill="none" />
              <G transform="rotate(-4 160 378)">
                <Path d="M122.500 372.500l10-10h72v36h-72l-10-10z" fill="#1D2C33" opacity={0.28} />
                <Path d="M120 370l10-10h72v36h-72l-10-10z" fill="#E6CB94" />
                <Circle cx={132} cy={378} r={4.5} fill="#B4433A" />
                <Circle cx={132} cy={378} r={1.9} fill="#8296A0" />
              </G>
            </Art>
            <Tag thing={on.book} x={170} y={378} w={58} size={17} turn={-4} about={[160, 378]} />
          </Hung>
        ) : null}

        {/* A claret and blue scarf on the first peg. */}
        <Hung clock={clock} at={200} box={[48, 286, 190, 356]} pivot={[85, 304]} hit={on.scarf ? [52, 300, 176, 330] : [52, 300, 66, 330]}>
          <Art>
            <Defs>
              <Knit />
            </Defs>
            <Path d="M56 318q0-26 29-26t29 26v6h-58z" fill={stuff.woolClaret} />
            {TAILS.map(([x, y, h, colour], at) => (
              <Rect key={at} x={x} y={y} width={30} height={h} fill={colour} />
            ))}
            {FRINGE.map(([d, colour], at) => (
              <Path key={at} d={d} stroke={colour} strokeWidth={2.4} strokeLinecap="round" />
            ))}
            <Path d="M56 318q0-26 29-26t29 26v298h-30v-50h-28z" fill="url(#lapKnit)" />
            <Path d="M85 300v316" stroke="#000" strokeOpacity={0.28} strokeWidth={2} />
            <Rect x={56} y={304} width={6} height={262} fill="#000" opacity={0.14} />
            <Rect x={107} y={304} width={7} height={312} fill="#000" opacity={0.2} />
            <Path d="M58 314q4-18 27-19" stroke="#fff" strokeOpacity={0.25} strokeWidth={2} fill="none" />
            {on.scarf ? (
              <>
                <Path d="M112 452q10 0 14 12" stroke="#E6D8B4" strokeWidth={1.1} fill="none" />
                <G transform="rotate(5 170 482)">
                  <Path d="M122.500 481l11-11h90v44h-90l-11-11z" fill="#1D2C33" opacity={0.28} />
                  <Path d="M120 478l11-11h90v44h-90l-11-11z" fill="#E6CB94" />
                  <Circle cx={133} cy={489} r={5} fill="#B4433A" />
                  <Circle cx={133} cy={489} r={2.1} fill="#8296A0" />
                </G>
              </>
            ) : null}
          </Art>
          {on.scarf ? <Tag thing={on.scarf} x={180} y={489} w={72} size={20} turn={5} about={[170, 482]} /> : null}
        </Hung>

        {/* The door keys on the second. */}
        <Hung clock={clock} at={450} box={[185, 300, 40, 60]} pivot={[205, 304]} hit={[185, 306, 40, 52]}>
          <Art>
            <Circle cx={205} cy={320} r={8} fill="none" stroke="#C9CDD0" strokeWidth={1.8} />
            <Circle cx={205} cy={320} r={8} fill="none" stroke="#6F767B" strokeWidth={0.6} />
            <G transform="rotate(8 205 328)">
              <Circle cx={205} cy={333} r={5} fill="#C9A04A" />
              <Circle cx={205} cy={333} r={1.8} fill="#8296A0" />
              <Path d="M203.500 337h3v15h-1.500v-3h-1.500v-3h1.500v-2h-1.500z" fill="#C9A04A" />
            </G>
            <G transform="rotate(-14 205 328)">
              <Rect x={200} y={328} width={10} height={20} rx={3} fill="#8A4B2A" />
              <Rect x={201.2} y={329.2} width={7.6} height={17.6} rx={2.2} fill="none" stroke="#D9A873" strokeWidth={0.6} strokeDasharray="1.4 1.4" />
            </G>
          </Art>
        </Hung>

        {/* A small slate on the third. */}
        <Hung clock={clock} at={950} box={[250, 300, 134, 224]} pivot={[314, 304]} hit={[256, 366, 116, 150]}>
          <Art>
            <Defs>
              <LinearGradient id="nextWood" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#8A5C33" />
                <Stop offset="0.5" stopColor="#6B4427" />
                <Stop offset="1" stopColor="#4E2F18" />
              </LinearGradient>
              <RadialGradient id="nextSlate" cx="40%" cy="30%" r="90%">
                <Stop offset="0" stopColor="#2B3A36" />
                <Stop offset="1" stopColor="#182220" />
              </RadialGradient>
            </Defs>
            <Shade x={258} y={374} w={116} h={140} rx={3} far={8} color="#1D2C33" strength={0.36} />
            <Path d="M314 306L272 374M314 306L356 374" stroke="#E6D8B4" strokeWidth={1.2} fill="none" />
            <Rect x={256} y={372} width={116} height={140} rx={3} fill="url(#nextWood)" />
            <Rect x={256} y={372} width={116} height={2} fill="#D9A873" opacity={0.7} />
            <Rect x={263} y={379} width={102} height={126} fill="url(#nextSlate)" />
            <Path d="M270 392q30-7 60 2M286 470q36 8 70-4M272 428q20-5 34 1" stroke="#fff" strokeOpacity={0.045} strokeWidth={9} strokeLinecap="round" fill="none" />
          </Art>
          {on.slate ? <Chalked thing={on.slate} /> : null}
        </Hung>

        {/* The pegs, in front of what hangs on them. */}
        <Art box={[60, 290, 280, 36]}>
          <Defs>
            <RadialGradient id="nextPeg" cx="36%" cy="30%" r="80%">
              <Stop offset="0" stopColor="#F0D3A0" />
              <Stop offset="0.5" stopColor="#C59A62" />
              <Stop offset="1" stopColor="#7E5A30" />
            </RadialGradient>
          </Defs>
          {[85, 205, 314].map((x) => (
            <G key={x}>
              <Circle cx={x + 2.5} cy={311} r={9.5} fill="#1D2C33" opacity={0.28} />
              <Circle cx={x} cy={304} r={9.5} fill="url(#nextPeg)" stroke="#5E4020" strokeWidth={0.7} />
              <Circle cx={x - 2.5} cy={301} r={2.6} fill="#fff" opacity={0.35} />
            </G>
          ))}
        </Art>
      </Part>

      <Arrive clock={clock} kind="rise" at={1900} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption x={32} bottom={captionBottom} {...caption} color="#14242A" soft="#2A3F46" />
      </Arrive>

      {/* The doormat. */}
      <Arrive clock={clock} kind="rise" at={1800} box={[50, mat.top - 6, 293, mat.high + 16]}>
        <Art>
          <Defs>
            <Pattern id="nextCoir" width={5} height={5} patternUnits="userSpaceOnUse">
              <Path d="M0 1.200h2.400M2.600 3.700h2.400" stroke="#5A3F14" strokeOpacity={0.5} strokeWidth={1.2} />
              <Path d="M1 3.600h1.400M3.600 1.100h1.400" stroke="#F3D9A0" strokeOpacity={0.35} strokeWidth={1} />
            </Pattern>
          </Defs>
          <Shade x={59} y={mat.top + 1} w={277} h={mat.high} rx={3} far={4} strength={0.4} />
          <Rect x={58} y={mat.top} width={277} height={mat.high} rx={3} fill="#B08A4E" />
          <Rect x={58} y={mat.top} width={277} height={mat.high} rx={3} fill="url(#nextCoir)" />
          <Rect x={66} y={mat.top + 7} width={261} height={mat.high - 14} rx={1} fill="none" stroke="#5A3F14" strokeWidth={2.6} opacity={0.65} />
        </Art>
        <Words x={205} y={mat.top + mat.high / 2 + lettering * 0.36} align="centre" face={face.poster} size={lettering} spacing={14} color="#4A3210" opacity={0.8}>{onMat}</Words>
      </Arrive>
    </Card>
  );
});

/** Something on a peg: it swings in, and swings again when poked. */
function Hung({ clock, at, box, pivot, hit, children }: { clock: Clock; at: number; box: Box; pivot: readonly [number, number]; hit: Box; children: ReactNode }) {
  const swing = usePoke('swing');
  return (
    <>
      <Arrive clock={clock} kind="sway" at={at} pivot={pivot} box={box}>
        <Part box={box} pivot={pivot} style={swing.style}>
          {children}
        </Part>
      </Arrive>
      <Poke box={hit} onPoke={swing.poke} />
    </>
  );
}

/** A list's name in small capitals, closed up before it is cut. `spacing` is in stage points, as it is drawn. */
const listOf = (thing: Thing, w: number, size: number, open: number) => {
  const name = thing.cast.listTitle.toUpperCase();
  const fit = (spacing: number) => ({ ...wrapToFit(name, face.over, { width: w, size, least: size - 1.2, lines: 1, spacing: spacing / size }), spacing });
  return [open, open * 0.6, open * 0.3].map(fit).find(({ lines }) => !lines[0].endsWith('…')) ?? fit(open * 0.3);
};

/** What is written on a luggage label: the thing in pen, and its list in small capitals. */
function Tag({ thing, x, y, w, size, turn, about }: { thing: Thing; x: number; y: number; w: number; size: number; turn: number; about: readonly [number, number] }) {
  const title = wrapToFit(thing.title, face.hand, { width: w, size, least: size * 0.62, lines: 2, single: size * 0.74 });
  const list = listOf(thing, w, 7.2, 1.2);
  const two = title.lines.length > 1;
  // The label is drawn turned about a point; the words are set straight in a part turned the same way.
  return (
    <Part box={[about[0] - 70, about[1] - 40, 140, 80]} style={{ transform: [{ rotate: `${turn}deg` }] }}>
      {title.lines.map((line, at) => (
        <Words key={at} x={x} y={y + (two ? -6 + at * title.size * 0.98 : 0)} align="centre" w={w + 16} face={face.hand} size={title.size} color="#33230E">{line}</Words>
      ))}
      <Words x={x + 0.6} y={y + (two ? title.size * 0.98 + 3 : 12)} align="centre" w={w + 16} face={face.over} size={list.size} spacing={list.spacing} color="#7A5A2A">{list.lines[0]}</Words>
    </Part>
  );
}

/** The slate's chalk: the thing in three lines at most, a flourish, and its list. */
function Chalked({ thing }: { thing: Thing }) {
  const title = wrapToFit(thing.title, face.italic, { width: 92, size: 21, least: 13, lines: 3, single: 15.5 });
  const leading = title.size * 1.2;
  const block = title.lines.length * leading;
  const top = 379 + (96 - block - 14) / 2;
  const list = listOf(thing, 90, 7.6, 1.6);
  return (
    <>
      {title.lines.map((line, at) => (
        <Words key={at} x={314} y={top + (at + 1) * leading - title.size * 0.3} align="centre" w={104} face={face.italic} size={title.size} color="#F4F1E6" opacity={0.94}>{line}</Words>
      ))}
      <Art box={[270, top + block + 2, 88, 14]}>
        <Path d={`M284 ${top + block + 10}q8-5 15 0t15 0 15 0 15 0`} stroke="#9FB3A8" strokeWidth={1.3} fill="none" strokeLinecap="round" />
      </Art>
      <Words x={314.8} y={494} align="centre" w={104} face={face.over} size={list.size} spacing={list.spacing} color="#9FB3A8">{list.lines[0]}</Words>
    </>
  );
}

/** A book's title, in gilt on its spine. */
function Spine({ title }: { title: string }) {
  const text = wrapToFit(title.toUpperCase(), face.engravedBold, { width: 92, size: 10, least: 6.5, lines: 1, spacing: 0.18 });
  return (
    <Words x={189.9} y={265 + text.size * 0.36} align="centre" w={100} face={face.engravedBold} size={text.size} spacing={text.size * 0.18} color="#E0BE6A">{text.lines[0]}</Words>
  );
}

/** A card stood on the shelf, leaning on the wall. */
function Propped({ clock, at, thing, x, turn }: { clock: Clock; at: number; thing: Thing; x: number; turn: number }) {
  const w = x < 100 ? 88 : 100;
  const title = wrapToFit(thing.title, face.hand, { width: w - 16, size: 18, least: 12, lines: 2, single: 14 });
  const list = listOf(thing, w - 14, 6.8, 1.2);
  const two = title.lines.length > 1;
  return (
    <Arrive clock={clock} kind="drop" at={at} turn={turn} pivot="bottom" box={[x - 4, 212, w + 8, 66]}>
      <Art>
        <Rect x={x + 2.5} y={218} width={w} height={60} fill="#1D2C33" opacity={0.22} />
        <Rect x={x} y={216} width={w} height={62} fill="#FBF8EE" />
        <Rect x={x} y={216} width={w} height={62} fill="none" stroke="#B9B29C" strokeWidth={0.6} />
        <Path d={`M${x + 7} 227h${w - 14}`} stroke="#B3202F" strokeWidth={1} opacity={0.7} />
        <Path d={`M${x + 7} 265h${w - 14}`} stroke="#9DB4C0" strokeWidth={0.7} />
      </Art>
      {title.lines.map((line, n) => (
        <Words key={n} x={x + w / 2} y={(two ? 242 : 250) + n * title.size * 0.98} align="centre" w={w} face={face.hand} size={title.size} color="#33230E">{line}</Words>
      ))}
      <Words x={x + w / 2 + 0.6} y={274} align="centre" w={w} face={face.over} size={list.size} spacing={list.spacing} color="#7A5A2A">{list.lines[0]}</Words>
    </Arrive>
  );
}

/** The scarf's two tails in stripes: the left one stops at 566, the right at 616. */
const TAILS: [x: number, y: number, h: number, colour: string][] = [
  [56, 566],
  [84, 616],
].flatMap(([x, end]) =>
  Array.from({ length: Math.ceil((end - 304) / 26) }, (_, at): [number, number, number, string] => {
    const y = 304 + at * 26;
    return [x, y, Math.min(26.6, end - y), at % 2 ? stuff.woolSky : stuff.woolClaret];
  }),
);

const FRINGE: [d: string, colour: string][] = [
  [56, 566],
  [84, 616],
].flatMap(([x, y], side) =>
  Array.from({ length: 8 }, (_, at): [string, string] => [
    `M${(x + 2 + at * 3.7).toFixed(1)} ${y - 1}l${((wobble(at + side * 9, 5) - 0.5) * 4).toFixed(1)} ${(15 + wobble(at + side * 9, 6) * 6).toFixed(1)}`,
    at % 2 ? stuff.woolSky : stuff.woolClaret,
  ]),
);
