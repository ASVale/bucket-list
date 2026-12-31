/**
 * The list each member ticked most on: an allotment in the morning, a plot
 * for everyone who has one, with their name painted on a board and the list
 * and its count under it.
 *
 * Every plot is as full as the next. The count is lettered and never drawn, so
 * the plots do not turn into a league table; what grows on one is dealt out in
 * order and says nothing about the list. They come in the order of the names.
 *
 * How it copes with what a year can hold (see also the README):
 *  - two or three: plots the width of the ground, one behind another;
 *  - up to eight in pairs, up to twelve in threes;
 *  - more: the last board says how many more, and its plot is the shared one;
 *  - a long name or list takes two lines, shrinks, then is cut.
 */
import { memo, useMemo, type ReactNode } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { num } from '@/core/wrapped';

import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, useStage, Words, type Box, type GroupCardProps, type Stage } from '../../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../../motion';
import { face, ink, wobble, wrapToFit } from '../../tokens';
import { evenSize } from './jar';

export const CORNERS_INK = ink.onLight;
const SKY = '#CFE3E6';
const DARK = '#26351F';

const CROPS = ['cabbage', 'sunflower', 'carrot', 'bean', 'pumpkin', 'leek', 'strawberry', 'lettuce'] as const;
type Crop = (typeof CROPS)[number];
/** What the boards are painted, in turn: allotment paint, whatever was left in the tin. */
const PAINTS = ['#2F6C7C', '#A63A2B', '#E0A32E', '#4C6E3A', '#6A4C7D', '#C9683A'] as const;
const LIGHT_PAINT: readonly string[] = ['#E0A32E'];

interface Bed {
  key: string;
  name: string;
  list: string | null;
  count: number;
  crop: Crop;
  paint: string;
}

const MOST = 12;

export function Corners({ stat, place }: GroupCardProps<'corners'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3000);
  return <Allotment stage={stage} clock={clock} stat={stat} />;
}

