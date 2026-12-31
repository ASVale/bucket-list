/**
 * What was done on the lists kept with somebody: a kitchen worktop, the kettle
 * just boiled, and a mug for everyone. Each has its owner's name on it. The
 * headline is printed on the tea towel, as a souvenir would have it.
 *
 * The towel drops open, the mugs are set down and the steam comes up. A poke
 * rocks a mug.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one companion: two big mugs, and a tag on each teabag for a list they
 *    share. Two lists show; more than that, the second tag says how many;
 *  - two or three: a mug each in one row, and each tag says how many were
 *    done with that one;
 *  - four to seven: a shelf above the worktop as well. More than seven: the
 *    last mug is for "and 3 more";
 *  - long names are written smaller, then on two lines.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { num } from '@/core/wrapped';

import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, widthOf, wrapToFit } from '../tokens';

export const TOGETHER_INK = ink.onLight;
const WALL = '#F2BE45';
const ROW = 4;
const MOST = 7;

export function Together({ stat, place }: CardProps<'together'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 2500);
  return <Kitchen stage={stage} clock={clock} stat={stat} />;
}

interface Mugged {
  name: string;
  /** What is written on its teabag's tag: a list, or how many. */
  tag: { text: string; more?: string; count?: boolean } | null;
  box: Box;
  at: number;
  flip: boolean;
}

const Kitchen = memo(function Kitchen({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'together'> }) {
  const { with: company } = stat.data;
  const caption = sentences(stat.line);
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;
  const front = captionTop - 24;

  const plan = useMemo(() => {
    const one = company.length === 1;
    const shown = company.length > MOST ? company.slice(0, MOST - 1) : company;
    const lists = company[0].lists;
    const people: { name: string; tag: Mugged['tag'] }[] = [
      { name: 'You', tag: one && lists.length > 1 ? { text: lists[1].listTitle, more: lists.length > 2 ? `and ${num(lists.length - 2)} more` : undefined } : null },
      ...shown.map(({ name, count }) => ({ name, tag: one ? { text: lists[0].listTitle } : { text: num(count), count: true } })),
    ];
    if (shown.length < company.length) people.push({ name: `and ${num(company.length - shown.length)} more`, tag: null });

    const top = over + 26;
    const base = front - 62;
    const rows = people.length > ROW ? [people.slice(0, Math.ceil(people.length / 2)), people.slice(Math.ceil(people.length / 2))] : [people];
    const across = Math.max(...rows.map((row) => row.length));
    const room = base - top;
    const w = Math.min(across === 2 ? 122 : across === 3 ? 92 : 73, room * (rows.length > 1 ? 0.2 : 0.36));
    const h = w * (rows.length > 1 ? 0.92 : 1.02);
    const shelf = rows.length > 1 ? base - h - Math.min(58, Math.max(38, room * 0.1)) : null;
    const mugs: Mugged[] = [];
    rows.forEach((row, at) => {
      const y = (rows.length > 1 && at === 0 ? (shelf ?? base) : base) - h;
      // Each takes its body and its handle. The first of a row has its handle to the left, so that two face away from each other.
      const each = Math.min(w * 1.42, 372 / row.length);
      row.forEach(({ name, tag }, col) => {
        const flip = row.length === 2 && col === 0;
        const x = 196.5 + (col - (row.length - 1) / 2) * each - w / 2 + (row.length === 2 ? 0 : -w * 0.13);
        mugs.push({ name, tag, box: [x, y, w, h], at: mugs.length, flip });
      });
    });
    const highest = Math.min(...mugs.map(({ box }) => box[1]));
    const towel = Math.min(330, highest - top - (rows.length > 1 ? 16 : 34));
    return { mugs, base, shelf, top, towel };
  }, [company, over, front]);
  const { mugs, base, shelf, top, towel } = plan;

  const open = useDerivedValue(() => easeOut(span(clock.value, 100, 750)));

  return (
    <Card stage={stage} spoken={stat.spoken} ground={WALL} grain={0.2} wall={<Walls stage={stage} base={base} front={front} shelf={shelf} rail={top} />}>
      <Over y={over} color="#7A3B12">Just boiled</Over>

      <Unroll box={[34, top - 4, 330, towel + 20]} open={open}>
        <Towel headline={stat.headline} y={top} h={towel} />
      </Unroll>
      <Rail y={top} />

      {mugs.map((mug) => (
        <Mug key={mug.at} clock={clock} mug={mug} floor={shelf !== null && mug.box[1] + mug.box[3] < base - 10 ? shelf : base} />
      ))}

      <Arrive clock={clock} kind="rise" at={1900} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#F8F4E4" soft="#BFDAD6" />
      </Arrive>
    </Card>
  );
});

