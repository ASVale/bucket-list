/**
 * How many each member ticked: one big sweetshop jar with a marble in it for
 * every thing the group did, each member's marbles their own colour, on a chest
 * whose drawers carry a name, a count and a marble of that colour for a knob.
 *
 * It is one jar on purpose. A jar each would set the fullest beside the
 * emptiest; in here everybody's are mixed together. The drawers come in the
 * order of the names, every name lettered one size, and only those who ticked
 * something have one: nothing on the chest says that anybody is missing. A thing ticked by
 * somebody who has left is a clear marble, and no drawer speaks for it.
 *
 * How it copes with what a year can hold (see also the README):
 *  - a few things: a few large marbles on the floor of the jar;
 *  - more: smaller marbles, always one for each, up to 260;
 *  - past that a marble stands for several, and a note on the jar says so;
 *  - up to four names on wide drawers, up to twelve in threes, twenty in fours, the drawers shallower as there are more;
 *  - a long name shrinks, then is cut; two of one first name come with both.
 */
import { memo, useMemo } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { num } from '@/core/wrapped';

import { Pool, Shade } from '../../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useStage, Words, type Box, type GroupCardProps, type Stage } from '../../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../../motion';
import { face, ink, widthOf, wobble, wrapToFit } from '../../tokens';
import { eachStandsFor, evenSize, heap, mixed } from './jar';

export const TALLY_INK = ink.onLight;
const WALL = '#A8CDB9';
const DARK = '#23372D';

/** The glass of each member's marbles, in the order of their names: the ball, the twist in it, and its dark side. */
const GLASS: readonly { ball: string; twist: string; dark: string }[] = [
  { ball: '#D8402F', twist: '#FFD36B', dark: '#7E1712' },
  { ball: '#2F6FC4', twist: '#C9ECFF', dark: '#12336B' },
  { ball: '#F0A822', twist: '#B5341C', dark: '#97590A' },
  { ball: '#1F8F63', twist: '#E9F7A6', dark: '#0B4A33' },
  { ball: '#7B4BB0', twist: '#FFC2E0', dark: '#3B1D63' },
  { ball: '#F5EFE0', twist: '#D8402F', dark: '#A79C82' },
  { ball: '#E2702A', twist: '#FFF0C2', dark: '#87370B' },
  { ball: '#28A5AE', twist: '#0E3F63', dark: '#0C565E' },
  { ball: '#D65A93', twist: '#FFF3F7', dark: '#7D2450' },
  { ball: '#2C3350', twist: '#F0A822', dark: '#0E1226' },
  { ball: '#9BB83A', twist: '#1F5A2E', dark: '#51651A' },
  { ball: '#8E5A3A', twist: '#F6D9A8', dark: '#4A2A17' },
];
/** Clear glass: ticked by somebody who has since left. */
const CLEAR = { ball: '#DDEDE8', twist: '#8FB5AC', dark: '#7F9F97' };

export function Tally({ stat, place }: GroupCardProps<'tally'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3200);
  return <Chest stage={stage} clock={clock} stat={stat} />;
}

/** The jar in its own points: 240 wide, its glass from y 30 to `h`. */
const JAR = 240;
/** How many drawers go side by side: as few as will do, so that there is room to letter a name. */
const acrossFor = (n: number) => (n <= 3 ? n : n === 4 ? 2 : n <= 12 ? 3 : 4);