const Allotment = memo(function Allotment({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: GroupCardProps<'corners'>['stat'] }) {
  const { corners } = stat.data;
  const over = stage.top + OVER;
  const head = wrapToFit(stat.headline, face.bookItalic, { width: 335, size: 38, least: 25, lines: 2, single: 28 });
  const headLead = head.size * 1.05;
  const headBottom = over + 12 + head.lines.length * headLead;
  const caption = { lead: 'Same gate, different plots.', rest: 'The list each of you ticked most on.' };
  const captionBottom = stage.bottom - 18;
  const captionTop = captionBottom - captionOf(caption).height;

  const { beds, columns, rowH, top, skyline } = useMemo(() => {
    const shown = corners.length > MOST ? corners.slice(0, MOST - 1) : corners;
    const made = shown.map(({ member, list, count }, at): Bed => ({ key: member.id, name: member.name, list: list.listTitle, count, crop: CROPS[at % CROPS.length], paint: PAINTS[at % PAINTS.length] }));
    if (corners.length > MOST) made.push({ key: 'more', name: `and ${num(corners.length - shown.length)} more`, list: null, count: 0, crop: 'lettuce', paint: '#4C6E3A' });
    const across = made.length <= 3 ? 1 : made.length <= 8 ? 2 : 3;
    const lines = Math.ceil(made.length / across);
    // The far hedge and the shed take what sky there is; the plots take the rest.
    const from = headBottom + 10;
    const to = captionTop - 18;
    const sky = Math.min(118, Math.max(44, (to - from) * 0.2));
    return { beds: made, columns: across, rowH: (to - from - sky) / lines, top: from + sky, skyline: from + sky - 8 };
  }, [corners, headBottom, captionTop]);

  const lines = Math.ceil(beds.length / columns);
  const names = useMemo(() => beds.map(({ name }) => name), [beds]);
  const path = captionTop - 14;
  return (
    <Card
      stage={stage}
      spoken={stat.spoken}
      ground={SKY}
      grain={0.26}
      wall={
        <Room stage={stage}>
          <Defs>
            <LinearGradient id="corSky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#A9CEDA" />
              <Stop offset="0.7" stopColor="#F3E6C4" />
              <Stop offset="1" stopColor="#FBE3B4" />
            </LinearGradient>
            <RadialGradient id="corSun" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFF6CF" />
              <Stop offset="0.3" stopColor="#FFF0B8" stopOpacity={0.75} />
              <Stop offset="1" stopColor="#FFF0B8" stopOpacity={0} />
            </RadialGradient>
            <LinearGradient id="corGrass" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#A9BE6A" />
              <Stop offset="1" stopColor="#6F9147" />
            </LinearGradient>
            <Pattern id="corTuft" width={38} height={26} patternUnits="userSpaceOnUse">
              <Path d="M6 9l1.500-5M8 9V3.500M10 9l-1-4M27 21l1.500-5M29 21v-5.500M31 21l-1-4" stroke="#4F7331" strokeOpacity={0.5} strokeWidth={1.100} strokeLinecap="round" />
              <Path d="M20 6h.01M3 20h.01M36 12h.01" stroke="#FFFBE0" strokeWidth={2.200} strokeLinecap="round" />
            </Pattern>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={skyline + 4} fill="url(#corSky)" />
          <Circle cx={318} cy={skyline - 34} r={86} fill="url(#corSun)" />
          <Circle cx={318} cy={skyline - 34} r={17} fill="#FFFBE6" />
          <Hedge from={-stage.left} span={stage.span} y={skyline} />
          <Rect x={-stage.left} y={skyline} width={stage.span} height={stage.h - skyline} fill="url(#corGrass)" />
          <Rect x={-stage.left} y={skyline} width={stage.span} height={stage.h - skyline} fill="url(#corTuft)" />
          {/* The path along the front, trodden pale. */}
          <Path d={`M${-stage.left} ${path + 3}q${stage.span * 0.12}-5 ${stage.span * 0.27}-1t${stage.span * 0.26} 0 ${stage.span * 0.25} 1 ${stage.span * 0.22}-2V${stage.h}H${-stage.left}z`} fill="#B99F66" />
          <Path d={`M${-stage.left} ${path + 6}q${stage.span * 0.12}-5 ${stage.span * 0.27}-1t${stage.span * 0.26} 0 ${stage.span * 0.25} 1 ${stage.span * 0.22}-2V${stage.h}H${-stage.left}z`} fill="#E6D3A2" />
          <Shed x={26} y={skyline + 6} size={Math.min(1, (skyline - headBottom + 6) / 88)} />
        </Room>
      }>
      <Over y={over} color="#3F5F63">Down at the allotments</Over>
      <Arrive clock={clock} kind="rise" at={60} box={[30, over + 8, 340, headBottom - over + 6]}>
        {head.lines.map((text, at) => (
          <Words key={at} x={30} y={over + 12 + (at + 0.8) * headLead} face={face.bookItalic} size={head.size} spacing={-0.4} color={DARK}>{text}</Words>
        ))}
      </Arrive>

      {Array.from({ length: lines }, (_, row) => {
        const here = beds.slice(row * columns, (row + 1) * columns);
        // A row that is short of plots shares the ground out between those it has.
        const w = 365 / here.length;
        return here.map((bed, at) => {
          const nth = row * columns + at;
          return <Plot key={bed.key} clock={clock} at={300 + nth * Math.min(260, 1500 / beds.length)} bed={bed} names={names} nth={nth} box={[14 + at * w + 4, top + row * rowH + 2, w - 8, rowH - 8]} first={nth === 0} />;
        });
      })}

      <Arrive clock={clock} kind="rise" at={2100} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#33260F" soft="#5A4722" />
      </Arrive>
    </Card>
  );
});

/** Trees and a hedge along the back, soft with distance. */
function Hedge({ from, span, y }: { from: number; span: number; y: number }) {
  const along = (step: number, tall: number, seed: number) => {
    let path = `M${from} ${y + 4}V${y - tall}`;
    for (let x = 0, at = 0; x < span; x += step, at++) path += `q${step / 2} ${-tall * (0.5 + wobble(at, seed) * 0.9)} ${step} 0`;
    return `${path}V${y + 4}z`;
  };
  return (
    <>
      <Path d={along(58, 17, 2)} fill="#A9C0A4" />
      <Path d={along(31, 9, 5)} fill="#7E9F6E" />
      <Path d={along(17, 4, 8)} fill="#5E8347" />
    </>
  );
}

