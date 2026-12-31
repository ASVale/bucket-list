/**
 * The best score and the worst: the pub chalkboard. It is written up a line
 * at a time, best first, then the wooden spoon, and last the two of them on a
 * chalked line from nought to ten with the gap between them. A poke on the
 * ringed score rattles it; one on the duster makes it jump.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one thing on top, or several sharing it: one name large (two lines if it
 *    is long), two or three names a line each, or two names and "and 12 more";
 *  - scores close together: the gap is written above the line, and slides
 *    along so that it never runs off the board;
 *  - long names: smaller, then two lines (one for the spoon), then cut short;
 *  - a short phone: the ring and its score shrink first, then the space
 *    between the lines; the ledge and the caption keep their place.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { scoreText } from '@/core/wrapped';
import type { StatOf } from '@/core/wrapped';
import { inWords } from '@/core/wrapped/words';

import { Shade } from '../bits';
import { Art, Caption, captionOf, Card, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, widthOf, wobble, wrapToFit } from '../tokens';

export const SCORES_INK = ink.onDark;
const WALL = '#96503A';
const WHITE = '#F4F1E6';
const YELLOW = '#F3D98B';
const PINK = '#F1A9A0';
const SAGE = '#9FB3A8';

export function Scores({ stat, place, wrapped }: CardProps<'scores'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 4300);
  return <Board stage={stage} clock={clock} stat={stat} year={wrapped.period.year} />;
}

/** The names at the top of the board, each line with its size; `more` is how many it does not name. */
function namesOf({ highest, tops, topCount }: StatOf<'scores'>['data'], tall: number) {
  if (topCount <= 1) {
    const one = wrapToFit(highest.title, face.italic, { width: 292, size: 42 + 10 * tall, least: 21, lines: 3, single: 33 });
    return { ...one, more: 0 };
  }
  const shown = topCount <= 3 ? tops.slice(0, 3) : tops.slice(0, 2);
  const most = shown.length === 3 ? 27 + 7 * tall : 34 + 8 * tall;
  const size = Math.min(...shown.map(({ title }) => sizeToFit(title, face.italic, 292, most, 21)));
  return { size, lines: shown.map(({ title }) => wrapToFit(title, face.italic, { width: 292, size, least: size, lines: 1 }).lines[0]), more: topCount - shown.length };
}