// ---------------------------------------------------------------------------
// The mugs
// ---------------------------------------------------------------------------

/** Eight glazes: the body, its shade, its pattern, and the ink its name is written in. */
const GLAZE = [
  { body: '#2E6F86', mark: '#F6EBD0', name: '#FFF8E6', kind: 'bands' },
  { body: '#F7EFDC', mark: '#C8442F', name: '#A8301F', kind: 'spots' },
  { body: '#C8442F', mark: '#F8DFA8', name: '#FFF3DA', kind: 'waves' },
  { body: '#5F8A56', mark: '#EAF0CC', name: '#FBFBE8', kind: 'sprigs' },
  { body: '#F1DDD0', mark: '#7E3557', name: '#6A2546', kind: 'bands' },
  { body: '#34405E', mark: '#EDB95A', name: '#FFE9BC', kind: 'spots' },
  { body: '#E8EEE6', mark: '#2E6F86', name: '#1F5468', kind: 'waves' },
  { body: '#8A4A2C', mark: '#F2D3A4', name: '#FFEFD6', kind: 'sprigs' },
] as const;

/** One mug, drawn 100 wide and 100 tall with its handle on the right, and its tag on the worktop in front. */
const Mug = memo(function Mug({ clock, mug, floor }: { clock: Clock; mug: Mugged; floor: number }) {
  const { u } = useOrigin();
  const { name, tag, box, at, flip } = mug;
  const [x, y, w, h] = box;
  const glaze = GLAZE[at % GLAZE.length];
  const rock = usePoke('wob');
  const start = 600 + at * 130;
  const steam = useAnimatedStyle(() => {
    const k = easeOut(span(clock.value, start + 450, 900));
    return { opacity: k, transform: [{ translateY: (1 - k) * 22 * u }] };
  });
  const across = w * 0.76;
  const written = useMemo(() => wrapToFit(name, face.hand, { width: across, size: Math.min(34, w * 0.31), least: 10.5, lines: 2, single: Math.max(12.5, w * 0.17) }), [name, across, w]);
  const lines = written.lines.length;
  const around: Box = [x - w * 0.42, y - 14, w * 1.84, h + 22];
  const side = flip ? -1 : 1;
  const drawn = `translate(${x + (flip ? w : 0)} ${y}) scale(${(w / 100) * side} ${h / 100})`;

  return (
    <>
      <Part box={[x - 6, y - h * 0.72, w + 12, h * 0.8]} style={steam}>
        <Art>
          <G transform={`translate(${x} ${y + 4}) scale(${w / 100})`} fill="none" stroke="#fff" strokeLinecap="round">
            <Path d="M34 -4C24 -20 44 -28 34 -46C29 -55 35 -62 38 -66" strokeWidth={8} strokeOpacity={0.2} />
            <Path d="M34 -4C24 -20 44 -28 34 -46C29 -55 35 -62 38 -66" strokeWidth={3} strokeOpacity={0.7} />
            <Path d="M62 -4C74 -18 54 -32 64 -50C68 -57 64 -64 60 -68" strokeWidth={7} strokeOpacity={0.18} />
            <Path d="M62 -4C74 -18 54 -32 64 -50C68 -57 64 -64 60 -68" strokeWidth={2.6} strokeOpacity={0.62} />
          </G>
        </Art>
      </Part>
      <Arrive clock={clock} kind="land" at={start} box={around}>
        <Part box={around} pivot="bottom" style={rock.style}>
          <Art>
            <Defs>
              <LinearGradient id="togRound" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#1C0D05" stopOpacity={0.3} />
                <Stop offset="0.16" stopColor="#fff" stopOpacity={0.1} />
                <Stop offset="0.3" stopColor="#fff" stopOpacity={0.28} />
                <Stop offset="0.52" stopColor="#fff" stopOpacity={0} />
                <Stop offset="1" stopColor="#1C0D05" stopOpacity={0.42} />
              </LinearGradient>
              <ClipPath id="togBody">
                <Path d={BODY} />
              </ClipPath>
            </Defs>
            <Ellipse cx={x + w * 0.55} cy={floor + 1} rx={w * 0.58} ry={w * 0.07} fill="#3A1D08" opacity={0.36} />
            <G transform={drawn}>
              {/* The handle, then the body over its ends. */}
              <Path d="M92 26C124 18 128 74 88 74" stroke="#1C0D05" strokeOpacity={0.35} strokeWidth={14} fill="none" />
              <Path d="M92 24C122 17 125 72 88 72" stroke={glaze.body} strokeWidth={11.5} fill="none" />
              <Path d="M94 22C117 18 121 50 108 64" stroke="#fff" strokeOpacity={0.45} strokeWidth={2.6} strokeLinecap="round" fill="none" />
              <Path d={BODY} fill={glaze.body} />
              <G clipPath="url(#togBody)">
                <Painted kind={glaze.kind} ink={glaze.mark} />
              </G>
            </G>
            {/* Light falls the same way on all of them, whichever way the handle is. */}
            <G transform={`translate(${x} ${y}) scale(${w / 100} ${h / 100})`}>
              <Path d={BODY} fill="url(#togRound)" />
              <Ellipse cx={50} cy={6} rx={48} ry={7.5} fill={glaze.body} />
              <Ellipse cx={50} cy={6} rx={48} ry={7.5} fill="#fff" opacity={0.42} />
              <Ellipse cx={50} cy={6.6} rx={43} ry={5.6} fill="#3E1C0C" />
              <Path d="M8.5 8Q20 4.5 50 4.8T91.5 8Q80 12.2 50 12.2T8.5 8Z" fill="#B4682C" />
              <Path d="M20 8.2Q34 6.4 52 6.8" stroke="#F0B878" strokeWidth={1.4} strokeLinecap="round" fill="none" />
              <Path d="M17 24Q14 50 18 76" stroke="#fff" strokeOpacity={0.6} strokeWidth={3} strokeLinecap="round" fill="none" />
            </G>
          </Art>
          {written.lines.map((line, n) => (
            <Words key={n} x={x + w / 2} y={y + h * 0.56 + (n - (lines - 1) / 2) * written.size * 0.9 + written.size * 0.28} align="centre" w={w * 1.1} face={face.hand} size={written.size} color={glaze.name}>{line}</Words>
          ))}
        </Part>
      </Arrive>
      {tag ? <Tag clock={clock} at={start + 380} tag={tag} box={box} floor={floor} flip={flip} n={at} /> : null}
      <Poke box={[x, y, w, h]} onPoke={rock.poke} />
    </>
  );
});