/** The shed, with a water butt beside it. */
function Shed({ x, y, size }: { x: number; y: number; size: number }) {
  if (size < 0.45) return null;
  return (
    <G transform={`translate(${x} ${y}) scale(${size.toFixed(3)})`}>
      <Ellipse cx={50} cy={1} rx={64} ry={5} fill="#3B5A24" opacity={0.4} />
      <Rect x={4} y={-54} width={74} height={55} fill="#5C7F86" />
      <Path d={Array.from({ length: 8 }, (_, at) => `M${13 + at * 9.2} -54v55`).join('')} stroke="#38565C" strokeWidth={1.100} />
      <Rect x={58} y={-54} width={20} height={55} fill="#1E3A40" opacity={0.2} />
      <Path d="M-3-52L12-79H72L85-52z" fill="#7A4636" />
      <Path d="M1-59h80M5-66h73M8.500-73h66" stroke="#4E281C" strokeWidth={1.100} />
      <Path d="M12-79H72" stroke="#C98A72" strokeWidth={1.600} />
      <Rect x={13} y={-42} width={22} height={43} fill="#3E646B" stroke="#2A474C" strokeWidth={1.200} />
      <Circle cx={31} cy={-20} r={1.600} fill="#E3BF62" />
      <Rect x={46} y={-41} width={24} height={19} fill="#F6E6A8" stroke="#F4EFDF" strokeWidth={2.600} />
      <Path d="M58-41v19M46-31.500h24" stroke="#F4EFDF" strokeWidth={1.800} />
      <Path d="M88 1V-25h19V1z" fill="#3E5A3A" />
      <Path d="M88-25h19M88-15h19M88-5h19" stroke="#22361F" strokeWidth={1.500} />
      <Ellipse cx={97.500} cy={-25} rx={9.500} ry={2.600} fill="#9CC3DA" stroke="#22361F" strokeWidth={0.900} />
    </G>
  );
}

/** One plot: boards round dark earth, three rows of something growing, and the painted board at its front. */
const Plot = memo(function Plot({ clock, at, bed, names, nth, box, first }: { clock: Clock; at: number; bed: Bed; names: readonly string[]; nth: number; box: Box; first: boolean }) {
  const [x, y, w, h] = box;
  const wide = w > 250;
  // The board stands in front of the crop: beside it on a wide plot, across the foot of a narrow one.
  const board: Box = wide ? [x + 10, y + h * 0.2, w * 0.47, h * 0.62] : [x + 6, y + h - Math.min(h * 0.58, 78) - 5, w - 12, Math.min(h * 0.58, 78)];
  const grown = { x: wide ? board[0] + board[2] + 8 : x + 9, w: wide ? w - board[2] - 28 : w - 18, top: y + 11, bottom: wide ? y + h - 11 : board[1] + 9 };
  const deep = grown.bottom - grown.top;
  const rows = deep > 74 ? 3 : deep > 34 ? 2 : 1;
  const size = Math.min(2, Math.max(0.62, deep / (rows * 27)));
  const across = Math.max(3, Math.floor(grown.w / (24 * size)));
  const lean = (wobble(nth, 4) - 0.5) * 2.4;
  const wob = usePoke('wob');
  const sign = <Board bed={bed} names={names} box={board} lean={lean} />;
  return (
    <>
      <Arrive clock={clock} kind="fade" at={Math.max(0, at - 260)} box={box}>
        <Art>
          <Defs>
            <LinearGradient id="corEarth" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#5E3D26" />
              <Stop offset="1" stopColor="#7A5233" />
            </LinearGradient>
            <Pattern id="corClod" width={22} height={14} patternUnits="userSpaceOnUse">
              <Path d="M3 4h.01M12 9h.01M18 3h.01" stroke="#2E1A0D" strokeWidth={2.600} strokeLinecap="round" />
              <Path d="M7 11h.01M15 5h.01M20 11h.01" stroke="#A97B52" strokeWidth={1.900} strokeLinecap="round" />
            </Pattern>
          </Defs>
          <Rect x={x + 3} y={y + 5} width={w} height={h} rx={2} fill="#2F4A1C" opacity={0.36} />
          <Rect x={x} y={y} width={w} height={h} rx={1.500} fill="#B58A5C" />
          <Rect x={x + 5} y={y + 5} width={w - 10} height={h - 10} fill="url(#corEarth)" />
          <Rect x={x + 5} y={y + 5} width={w - 10} height={h - 10} fill="url(#corClod)" />
          <Path d={`M${x + 5} ${y + h - 5}V${y + 5}H${x + w - 5}`} stroke="#2E1A0D" strokeOpacity={0.6} strokeWidth={2.400} fill="none" />
          <Path d={`M${x + 0.7} ${y + h}V${y + 0.7}H${x + w}`} stroke="#EBCB9C" strokeWidth={1.400} fill="none" />
          <Path d={`M${x} ${y + h - 0.7}H${x + w - 0.7}V${y}`} stroke="#7A5530" strokeWidth={1.400} fill="none" />
          <Path d={`M${x} ${y}l5 5M${x + w} ${y}l-5 5M${x} ${y + h}l5-5M${x + w} ${y + h}l-5-5`} stroke="#7A5530" strokeWidth={0.900} />
        </Art>
      </Arrive>
      <Arrive clock={clock} kind="rise" at={at} box={[grown.x, grown.top - 12, grown.w, deep + 18]}>
        <Art box={[grown.x - 6, grown.top - 18, grown.w + 12, deep + 26]}>
          {Array.from({ length: rows }, (_, row) => {
            const foot = grown.top + ((row + 0.92) * deep) / rows;
            return (
              <G key={row}>
                <Path d={`M${grown.x} ${foot + 2}h${grown.w}`} stroke="#2E1A0D" strokeOpacity={0.42} strokeWidth={5} strokeLinecap="round" />
                {Array.from({ length: across }, (_, i) => {
                  const step = grown.w / across;
                  const cx = grown.x + (i + 0.5) * step + (wobble(nth * 31 + row * 7 + i, 2) - 0.5) * 3;
                  const k = size * (0.92 + wobble(nth * 13 + row * 5 + i, 6) * 0.16);
                  return (
                    <G key={i} transform={`translate(${cx.toFixed(1)} ${foot.toFixed(1)}) scale(${k.toFixed(3)})`}>
                      {PLANTS[bed.crop]}
                    </G>
                  );
                })}
              </G>
            );
          })}
        </Art>
      </Arrive>
      <Arrive clock={clock} kind="land" at={at + 180} pivot="bottom" box={board}>
        {first ? <Part box={board} pivot="bottom" style={wob.style}>{sign}</Part> : sign}
      </Arrive>
      {first ? <Poke box={board} onPoke={wob.poke} /> : null}
    </>
  );
});

