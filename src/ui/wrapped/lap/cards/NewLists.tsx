/**
 * The lists begun: a greenhouse on a damp morning, and a potted seedling for
 * every new list, its name on the pot. The headline is written with a finger
 * in the mist on the glass. Every leaf on a plant is one thing done on that
 * list, so the busiest list is the bushiest.
 *
 * The seedlings come up one after another. A poke sets them nodding.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one list: a single big pot, with the first thing done on it on a seed
 *    packet beside it;
 *  - up to three on one shelf, six on two, nine on three; past nine the last
 *    place is a tray of cells marked "and 4 more";
 *  - a list with a great deal on it stops at sixteen leaves, and then nothing
 *    says that the leaves can be counted;
 *  - a long name takes two lines on its pot, gets smaller, then is cut.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';

import { Pool, Shade } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, widthOf, wobble, wrapToFit } from '../tokens';

export const NEW_LISTS_INK = ink.onLight;
const GLASS = '#CFDCCB';
const MOST = 9;
const LEAVES = 16;

/** A pot's own drawing: 100 across the rim, 84 tall, its foot at y 0, the plant above it. */
const POT_W = 104;
const POT_H = 84;

type Begun = StatOf<'new-lists'>['data']['lists'][number];
interface Pot {
  name: string;
  leaves: number;
  more?: boolean;
}

function potsOf(lists: readonly Begun[]): Pot[] {
  const pots = lists.map(({ cast, added }) => ({ name: cast.listTitle, leaves: Math.min(added, LEAVES) }));
  if (pots.length <= MOST) return pots;
  return [...pots.slice(0, MOST - 1), { name: `and ${pots.length - MOST + 1} more`, leaves: 6, more: true }];
}

/** How far a plant stands above the soil. */
const heightOf = (leaves: number) => 26 + Math.min(leaves, LEAVES) * 6.4;

export function NewLists({ stat, place, wrapped }: CardProps<'new-lists'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 2700);
  return <Glasshouse stage={stage} clock={clock} stat={stat} label={wrapped.period.label} />;
}