const BODY = 'M2 6C2 14 98 14 98 6L93 84Q92 98 78 99H22Q8 98 7 84Z';

/** What a mug is painted with, clear of the middle where the name goes. */
function Painted({ kind, ink: mark }: { kind: (typeof GLAZE)[number]['kind']; ink: string }) {
  if (kind === 'bands') {
    return <Path d="M0 22Q50 29 100 22M0 78Q50 85 100 78M0 85Q50 92 100 85" stroke={mark} strokeWidth={3.4} fill="none" />;
  }
  if (kind === 'waves') {
    return <Path d={`${[21, 80].map((y) => `M-4 ${y}${Array.from({ length: 9 }, () => 'q3 -5 6 0t6 0').join('')}`).join('')}M0 88Q50 95 100 88`} stroke={mark} strokeWidth={2.8} fill="none" />;
  }
  if (kind === 'spots') {
    return (
      <>
        {Array.from({ length: 8 }, (_, at) => (
          <G key={at}>
            <Circle cx={6 + at * 12.6} cy={22 + (at % 2) * 5} r={3.2} fill={mark} />
            <Circle cx={6 + at * 12.6} cy={80 + (at % 2) * 7} r={3.2} fill={mark} />
          </G>
        ))}
      </>
    );
  }
  return (
    <>
      {[0, 1, 2, 3, 4, 5].map((at) => (
        <G key={at} transform={`translate(${8 + at * 17} ${83})`}>
          <Path d="M0 8Q1 0 0 -8" stroke={mark} strokeWidth={1.8} fill="none" />
          <Path d="M0 2Q-7 1 -7 -5Q-1 -5 0 2ZM0 -2Q7 -3 7 -9Q1 -9 0 -2Z" fill={mark} />
        </G>
      ))}
      <Path d="M0 21Q50 28 100 21" stroke={mark} strokeWidth={2.4} strokeDasharray="6 4" fill="none" />
    </>
  );
}