/** The board: planks painted whatever colour was left, a name on it by hand, and the list on a card tacked under. */
function Board({ bed, names, box, lean }: { bed: Bed; names: readonly string[]; box: Box; lean: number }) {
  const [x, y, w, h] = box;
  const { name, list, count, paint } = bed;
  const dark = !LIGHT_PAINT.includes(paint);
  const cardH = list === null ? 0 : h * 0.52;
  const paintH = h - cardH;
  const label = wrapToFit(name, face.hand, { width: w - 22, size: evenSize(names, w - 22, Math.min(34, paintH * 0.86), Math.min(20, paintH * 0.7)), least: 13, lines: paintH > 46 ? 2 : 1, single: 16 });
  const lead = label.size * 0.86;
  const nameAt = y + paintH / 2 + 1 - ((label.lines.length - 1) * lead) / 2 + label.size * 0.25;
  const figure = Math.min(26, cardH * 0.62);
  const digits = num(count);
  const figureW = Math.max(20, digits.length * figure * 0.5) + 12;
  const titleW = w - 22 - figureW;
  // On one line while it can be read there, else on two that fit the card.
  const oneLine = list === null ? { size: 0, lines: [] } : wrapToFit(list, face.caption, { width: titleW, size: Math.min(19, cardH * 0.44), least: 10.5, lines: 1 });
  const title = oneLine.lines[0]?.endsWith('…') ? wrapToFit(list ?? '', face.caption, { width: titleW, size: Math.min(17, (cardH - 8) / 2.28), least: 8, lines: 2 }) : oneLine;
  const titleLead = title.size * 1.14;
  const cardMid = y + paintH + cardH / 2 - 1;
  return (
    <Part box={box} pivot="bottom" style={{ transform: [{ rotate: `${lean}deg` }] }}>
      <Art box={[x - 6, y - 6, w + 12, h + 18]}>
        <Path d={`M${x + 14} ${y + h - 2}h7v12h-7zM${x + w - 21} ${y + h - 2}h7v12h-7z`} fill="#6B4A2C" />
        <Rect x={x + 3} y={y + 4} width={w} height={h} rx={2} fill="#1E0F06" opacity={0.42} />
        <Rect x={x} y={y} width={w} height={h} rx={2} fill={paint} />
        <Path d={`M${x} ${y + paintH * 0.5}h${w}`} stroke="#000" strokeOpacity={0.26} strokeWidth={1.300} />
        <Path d={`M${x} ${y + paintH * 0.5 + 1.200}h${w}M${x + 1} ${y + 0.800}h${w - 2}`} stroke="#fff" strokeOpacity={0.36} strokeWidth={1.100} />
        <Path d={`M${x + 12} ${y + paintH * 0.24}h${w * 0.2}M${x + w * 0.62} ${y + paintH * 0.8}h${w * 0.24}`} stroke="#000" strokeOpacity={0.1} strokeWidth={1.500} strokeLinecap="round" />
        {list === null ? null : (
          <>
            <Rect x={x + 5} y={y + paintH} width={w - 10} height={cardH - 5} rx={1} fill="#FBF3DC" />
            <Path d={`M${x + 5} ${y + h - 5.500}h${w - 10}`} stroke="#B9A06A" strokeWidth={1} />
            <Path d={`M${x + w - 5 - figureW} ${y + paintH + 4}v${cardH - 13}`} stroke="#B9A06A" strokeWidth={0.900} />
          </>
        )}
        {[x + 5, x + w - 5].map((cx) => (
          <Circle key={cx} cx={cx} cy={y + 5.500} r={1.700} fill="#2B2416" opacity={0.7} />
        ))}
      </Art>
      {label.lines.map((text, at) => (
        <Words key={at} x={x + w / 2} y={nameAt + at * lead} align="centre" w={w - 12} face={face.hand} size={label.size} color={dark ? '#FFF6DD' : '#33230A'}>{text}</Words>
      ))}
      {list === null ? null : (
        <>
          {title.lines.map((text, at) => (
            <Words key={at} x={x + 11} y={cardMid - ((title.lines.length - 1) * titleLead) / 2 + title.size * 0.34 + at * titleLead} w={w - 18 - figureW} face={face.caption} size={title.size} color="#2B2114">{text}</Words>
          ))}
          <Words x={x + w - 5 - figureW / 2} y={cardMid + figure * 0.35} align="centre" w={figureW} face={face.poster} size={figure} color={dark ? paint : '#A63A2B'}>{digits}</Words>
        </>
      )}
    </Part>
  );
}

