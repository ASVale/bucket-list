/**
 * What was gone back to: a page of a sticker album. The first of each is
 * already stuck in, a little faded, as it was done some time ago; going back
 * slaps another down on top of it. A poke lifts a sticker and drops it again.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one thing gone back to again and again (or once): it has a wide slot to
 *    itself with every visit in it, each with its month, up to four and then
 *    the rest in pen; whatever else was gone back to has the slots below;
 *  - several things: a slot each, as large as the page allows, in one to
 *    three columns; the last places over are printed empty, and past nine the
 *    last slot is the pen's: "and 4 more";
 *  - a long title: two lines on the sticker, smaller, then cut short;
 *  - a short phone: the stickers shrink together; the lettering over and
 *    under them does not.
 */
import { memo, useMemo } from 'react';
import { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { monthName } from '@/core/wrapped';
import type { ItemRef, StatOf } from '@/core/wrapped';
import { inWords } from '@/core/wrapped/words';

import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, wobble, wrapToFit } from '../tokens';
import { Scene, topicsOf, type SceneTopic } from './scenes';

export const REVISITED_INK = ink.onLight;
const PAGE = '#EFE9D8';
const BLUE = '#1F3F7A';
const RED = '#B3202F';
/** A sticker's own measures: everything on it is drawn to these and scaled as one. */
const W = 98;
const H = 126;
const GAP = 12;

interface Stuck {
  thing: ItemRef;
  topic: SceneTopic;
  no: number;
}

const times = (visits: number) => (visits === 1 ? 'and again' : visits === 2 ? 'twice more' : `${inWords(visits)} times more`);

export function Revisited({ stat, place, wrapped }: CardProps<'revisited'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3000);
  const topicOf = useMemo(() => topicsOf(wrapped), [wrapped]);
  return <Page stage={stage} clock={clock} stat={stat} topicOf={topicOf} label={wrapped.period.label} />;
}

/** The grid that shows `n` stickers largest in a room `w` by `h`. */
function gridOf(n: number, w: number, h: number, most = 1.62) {
  let best = { cols: 1, rows: n, s: 0 };
  for (let cols = 1; cols <= 3; cols++) {
    const rows = Math.ceil(n / cols);
    const s = Math.min(most, ((w - GAP * (cols - 1)) / cols - 6) / W, ((h - GAP * (rows - 1)) / rows - 6) / H);
    // The wider grid sits better on the page, so it is let off being a little smaller.
    if (s * (cols === 3 ? 1.12 : 1.02) > best.s) best = { cols, rows, s };
  }
  return best;
}