const Glasshouse = memo(function Glasshouse({ stage, clock, stat, label }: { stage: Stage; clock: Clock; stat: StatOf<'new-lists'>; label: string }) {
  const { lists } = stat.data;
  const counted = lists.every(({ added }) => added <= LEAVES) && lists.length <= MOST;
  const said = sentences(stat.line);
  const caption = { lead: said.lead, rest: said.rest || (counted ? `A leaf for everything done on ${lists.length === 1 ? 'it' : 'them'}.` : '') };
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const wall = captionTop - 22;

  const plan = useMemo(() => {
    const pots = potsOf(lists);
    const one = pots.length === 1;
    const across = one ? 1 : pots.length === 2 || pots.length === 4 ? 2 : 3;
    const down = Math.ceil(pots.length / across);
    // With a single shelf there is glass to spare, and the words take it.
    const words = wrapToFit(stat.headline, face.hand, { width: 326, size: down === 1 && stage.clear > 700 ? 78 : 54, least: 26, lines: 2, ...(down === 1 && stage.clear > 700 ? {} : { single: 38 }) });
    const wordsTop = stage.top + OVER + 12;
    const wordsBottom = wordsTop + words.lines.length * words.size * 0.95 + 12;
    const shelves = Array.from({ length: down }, (_, row) => pots.slice(row * across, (row + 1) * across));
    const tallest = shelves.map((row) => POT_H + heightOf(Math.max(...row.map(({ leaves }) => leaves))) + 14);
    const room = wall - wordsBottom - down * 17;
    const wide = (one ? 175 : (393 - 40) / across - 8) / POT_W;
    const k = Math.min(wide, room / tallest.reduce((a, b) => a + b, 0), one ? 2 : 1.5);
    const spare = Math.max(0, room - k * tallest.reduce((a, b) => a + b, 0));
    // From the bottom shelf up, what is spare is shared between them.
    let y = wall - 17;
    const feet: number[] = [];
    for (let row = down - 1; row >= 0; row--) {
      feet[row] = y;
      y -= tallest[row] * k + 17 + (down > 1 ? spare / (down + 0.5) : 0);
    }
    // A shelf for the greenhouse's own things, where there is a wall of glass left over.
    const gap = down === 1 ? feet[0] - tallest[0] * k - wordsBottom : 0;
    const spare2 = gap > 118 ? wordsBottom + 24 + Math.min(104, gap - 40) : null;
    return { shelves, feet, k, across, one, words, wordsTop, transom: wordsBottom + 6, idle: spare2 };
  }, [lists, stat.headline, stage, wall]);
  const { shelves, feet, k, across, one, words, wordsTop, transom, idle } = plan;
  const nod = usePoke('wob');

  return (
    <Card stage={stage} spoken={stat.spoken} ground={GLASS} grain={0.2} wall={<Glass stage={stage} wall={wall} transom={transom} />}>
      <Over y={stage.top + OVER} color="#2C4A3A">{`Sown in ${label}`}</Over>
      <Arrive clock={clock} kind="fade" at={150} box={[20, wordsTop, 353, words.lines.length * words.size + 50]}>
        {/* Letters wiped out of the mist: dark where the garden shows, a bright edge where the wet has gathered. */}
        {words.lines.map((line, at) => {
          const y = wordsTop + words.size * (0.82 + at * 0.95);
          return (
            <Part key={at} box={[30, y - words.size, 340, words.size * 1.5]}>
              <Words x={31.4} y={y + 1.6} face={face.hand} size={words.size} color="#F5FAEF">{line}</Words>
              <Words x={30} y={y} face={face.hand} size={words.size} color="#456B54">{line}</Words>
            </Part>
          );
        })}
        <Drips floor={transom - 6} line={words.lines[words.lines.length - 1]} size={words.size} y={wordsTop + words.size * (0.82 + (words.lines.length - 1) * 0.95)} />
      </Arrive>

      {idle === null ? null : (
        <>
          <Staging stage={stage} y={idle} last={false} />
          <Idle y={idle} />
        </>
      )}
      {shelves.map((row, at) => (
        <Staging key={at} stage={stage} y={feet[at]} last={at === shelves.length - 1} />
      ))}
      {shelves.map((row, r) =>
        row.map((pot, c) => {
          const step = 361 / across;
          // A short last row stands in the middle of its shelf.
          const x = one ? 122 : 16 + (361 - row.length * step) / 2 + (c + 0.5) * step;
          const at = r * across + c;
          return <Potted key={at} clock={clock} at={at} pot={pot} x={x} foot={feet[r]} k={k} nod={nod.style} />;
        }),
      )}
      {one ? <Packet clock={clock} first={lists[0].first.title} foot={feet[0]} room={Math.min(1.12, k * 0.62)} /> : null}

      <Arrive clock={clock} kind="rise" at={1900} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#F6F2DC" soft="#C4D3B8" />
      </Arrive>
      <Poke box={[20, feet[0] - (POT_H + 60) * k, one ? 210 : 353, (POT_H + 60) * k]} onPoke={nod.poke} />
    </Card>
  );
});