/** A teabag's string, over the rim and down to its tag. */
const Tag = memo(function Tag({ clock, at, tag, box, floor, flip, n }: { clock: Clock; at: number; tag: NonNullable<Mugged['tag']>; box: Box; floor: number; flip: boolean; n: number }) {
  const [x, y, w, h] = box;
  const big = !tag.count;
  const text = useMemo(
    () => (tag.count ? { size: sizeToFit(tag.text, face.over, 30, 21, 12), lines: [tag.text] } : wrapToFit(tag.text, face.hand, { width: 124, size: 19, least: 12, lines: 2, single: 15 })),
    [tag],
  );
  const lineH = text.size * 0.92;
  const tall = big ? Math.max(32, text.lines.length * lineH + (tag.more ? 14 : 0) + 13) : 25;
  const wide = big ? Math.max(84, ...text.lines.map((line) => widthOf(line, face.hand, text.size)), tag.more ? 70 : 0) + 30 : widthOf(tag.text, face.over, text.size) + 26;
  const cx = x + w / 2 + (big ? (flip ? -14 : 14) : 0);
  const left = Math.min(381 - wide, Math.max(12, cx - wide / 2));
  const top = floor + (big ? 14 : 8);
  // Over the rim on the side away from the handle, down the front, and across to the tag's eye.
  const rim = flip ? x + w * 0.86 : x + w * 0.13;
  const eye = [left + 10, top + tall / 2] as const;
  return (
    <Arrive clock={clock} kind="slap" at={at} turn={n % 2 ? 1.6 : -1.8} box={[left - 4, top - 4, wide + 12, tall + 12]}>
      <Art box={[Math.min(rim, left) - 8, y, Math.max(rim, left + wide) - Math.min(rim, left) + 20, h + 14 + tall + 12]}>
        <Path d={`M${rim} ${y + 8}C${rim - 3} ${y + h * 0.4} ${rim + 2} ${y + h * 0.8} ${rim - 1} ${floor}Q${rim - 6} ${top + 4} ${eye[0]} ${eye[1]}`} stroke="#3A1D08" strokeOpacity={0.3} strokeWidth={1.8} fill="none" transform="translate(1.5 1.5)" />
        <Path d={`M${rim} ${y + 8}C${rim - 3} ${y + h * 0.4} ${rim + 2} ${y + h * 0.8} ${rim - 1} ${floor}Q${rim - 6} ${top + 4} ${eye[0]} ${eye[1]}`} stroke="#FFFDF3" strokeWidth={1.4} fill="none" />
        <Path d={`M${left + 8} ${top}H${left + wide}V${top + tall}H${left + 8}L${left} ${top + tall - 8}V${top + 8}Z`} fill="#3A1D08" opacity={0.32} transform="translate(2 3.5)" />
        <Path d={`M${left + 8} ${top}H${left + wide}V${top + tall}H${left + 8}L${left} ${top + tall - 8}V${top + 8}Z`} fill="#FFFAEB" />
        <Path d={`M${left + 17} ${top + 3}H${left + wide - 3}V${top + tall - 3}H${left + 17}Z`} fill="none" stroke="#C8442F" strokeWidth={1} />
        <Circle cx={left + 9} cy={top + tall / 2} r={2.3} fill="#C39536" />
        <Circle cx={left + 9} cy={top + tall / 2} r={1.1} fill="#5A3A22" />
      </Art>
      {text.lines.map((line, row) => (
        <Words
          key={row}
          x={left + 10 + wide / 2 - 1.5}
          y={big ? top + 5.5 + text.size * 0.72 + (tall - 11 - text.lines.length * lineH - (tag.more ? 13 : 0)) / 2 + row * lineH : top + tall / 2 + text.size * 0.36}
          align="centre"
          w={wide + 20}
          face={big ? face.hand : face.over}
          size={text.size}
          color="#4A2512"
        >
          {line}
        </Words>
      ))}
      {tag.more ? <Words x={left + 10 + wide / 2 - 1.5} y={top + tall - 7} align="centre" w={wide} face={face.captionSoft} size={11.5} color="#A8301F">{tag.more}</Words> : null}
    </Arrive>
  );
});