const Page = memo(function Page({ stage, clock, stat, topicOf, label }: { stage: Stage; clock: Clock; stat: StatOf<'revisited'>; topicOf: (thing: ItemRef) => SceneTopic; label: string }) {
  const { mode, thing, visits, dates, goneBack } = stat.data;
  const over = stage.top + OVER;
  const tall = Math.max(0, Math.min(1, (stage.clear - 600) / 170));

  // "Back to" and then what it was, or the sentence broken evenly in two.
  const back = mode !== 'several' && stat.headline.startsWith('Back to ');
  const size = 36 + 10 * tall;
  const broken = wrapToFit(stat.headline, face.italic, { width: 330, size, least: 24, lines: 2 });
  const [first, second] = back ? ['Back to', stat.headline.slice(8)] : [broken.lines[0], broken.lines[1] ?? ''];
  const firstSize = back ? size * 0.8 : broken.size;
  const named = wrapToFit(second, face.italic, { width: 330, size: back ? size * 1.12 : broken.size, least: 23, lines: back ? 2 : 1, single: 30 });
  const firstY = over + 14 + firstSize * 0.86;
  const secondY = firstY + named.size * 0.98;
  const headEnd = second ? secondY + (named.lines.length - 1) * named.size + 12 : firstY + 12;

  const words = sentences(stat.line);
  const captionBottom = stage.bottom - 18;
  const captionTop = captionBottom - captionOf(words).height;
  const top = headEnd + 6 + 8 * tall;
  const room = captionTop - 14 - top;

  const plan = useMemo(() => {
    const refs: Stuck[] = goneBack.map((one, at) => ({ thing: one, topic: topicOf(one), no: at + 1 }));
    if (mode === 'several') {
      const shown = refs.length > 9 ? refs.slice(0, 8) : refs;
      return { fan: null, rest: shown, more: refs.length - shown.length, slot: null, gridTop: top, gridRoom: room };
    }
    const others = refs.slice(1);
    // With nothing else gone back to, the wide slot has the page to itself, over a row still to fill.
    const slotH = Math.min(264, others.length > 0 ? room * 0.56 : room * 0.6);
    return { fan: refs[0] ?? { thing, topic: topicOf(thing), no: 1 }, rest: others.length > 3 ? others.slice(0, 2) : others, more: others.length > 3 ? others.length - 2 : 0, slot: slotH, gridTop: top + slotH + 34, gridRoom: room - slotH - 34 };
  }, [goneBack, mode, room, thing, top, topicOf]);

  const cells = plan.fan ? 3 : plan.rest.length + (plan.more > 0 ? 1 : 0);
  const grid = plan.fan ? { cols: 3, rows: 1, s: Math.min(1, (plan.gridRoom - 6) / H) } : gridOf(cells, 333, plan.gridRoom);
  const { cols, rows, s } = grid;
  const pitchX = (333 + GAP) / cols;
  const cellW = Math.min(pitchX - GAP, W * s + 14);
  const cellH = H * s + 4;
  const spare = Math.max(0, plan.gridRoom - rows * cellH - (rows - 1) * GAP);
  const gapY = GAP + Math.min(34, spare / (rows + 1));
  const gridTop = plan.gridTop + Math.max(0, plan.gridRoom - rows * cellH - (rows - 1) * gapY) * (plan.fan ? 0.3 : 0.42);
  // Fewer columns than would fill the page are brought in from the edges.
  const inset = cols === 1 ? 0 : (333 - cols * cellW) / (cols + 1);
  const cell = (at: number): Box => {
    const [col, row] = [at % cols, Math.floor(at / cols)];
    const x = cols === 1 ? 196.5 - cellW / 2 : 30 + inset + col * (cellW + inset);
    return [x, gridTop + row * (cellH + gapY), cellW, cellH];
  };
  const slots = Math.max(cells, cols * rows);

  // Every visit in the wide slot, the first time underneath them.
  const fan = useMemo(() => {
    if (!plan.fan || !plan.slot) return null;
    const shown = Math.min(4, visits);
    const n = shown + 1;
    const k = Math.min((plan.slot - 26) / H, [1.62, 1.5, 1.24, 1.12][n - 2]);
    const w = W * k;
    const [left, right] = n === 2 ? [44, 349 - w] : [37, 356 - w];
    return Array.from({ length: n }, (_, at) => ({
      x: left + ((right - left) * at) / (n - 1),
      y: top + (plan.slot! - H * k) / 2 + (n > 3 ? (at % 2 ? 1 : -1) * Math.min(22, (plan.slot! - H * k) / 2 - 8) : (wobble(at, 3) - 0.5) * 10),
      k,
      turn: [-5, 2.500, 6, -3, 4][at],
      note: at === 0 ? 'the first time' : `in ${monthName(new Date(dates[at - 1] ?? thing.at).getMonth() + 1)}`,
    }));
  }, [plan, visits, top, dates, thing.at]);
  const got = `${Array.from({ length: Math.min(5, visits + 1) }, () => 'got').join(', ')}!`;
  const beyond = visits > 4 ? `and ${inWords(visits - 4)} more` : '';

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={PAGE}
      grain={0.34}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="backPage" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#F8F4E7" />
              <Stop offset="1" stopColor="#E8E0C9" />
            </LinearGradient>
            <LinearGradient id="backGutter" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#5A4E30" stopOpacity={0.46} />
              <Stop offset="0.35" stopColor="#5A4E30" stopOpacity={0.12} />
              <Stop offset="1" stopColor="#5A4E30" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#backPage)" />
          {/* The page is printed with a rule and a corner, and sewn down the left. */}
          <Rect x={16 - stage.left} y={16} width={stage.span - 28} height={stage.h - 30} rx={9} fill="none" stroke={BLUE} strokeWidth={0.9} opacity={0.28} />
          <Rect x={20 - stage.left} y={20} width={stage.span - 36} height={stage.h - 38} rx={6} fill="none" stroke={RED} strokeWidth={0.7} opacity={0.28} />
          <Rect x={-stage.left} width={36} height={stage.h} fill="url(#backGutter)" />
          {[0.3, 0.5, 0.7].map((at) => (
            <Path key={at} d={`M${7 - stage.left} ${stage.h * at - 9}v18`} stroke="#FBF8EE" strokeWidth={1.8} strokeLinecap="round" />
          ))}
        </Room>
      }>
      <Over y={over} color={BLUE}>{back ? thing.listTitle : `The swaps, ${label}`}</Over>
      <Arrive clock={clock} kind="rise" at={80} box={[24, over + 6, 345, firstY - over + 8]}>
        <Words x={31} y={firstY} face={face.italic} size={firstSize} spacing={-0.4} color={BLUE}>{first}</Words>
      </Arrive>
      {second ? (
        <Arrive clock={clock} kind="rise" at={380} box={[24, secondY - named.size, 345, named.size * (named.lines.length + 0.4)]}>
          {named.lines.map((line, at) => (
            <Words key={at} x={31} y={secondY + at * named.size} face={face.italic} size={named.size} spacing={-0.4} color={RED}>{line}</Words>
          ))}
        </Arrive>
      ) : null}

      {/* The slots, as printed: what is not stuck over shows its number and where to paste. */}
      <Art>
        {plan.slot ? <Rect x={30} y={top} width={333} height={plan.slot} rx={4} fill={BLUE} fillOpacity={0.035} stroke={BLUE} strokeWidth={0.9} strokeDasharray="4 3" /> : null}
        {Array.from({ length: slots }, (_, at) => {
          const [x, y, w, h] = cell(at);
          return <Rect key={at} x={x} y={y} width={w} height={h} rx={3} fill={BLUE} fillOpacity={0.04} stroke={BLUE} strokeOpacity={0.75} strokeWidth={0.9} strokeDasharray="4 3" />;
        })}
      </Art>
      {Array.from({ length: slots }, (_, at) => {
        if (at < plan.rest.length) return null;
        const [x, y, w, h] = cell(at);
        const penned = plan.more > 0 && at === plan.rest.length;
        return penned ? (
          <Words key={at} x={x + w / 2} y={y + h / 2 + 7} align="centre" w={w} face={face.hand} size={sizeToFit(`and ${inWords(plan.more)} more`, face.hand, w - 12, 24, 10)} color="#2A2118" turn={-4}>{`and ${inWords(plan.more)} more`}</Words>
        ) : (
          <Part key={at} box={[x, y, w, h]}>
            <Words x={x + w / 2} y={y + h * 0.56} align="centre" w={w} face={face.poster} size={h * 0.36} color={BLUE} opacity={0.12}>{plan.rest.length + (plan.fan ? 2 : 1) + (at - plan.rest.length)}</Words>
            <Words x={x + w / 2} y={y + h * 0.8} align="centre" w={w} face={face.formItalic} size={9.500} color={BLUE} opacity={0.6}>paste here</Words>
          </Part>
        );
      })}

      {fan && plan.fan && plan.slot ? (
        <>
          <Words x={33} y={top + plan.slot + 17} face={face.over} size={11} spacing={2.6} w={200} color={BLUE}>{sizeToFit(`No. 1 · ${thing.title.toUpperCase()}`, face.over, 190, 11, 0, 0.24) < 8.500 ? 'No. 1' : `No. 1 · ${thing.title.toUpperCase()}`}</Words>
          <Arrive clock={clock} kind="rise" at={2300} box={[190, top + plan.slot + 2, 190, 26]}>
            <Words x={362} y={top + plan.slot + 21} align="right" w={180} face={face.hand} size={21} color="#2A2118">{`${beyond || got}\u00A0`}</Words>
          </Arrive>
          {fan.map((one, at) => (
            <Sticker key={at} clock={clock} at={at === 0 ? null : 800 + at * 380} x={one.x} y={one.y} k={one.k} turn={one.turn} stuck={plan.fan!} printing={at} note={one.note} />
          ))}
        </>
      ) : null}

      {plan.rest.map((stuck, at) => {
        const [x, y, w, h] = cell(at);
        const [sx, sy] = [x + (w - W * s) / 2, y + (h - H * s) / 2];
        const lean = (wobble(at, 5) - 0.5) * 7;
        const begin = plan.fan ? 1400 + visits * 100 + at * 160 : 500 + at * (1500 / plan.rest.length);
        return (
          <DoubleUp key={at} clock={clock} at={begin} x={sx} y={sy} k={s * 0.96} lean={lean} stuck={stuck} seed={at} note={times(goneBack[stuck.no - 1]?.visits ?? 1)} />
        );
      })}

      <Arrive clock={clock} kind="rise" at={2400} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...words} color="#1B2A4A" soft="#4A5570" />
      </Arrive>
    </Card>
  );
});