/** One seedling in its pot. The pot is simply there; what is in it comes up. */
const Potted = memo(function Potted({ clock, at, pot, x, foot, k, nod }: { clock: Clock; at: number; pot: Pot; x: number; foot: number; k: number; nod: ReturnType<typeof usePoke>['style'] }) {
  const tall = heightOf(pot.leaves);
  const view: Box = [-60, -POT_H - tall - 22, 120, POT_H + tall + 30];
  const box: Box = [x + view[0] * k, foot + view[1] * k, view[2] * k, view[3] * k];
  const grown: Box = [-60, -POT_H - tall - 22, 120, tall + 34];
  const start = 350 + at * 120;
  const style = useAnimatedStyle(() => {
    const e = easeOut(span(clock.value, start, 1100));
    return { opacity: e > 0.02 ? 1 : 0, transform: [{ scaleX: 0.35 + 0.65 * e }, { scaleY: 0.04 + 0.96 * e }] };
  });
  const name = useMemo(() => wrapToFit(pot.name, face.hand, { width: 60, size: 19, least: 10, lines: 2, single: 14.5 }), [pot.name]);
  const clay = CLAY[at % CLAY.length];
  return (
    <Part box={box} view={view}>
      <Art box={[-60, -POT_H - 8, 120, POT_H + 18]}>
        <Defs>
          <LinearGradient id={`newClay${at % CLAY.length}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={clay[1]} />
            <Stop offset="0.34" stopColor={clay[0]} />
            <Stop offset="0.7" stopColor={clay[1]} />
            <Stop offset="1" stopColor={clay[2]} />
          </LinearGradient>
        </Defs>
        <Pool cx={5} cy={1} rx={43} ry={4.5} color="#2B3A22" strength={0.55} />
        <Path d="M-41 -64L-32 -3Q-31 0 -27 0H27Q31 0 32 -3L41 -64Z" fill={`url(#newClay${at % CLAY.length})`} />
        {/* Lime bloom and the damp line. */}
        <Path d="M-38 -44q20 7 40 3t36 1l-4 24q-20 -5 -36 0t-32 -2z" fill="#F7E3CE" opacity={0.13} />
        <Path d="M-40.5 -61H40.5L39.5 -54Q0 -48 -39.5 -54Z" fill="#4A1F0D" opacity={0.3} />
        <Rect x={-48} y={-81} width={96} height={20} rx={3} fill={`url(#newClay${at % CLAY.length})`} />
        <Path d="M-46 -80h92" stroke="#FFE1C4" strokeOpacity={0.65} strokeWidth={1.5} strokeLinecap="round" />
        <Path d="M-47 -62h94" stroke="#4A1F0D" strokeOpacity={0.35} strokeWidth={1.2} />
        <Ellipse cx={0} cy={-80.5} rx={45} ry={4.6} fill="#5A3322" />
        <Ellipse cx={0} cy={-80} rx={42} ry={3.7} fill="#35241A" />
        {SOIL.map(([cx, cy, r], n) => (
          <Circle key={n} cx={cx} cy={cy} r={r} fill={n % 3 ? '#5B4330' : '#8B7458'} />
        ))}
        {/* The paper label round it. */}
        <Path d="M-37 -49Q0 -43 37 -49L33.5 -19Q0 -13 -33.5 -19Z" fill="#2B1A0E" opacity={0.25} transform="translate(0.8 1.6)" />
        <Path d="M-37 -49Q0 -43 37 -49L33.5 -19Q0 -13 -33.5 -19Z" fill="#F7F0DA" />
        <Path d="M-34.6 -46.2Q0 -40.4 34.6 -46.2L31.6 -21.4Q0 -15.8 -31.6 -21.4Z" fill="none" stroke="#7D9A63" strokeWidth={0.9} />
        <Path d="M20 -46.5L37 -49L33.5 -19L19 -17Z" fill="#2B1A0E" opacity={0.07} />
      </Art>
      {name.lines.map((line, n) => (
        <Words key={n} x={0} y={(name.lines.length > 1 ? -32.4 : -30.5) + name.size * 0.31 + (n - (name.lines.length - 1) / 2) * name.size * 0.88} align="centre" w={90} face={face.hand} size={name.size} color="#2E3B24">{line}</Words>
      ))}
      <Part box={grown} pivot={[0, -80]} style={style}>
        <Part box={grown} pivot={[0, -80]} style={nod}>
          <Plant leaves={pot.leaves} kind={pot.more ? 3 : at % 3} seed={at} />
        </Part>
      </Part>
    </Part>
  );
});

const CLAY = [
  ['#E09A6C', '#C47446', '#8C4524'],
  ['#D98F6A', '#B9683F', '#7F3D22'],
  ['#E3A57C', '#CB8052', '#93502C'],
] as const;

const SOIL = Array.from({ length: 15 }, (_, at) => [-36 + at * 5.1 + wobble(at, 1) * 3, -80.5 + wobble(at, 2) * 2.2 - 0.8, 0.7 + wobble(at, 3)] as const);

/** A leaf from the origin, pointing right and a little up, about 24 long: three kinds of plant. */
const LEAF = [
  ['M0 0C4 -10 15 -13 25 -7C19 2 8 5 0 0Z', 'M1 -0.5Q12 -5 23 -6.8'],
  ['M0 0C3 -8 10 -12 17 -11C24 -10 25 -3 20 1C14 5 5 4 0 0Z', 'M1 -0.3Q10 -5 19 -5.5'],
  ['M0 0C8 -8 19 -11 30 -12C24 -3 12 3 0 0Z', 'M1 -0.3Q14 -4 28 -11'],
] as const;
const GREENS = [
  ['#6FA044', '#4F7F35', '#B7D67F'],
  ['#5E9B5A', '#3F7A48', '#A8D597'],
  ['#86A83F', '#5F8530', '#D0DE84'],
] as const;

/** A seedling with this many leaves, one either side in turn, from the soil at (0, -80). */
const Plant = memo(function Plant({ leaves, kind, seed }: { leaves: number; kind: number; seed: number }) {
  const tall = heightOf(leaves);
  if (kind === 3) {
    // The tray's: a row of small ones for the lists there was no room to name.
    return (
      <Art box={[-60, -POT_H - tall - 22, 120, tall + 34]}>
        {[-32, -16, 0, 16, 32].map((x, at) => (
          <G key={x} transform={`translate(${x} -80)`}>
            <Path d={`M0 0q${at % 2 ? 2 : -2} -9 0 -${16 + at * 2 - (at > 2 ? 5 : 0)}`} stroke="#6E8F45" strokeWidth={2} fill="none" />
            <G transform={`translate(0 -${16 + at * 2 - (at > 2 ? 5 : 0)}) scale(0.62)`}>
              <Path d={LEAF[1][0]} fill="#6FA044" />
              <Path d={LEAF[1][0]} fill="#4F7F35" transform="scale(-1 1)" />
            </G>
          </G>
        ))}
      </Art>
    );
  }
  const [lit, deep, vein] = GREENS[kind];
  const lean = (wobble(seed, 8) - 0.5) * 16;
  const at = (t: number) => [lean * t * t, -80 - tall * t] as const;
  return (
    <Art box={[-60, -POT_H - tall - 22, 120, tall + 34]}>
      <Path d={`M-1 -79Q${lean * 0.1 - 1} ${-80 - tall * 0.5} ${lean} ${-80 - tall}`} stroke={deep} strokeWidth={3.4} strokeLinecap="round" fill="none" />
      <Path d={`M-1.7 -79Q${lean * 0.1 - 1.7} ${-80 - tall * 0.5} ${lean - 0.7} ${-80 - tall}`} stroke={vein} strokeWidth={1} strokeLinecap="round" strokeOpacity={0.8} fill="none" />
      {Array.from({ length: leaves }, (_, n) => {
        const t = leaves === 1 ? 1 : 0.2 + (0.8 * n) / (leaves - 1);
        const [x, y] = at(t);
        const side = n % 2 ? -1 : 1;
        // The last leaf stands up at the tip.
        const tip = n === leaves - 1;
        const size = (1.22 - t * 0.42) * (0.92 + wobble(n + seed * 7, 3) * 0.2) * (leaves > 9 ? 0.92 : 1.05);
        const turn = tip ? -62 : (wobble(n + seed * 5, 4) - 0.5) * 26 - t * 16;
        return (
          <G key={n} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(side * size).toFixed(2)} ${size.toFixed(2)}) rotate(${turn.toFixed(0)})`}>
            <Path d={LEAF[kind][0]} fill={side > 0 ? lit : deep} />
            <Path d={LEAF[kind][1]} stroke={vein} strokeWidth={0.9} strokeOpacity={0.75} fill="none" />
          </G>
        );
      })}
    </Art>
  );
});

/** Where the wet has run down from a letter or two. */
function Drips({ line, size, y, floor }: { line: string; size: number; y: number; floor: number }) {
  const wide = widthOf(line, face.hand, size);
  return (
    <Art box={[20, y - 10, 353, 70]}>
      {[0.12, 0.47, 0.83].map((k, at) => {
        const x = 30 + wide * k;
        const far = Math.min(floor - y, [30, 46, 22][at]);
        return (
          <G key={at}>
            <Path d={`M${x} ${y + 2}q1.5 ${far * 0.5} 0 ${far}`} stroke="#7FA08A" strokeWidth={1.5} strokeLinecap="round" fill="none" opacity={0.75} />
            <Circle cx={x} cy={y + far + 2.5} r={2.3} fill="#8FB09A" />
            <Circle cx={x - 0.7} cy={y + far + 1.7} r={0.8} fill="#fff" />
          </G>
        );
      })}
    </Art>
  );
}

/** A slatted shelf across the greenhouse, `y` its top. */
const Staging = memo(function Staging({ stage, y, last }: { stage: Stage; y: number; last: boolean }) {
  const [left, wide] = [-stage.left, stage.span];
  return (
    <Art box={[left, y - 8, wide, 40]}>
      <Defs>
        <LinearGradient id="newPlank" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#D9BE8E" />
          <Stop offset="0.3" stopColor="#B99763" />
          <Stop offset="1" stopColor="#8A6A3E" />
        </LinearGradient>
      </Defs>
      <Rect x={left} y={y - 5} width={wide} height={6} fill="#CDB184" />
      <Path d={`M${left} ${y - 2.5}h${wide}`} stroke="#8A6A3E" strokeWidth={1} strokeOpacity={0.7} />
      <Rect x={left} y={y + 1} width={wide} height={11} fill="url(#newPlank)" />
      <Path d={`M${left} ${y + 1.6}h${wide}`} stroke="#F6E3BC" strokeWidth={1.2} />
      <Path d={`M${left} ${y + 6}q60 -3 130 0t150 1 180 -2 220 2 300 -1 400 0`} stroke="#7A5A31" strokeOpacity={0.4} strokeWidth={0.8} fill="none" />
      {last ? null : (
        <>
          <Rect x={left} y={y + 12} width={wide} height={6} fill="#33503E" opacity={0.2} />
          <Rect x={left} y={y + 12} width={wide} height={2.5} fill="#33503E" opacity={0.25} />
          {[24, 362].map((x) => (
            <Path key={x} d={`M${x} ${y + 12}h7v18l-7 -6z`} fill="#F4F3E6" stroke="#9DB09C" strokeWidth={0.8} />
          ))}
        </>
      )}
    </Art>
  );
});

/** What a greenhouse has about it: a watering can, a ball of twine and a few empty pots on their sides. */
const Idle = memo(function Idle({ y }: { y: number }) {
  return (
    <Art box={[20, y - 96, 353, 104]}>
      <Defs>
        <LinearGradient id="newZinc" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#7E8D8E" />
          <Stop offset="0.3" stopColor="#DDE6E4" />
          <Stop offset="0.62" stopColor="#A3B1B0" />
          <Stop offset="1" stopColor="#65757A" />
        </LinearGradient>
        <LinearGradient id="newStack" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E6A67B" />
          <Stop offset="0.5" stopColor="#C47446" />
          <Stop offset="1" stopColor="#86431F" />
        </LinearGradient>
        <RadialGradient id="newTwine" cx="36%" cy="30%" r="80%">
          <Stop offset="0" stopColor="#EBD6A3" />
          <Stop offset="1" stopColor="#A98848" />
        </RadialGradient>
      </Defs>
      <G transform={`translate(0 ${y})`}>
        <Pool cx={92} cy={0} rx={46} ry={3.6} color="#2B3A22" strength={0.5} />
        {/* The can: spout and rose, body, hoops, handle. */}
        <Path d="M66 -14L36 -52L41 -55L72 -30Z" fill="url(#newZinc)" />
        <Path d="M28 -47L44 -62L47 -57L34 -44Z" fill="#93A2A2" />
        <Path d="M28 -47L44 -62" stroke="#E9F0EE" strokeWidth={2} strokeLinecap="round" />
        <Path d="M50 -41L78 -52" stroke="#7E8D8E" strokeWidth={2.4} />
        <Path d="M124 -50Q150 -48 143 -24Q139 -11 124 -9" stroke="#6E7E80" strokeWidth={5} fill="none" />
        <Path d="M124 -51Q149 -49 142 -25" stroke="#CBD6D4" strokeWidth={1.4} fill="none" />
        <Path d="M66 -56H124L127 0H63Z" fill="url(#newZinc)" />
        <Path d="M64.5 -40H125.5M63.6 -14H126.3" stroke="#5F6F73" strokeWidth={1.4} />
        <Path d="M64.5 -38.6H125.5M63.6 -12.6H126.3" stroke="#F2F7F5" strokeOpacity={0.6} strokeWidth={1} />
        <Ellipse cx={95} cy={-56} rx={29} ry={4.4} fill="#4B5A5E" />
        <Path d="M66 -56a29 4.4 0 0 1 58 0" fill="none" stroke="#E2EAE8" strokeWidth={1.4} />
        <Path d="M71 -57Q78 -90 95 -90T119 -57" stroke="#6E7E80" strokeWidth={4.6} fill="none" />
        <Path d="M71 -58Q78 -91.5 95 -91.5" stroke="#D5DFDD" strokeWidth={1.3} fill="none" />
        {/* Twine, with its end trailing over the edge. */}
        <Pool cx={193} cy={0} rx={20} ry={3} color="#2B3A22" strength={0.5} />
        <Circle cx={192} cy={-17} r={17.5} fill="url(#newTwine)" />
        <Path d="M176 -22Q190 -8 208 -22M177 -14Q192 0 208 -13M180 -29Q192 -18 205 -29M184 -32Q176 -16 186 -1M194 -34Q186 -16 196 0M203 -30Q198 -14 204 -5" stroke="#8C6D34" strokeOpacity={0.6} strokeWidth={1.1} fill="none" />
        <Path d="M206 -7q12 6 14 9t-2 14q-3 6 1 11" stroke="#CDB277" strokeWidth={1.8} strokeLinecap="round" fill="none" />
        {/* Pots, one inside another. */}
        <Pool cx={300} cy={0} rx={54} ry={3.6} color="#2B3A22" strength={0.5} />
        <Path d="M284 -49L352 -40V-10L284 -1Z" fill="url(#newStack)" />
        {[272, 259, 246].map((x) => (
          <G key={x} transform={`translate(${x} 0)`}>
            <Path d="M14 -49v48" stroke="#4A1F0D" strokeOpacity={0.45} strokeWidth={2.4} />
            <Rect x={0} y={-52} width={13} height={52} rx={2.5} fill="url(#newStack)" />
            <Path d="M1.6 -49v46" stroke="#FFD9B8" strokeOpacity={0.5} strokeWidth={1.2} />
          </G>
        ))}
        <Ellipse cx={246} cy={-26} rx={5} ry={25.5} fill="#6B3218" />
        <Ellipse cx={247.5} cy={-26} rx={3.4} ry={21.5} fill="#3C1A0C" />
      </G>
    </Art>
  );
});

/** For a single list: a seed packet leant beside the pot, with the first thing done on it. */
function Packet({ clock, first, foot, room }: { clock: Clock; first: string; foot: number; room: number }) {
  const title = useMemo(() => wrapToFit(first, face.bookItalic, { width: 92, size: 19, least: 11, lines: 4, single: 16 }), [first]);
  const view: Box = [0, 0, 122, 172];
  const box: Box = [240, foot - 170 * room, 122 * room, 172 * room];
  return (
    <Arrive clock={clock} kind="drop" at={1100} turn={5} pivot="bottom" box={box}>
      <Part box={box} view={view}>
        <Art>
          <Shade x={6} y={6} w={110} h={162} rx={2} far={7} color="#2B3A22" strength={0.4} />
          <Rect x={6} y={6} width={110} height={164} rx={2} fill="#F4E9C8" />
          <Rect x={6} y={6} width={110} height={11} fill="#E3D3A6" />
          <Path d="M6 17h110" stroke="#B9A574" strokeWidth={0.8} strokeDasharray="2.5 2" />
          <Rect x={12} y={23} width={98} height={140} fill="none" stroke="#2F6A4C" strokeWidth={1.4} />
          <Rect x={12} y={23} width={98} height={20} fill="#2F6A4C" />
          <G transform="translate(61 156)">
            <Path d="M0 0V-34" stroke="#4F7F35" strokeWidth={2.4} />
            {[-8, -17, -26].map((y, at) => (
              <G key={y} transform={`translate(0 ${y}) scale(${at % 2 ? -0.82 : 0.82} 0.82)`}>
                <Path d={LEAF[1][0]} fill={at % 2 ? '#4F7F35' : '#6FA044'} />
              </G>
            ))}
            <Path d="M0 -32c-9 -4 -9 -14 0 -18c9 4 9 14 0 18z" fill="#D2503A" />
            <Path d="M0 -32c-4 -4 -4 -12 0 -18" stroke="#F3A48C" strokeWidth={1.2} fill="none" />
          </G>
          <Path d="M100 6h16v164h-16z" fill="#2B1A0E" opacity={0.06} />
        </Art>
        <Words x={61.8} y={37} align="centre" w={110} face={face.over} size={10.5} spacing={1.8} color="#F4E9C8">FIRST ON IT</Words>
        {title.lines.map((line, at) => (
          <Words key={at} x={61} y={74 - ((title.lines.length - 1) * title.size * 1.1) / 2 + title.size * 0.34 + at * title.size * 1.1} align="centre" w={104} face={face.bookItalic} size={title.size} color="#2A3B27">{line}</Words>
        ))}
      </Part>
    </Arrive>
  );
}

/** Misted panes in white bars, the garden a blur behind them, and the painted boards below. */
const Glass = memo(function Glass({ stage, wall, transom }: { stage: Stage; wall: number; transom: number }) {
  const [left, wide] = [-stage.left, stage.span];
  const bars = useMemo(() => {
    const from = Math.floor((left - 12) / 123);
    return Array.from({ length: Math.ceil(wide / 123) + 2 }, (_, at) => 12 + (from + at) * 123);
  }, [left, wide]);
  const garden = useMemo(
    () =>
      Array.from({ length: Math.ceil(wide / 40) + 2 }, (_, at) => ({
        x: left + at * 40 + wobble(at, 3) * 24,
        y: wall - 40 - wobble(at, 5) * 190,
        r: 38 + wobble(at, 7) * 42,
        fill: ['#8FB184', '#A9C48F', '#7FA583', '#C3CF97'][at % 4],
      })),
    [left, wide, wall],
  );
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="newMist" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E3EBDD" />
          <Stop offset="0.5" stopColor="#CBDAC5" />
          <Stop offset="1" stopColor="#A9C2A4" />
        </LinearGradient>
        <RadialGradient id="newSun" cx="86%" cy="6%" r="80%">
          <Stop offset="0" stopColor="#FFF9DC" stopOpacity={0.95} />
          <Stop offset="1" stopColor="#FFF9DC" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="newBar" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.55" stopColor="#F0F1E6" />
          <Stop offset="1" stopColor="#B4C2B0" />
        </LinearGradient>
        <Pattern id="newBoards" width={30} height={200} patternUnits="userSpaceOnUse">
          <Rect width={30} height={200} fill="#34513F" />
          <Path d="M.6 0v200" stroke="#1D3126" strokeWidth={1.4} />
          <Path d="M2 0v200" stroke="#6C8E76" strokeOpacity={0.4} strokeWidth={0.9} />
        </Pattern>
        <Pattern id="newWet" width={61} height={67} patternUnits="userSpaceOnUse">
          {DROPS.map(([cx, cy, r], at) => (
            <G key={at}>
              <Circle cx={cx} cy={cy} r={r} fill="#6F947B" opacity={0.3} />
              <Circle cx={cx - r * 0.3} cy={cy - r * 0.35} r={r * 0.42} fill="#fff" opacity={0.8} />
            </G>
          ))}
        </Pattern>
      </Defs>
      <Rect x={left} width={wide} height={wall} fill="url(#newMist)" />
      {garden.map(({ x, y, r, fill }, at) => (
        <G key={at} opacity={0.2}>
          <Circle cx={x} cy={y} r={r * 1.15} fill={fill} />
          <Circle cx={x} cy={y} r={r * 0.8} fill={fill} />
        </G>
      ))}
      <Rect x={left} width={wide} height={wall} fill="url(#newSun)" />
      <Rect x={left} width={wide} height={wall} fill="url(#newWet)" opacity={0.65} />
      {/* The laps of the panes, then the bars. */}
      {[0.32, 0.7].map((k, at) => (
        <G key={at}>
          <Rect x={left} y={transom + (wall - transom) * k} width={wide} height={1.4} fill="#7E9E88" opacity={0.7} />
          <Rect x={left} y={transom + (wall - transom) * k + 1.4} width={wide} height={2} fill="#fff" opacity={0.65} />
        </G>
      ))}
      {bars.map((x) => (
        <G key={x}>
          <Rect x={x + 5} y={transom} width={5} height={wall - transom} fill="#4D6E58" opacity={0.16} />
          <Rect x={x - 5} y={transom} width={10} height={wall - transom} fill="url(#newBar)" />
        </G>
      ))}
      {/* Over them one long light, whole, with room to write on it. */}
      <Rect x={left} y={transom + 9} width={wide} height={6} fill="#4D6E58" opacity={0.16} />
      <Rect x={left} y={transom - 3} width={wide} height={12} fill="#F4F5EA" />
      <Rect x={left} y={transom - 3} width={wide} height={1.6} fill="#fff" />
      <Rect x={left} y={transom + 7} width={wide} height={2} fill="#A9BAA6" />
      <Rect x={left} y={0} width={wide} height={stage.top * 0.35} fill="#F4F4EA" />
      <Rect x={left} y={stage.top * 0.35} width={wide} height={2} fill="#9DB09C" />
      <Rect x={left} y={wall} width={wide} height={stage.h - wall} fill="url(#newBoards)" />
      <Rect x={left} y={wall - 5} width={wide} height={14} fill="#000" opacity={0.22} />
      <Rect x={left} y={wall + 9} width={wide} height={9} fill="#000" opacity={0.12} />
    </Room>
  );
});

const DROPS = Array.from({ length: 17 }, (_, at) => [wobble(at, 21) * 57 + 2, wobble(at, 22) * 63 + 2, 0.5 + wobble(at, 23) ** 3 * 1.9] as const);