const Chest = memo(function Chest({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: GroupCardProps<'tally'>['stat'] }) {
  const { counts, unnamed, total } = stat.data;
  const over = stage.top + OVER;
  const head = wrapToFit(stat.headline, face.display, { width: 333, size: 37, least: 23, lines: 2, single: 28 });
  const headLead = head.size * 1.06;
  const headBottom = over + 12 + head.lines.length * headLead;

  // The drawers say the counts, so the words under them say only what the drawers do not.
  const { lead, rest } = useMemo(() => {
    const { rest: gone } = sentences(stat.line);
    const each = eachStandsFor(total);
    return { lead: each === 1 ? 'One marble for everything ticked.' : `One marble for every ${num(each)} ticked.`, rest: unnamed > 0 ? gone.slice(gone.lastIndexOf('. ') + 1).trim() : 'Drawers in the order of your names.' };
  }, [stat.line, unnamed, total]);
  const caption = { lead, rest };
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;

  const plan = useMemo(() => {
    const rows: number[] = [];
    const lines = Math.ceil(counts.length / acrossFor(counts.length));
    for (let row = 0, left = counts.length; row < lines; row++) {
      const take = Math.ceil(left / (lines - row));
      rows.push(take);
      left -= take;
    }
    const chestBottom = captionTop - 22;
    const room = chestBottom - headBottom;
    const drawer = Math.min(rows.length === 1 ? 86 : 66, Math.max(39, (room * (rows.length > 2 ? 0.5 : 0.36)) / rows.length));
    const chestTop = chestBottom - rows.length * drawer - 26;
    const jarH = Math.min(392, chestTop - headBottom - 18);
    const scale = Math.min(1.34, Math.max(0.62, jarH / 278));
    const first = rows.map((_, row) => rows.slice(0, row).reduce((sum, n) => sum + n, 0));
    return { rows, first, drawer, chestTop, chestBottom, jar: [196.5 - (JAR * scale) / 2, chestTop - jarH, JAR * scale, jarH] as Box, jarView: jarH / scale };
  }, [counts.length, captionTop, headBottom]);
  const { rows, first, drawer, chestTop, chestBottom, jar, jarView } = plan;
  const names = useMemo(() => counts.map(({ member }) => member.name), [counts]);
  const wob = usePoke('wob');

  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={WALL}
      grain={0.28}
      wall={
        <Room stage={stage}>
          <Defs>
            <Pattern id="talStripe" width={46} height={10} patternUnits="userSpaceOnUse">
              <Rect width={23} height={10} fill="#BFDDCB" />
              <Path d="M23.500 0v10M46 0v10" stroke="#7FA992" strokeOpacity={0.5} strokeWidth={1} />
            </Pattern>
            <LinearGradient id="talDay" x1="0" y1="0" x2="1" y2="0.8">
              <Stop offset="0" stopColor="#FFFBE0" stopOpacity={0.75} />
              <Stop offset="0.5" stopColor="#FFFBE0" stopOpacity={0.08} />
              <Stop offset="1" stopColor="#2B5846" stopOpacity={0.4} />
            </LinearGradient>
            <LinearGradient id="talBase" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F4E7CB" />
              <Stop offset="1" stopColor="#D8C49C" />
            </LinearGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#talStripe)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#talDay)" />
          <Rect x={-stage.left} y={chestBottom + 8} width={stage.span} height={stage.h - chestBottom} fill="url(#talBase)" />
          <Rect x={-stage.left} y={chestBottom + 8} width={stage.span} height={1.500} fill="#fff" opacity={0.8} />
          <Rect x={-stage.left} y={chestBottom} width={stage.span} height={8} fill="#2B5846" opacity={0.22} />
        </Room>
      }>
      <Over y={over} color="#33604A">All in the one jar</Over>
      <Arrive clock={clock} kind="rise" at={60} box={[30, over + 8, 340, headBottom - over + 6]}>
        {head.lines.map((text, at) => (
          <Words key={at} x={30} y={over + 12 + (at + 0.82) * headLead} face={face.display} size={head.size} color={DARK}>{text}</Words>
        ))}
      </Arrive>

      <Art box={[-6, chestTop - 14, 405, chestBottom - chestTop + 30]}>
        <Carcass top={chestTop} bottom={chestBottom} />
      </Art>

      <Part box={jar} pivot="bottom" style={wob.style}>
        <Part box={jar} view={[0, 0, JAR, jarView]}>
          <Jar clock={clock} h={jarView} counts={counts.map(({ count }) => count)} unnamed={unnamed} total={total} />
        </Part>
      </Part>
      <Poke box={[jar[0] + 30, jar[1] + 20, jar[2] - 60, jar[3] - 30]} onPoke={wob.poke} />

      {rows.map((n, row) => {
        const w = 341 / n;
        return counts.slice(first[row], first[row] + n).map(({ member, count }, at) => (
          <Drawer key={member.id} clock={clock} at={500 + (first[row] + at) * Math.min(120, 900 / counts.length)} box={[26 + at * w + 3, chestTop + 17 + row * drawer, w - 6, drawer - 6]} name={member.name} names={names} count={count} glass={GLASS[(first[row] + at) % GLASS.length]} />
        ));
      })}

      <Arrive clock={clock} kind="rise" at={2300} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color={DARK} soft="#5A5138" />
      </Arrive>
    </Card>
  );
});