/** The one that was already there, and the one stuck over it on going back. */
function DoubleUp({ clock, at, x, y, k, lean, stuck, seed, note }: { clock: Clock; at: number; x: number; y: number; k: number; lean: number; stuck: Stuck; seed: number; note: string }) {
  const side = seed % 2 ? -1 : 1;
  return (
    <>
      <Sticker clock={clock} at={null} x={x - 3.500 * side} y={y - 1} k={k} turn={-lean - 2.500 * side} stuck={stuck} printing={seed + 1} note="the first time" />
      <Sticker clock={clock} at={at} x={x + 3 * side} y={y + 3.500} k={k} turn={lean + 1.600 * side} stuck={stuck} printing={seed} note={note} />
    </>
  );
}

/** One sticker. With no `at` it has been in the album for years: it does not arrive, and has faded a little. */
const Sticker = memo(function Sticker({ clock, at, x, y, k, turn, stuck, printing, note }: { clock: Clock; at: number | null; x: number; y: number; k: number; turn: number; stuck: Stuck; printing: number; note: string }) {
  const hop = usePoke('hop');
  // A little room all round for the shadow and the lifted corner.
  const box: Box = [x - 6 * k, y - 6 * k, (W + 12) * k, (H + 14) * k];
  const view: Box = [-6, -6, W + 12, H + 14];
  const inside = <Printed stuck={stuck} printing={printing} note={note} old={at === null} />;
  if (at === null) {
    return (
      <Part box={box} view={view} style={{ transform: [{ rotate: `${turn}deg` }] }}>
        {inside}
      </Part>
    );
  }
  return (
    <>
      <Arrive clock={clock} kind="slap" at={at} turn={turn} box={box}>
        <Part box={box} view={view} pivot="bottom" style={hop.style}>
          {inside}
        </Part>
      </Arrive>
      <Poke box={[x, y, W * k, H * k]} onPoke={hop.poke} />
    </>
  );
});