// ---------------------------------------------------------------------------
// The towel
// ---------------------------------------------------------------------------

const TOWEL: readonly [x: number, w: number] = [46, 301];

/** A linen tea towel over its rail, printed with the headline: its number large, the rest under it. */
const Towel = memo(function Towel({ headline, y, h }: { headline: string; y: number; h: number }) {
  const [x, w] = TOWEL;
  const cx = x + w / 2;
  const plan = useMemo(() => {
    const cut = headline.indexOf(' ');
    const [big, rest] = [headline.slice(0, cut), headline.slice(cut + 1)];
    const inner = h - 74;
    const bigSize = sizeToFit(big, face.display, 190, Math.min(128, inner * 0.56), 34);
    const left = inner - bigSize * 0.76 - 12;
    const text = wrapToFit(rest, face.italic, { width: 226, size: Math.min(25, left * 0.4), least: 13.5, lines: Math.max(2, Math.min(4, Math.floor(left / 18))) });
    const used = bigSize * 0.76 + 14 + text.lines.length * text.size * 1.14;
    return { big, bigSize, text, from: y + 24 + Math.max(0, (h - 62 - used) / 2) };
  }, [headline, h, y]);
  const { big, bigSize, text, from } = plan;
  const wide = widthOf(big, face.display, bigSize);
  const base = from + bigSize * 0.76;
  const bottom = y + h;
  // A soft fold either side, and a hem that is not quite straight.
  const shape = `M${x + 3} ${y - 3}H${x + w - 3}C${x + w + 2} ${y + h * 0.3} ${x + w - 4} ${y + h * 0.7} ${x + w} ${bottom - 3}Q${cx + 80} ${bottom + 4} ${cx} ${bottom}T${x} ${bottom - 1}C${x + 4} ${y + h * 0.7} ${x - 2} ${y + h * 0.3} ${x + 3} ${y - 3}Z`;
  const leaf = 'M0 0Q-9 -3 -11 -12Q-1 -11 0 0Z';
  return (
    <>
      <Art box={[x - 10, y - 8, w + 26, h + 24]}>
        <Defs>
          <Pattern id="togLinen" width={5} height={5} patternUnits="userSpaceOnUse">
            <Path d="M0 .5h5M0 3h5M.5 0v5M3 0v5" stroke="#A08A5C" strokeOpacity={0.14} strokeWidth={0.7} />
          </Pattern>
          <LinearGradient id="togFolds" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#7A5A2C" stopOpacity={0.3} />
            <Stop offset="0.07" stopColor="#fff" stopOpacity={0.4} />
            <Stop offset="0.2" stopColor="#7A5A2C" stopOpacity={0.09} />
            <Stop offset="0.34" stopColor="#fff" stopOpacity={0.3} />
            <Stop offset="0.62" stopColor="#7A5A2C" stopOpacity={0.03} />
            <Stop offset="0.79" stopColor="#7A5A2C" stopOpacity={0.15} />
            <Stop offset="0.86" stopColor="#fff" stopOpacity={0.34} />
            <Stop offset="1" stopColor="#7A5A2C" stopOpacity={0.34} />
          </LinearGradient>
          <ClipPath id="togCloth">
            <Path d={shape} />
          </ClipPath>
        </Defs>
        <Path d={shape} fill="#5A2F08" opacity={0.16} transform="translate(9 11)" />
        <Path d={shape} fill="#5A2F08" opacity={0.24} transform="translate(4 5)" />
        <Path d={shape} fill="#FBF6E8" />
        <G clipPath="url(#togCloth)">
          <Rect x={x + 13} y={y - 4} width={7} height={h + 12} fill="#2E6F86" />
          <Rect x={x + 23} y={y - 4} width={2} height={h + 12} fill="#C8442F" />
          <Rect x={x + w - 20} y={y - 4} width={7} height={h + 12} fill="#2E6F86" />
          <Rect x={x + w - 25} y={y - 4} width={2} height={h + 12} fill="#C8442F" />
          <Rect x={x - 4} y={bottom - 25} width={w + 8} height={7} fill="#2E6F86" opacity={0.86} />
          <Rect x={x - 4} y={bottom - 30} width={w + 8} height={2} fill="#C8442F" />
          <Path d={`M${x - 2} ${bottom - 8}h${w + 4}`} stroke="#A08A5C" strokeWidth={0.9} strokeDasharray="3 2.5" />
          {/* A sprig either side of the number. */}
          {[-1, 1].map((way) => (
            <G key={way} transform={`translate(${cx + way * (wide / 2 + 27)} ${base - bigSize * 0.36}) scale(${way * Math.min(1, bigSize / 96)} ${Math.min(1, bigSize / 96)})`}>
              <Path d="M-8 26Q8 8 2 -28" stroke="#2E6F86" strokeWidth={1.8} fill="none" />
              <Path d={leaf} fill="#2E6F86" transform="translate(-1 17)" />
              <Path d={leaf} fill="#2E6F86" transform="translate(4 3)" />
              <Path d={leaf} fill="#2E6F86" transform="translate(3 14) scale(-1 1)" />
              <Path d={leaf} fill="#2E6F86" transform="translate(5 -3) scale(-1 1)" />
              <Circle cx={1} cy={-31} r={4.4} fill="#C8442F" />
              <Circle cx={-7} cy={-21} r={3} fill="#C8442F" />
              <Circle cx={10} cy={-20} r={3} fill="#C8442F" />
            </G>
          ))}
          <Path d={shape} fill="url(#togLinen)" />
          <Path d={shape} fill="url(#togFolds)" />
        </G>
      </Art>
      <Words x={cx} y={base} align="centre" w={w} face={face.display} size={bigSize} color="#B93A26">{big}</Words>
      {text.lines.map((line, at) => (
        <Words key={at} x={cx} y={base + 14 + text.size * (0.8 + at * 1.14)} align="centre" w={w} face={face.italic} size={text.size} color="#1F5468">{line}</Words>
      ))}
    </>
  );
});