/** The chest: a moulded top, two sides, and the dark behind the drawers. */
const Carcass = memo(function Carcass({ top, bottom }: { top: number; bottom: number }) {
  return (
    <>
      <Defs>
        <LinearGradient id="talWood" x1="0" y1="0" x2="1" y2="0.6">
          <Stop offset="0" stopColor="#B9733F" />
          <Stop offset="0.5" stopColor="#96552B" />
          <Stop offset="1" stopColor="#6E3819" />
        </LinearGradient>
      </Defs>
      <Shade x={16} y={top + 8} w={361} h={bottom - top - 6} far={9} color="#1D3B2F" strength={0.5} />
      <Rect x={18} y={top + 8} width={357} height={bottom - top - 8} fill="url(#talWood)" />
      <Rect x={25} y={top + 14} width={343} height={bottom - top - 20} fill="#2E1408" />
      <Rect x={18} y={top + 8} width={1.800} height={bottom - top - 8} fill="#EBB07E" opacity={0.8} />
      <Rect x={10} y={bottom - 6} width={373} height={10} rx={2} fill="#8A4C26" />
      <Rect x={10} y={bottom - 6} width={373} height={2} rx={1} fill="#E3A571" opacity={0.8} />
      <Rect x={6} y={top - 2} width={381} height={12} rx={3} fill="#A9643A" />
      <Rect x={6} y={top - 2} width={381} height={3.600} rx={1.800} fill="#F0BC8C" />
      <Rect x={12} y={top + 10} width={369} height={5} fill="#1C0A04" opacity={0.5} />
    </>
  );
});