const Printed = memo(function Printed({ stuck, printing, note, old }: { stuck: Stuck; printing: number; note: string; old: boolean }) {
  const name = wrapToFit(stuck.thing.title.toUpperCase(), face.poster, { width: 64, size: 11, least: 6.800, lines: 1, spacing: 0.1 });
  const broken = name.size < 8 ? wrapToFit(stuck.thing.title.toUpperCase(), face.poster, { width: 64, size: 8.800, least: 6.400, lines: 2, spacing: 0.08 }) : name;
  return <Lettered stuck={stuck} printing={printing} note={note} old={old} name={broken} />;
});

function Lettered({ stuck, printing, note, old, name }: { stuck: Stuck; printing: number; note: string; old: boolean; name: { size: number; lines: string[] } }) {
  const two = name.lines.length > 1;
  const base = two ? 104 : 104.500;
  return (
    <>
      <Art>
        <Rect x={1} y={1.600} width={W} height={H} rx={3} fill="#3A3220" opacity={0.2} />
        <Rect x={2.600} y={3.600} width={W} height={H} rx={3} fill="#3A3220" opacity={0.16} />
        <Rect width={W} height={H} rx={3} fill="#FDFCF7" />
      </Art>
      <Scene topic={stuck.topic} printing={printing} box={[6, 6, 86, 86]} />
      <Art>
        <Defs>
          <LinearGradient id="backGloss" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0.26" stopColor="#fff" stopOpacity={0} />
            <Stop offset="0.38" stopColor="#fff" stopOpacity={0.34} />
            <Stop offset="0.46" stopColor="#fff" stopOpacity={0.06} />
            <Stop offset="0.58" stopColor="#fff" stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="backCurl" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#CFC8B4" />
            <Stop offset="0.5" stopColor="#F6F3EA" />
          </LinearGradient>
        </Defs>
        <Rect x={6} y={6} width={86} height={86} fill="none" stroke="#2A2118" strokeOpacity={0.28} strokeWidth={0.6} />
        <Circle cx={15} cy={108} r={7.800} fill={RED} />
        <Circle cx={15} cy={108} r={6.500} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={0.5} />
        {old ? <Rect width={W} height={H} rx={3} fill="#F1E6C6" opacity={0.36} /> : <Rect width={W} height={H} rx={3} fill="url(#backGloss)" />}
        <Rect x={0.300} y={0.300} width={W - 0.600} height={H - 0.600} rx={3} fill="none" stroke="#C2BAA4" strokeWidth={0.6} />
        {/* A corner that has not quite stuck. */}
        {old ? null : (
          <>
            <Path d={`M${W - 13} ${H + 0.500}L${W + 0.500} ${H - 13}V${H + 0.500}z`} fill={PAGE} />
            <Path d={`M${W - 13} ${H}q2-9-1-13 6 3 14 0z`} fill="#3A3220" opacity={0.2} transform="translate(-1 -.6)" />
            <Path d={`M${W - 13} ${H}q3-8 0-12 6 2.500 13-1z`} fill="url(#backCurl)" />
          </>
        )}
      </Art>
      <Words x={15} y={111.300} align="centre" w={20} face={face.poster} size={9.500} color="#fff">{stuck.no}</Words>
      {name.lines.map((line, at) => (
        <Words key={at} x={27} y={(two ? base - 3 : base + 0.500) + at * name.size * 1.02} w={70} face={face.poster} size={name.size} spacing={name.size * 0.1} color={BLUE} opacity={old ? 0.7 : 1}>{line}</Words>
      ))}
      <Words x={27} y={two ? base + name.size * 1.02 + 6 : base + 13} w={70} face={face.hand} size={two ? 10.500 : 12.500} color="#2A2118" opacity={old ? 0.7 : 1}>{note}</Words>
    </>
  );
}