const Board = memo(function Board({ stage, clock, stat, year }: { stage: Stage; clock: Clock; stat: StatOf<'scores'>; year?: number }) {
  const { highest, lowest, gap, rated, topCount } = stat.data;
  const tall = Math.max(0, Math.min(1, (stage.clear - 600) / 190));
  // When several share the top the headline is the news, and their names are already on the board.
  const said = sentences(stat.line);
  const words = topCount > 1 ? { lead: `${stat.headline}.`, rest: said.rest } : said;
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(words).height;
  const ledge = captionTop - 34;
  const boardTop = stage.top + 14;

  const low = scoreText(lowest.score ?? 0);
  const lowSize = 44;
  const lowWide = widthOf(low, face.display, lowSize);
  const loser = wrapToFit(lowest.title, face.italic, { width: 278 - lowWide - 16, size: 34, least: 15, lines: 2, single: 21 });
  const loserTwo = loser.lines.length > 1;

  // The spoon is drawn as a line under the name.
  const spoonAt = loserTwo ? loser.size * 2.500 + 9 : 53;

  const plan = useMemo(() => {
    const names = namesOf(stat.data, tall);
    const lead = names.size * 1.04;
    const title = names.lines.length * lead + (names.more ? 26 : 0) + 6;
    const fixed = 40 + title + 32 + 20 + 28 + spoonAt + 9 + 78;
    const inner = ledge - boardTop - 26;
    const k = Math.max(0.6, Math.min(1.12, (inner - fixed - 24) / 128));
    // What is left over is shared between the lines.
    const air = Math.max(0, Math.min(18, (inner - fixed - 128 * k) / 7));
    const y = boardTop + 14 + (inner - fixed - 128 * k - air * 7) / 2;
    const rows = [40, title, 128 * k, 32, 20, 28, spoonAt + 9, 78];
    // Each starts below all of those before it, with the same air between.
    const [headY, titleY, ringY, underY, waveY, spoonY, loserY, lineY] = rows.map((_, at) => rows.slice(0, at).reduce((sum, h) => sum + h + air, y));
    return { names, lead, k, head: headY, title: titleY, ring: ringY, under: underY, wave: waveY, spoon: spoonY, loser: loserY, line: lineY };
  }, [stat.data, tall, ledge, boardTop, spoonAt]);
  const { names, lead, k } = plan;

  const wob = usePoke('wob');
  const hop = usePoke('hop');
  const under = topCount > 1 ? `out of ten, ${topCount === 2 ? 'the pair of them' : `all ${inWords(topCount)} of them`}` : rated > 2 ? `out of ten: the best of the ${rated} you rated` : 'out of ten';
  const underSize = sizeToFit(under, face.hand, 296, 25, 15);
  const at = (score: number) => 58 + score * 27.7;
  const [from, to] = [at(lowest.score ?? 0), at(highest.score ?? 10)];
  const rule = plan.line + 52;
  const between = `${scoreText(gap)} between them`;
  const betweenWide = widthOf(between, face.hand, 23);
  const betweenAt = Math.max(54 + betweenWide / 2, Math.min(340 - betweenWide / 2, (from + to) / 2));
  const head = year === undefined ? 'BEST OF THE YEAR' : `BEST OF ${year}`;
  const ring: Box = [196.5 - 104 * k, plan.ring, 208 * k, 128 * k];

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.3}
      wall={
        <Room stage={stage}>
          <Defs>
            <RadialGradient id="scoreWall" cx="22%" cy="4%" r="120%">
              <Stop offset="0" stopColor="#C97F62" />
              <Stop offset="0.5" stopColor="#A65C43" />
              <Stop offset="1" stopColor="#74392A" />
            </RadialGradient>
            <RadialGradient id="scoreBloom" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#E3A183" stopOpacity={0.3} />
              <Stop offset="1" stopColor="#E3A183" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#scoreWall)" />
          {/* Old limewash, gone on unevenly. */}
          {[
            [0.06, 0.1, 90, 60],
            [0.95, 0.3, 80, 130],
            [0.02, 0.62, 70, 150],
            [0.6, 0.97, 190, 46],
            [0.9, 0.8, 90, 60],
          ].map(([x, y, rx, ry], n) => (
            <Ellipse key={n} cx={x * stage.span - stage.left} cy={y * stage.h} rx={rx} ry={ry} fill="url(#scoreBloom)" />
          ))}
        </Room>
      }>
      {/* The board in its frame. */}
      <Art>
        <Defs>
          <LinearGradient id="scoreWood" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#8F6037" />
            <Stop offset="0.5" stopColor="#6B4427" />
            <Stop offset="1" stopColor="#4E2F18" />
          </LinearGradient>
          <RadialGradient id="scoreSlate" cx="40%" cy="26%" r="90%">
            <Stop offset="0" stopColor="#30403B" />
            <Stop offset="1" stopColor="#19231F" />
          </RadialGradient>
          <RadialGradient id="scoreDust" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#fff" stopOpacity={0.085} />
            <Stop offset="0.6" stopColor="#fff" stopOpacity={0.04} />
            <Stop offset="1" stopColor="#fff" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Shade x={20} y={boardTop} w={353} h={ledge - boardTop} rx={4} far={12} color="#2A120A" strength={0.55} />
        <Rect x={20} y={boardTop} width={353} height={ledge - boardTop + 6} rx={4} fill="url(#scoreWood)" />
        <Path d={`M20 ${boardTop}l12 12v${ledge - boardTop}M373 ${boardTop}l-12 12`} stroke="#2F1A0B" strokeOpacity={0.6} strokeWidth={0.900} fill="none" />
        <Rect x={21} y={boardTop} width={351} height={1.800} rx={0.900} fill="#E2B27C" opacity={0.75} />
        <Rect x={20} y={boardTop + 2} width={1.800} height={ledge - boardTop - 2} fill="#D9A873" opacity={0.4} />
        <Path d={`M26 ${boardTop + 40}q3 60 0 130t1 150M367 ${boardTop + 70}q-3 80 0 160t-1 120`} stroke="#3A200F" strokeOpacity={0.4} strokeWidth={1} fill="none" />
        <Rect x={32} y={boardTop + 12} width={329} height={ledge - boardTop - 12} fill="url(#scoreSlate)" />
        {/* What the duster left behind. */}
        {[
          [120, 0.16, 130, 34, -8],
          [280, 0.3, 110, 40, 12],
          [150, 0.47, 150, 36, 6],
          [260, 0.63, 130, 34, -10],
          [130, 0.8, 120, 40, 4],
          [290, 0.92, 90, 26, -6],
        ].map(([cx, cy, rx, ry, turn], n) => (
          <G key={n} transform={`rotate(${turn} ${cx} ${boardTop + cy * (ledge - boardTop)})`}>
            <Ellipse cx={cx} cy={boardTop + cy * (ledge - boardTop)} rx={rx * 0.8} ry={ry} fill="url(#scoreDust)" />
          </G>
        ))}
        <Path d={`M52 ${boardTop + 70}q60-22 130 4M210 ${boardTop + 190}q70 20 130-12M50 ${ledge - 150}q80 24 170-6`} stroke="#fff" strokeOpacity={0.018} strokeWidth={19} strokeLinecap="round" fill="none" />
        <Rect x={32} y={boardTop + 12} width={329} height={7} fill="#000" opacity={0.34} />
        <Rect x={32} y={boardTop + 12} width={5} height={ledge - boardTop - 12} fill="#000" opacity={0.24} />
      </Art>

      <Write clock={clock} at={250} ms={450} box={[40, plan.head + 4, 313, 32]}>
        <Art>
          <Path d={flourish(plan.head + 23, widthOf(head, face.poster, 15, 5.2) / 2)} stroke={YELLOW} strokeWidth={1.700} fill="none" strokeLinecap="round" />
        </Art>
        <Words x={196.5} y={plan.head + 28} align="centre" w={313} face={face.poster} size={15} spacing={5.2} color={YELLOW}>{head}</Words>
      </Write>

      {names.lines.map((line, n) => (
        <Write key={n} clock={clock} at={650 + n * 380} ms={names.lines.length > 1 ? 400 : 600} box={[38, plan.title + n * lead, 317, names.size * 1.36]}>
          <Words x={196.5} y={plan.title + n * lead + names.size * 0.93} align="centre" w={317} face={face.italic} size={names.size} color={WHITE}>{line}</Words>
        </Write>
      ))}
      {names.more ? (
        <Write clock={clock} at={1350} ms={300} box={[38, plan.title + names.lines.length * lead + 2, 317, 30]}>
          <Words x={196.5} y={plan.title + names.lines.length * lead + 23} align="centre" w={317} face={face.hand} size={23} color={WHITE}>{`and ${inWords(names.more)} more`}</Words>
        </Write>
      ) : null}

      {/* The score, ringed. */}
      <Part box={ring} view={[92.500, 232, 208, 128]} pivot="bottom" style={wob.style}>
        <Write clock={clock} at={1450} ms={450} box={[92.500, 232, 208, 128]}>
          <Words x={196.5} y={332} align="centre" w={208} face={face.display} size={96} color={YELLOW}>{scoreText(highest.score ?? 0)}</Words>
        </Write>
        <Write clock={clock} at={1850} ms={400} box={[92.500, 232, 208, 128]}>
          <Art>
            <Path d="M104 300c-2-42 52-62 98-60s90 24 88 62-50 56-96 54-88-14-90-58c0-8 4-14 10-20" fill="none" stroke={WHITE} strokeWidth={3.200} strokeLinecap="round" />
            <Path d="M108 306c0-38 48-58 94-58" fill="none" stroke={WHITE} strokeWidth={1.300} strokeLinecap="round" opacity={0.5} />
          </Art>
        </Write>
      </Part>

      <Write clock={clock} at={2200} ms={450} box={[38, plan.under, 317, 54 + plan.wave - plan.under - 32]}>
        <Words x={196.5} y={plan.under + 22} align="centre" w={317} face={face.hand} size={underSize} color={WHITE}>{under}</Words>
        <Art>
          <Path d={`M70 ${plan.wave + 10}q10-7 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 13-3`} stroke={SAGE} strokeWidth={1.700} fill="none" strokeLinecap="round" />
        </Art>
      </Write>

      <Write clock={clock} at={2650} ms={400} box={[38, plan.spoon, 317, 28]}>
        <Words x={196.5} y={plan.spoon + 18} align="centre" w={317} face={face.poster} size={13.500} spacing={4.4} color={PINK}>AND THE WOODEN SPOON</Words>
      </Write>
      <Write clock={clock} at={3000} ms={550} box={[44, plan.loser, 311, spoonAt + 11]}>
        {loser.lines.map((line, n) => (
          <Words key={n} x={58} y={plan.loser + (loserTwo ? loser.size * 0.92 + n * loser.size * 1.02 : 32)} w={300} face={face.italic} size={loser.size} color={WHITE}>{line}</Words>
        ))}
        <Words x={337} y={plan.loser + 36} align="right" w={120} face={face.display} size={lowSize} color={PINK}>{low}</Words>
        <Art>
          <Path d={`M62 ${plan.loser + spoonAt}q0-8.500 14-8.500t14 8.500-14 8.500-14-8.500M90 ${plan.loser + spoonAt}q44-3.500 104 1.500`} fill="none" stroke={PINK} strokeWidth={2.400} strokeLinecap="round" />
          <Path d={`M67 ${plan.loser + spoonAt - 1}q2-4 8-4`} fill="none" stroke={PINK} strokeWidth={1.200} strokeLinecap="round" />
        </Art>
      </Write>

      {/* Nought to ten, with the two of them on it. */}
      <Write clock={clock} at={3400} ms={650} box={[38, plan.line - 4, 317, 86]}>
        <Art>
          <Path
            d={`M58 ${rule}H335${Array.from({ length: 11 }, (_, n) => `M${at(n)} ${rule - (n % 5 ? 3.500 : 6)}v${n % 5 ? 7 : 12}`).join('')}`}
            stroke={WHITE}
            strokeWidth={1.800}
            strokeLinecap="round"
          />
          <Path d={`M${from} ${rule - 11}v-9q0-5 5-5h${Math.max(0, to - from - 10)}q5 0 5 5v9`} stroke={SAGE} strokeWidth={1.600} fill="none" strokeLinecap="round" />
          <Circle cx={from} cy={rule} r={6} fill={PINK} />
          <Circle cx={to} cy={rule} r={6} fill={YELLOW} />
        </Art>
        <Words x={betweenAt} y={rule - 31} align="centre" w={220} face={face.hand} size={23} color={WHITE}>{between}</Words>
        {[0, 5, 10].map((n) => (
          <Words key={n} x={at(n)} y={rule + 21} align="centre" w={40} face={face.over} size={12.500} color={SAGE}>{n}</Words>
        ))}
      </Write>

      {/* Chalk misses the hollows of the slate: flecks of the board's own colour over everything written on it. */}
      <Art box={[32, boardTop + 20, 329, ledge - boardTop - 20]}>
        <Defs>
          <Pattern id="scoreFlecks" width={47} height={43} patternUnits="userSpaceOnUse">
            <Path d={FLECKS} stroke="#25322E" strokeWidth={0.900} strokeLinecap="round" opacity={0.8} />
            <Path d={GRIT} stroke="#1F2B27" strokeWidth={1.500} strokeLinecap="round" opacity={0.42} />
          </Pattern>
        </Defs>
        <Rect x={32} y={boardTop + 20} width={329} height={ledge - boardTop - 20} fill="url(#scoreFlecks)" />
      </Art>

      {/* The ledge, three ends of chalk and the duster. */}
      <Art box={[0, ledge - 24, 393, 60]}>
        <Rect x={16} y={ledge + 10} width={365} height={8} fill="#2A120A" opacity={0.16} />
        <Rect x={14} y={ledge + 10} width={365} height={4} fill="#2A120A" opacity={0.22} />
        <Rect x={11} y={ledge - 2} width={371} height={13} rx={2} fill="#7F5230" />
        <Rect x={11} y={ledge - 2} width={371} height={2.200} rx={1} fill="#E2B27C" opacity={0.85} />
        <Rect x={11} y={ledge + 8.500} width={371} height={2.500} rx={1} fill="#3E2412" />
        <Path d={`M44 ${ledge - 1}h90M208 ${ledge - 1}h76`} stroke="#2A120A" strokeOpacity={0.3} strokeWidth={1.600} />
        <G transform={`rotate(-3 67 ${ledge - 5})`}>
          <Rect x={52} y={ledge - 8.500} width={31} height={7} rx={2.200} fill={WHITE} />
          <Rect x={52} y={ledge - 4.500} width={31} height={3} rx={1.500} fill="#B9B4A2" opacity={0.6} />
        </G>
        <Rect x={90} y={ledge - 8.500} width={22} height={7} rx={2.200} fill={YELLOW} />
        <Rect x={90} y={ledge - 4.500} width={22} height={3} rx={1.500} fill="#B4923A" opacity={0.5} />
        <Rect x={119} y={ledge - 8.500} width={16} height={7} rx={2.200} fill={PINK} />
        <Rect x={119} y={ledge - 4.500} width={16} height={3} rx={1.500} fill="#B4635A" opacity={0.5} />
        <Path d={`M84 ${ledge - 2.500}h.01M87 ${ledge - 2.800}h.01M115 ${ledge - 2.500}h.01M138 ${ledge - 2.500}h.01M141 ${ledge - 2.700}h.01`} stroke={WHITE} strokeWidth={1.500} strokeLinecap="round" />
      </Art>
      <Part box={[206, ledge - 26, 78, 26]} pivot="bottom" style={hop.style}>
        <Art>
          <Rect x={212} y={ledge - 23} width={66} height={11} rx={2.500} fill="#C0935F" />
          <Rect x={212} y={ledge - 23} width={66} height={2.200} rx={1} fill="#EFD0A4" />
          <Path d={`M218 ${ledge - 17}h54`} stroke="#8A5C33" strokeOpacity={0.5} strokeWidth={0.900} />
          <Rect x={214} y={ledge - 12} width={62} height={10} rx={2} fill="#5B5F63" />
          <Rect x={214} y={ledge - 6} width={62} height={4} rx={2} fill="#DEDACF" opacity={0.65} />
        </Art>
      </Part>

      <Arrive clock={clock} kind="rise" at={3600} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...words} color="#FBF1DE" soft="#F3DACB" />
      </Arrive>
      <Poke box={ring} onPoke={wob.poke} />
      <Poke box={[208, ledge - 28, 74, 32]} onPoke={hop.poke} />
    </Card>
  );
});

/** A line of chalk being written: uncovered from the left, by two transforms that cancel out. */
function Write({ clock, at, ms, box, children }: { clock: Clock; at: number; ms: number; box: Box; children: ReactNode }) {
  const { u } = useOrigin();
  const far = box[2] * u;
  const outer = useAnimatedStyle(() => ({ transform: [{ translateX: -(1 - easeOut(span(clock.value, at, ms))) * far }] }));
  const inner = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - easeOut(span(clock.value, at, ms))) * far }] }));
  return (
    <Part box={box} clip style={outer}>
      <Part box={box} style={inner}>
        {children}
      </Part>
    </Part>
  );
}

/** A chalked rule either side of the heading, curled at its inner end. `half` is half the heading's width. */
const flourish = (y: number, half: number) => {
  const inner = half + 10;
  return `M56 ${y}H${196.5 - inner - 8}q8 0 8-7M337 ${y}H${196.5 + inner + 8}q-8 0-8-7`;
};

const specks = (n: number, seed: number) => Array.from({ length: n }, (_, at) => `M${(wobble(at, seed) * 47).toFixed(1)} ${(wobble(at, seed + 1) * 43).toFixed(1)}h.01`).join('');
const FLECKS = specks(330, 21);
const GRIT = specks(70, 31);