/** A drawer: a card in a brass holder with a name and a count, and for a knob a marble of that member's. */
const Drawer = memo(function Drawer({ clock, at, box, name, names, count, glass }: { clock: Clock; at: number; box: Box; name: string; names: readonly string[]; count: number; glass: (typeof GLASS)[number] }) {
  const [x, y, w, h] = box;
  const knob = Math.min(9.500, h * 0.17);
  const wideOne = w > 150;
  // On a wide drawer the knob sits beside the card; on a narrow one, below it.
  const holder = { x: x + 9, y: y + (wideOne ? 11 : 6), w: wideOne ? w - 32 - knob * 2 : w - 18, h: wideOne ? h - 22 : h - knob * 2 - 13 };
  const inline = holder.h < 34;
  const room = holder.w - (inline ? 8 : 14);
  const label = wrapToFit(name, face.hand, { width: room, size: evenSize(names, room, Math.min(27, holder.h * (inline ? 0.62 : 0.5)), inline ? 13 : 15), least: 10.5, lines: 1 });
  const figure = Math.min(19, holder.h * 0.37);
  // On a shallow drawer the card has room for the name alone, and the count is gilded on the wood beside the knob.
  const gilded = Math.min(15, knob * 2 + 1);
  const [kx, ky] = wideOne ? [x + w - 13 - knob, y + h / 2] : [x + w / 2 - (inline ? 13 : 0), y + h - knob - 4.5];
  const mid = holder.y + holder.h / 2;
  const nameW = holder.w - 14;
  return (
    <Arrive clock={clock} kind="fade" at={at} box={box}>
      <Art>
        <Defs>
          <LinearGradient id="talFace" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#C98250" />
            <Stop offset="0.55" stopColor="#A9643A" />
            <Stop offset="1" stopColor="#874823" />
          </LinearGradient>
        </Defs>
        <Rect x={x} y={y} width={w} height={h} rx={2} fill="url(#talFace)" />
        <Path d={`M${x + 4} ${y + h * 0.3}q${w * 0.4} 5 ${w - 8}-1M${x + 4} ${y + h * 0.78}q${w * 0.5}-4 ${w - 8} 2`} stroke="#6E3819" strokeOpacity={0.4} strokeWidth={0.900} fill="none" />
        <Path d={`M${x + 0.8} ${y + h}V${y + 0.8}H${x + w}`} stroke="#F3C296" strokeOpacity={0.75} strokeWidth={1.400} fill="none" />
        <Path d={`M${x + 1} ${y + h - 0.8}H${x + w - 0.800}V${y + 1}`} stroke="#431D0B" strokeOpacity={0.7} strokeWidth={1.500} fill="none" />
        {/* The brass holder and the card in it. */}
        <Rect x={holder.x - 1.500} y={holder.y} width={holder.w + 5} height={holder.h + 3} rx={2} fill="#2E1408" opacity={0.4} />
        <Rect x={holder.x - 2} y={holder.y - 2} width={holder.w + 4} height={holder.h + 4} rx={2.500} fill="#C39536" />
        <Path d={`M${holder.x - 1.300} ${holder.y + holder.h + 1}V${holder.y - 1.300}H${holder.x + holder.w + 1}`} stroke="#FFF3C4" strokeWidth={1.200} fill="none" />
        <Rect x={holder.x + 1} y={holder.y + 1} width={holder.w - 2} height={holder.h - 2} rx={1} fill="#FBF3DC" />
        <Path d={`M${holder.x + 1} ${holder.y + 1}h${holder.w - 2}v2.500h-${holder.w - 2}z`} fill="#8A6A2A" opacity={0.3} />
        {/* The knob. */}
        <Circle cx={kx + 1.500} cy={ky + 2.500} r={knob + 0.500} fill="#1C0A04" opacity={0.5} />
        <Circle cx={kx} cy={ky} r={knob + 1.200} fill="#8C661C" />
        <Marble cx={kx} cy={ky} r={knob} {...glass} />
      </Art>
      {inline ? (
        <>
          <Words x={holder.x + holder.w / 2} y={mid + label.size * 0.27} align="centre" w={holder.w} face={face.hand} size={label.size} color="#2A2118">{label.lines[0]}</Words>
          <Words x={kx + knob + 6} y={ky + gilded * 0.36} w={44} face={face.poster} size={gilded} color="#FFE3A6">{num(count)}</Words>
        </>
      ) : (
        <>
          <Words x={holder.x + holder.w / 2} y={holder.y + holder.h * 0.44} align="centre" w={nameW} face={face.hand} size={label.size} color="#2A2118">{label.lines[0]}</Words>
          <Words x={holder.x + holder.w / 2} y={holder.y + holder.h * 0.92} align="centre" w={nameW} face={face.poster} size={figure} color="#8E1F2B">{num(count)}</Words>
        </>
      )}
    </Arrive>
  );
});