/** What grows: each about 22 wide and 24 tall, standing on 0,0. Drawn once and set down in rows. */
const PLANTS: Record<Crop, ReactNode> = {
  cabbage: (
    <>
      <Path d="M-11-6q-2-8 5-9 1-6 6-5 5-1 6 5 7 1 5 9-3 7-11 7T-11-6z" fill="#5E9A5A" />
      <Path d="M-8-6q0-7 8-8 8 1 8 8-2 6-8 6t-8-6z" fill="#9CCB85" />
      <Path d="M-4-6q0-5 5-5 4 1 4 5-1 4-5 4-4 0-4-4z" fill="#CDE7AC" />
      <Path d="M-8-7q4 1 8 7M8-7q-4 1-8 7M-7-14q3 1 4 4M7-14q-3 1-4 4" stroke="#EAF7D3" strokeWidth={0.900} fill="none" />
    </>
  ),
  sunflower: (
    <>
      <Path d="M0 0q1-8 0-14" stroke="#4B7A2C" strokeWidth={2} fill="none" />
      <Path d="M0-4q-6-5-9-1 4 4 9 1zM0-7q6-5 9-1-4 4-9 1z" fill="#6FA13F" />
      <Path d="M0-26l2 4 4-2-1 4.500 4.500 0-3 3.500 3 3.500-4.500 0 1 4.500-4-2-2 4-2-4-4 2 1-4.500-4.500 0 3-3.500-3-3.500 4.500 0-1-4.500 4 2z" fill="#F6BE2C" />
      <Circle cx={0} cy={-16} r={4} fill="#5B3418" />
      <Circle cx={-1} cy={-17} r={1.500} fill="#93602E" />
    </>
  ),
  carrot: (
    <>
      <Path d="M0-3Q-3-14-9-17M0-3Q-1-15-3-21M0-3Q2-15 5-20M0-3Q4-12 10-15" stroke="#5C9A3C" strokeWidth={1.700} fill="none" strokeLinecap="round" />
      <Path d="M-9-17l-2-3M-9-17l3-3M-3-21l-2.500-2.500M-3-21l2-3M5-20l-1-3.500M5-20l3.500-2M10-15l.500-3.500M10-15l3-.500M-5-12l-4 0M6-13l0-4" stroke="#86BE5B" strokeWidth={1.500} strokeLinecap="round" />
      <Path d="M-4.500-3q4.500-3 9 0l-1 4h-7z" fill="#EE7D27" />
      <Path d="M-3-3q2-1.200 4-1" stroke="#FFBE86" strokeWidth={1} fill="none" />
    </>
  ),
  bean: (
    <>
      <Path d="M-7 0L3-25M7 0L-3-25" stroke="#C9A06A" strokeWidth={1.500} strokeLinecap="round" />
      <Path d="M-6-2q8-3 7-9t-3-11" stroke="#4B7A2C" strokeWidth={1.300} fill="none" />
      <Path d="M-6-5q-5-3-4-7 5 1 4 7zM4-9q6-2 6-7-6 1-6 7zM-3-14q-6-1-6-5 5-1 6 5zM2-19q4-2 4-5-4 0-4 5z" fill="#6FA13F" />
      <Path d="M-3-5v5M5-5v4M3-14v5" stroke="#A9CF6A" strokeWidth={1.900} strokeLinecap="round" />
      <Path d="M-6-9h.01M7-13h.01M-1-20h.01" stroke="#E2503C" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  pumpkin: (
    <>
      <Path d="M-12-3q-2-8 5-9M12-4q1-7-6-9" stroke="#4B7A2C" strokeWidth={1.400} fill="none" />
      <Path d="M-14-6q-1-6 5-6 1 6-5 6zM8-11q3-5 7-1-2 4-7 1z" fill="#6FA13F" />
      <Path d="M0-13q11-2 11 6T0 1t-11-8 11-6z" fill="#E07A20" />
      <Path d="M0-13q5 0 5 7T0 1t-5-7 5-7z" fill="#F39A3E" />
      <Path d="M-7-11q-3 5 1 11M7-11q3 5-1 11" stroke="#A94F0E" strokeWidth={0.900} fill="none" />
      <Path d="M0-12q-1-3 2-5" stroke="#5B7A2C" strokeWidth={2.400} strokeLinecap="round" fill="none" />
      <Path d="M-6-9q-2 2-1.500 5" stroke="#FFD9A6" strokeWidth={1.300} strokeLinecap="round" fill="none" />
    </>
  ),
  leek: (
    <>
      <Path d="M-1-8Q-3-18-10-22 -9-14-3-6zM1-8Q3-19 9-23 10-14 3-6zM0-8q-2-9 0-17 3 8 1.500 17z" fill="#4F8558" />
      <Path d="M-2-10q-2-7-6-10M2-10q2-7 5-10" stroke="#A9D3A0" strokeWidth={0.900} fill="none" />
      <Path d="M-3.200 0v-9q3-2 6.400 0v9z" fill="#F2F4DC" />
      <Path d="M-1 0v-8M1.300 0v-8" stroke="#BFD3A0" strokeWidth={0.800} />
    </>
  ),
  strawberry: (
    <>
      <Path d="M0-7q-8 0-10-6 6-4 10 2 0-7 5-8 4 5-2 9 6-2 8 2-3 5-11 1z" fill="#4F8F3C" />
      <Path d="M-9-13q5 1 9 6M5-18q-1 5-4 9" stroke="#A9D37A" strokeWidth={0.800} fill="none" />
      <Path d="M-7-7q4-2 6 1 0 5-4 7-4-3-2-8zM3-6q4-2 6 1 0 5-4 7-4-3-2-8z" fill="#D8342E" />
      <Path d="M-5-4h.01M-3.500-2h.01M5-3h.01M6.500-1h.01" stroke="#FFE08A" strokeWidth={1.200} strokeLinecap="round" />
      <Path d="M-7-7l3-1 3 2M3-6l3-1 3 2" stroke="#3E7A2C" strokeWidth={1.300} fill="none" />
    </>
  ),
  lettuce: (
    <>
      <Path d="M-11-4q-2-5 2-6-1-5 4-5 2-4 5-3 4-1 5 3 5 0 4 5 4 1 2 6-4 4-11 4T-11-4z" fill="#8FBF3F" />
      <Path d="M-7-4q-1-4 2-5 1-4 5-4 4 0 5 4 3 1 2 5-2 3-7 3t-7-3z" fill="#B9DD62" />
      <Path d="M-3-4q0-4 3-5 3 1 3 5-1 2-3 2t-3-2z" fill="#E3F39A" />
      <Path d="M0-2v-8M-2-3q-3-2-5-5M2-3q3-2 5-5" stroke="#F4FBD0" strokeWidth={0.900} fill="none" strokeLinecap="round" />
    </>
  ),
};