/** The brass rail the towel is over, with a hook to spare at each end. */
const Rail = memo(function Rail({ y }: { y: number }) {
  return (
    <Art box={[16, y - 14, 361, 40]}>
      <Defs>
        <LinearGradient id="togBrass" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8A6418" />
          <Stop offset="0.3" stopColor="#FFF1BC" />
          <Stop offset="0.6" stopColor="#D9AE4E" />
          <Stop offset="1" stopColor="#6E4D10" />
        </LinearGradient>
      </Defs>
      {[30, 363].map((x) => (
        <G key={x}>
          <Circle cx={x + 2} cy={y + 3} r={10} fill="#5A2F08" opacity={0.3} />
          <Circle cx={x} cy={y} r={9.5} fill="#C39536" />
          <Circle cx={x} cy={y} r={9.5} fill="none" stroke="#7A5716" strokeWidth={1} />
          <Circle cx={x - 2} cy={y - 2.5} r={3.6} fill="#FFF1BC" />
        </G>
      ))}
      <Rect x={30} y={y - 3.5} width={333} height={7} rx={3.5} fill="url(#togBrass)" />
      {/* The cloth's turn over the rail. */}
      <Path d={`M${TOWEL[0] + 2} ${y + 6}Q${TOWEL[0] + 1} ${y - 6.5} ${TOWEL[0] + 8} ${y - 6.5}H${TOWEL[0] + TOWEL[1] - 8}Q${TOWEL[0] + TOWEL[1] - 1} ${y - 6.5} ${TOWEL[0] + TOWEL[1] - 2} ${y + 6}Z`} fill="#FFFDF3" />
      <Path d={`M${TOWEL[0] + 13} ${y - 6.5}h7v12h-7zM${TOWEL[0] + TOWEL[1] - 20} ${y - 6.5}h7v12h-7z`} fill="#2E6F86" opacity={0.85} />
      <Path d={`M${TOWEL[0] + 3} ${y + 6}h${TOWEL[1] - 6}`} stroke="#7A5A2C" strokeOpacity={0.35} strokeWidth={1.6} />
    </Art>
  );
});