/** One marble by itself, large enough to see into. */
function Marble({ cx, cy, r, ball, twist, dark }: { cx: number; cy: number; r: number; ball: string; twist: string; dark: string }) {
  return (
    <>
      <Circle cx={cx} cy={cy} r={r} fill={ball} />
      <Path d={shadeOf(cx, cy, r)} fill={dark} opacity={0.55} />
      <Path d={twistOf(cx, cy, r, 0.4)} fill={twist} opacity={0.9} />
      <Path d={glintOf(cx, cy, r)} fill="#fff" opacity={0.9} />
    </>
  );
}

const f = (n: number) => n.toFixed(1);
const ballOf = (x: number, y: number, r: number) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0z`;
/** The dark crescent on the side away from the window. */
const shadeOf = (x: number, y: number, r: number) => `M${f(x + r * 0.71)} ${f(y - r * 0.71)}a${f(r)} ${f(r)} 0 0 1 ${f(-r * 1.42)} ${f(r * 1.42)}a${f(r * 1.25)} ${f(r * 1.25)} 0 0 0 ${f(r * 1.42)} ${f(-r * 1.42)}z`;
const glintOf = (x: number, y: number, r: number) => ballOf(x - r * 0.36, y - r * 0.4, r * 0.2);
/** The twist of colour through the middle, turned `way` (radians). */
function twistOf(x: number, y: number, r: number, way: number) {
  const [c, s] = [Math.cos(way) * r, Math.sin(way) * r];
  const at = (along: number, across: number) => `${f(x + along * c - across * s)} ${f(y + along * s + across * c)}`;
  return `M${at(-0.8, 0)}Q${at(-0.3, -0.62)} ${at(0.05, 0)}T${at(0.8, 0)}Q${at(0.3, 0.16)} ${at(-0.05, 0.3)}T${at(-0.8, 0)}z`;
}

const POURS = 6;

/** The jar, and the marbles going into it a handful at a time. */
const Jar = memo(function Jar({ clock, h, counts, unnamed, total }: { clock: Clock; h: number; counts: number[]; unnamed: number; total: number }) {
  const each = eachStandsFor(total);
  const floor = h - 9;
  const shoulder = 74;
  const pours = useMemo(() => {
    const whose = mixed(counts, unnamed, each);
    const { r, at } = heap(whose.length, 188, floor - shoulder - 6);
    const size = Math.ceil(whose.length / Math.min(POURS, whose.length));
    return Array.from({ length: Math.ceil(whose.length / size) }, (_, pour) => {
      const balls = at.slice(pour * size, (pour + 1) * size).map(({ x, y }, i) => ({ x: 120 + x, y: floor + y, who: whose[pour * size + i], way: wobble(pour * size + i, 11) * 3.1 }));
      const looks = [...new Set(balls.map(({ who }) => who))].map((who) => {
        const mine = balls.filter((ball) => ball.who === who);
        return { who, glass: who < 0 ? CLEAR : GLASS[who % GLASS.length], balls: mine.map(({ x, y }) => ballOf(x, y, r)).join(''), shades: mine.map(({ x, y }) => shadeOf(x, y, r)).join(''), twists: mine.map(({ x, y, way }) => twistOf(x, y, r, way)).join('') };
      });
      return { looks, glints: balls.map(({ x, y }) => glintOf(x, y, r)).join('') };
    });
  }, [counts, unnamed, each, floor]);

  const glass = `M62 34h116v12q0 9 14 14 28 9 28 34v${h - 118}q0 20-20 20H40q-20 0-20-20V94q0-25 28-34 14-5 14-14z`;
  return (
    <>
      <Art>
        <Defs>
          <LinearGradient id="talBack" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#5E9486" stopOpacity={0.5} />
            <Stop offset="0.2" stopColor="#F1FFF9" stopOpacity={0.42} />
            <Stop offset="0.75" stopColor="#E0F5EC" stopOpacity={0.26} />
            <Stop offset="1" stopColor="#4C8474" stopOpacity={0.55} />
          </LinearGradient>
        </Defs>
        <Pool cx={126} cy={h - 3} rx={108} ry={7} color="#1C0A04" strength={0.7} />
        <Path d={glass} fill="url(#talBack)" />
        <Ellipse cx={120} cy={h - 13} rx={92} ry={6} fill="#33604A" opacity={0.25} />
      </Art>
      {pours.map(({ looks, glints }, pour) => (
        <Arrive key={pour} clock={clock} kind="drop" at={350 + pour * 210} box={[10, 30, 220, h - 30]}>
          <Art>
            {looks.map(({ who, glass: { ball, twist, dark }, balls, shades, twists }) => (
              <G key={who} opacity={who < 0 ? 0.88 : 1}>
                <Path d={balls} fill={ball} />
                <Path d={twists} fill={twist} opacity={0.88} />
                <Path d={shades} fill={dark} opacity={0.55} />
              </G>
            ))}
            <Path d={glints} fill="#fff" opacity={0.88} />
          </Art>
        </Arrive>
      ))}
      <Art>
        <Defs>
          <LinearGradient id="talLid" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#8A1D22" />
            <Stop offset="0.25" stopColor="#E8605A" />
            <Stop offset="0.6" stopColor="#B72E31" />
            <Stop offset="1" stopColor="#6B1217" />
          </LinearGradient>
          <RadialGradient id="talKnob" cx="36%" cy="28%" r="80%">
            <Stop offset="0" stopColor="#FFB3A6" />
            <Stop offset="0.45" stopColor="#C8383A" />
            <Stop offset="1" stopColor="#6B1217" />
          </RadialGradient>
        </Defs>
        {/* The front of the glass: its edge, the window in it, and the light down one side. */}
        <Path d={glass} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={2.600} />
        <Path d={glass} fill="none" stroke="#33604A" strokeOpacity={0.5} strokeWidth={0.900} />
        <Path d={`M33 98V${h - 40}`} stroke="#fff" strokeOpacity={0.75} strokeWidth={7} strokeLinecap="round" />
        <Path d={`M45 92V${h - 90}`} stroke="#fff" strokeOpacity={0.45} strokeWidth={2.600} strokeLinecap="round" />
        <Path d={`M207 104V${h - 48}`} stroke="#fff" strokeOpacity={0.4} strokeWidth={3} strokeLinecap="round" />
        <Path d="M176 72l20 8v26l-20-7zM154 66l17 5v27l-17-5z" fill="#fff" opacity={0.42} />
        <Path d="M64 50q56 9 112 0" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.800} fill="none" />
        {/* The tin lid, off centre by a hair as they always are. */}
        <G transform="rotate(-1.2 120 24)">
          <Rect x={54} y={18} width={132} height={20} rx={4} fill="url(#talLid)" />
          <Path d={Array.from({ length: 24 }, (_, at) => `M${58 + at * 5.4} 22v13`).join('')} stroke="#4E0A0F" strokeOpacity={0.42} strokeWidth={1.200} />
          <Path d="M58 19h124" stroke="#FFC4B8" strokeWidth={1.600} strokeLinecap="round" />
          <Path d="M62 18q6-9 58-9t58 9z" fill="#C8383A" />
          <Circle cx={120} cy={7} r={6.500} fill="url(#talKnob)" />
        </G>
      </Art>
      {each > 1 ? (
        <Part box={[66, h - 62, 108, 36]}>
          <Art>
            <Path d={`M66 ${h - 62}h108v36H66z`} fill="#FBF3DC" />
            <Path d={`M69 ${h - 59}h102v30H69z`} fill="none" stroke="#B72E31" strokeWidth={1} />
          </Art>
          <Words x={120} y={h - 38.500} align="centre" w={104} face={face.hand} size={Math.min(18, 86 / Math.max(1, widthOf(`one for every ${num(each)}`, face.hand, 1)))} color="#2A2118">{`one for every ${num(each)}`}</Words>
        </Part>
      ) : null}
    </>
  );
});