/** Yellow wall with the window's light on it, tiles behind the worktop, and the cupboard under it. */
const Walls = memo(function Walls({ stage, base, front, shelf, rail }: { stage: Stage; base: number; front: number; shelf: number | null; rail: number }) {
  const [left, wide] = [-stage.left, stage.span];
  const back = base - 16;
  const tiles = back - 112;
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="togWall" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFDC7C" />
          <Stop offset="0.55" stopColor="#F2BE45" />
          <Stop offset="1" stopColor="#D99A2B" />
        </LinearGradient>
        <Pattern id="togTiles" x={0} y={back} width={56} height={56} patternUnits="userSpaceOnUse">
          <Rect width={56} height={56} fill="#7FA9A4" />
          {[[0, 0], [28, 0], [0, 28], [28, 28]].map(([tx, ty], at) => (
            <G key={at} transform={`translate(${tx} ${ty})`}>
              <Rect x={1} y={1} width={26} height={26} rx={1.5} fill={at === 1 || at === 2 ? '#B9D8D2' : '#AACDC7'} />
              <Path d="M2.5 25V2.5H25" stroke="#E6F4F0" strokeWidth={1.3} fill="none" />
            </G>
          ))}
        </Pattern>
        <Pattern id="togWood" width={300} height={40} patternUnits="userSpaceOnUse">
          <Rect width={300} height={40} fill="#D69A58" />
          <Rect y={20} width={170} height={20} fill="#C98B48" />
          <Rect x={210} width={90} height={20} fill="#DEA868" />
          <Path d="M0 7q75 4 150 0t150 0M0 14q75 -3 150 0t150 0M0 27q75 3 150 0t150 0M0 34q75 -4 150 0t150 0" stroke="#A86C30" strokeOpacity={0.45} strokeWidth={1} fill="none" />
          <Path d="M0 .5h300M0 20.5h300M170 20v20M210 0v20" stroke="#8A5424" strokeOpacity={0.6} strokeWidth={0.9} />
        </Pattern>
        <LinearGradient id="togDeep" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#5A2F08" stopOpacity={0.4} />
          <Stop offset="1" stopColor="#5A2F08" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={left} width={wide} height={stage.h} fill="url(#togWall)" />
      {/* The window, thrown across the wall. */}
      <G fill="#FFF3C4" opacity={0.5} transform={`translate(${stage.wide ? -120 : 0} ${rail - 60})`}>
        <Path d="M-20 -60L70 -90V60L-20 96ZM80 -93L170 -123V20L80 56ZM-20 108L70 72V222L-20 262ZM80 68L170 32V178L80 218Z" />
      </G>
      <Rect x={left} y={tiles} width={wide} height={back - tiles} fill="url(#togTiles)" />
      <Rect x={left} y={tiles - 7} width={wide} height={8} rx={2} fill="#DCEDE8" />
      <Rect x={left} y={tiles + 1} width={wide} height={3} fill="#3E6A66" opacity={0.4} />
      {shelf === null ? null : (
        <>
          <Rect x={left} y={shelf + 9} width={wide} height={15} fill="#3A1D08" opacity={0.26} />
          <Rect x={left} y={shelf - 5} width={wide} height={7} fill="#E3B074" />
          <Rect x={left} y={shelf + 2} width={wide} height={9} fill="#A86C30" />
          <Path d={`M${left} ${shelf + 2.5}h${wide}`} stroke="#F6D8AC" strokeWidth={1} />
        </>
      )}
      {/* The worktop, its front edge, and the cupboard. */}
      <Rect x={left} y={back} width={wide} height={front - back} fill="url(#togWood)" />
      <Rect x={left} y={back} width={wide} height={14} fill="url(#togDeep)" />
      <Rect x={left} y={front} width={wide} height={stage.h - front} fill="#2A5A62" />
      <Rect x={left} y={front + 9} width={wide} height={18} fill="url(#togDeep)" />
      <Rect x={left} y={front} width={wide} height={10} fill="#A86C30" />
      <Rect x={left} y={front} width={wide} height={1.6} fill="#F6D8AC" />
      <Rect x={left} y={front + 9} width={wide} height={1.4} fill="#1C0D05" opacity={0.5} />
    </Room>
  );
});
