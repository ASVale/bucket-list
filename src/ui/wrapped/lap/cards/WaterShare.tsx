/**
 * The share of the water: a tall measuring glass on a laboratory bench, filled
 * to the share of the list's water that has been swum in.
 *
 * The glass is graduated in hundredths and the water in it is to scale. Most
 * people's is a film along the bottom, so a lens on a brass stand is brought
 * up to it, and in the lens the same line is large, with its own finer marks.
 * The water poured in this year lies on top, a brighter colour.
 * Poked, the water rocks in the glass.
 *
 * How it copes with what a year can hold (see also the README):
 *  - from less than a thousandth to the whole of it: the lens is there up to
 *    an eighth of the glass, and chooses its own magnification; above that
 *    the glass speaks for itself and a flask stands where the lens was;
 *  - nothing new this year: the card on the wall says how many waters, no more;
 *  - many new ones: four are written down and the rest counted;
 *  - long names: written smaller, then cut;
 *  - a short phone: a shorter glass, the same share of it full. The flask is
 *    smaller, or not there, and fewer waters are named beside the lens, so that
 *    nothing stands in front of the card on the wall.
 */
import { memo, type ReactNode } from 'react';
import { interpolate, useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';
import { num } from '@/core/wrapped/words';

import { Nail, Pool, Shade, Stud, Tube } from '../bits';
import { Art, Caption, captionOf, Card, Part, Room, sentences, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, Unroll, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, wrapToFit } from '../tokens';

export const WATER_SHARE_INK = ink.onLight;
const WALL = '#DCE7E2';
const PRINT = '#1D4E7C';
/** The glass: its middle, half its inside width, and how deep its round looks. */
const CX = 128;
const HALF = 50;
const DEEP = 8.5;
/** Up to this share the lens is needed. */
const LENS_UP_TO = 0.125;
/** The lens, rim and all, from its middle. */
const LENS = 63;
/** A flask any smaller than this is a toy: the bench is left clear. */
const LEAST_FLASK = 0.42;
/** The card on the wall: the most waters it names, what is over the first of them, and the height of each. */
const INDEX_ROWS = 5;
const INDEX_HEAD = 74;
const INDEX_ROW = 20;

/** This year's waters as they are written on the card: by name while there is room, and the rest counted. */
function indexRows(added: readonly string[], room: number): { text: string; named: boolean }[] {
  const most = Math.max(1, Math.min(INDEX_ROWS, room));
  const shown = added.length > most ? added.slice(0, most - 1) : added;
  const more = added.length - shown.length;
  return [...shown.map((text) => ({ text, named: true })), ...(more > 0 ? [{ text: shown.length ? `and ${num(more)} more` : `${num(more)} of them`, named: false }] : [])];
}
const indexHeight = (rows: number) => (rows > 0 ? INDEX_HEAD + rows * INDEX_ROW : 54);

export function WaterShare({ stat, place }: CardProps<'water-share'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3000);
  return <Bench stage={stage} clock={clock} stat={stat} />;
}

const Bench = memo(function Bench({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'water-share'> }) {
  const { share, addedKm2, totalKm2, added, swum, waters } = stat.data;
  const caption = { ...sentences(stat.line), size: 16.5, softSize: 15 };
  const captionBottom = stage.bottom - 14;
  const bench = captionBottom - captionOf(caption).height - 20 - 50;
  const plate = stage.top + 10;
  // The inside of the glass: from its floor to the mark at the hundred.
  const floor = bench - 8;
  const full = Math.max(plate + 132, floor - 470);
  const high = floor - full;
  const level = floor - high * Math.min(1, share);
  const fresh = Math.min(share, addedKm2 / totalKm2);
  const lens = share <= LENS_UP_TO;
  const index = plate + 128;
  // Beside the lens the card stops short of its rim; the flask is made to stand clear of the card instead.
  const names = lens ? Math.floor((Math.min(level, bench - 34) - LENS - 8 - index - INDEX_HEAD) / INDEX_ROW) : INDEX_ROWS;
  const rows = indexRows(added.map(({ title }) => title), names);
  const flask = Math.min(1, (bench + 18 - (index + indexHeight(rows.length) + 12)) / 144);

  const fill = useDerivedValue(() => easeOut(span(clock.value, 650, 1100)));
  const rock = usePoke('wob');
  const surface = useAnimatedStyle(() => ({ transform: [{ translateY: 0 }, { rotate: `${interpolate(rock.poked.value, [0, 0.18, 0.4, 0.62, 0.82, 1], [0, 4, -3, 2, -0.8, 0])}deg` }] }));
  const water: Box = [CX - HALF, level - DEEP - 8, HALF * 2, floor - level + DEEP * 2 + 8];

  return (
    <Card stage={stage} spoken={stat.spoken} ground={WALL} grain={0.16} wall={<Laboratory stage={stage} bench={bench} />}>
      <Plate y={plate} headline={stat.headline} clock={clock} />
      <Index clock={clock} y={index} rows={rows} swum={swum} waters={waters} />

      {/* The far side of the glass, the water, then the near side over it. */}
      <Art>
        <Defs>
          <LinearGradient id="waterFoot" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#D5ECE6" />
            <Stop offset="0.5" stopColor="#9CC7C1" />
            <Stop offset="1" stopColor="#5F938F" />
          </LinearGradient>
          <LinearGradient id="waterBack" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#6FA39F" stopOpacity={0.42} />
            <Stop offset="0.12" stopColor="#CFE6E1" stopOpacity={0.24} />
            <Stop offset="0.7" stopColor="#fff" stopOpacity={0.3} />
            <Stop offset="0.94" stopColor="#A9CFC9" stopOpacity={0.3} />
            <Stop offset="1" stopColor="#5B918D" stopOpacity={0.45} />
          </LinearGradient>
        </Defs>
        <Pool cx={CX + 26} cy={bench + 17} rx={88} ry={11} color="#2A1508" strength={0.5} />
        <Ellipse cx={CX + 58} cy={bench + 21} rx={46} ry={4.5} fill="#BFF1F2" opacity={0.3} />
        {/* The foot: six-sided, so it does not roll. */}
        <Path d={`M${CX - 73} ${bench + 11}l27-10h92l27 10v8l-27 11h-92l-27-11z`} fill="url(#waterFoot)" />
        <Path d={`M${CX - 73} ${bench + 11}l27 9h92l27-9M${CX - 46} ${bench + 20}v10M${CX + 46} ${bench + 20}v10`} stroke="#fff" strokeOpacity={0.75} strokeWidth={1.1} fill="none" />
        <Path d={`M${CX - 73} ${bench + 11}l27-10h92l27 10-27 9h-92z`} fill="#E6F5F1" opacity={0.55} />
        <Path d={`M${CX - 73} ${bench + 11}v8l27 11h92l27-11v-8`} stroke="#4B7F7C" strokeWidth={0.9} fill="none" />
        <Ellipse cx={CX} cy={bench + 6} rx={HALF - 6} ry={6} fill="#5F938F" opacity={0.4} />
        <Path d={`M${CX - HALF} ${full - 26}V${floor}a${HALF} ${DEEP} 0 0 0 ${HALF * 2} 0V${full - 26}a${HALF} ${DEEP} 0 0 0 ${-HALF * 2} 0z`} fill="url(#waterBack)" />
        <Ellipse cx={CX} cy={floor} rx={HALF} ry={DEEP} fill="#8FBDB8" opacity={0.42} />
      </Art>

      <Unroll box={water} open={fill} grow="up">
        <Part box={water} clip>
          {/* Wider and deeper than the glass, so that its edge is never seen when it rocks. */}
          <Part box={[CX - 90, level, 180, floor - level + 40]} pivot={[CX, level]} style={surface}>
            <Water level={level} floor={floor} divide={level + high * fresh} />
          </Part>
        </Part>
      </Unroll>

      <Art>
        <Glass full={full} floor={floor} high={high} bench={bench} />
      </Art>
      <Marks full={full} high={high} lens={lens} share={share} />
      {lens ? (
        <Lens clock={clock} share={share} fresh={fresh} cy={level} bench={bench} full={full} />
      ) : flask >= LEAST_FLASK ? (
        <Flask clock={clock} bench={bench} k={flask} />
      ) : null}
      <Poke box={[CX - 60, full - 20, lens ? 78 : 124, high + 44]} onPoke={rock.poke} />

      <Arrive clock={clock} kind="rise" at={2100} box={[0, captionBottom - 120, 393, 128]}>
        <Caption bottom={captionBottom} {...caption} color="#F7EAD2" soft="#DCC49F" />
      </Arrive>
    </Card>
  );
});

/** The wall in daylight and the bench across the room. */
const Laboratory = memo(function Laboratory({ stage, bench }: { stage: Stage; bench: number }) {
  const { left, span: wide, h } = stage;
  const x = -left;
  return (
    <Room stage={stage}>
      <Defs>
        <LinearGradient id="waterWall" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#EEF4EE" />
          <Stop offset="0.55" stopColor="#D5E3DE" />
          <Stop offset="1" stopColor="#A9C0BC" />
        </LinearGradient>
        <LinearGradient id="waterTeak" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8A5330" />
          <Stop offset="1" stopColor="#B47645" />
        </LinearGradient>
        <LinearGradient id="waterFront" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3B1F11" />
          <Stop offset="0.3" stopColor="#5A321C" />
          <Stop offset="1" stopColor="#432414" />
        </LinearGradient>
        <Pattern id="waterGrain" width={393} height={34} patternUnits="userSpaceOnUse">
          <Path d="M0 5q90 3 190 0t203 1M0 13q60-3 150 1t243-2M0 20q120 4 210 0t183 2M0 28q80-3 170 0t223-1" stroke="#2A1408" strokeOpacity={0.28} strokeWidth={0.8} fill="none" />
          <Path d="M60 9q40-3 84 0M230 24q50 3 100 0" stroke="#F0C08C" strokeOpacity={0.24} strokeWidth={0.8} fill="none" />
        </Pattern>
      </Defs>
      <Rect x={x} width={wide} height={h} fill="url(#waterWall)" />
      {/* Daylight through a tall window somewhere to the left. */}
      <G opacity={0.5}>
        {[0, 1].map((k) => (
          <G key={k}>
            <Path d={`M${-30 + k * 128} -10h108l150 ${bench + 10}h-108z`} fill="#FFFDF0" opacity={0.42} />
            <Path d={`M${-22 + k * 128} -10h92l150 ${bench + 10}h-92z`} fill="#FFFDF0" opacity={0.42} />
          </G>
        ))}
      </G>
      {/* A dado rail behind the bench. */}
      <Rect x={x} y={bench - 66} width={wide} height={66} fill="#8FB0A9" opacity={0.5} />
      <Rect x={x} y={bench - 70} width={wide} height={5} fill="#F3F8F3" opacity={0.95} />
      <Rect x={x} y={bench - 65} width={wide} height={2.4} fill="#4F726C" opacity={0.4} />
      <Rect x={x} y={bench - 14} width={wide} height={14} fill="#1F3530" opacity={0.14} />
      <Rect x={x} y={bench - 6} width={wide} height={6} fill="#1F3530" opacity={0.18} />
      {/* The bench: its top, its nosing, its front. */}
      <Rect x={x} y={bench} width={wide} height={36} fill="url(#waterTeak)" />
      <Rect x={x} y={bench} width={wide} height={36} fill="url(#waterGrain)" />
      <Rect x={x} y={bench} width={wide} height={1.2} fill="#5A321C" />
      <Rect x={x} y={bench + 36} width={wide} height={9} fill="#C98C58" />
      <Rect x={x} y={bench + 36} width={wide} height={1.6} fill="#F0C899" />
      <Rect x={x} y={bench + 43} width={wide} height={3} fill="#6E4022" />
      <Rect x={x} y={bench + 46} width={wide} height={h - bench - 46} fill="url(#waterFront)" />
      <G transform={`translate(0 ${bench + 46})`} opacity={0.6}>
        <Rect x={x} width={wide} height={h - bench - 46} fill="url(#waterGrain)" />
      </G>
      <Rect x={x} y={bench + 46} width={wide} height={9} fill="#000" opacity={0.26} />
    </Room>
  );
});

/** The headline on an enamel plate screwed to the wall, the share large in cobalt. */
function Plate({ y, headline, clock }: { y: number; headline: string; clock: Clock }) {
  // "1.3% of the water": the share and what it is a share of.
  const [, value = headline, rest = ''] = /^(.*?%)\s+(.*)$/.exec(headline) ?? [];
  const big = sizeToFit(value, face.display, value.length > 6 ? 176 : 150, 62, 25);
  const [x, w, h] = [28, 337, 84];
  const block = value.length > 6 ? 186 : 152;
  return (
    <Arrive clock={clock} kind="fade" at={0} box={[x, y, w, h]}>
      <Art box={[x - 6, y - 6, w + 26, h + 26]}>
        <Defs>
          <Stud />
          <LinearGradient id="waterEnamel" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.5" stopColor="#F6F6EF" />
            <Stop offset="1" stopColor="#DFE4DE" />
          </LinearGradient>
        </Defs>
        <Shade x={x} y={y} w={w} h={h} rx={9} far={6} color="#23403C" strength={0.42} />
        <Rect x={x} y={y} width={w} height={h} rx={9} fill="#163F6B" />
        <Rect x={x + 1} y={y + 1} width={w - 2} height={h - 2} rx={8} fill="none" stroke="#6D9BC6" strokeOpacity={0.8} strokeWidth={1.2} />
        <Rect x={x + 6} y={y + 6} width={w - 12} height={h - 12} rx={5} fill="url(#waterEnamel)" />
        <Path d={`M${x + 6} ${y + 11}a5 5 0 0 1 5-5h${w - 90}l-46 ${h - 12}h-${w - 141}a5 5 0 0 1-5-5z`} fill="#fff" opacity={0.5} />
        {/* Knocks where the enamel has gone from the iron. */}
        <Path d={`M${x + w - 3} ${y + 52}l-6 3-1 6 4 4 3-1z`} fill="#4B2A1C" />
        <Path d={`M${x + w - 8} ${y + 54}l-2.500 1.500-.5 5 2.500 3z`} fill="#A2562B" opacity={0.7} />
        <Path d={`M${x + 58} ${y + h - 1}l3-5 6-1 5 3 1 3z`} fill="#4B2A1C" />
        {[
          [x + 15, y + 15],
          [x + w - 15, y + 15],
          [x + 15, y + h - 15],
          [x + w - 15, y + h - 15],
        ].map(([sx, sy], at) => (
          <G key={at}>
            <Nail cx={sx} cy={sy} r={3.6} />
            <Path d={`M${sx - 2.4} ${sy + (at % 2 ? 1.2 : -1)}l4.800 ${at % 2 ? -2.4 : 2}`} stroke="#5E430F" strokeWidth={0.9} />
          </G>
        ))}
        <Path d={`M${x + 26 + block} ${y + 22}v${h - 44}`} stroke="#163F6B" strokeOpacity={0.4} strokeWidth={1} />
      </Art>
      <Words x={x + 22 + block / 2} y={y + h / 2 + big * 0.35} w={block + 20} align="centre" face={face.display} size={big} color="#163F6B">{value}</Words>
      <Words x={x + 40 + block} y={y + h / 2 + 8} w={150} face={face.italic} size={sizeToFit(rest, face.italic, w - block - 66, 24, 15)} color="#163F6B">{rest}</Words>
    </Arrive>
  );
}

/** An index card pinned to the wall: how many waters, and this year's by name. */
function Index({ clock, y, rows, swum, waters }: { clock: Clock; y: number; rows: ReturnType<typeof indexRows>; swum: number; waters: number }) {
  const [x, w] = [216, 150];
  const h = indexHeight(rows.length);
  return (
    <Arrive clock={clock} kind="slap" at={1500} turn={1.8} box={[x, y, w, h]}>
      <Art box={[x - 6, y - 12, w + 24, h + 30]}>
        <Defs>
          <Stud />
        </Defs>
        <Shade x={x} y={y} w={w} h={h} rx={2} far={5} color="#23403C" strength={0.34} />
        <Rect x={x} y={y} width={w} height={h} rx={2} fill="#FCF8EA" />
        <Path d={`M${x} ${y + 21}h${w}`} stroke="#C4453B" strokeWidth={1} opacity={0.75} />
        {/* Ruled where the writing sits. */}
        <Path d={`M${x} ${y + 46}h${w}`} stroke="#8DB0C6" strokeWidth={0.6} opacity={0.75} />
        {rows.map((_, at) => (
          <Path key={at} d={`M${x} ${y + 85.500 + at * 20}h${w}`} stroke="#8DB0C6" strokeWidth={0.6} opacity={0.75} />
        ))}
        {/* The colour it is in the glass. */}
        {rows.length > 0 ? <Path d={`M${x + w - 17} ${y + 53}q5 6 5 9a5 5 0 0 1-10 0q0-3 5-9z`} fill="#35B3BF" stroke="#0F7488" strokeWidth={0.7} /> : null}
        <Path d={`M${x + 0.4} ${y + 2}V${y + h - 2}`} stroke="#fff" strokeWidth={0.8} />
        <Path d={`M${x + 2} ${y + h - 0.4}h${w - 4}`} stroke="#B9AD8C" strokeWidth={0.8} />
        <Nail cx={x + w / 2} cy={y + 2} r={4.6} />
      </Art>
      <Words x={x + 12} y={y + 16} w={w} face={face.over} size={10} spacing={1.9} color="#8E2F27">SWUM IN, EVER</Words>
      <Words x={x + 12} y={y + 41} w={w} face={face.hand} size={24} color="#1E3247">{`${num(swum)} of ${num(waters)}`}</Words>
      {rows.length > 0 ? <Words x={x + 12} y={y + 63} w={w} face={face.over} size={10} spacing={1.9} color="#8E2F27">NEW THIS YEAR</Words> : null}
      {rows.map((row, at) => {
        const text = wrapToFit(row.text, face.hand, { width: w - 22, size: 18.5, least: 12.5, lines: 1 });
        return (
          <Words key={at} x={x + 12} y={y + 81.5 + at * 20} w={w} face={face.hand} size={text.size} color={row.named ? '#1E3247' : '#5C6C78'}>{text.lines[0]}</Words>
        );
      })}
    </Arrive>
  );
}

/** What is in the glass: older water below, this year's on top of it, and the round of its surface. */
function Water({ level, floor, divide }: { level: number; floor: number; divide: number }) {
  const [x, w] = [CX - 90, 180];
  const under = Math.min(floor, divide);
  return (
    <Art box={[x, level - DEEP, w, floor - level + 40 + DEEP]}>
      <Defs>
        <LinearGradient id="waterOld" gradientUnits="userSpaceOnUse" x1={CX - HALF} y1={0} x2={CX + HALF} y2={0}>
          <Stop offset="0" stopColor="#0B4766" />
          <Stop offset="0.22" stopColor="#1D7096" />
          <Stop offset="0.62" stopColor="#2F8DB0" />
          <Stop offset="0.86" stopColor="#1A6A8F" />
          <Stop offset="1" stopColor="#0A4260" />
        </LinearGradient>
        <LinearGradient id="waterNew" gradientUnits="userSpaceOnUse" x1={CX - HALF} y1={0} x2={CX + HALF} y2={0}>
          <Stop offset="0" stopColor="#127E93" />
          <Stop offset="0.22" stopColor="#2FAFBC" />
          <Stop offset="0.62" stopColor="#63D3D2" />
          <Stop offset="0.86" stopColor="#2BA6B5" />
          <Stop offset="1" stopColor="#0F7488" />
        </LinearGradient>
      </Defs>
      {/* The bottom is the round floor of the glass. */}
      <Path d={`M${x} ${level}h${w}V${floor}H${CX + HALF}a${HALF} ${DEEP} 0 0 1 ${-HALF * 2} 0H${x}z`} fill="url(#waterNew)" opacity={0.94} />
      {under > level + 0.4 || divide <= level + 0.4 ? (
        <Path d={`M${x} ${under}H${CX - HALF}a${HALF} ${DEEP} 0 0 0 ${HALF * 2} 0H${x + w}V${floor}H${CX + HALF}a${HALF} ${DEEP} 0 0 1 ${-HALF * 2} 0H${x}z`} fill="url(#waterOld)" opacity={0.94} />
      ) : null}
      <Ellipse cx={CX} cy={level} rx={HALF + 1} ry={DEEP} fill="#A7EDEA" />
      <Ellipse cx={CX} cy={level + 0.8} rx={HALF - 3} ry={DEEP - 1.8} fill="#6FD6D6" />
      <Path d={`M${CX - 30} ${level - 3}q26-3.500 52 0`} stroke="#fff" strokeOpacity={0.8} strokeWidth={1.4} fill="none" strokeLinecap="round" />
    </Art>
  );
}

/** The near side of the glass: its walls, its lip and spout, and the light on it. */
function Glass({ full, floor, high, bench }: { full: number; floor: number; high: number; bench: number }) {
  const lip = full - 26;
  const [l, r] = [CX - HALF, CX + HALF];
  return (
    <>
      <Defs>
        <LinearGradient id="waterShine" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity={0.95} />
          <Stop offset="0.65" stopColor="#fff" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#fff" stopOpacity={0.15} />
        </LinearGradient>
      </Defs>
      {/* Walls: two lines each, since glass has a thickness. */}
      <Path d={`M${l - 1.5} ${lip}V${floor + 2}q0 6 6 ${bench - floor + 4}M${r + 1.5} ${lip}V${floor + 2}q0 6-6 ${bench - floor + 4}`} stroke="#4B7F7C" strokeWidth={1.3} fill="none" />
      <Path d={`M${l + 1.8} ${lip + 4}V${floor}M${r - 1.8} ${lip + 4}V${floor}`} stroke="#fff" strokeOpacity={0.75} strokeWidth={1.3} />
      <Path d={`M${l} ${floor}a${HALF} ${DEEP} 0 0 0 ${HALF * 2} 0`} stroke="#fff" strokeOpacity={0.8} strokeWidth={1.2} fill="none" />
      {/* The lip, drawn out to a spout on the right. */}
      <Path d={`M${l - 3} ${lip}a${HALF + 3} ${DEEP + 1} 0 0 1 ${HALF * 2 - 8} -5.500q10-4.500 22-3-6 8-11 9.500a${HALF + 3} ${DEEP + 1} 0 0 1 ${-HALF * 2 - 3} -1z`} fill="#fff" fillOpacity={0.28} stroke="#4B7F7C" strokeWidth={1.3} strokeLinejoin="round" />
      <Path d={`M${l} ${lip + 1.500}a${HALF} ${DEEP} 0 0 0 ${HALF * 2} 0`} stroke="#fff" strokeOpacity={0.9} strokeWidth={1.6} fill="none" />
      {/* Daylight down the left, a narrower line down the right. */}
      <Rect x={l + 7} y={lip + 14} width={5.5} height={high + 8} rx={2.7} fill="url(#waterShine)" />
      <Rect x={l + 15} y={lip + 14} width={1.8} height={high * 0.8} rx={0.9} fill="url(#waterShine)" opacity={0.8} />
      <Rect x={r - 11} y={lip + 18} width={2.4} height={high} rx={1.2} fill="url(#waterShine)" opacity={0.7} />
    </>
  );
}

/** The marks printed on the glass, in hundredths. */
const Marks = memo(function Marks({ full, high, lens, share }: { full: number; high: number; lens: boolean; share: number }) {
  const by = high / 100;
  const each = by * 2 >= 5.4 ? 2 : 5;
  // Under water the print shows pale.
  const wet = (mark: number) => mark < share * 100 - 1;
  const minor = (under: boolean) => {
    let d = '';
    for (let at = each; at <= 100; at += each) if (at % 10 && wet(at) === under) d += `M${CX + 34} ${(full + (100 - at) * by).toFixed(1)}q-6 1.600-12 2`;
    return d;
  };
  const tens = Array.from({ length: 10 }, (_, at) => (at + 1) * 10);
  return (
    <>
      <Art>
        <Path d={minor(false)} stroke={PRINT} strokeWidth={0.8} opacity={0.75} fill="none" />
        <Path d={minor(true)} stroke="#E8FBFA" strokeWidth={0.8} opacity={0.75} fill="none" />
        {tens.map((mark) => (
          <Path key={mark} d={`M${CX + 38} ${(full + (100 - mark) * by).toFixed(1)}q-12 3-27 3.500`} stroke={wet(mark) ? '#E8FBFA' : PRINT} strokeWidth={1.3} fill="none" />
        ))}
      </Art>
      {tens.map((mark) =>
        lens && mark === 10 && high < 360 ? null : (
          <Words key={mark} x={CX + 6} y={full + (100 - mark) * by + 7.6} w={44} align="right" face={face.over} size={12} color={wet(mark) ? '#E8FBFA' : PRINT}>{mark}</Words>
        ),
      )}
      <Words x={CX + 6} y={full - 9} w={50} align="right" face={face.over} size={9.5} spacing={0.6} color={PRINT}>% FULL</Words>
    </>
  );
});

/** The lens on its stand: the bottom of the glass again, as large as it needs to be to be read. */
function Lens({ clock, share, fresh, cy, bench, full }: { clock: Clock; share: number; fresh: number; cy: number; bench: number; full: number }) {
  const [x, r] = [CX + 72, 61];
  const y = Math.min(cy, bench - 34);
  const swing = usePoke('wob');
  const [pole, foot] = [340, bench + 14];
  const head = Math.max(full + 178, y - 150);
  return (
    <>
      <Art>
        <Defs>
          <LinearGradient id="waterPole" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#8A6418" />
            <Stop offset="0.35" stopColor="#FFF1BC" />
            <Stop offset="0.6" stopColor="#D9AE4E" />
            <Stop offset="1" stopColor="#6E4D10" />
          </LinearGradient>
          <LinearGradient id="waterIron" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#4A5357" />
            <Stop offset="1" stopColor="#1C2224" />
          </LinearGradient>
        </Defs>
        <Pool cx={pole + 4} cy={foot + 8} rx={46} ry={7} color="#2A1508" strength={0.55} />
        <Path d={`M${pole - 40} ${foot + 3}q0-9 40-9t40 9v4q0 5-6 5h-68q-6 0-6-5z`} fill="url(#waterIron)" />
        <Path d={`M${pole - 34} ${foot}q8-4 34-4`} stroke="#9AA6AA" strokeWidth={1.1} fill="none" />
        <Rect x={pole + 5} y={head + 4} width={5} height={foot - head - 6} fill="#23403C" opacity={0.13} />
        <Rect x={pole - 3} y={head} width={6} height={foot - head - 4} fill="url(#waterPole)" />
        <Circle cx={pole} cy={head - 3} r={5.4} fill="#D9AE4E" />
        <Circle cx={pole - 1.6} cy={head - 5} r={1.8} fill="#FFF6D2" />
      </Art>
      <Arrive clock={clock} kind="fade" at={1350} box={[x - r - 8, y - r - 8, pole - x + r + 22, r * 2 + 16]}>
        <Part box={[x - r - 8, y - r - 8, pole - x + r + 22, r * 2 + 16]} pivot={[pole, y]} style={swing.style}>
          <Art box={[x - r - 8, y - r - 8, pole - x + r + 22, r * 2 + 30]}>
            <Defs>
              <Tube />
              <Stud />
            </Defs>
            {/* The arm and its clamp. */}
            <Rect x={x + r + 1} y={y - 2.8} width={pole - x - r} height={5.6} fill="url(#lapTube)" />
            <Rect x={pole - 9} y={y - 9} width={18} height={18} rx={3} fill="#8A6418" />
            <Rect x={pole - 9} y={y - 9} width={18} height={6} rx={3} fill="#F6E6A8" />
            <Circle cx={pole + 1} cy={y + 1} r={5.4} fill="url(#lapStud)" stroke="#5E430F" strokeWidth={0.7} />
            <Path d={`M${pole - 2.4} ${y - 1}l6.500 4`} stroke="#5E430F" strokeWidth={1.2} />
            <Circle cx={x + 5} cy={y + 8} r={r + 2} fill="#23403C" opacity={0.13} />
            <Circle cx={x + 3} cy={y + 5} r={r + 2} fill="#23403C" opacity={0.14} />
          </Art>
          <Through x={x} y={y} r={r} share={share} fresh={fresh} />
        </Part>
      </Arrive>
      <Poke box={[x - 30, y - r, r + 34, r * 2]} onPoke={swing.poke} />
    </>
  );
}

const STEPS = [2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];

/** What the lens shows: the wall of the glass, the water against it, and marks fine enough to read it by. */
function Through({ x, y, r, share, fresh }: { x: number; y: number; r: number; share: number; fresh: number }) {
  const percent = share * 100;
  // The water's depth fills a good part of the lens, however thin it is in the glass.
  const by = 38 / percent;
  const level = y + 4;
  const floor = level + 38;
  const divide = level + fresh * 100 * by;
  const wall = x + 22;
  const step = STEPS.filter((size) => size * by >= 11).at(-1) ?? STEPS[0];
  const named = step * by >= 17 ? 1 : 2;
  const places = step * named >= 1 ? 0 : Math.max(1, Math.ceil(-Math.log10(step * named) - 1e-9));
  const marks: number[] = [];
  for (let at = 1; floor - at * step * by > y - r + 10; at++) marks.push(at);
  const [seen, nib] = [face.over, 12.5];
  return (
    <Part box={[x - r, y - r, r * 2, r * 2]}>
      <Art>
        <Defs>
          <ClipPath id="waterRound">
            <Circle cx={x} cy={y} r={r - 4} />
          </ClipPath>
          <LinearGradient id="waterBig" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#55CBCD" />
            <Stop offset="0.6" stopColor="#35B3BF" />
            <Stop offset="1" stopColor="#12798D" />
          </LinearGradient>
          <LinearGradient id="waterBigOld" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#2F8DB0" />
            <Stop offset="0.6" stopColor="#1D7096" />
            <Stop offset="1" stopColor="#0A4260" />
          </LinearGradient>
          <LinearGradient id="waterRim" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFF6CF" />
            <Stop offset="0.35" stopColor="#D9AE4E" />
            <Stop offset="0.65" stopColor="#8A6418" />
            <Stop offset="1" stopColor="#E9C76C" />
          </LinearGradient>
          <RadialGradient id="waterBulge" cx="42%" cy="36%" r="66%">
            <Stop offset="0" stopColor="#fff" stopOpacity={0.16} />
            <Stop offset="0.7" stopColor="#fff" stopOpacity={0} />
            <Stop offset="1" stopColor="#0E2B33" stopOpacity={0.36} />
          </RadialGradient>
        </Defs>
        <G clipPath="url(#waterRound)">
          <Rect x={x - r} y={y - r} width={r * 2} height={r * 2} fill="#EAF4EF" />
          <Rect x={wall + 9} y={y - r} width={r} height={r * 2} fill="#C4D8D2" />
          <Path d={`M${x - r} ${level}H${wall - 7}q7 0 7-7V${floor + 1}H${x - r}z`} fill="url(#waterBig)" />
          {fresh < share ? <Rect x={x - r} y={divide} width={wall - x + r} height={floor + 1 - divide} fill="url(#waterBigOld)" /> : null}
          <Path d={`M${x - r} ${level + 1}H${wall - 7}q6 0 7-6`} stroke="#D8FBF8" strokeWidth={2.2} fill="none" />
          {/* The thick floor and wall of the glass. */}
          <Path d={`M${x - r} ${floor}H${wall}V${y - r}h9V${floor + 16}H${x - r}z`} fill="#B9DAD4" opacity={0.92} />
          <Path d={`M${x - r} ${floor}H${wall}V${y - r}M${wall + 9} ${y - r}V${floor + 16}H${x - r}`} stroke="#4B7F7C" strokeWidth={1.1} fill="none" />
          <Path d={`M${wall + 3} ${y - r}V${floor + 6}H${x - r}`} stroke="#fff" strokeOpacity={0.85} strokeWidth={1.8} fill="none" />
          {marks.map((at) => {
            const line = floor - at * step * by;
            const wet = line > level;
            return <Path key={at} d={`M${wall - 5} ${line}h${at % named ? -9 : -16}`} stroke={wet ? '#EFFFFD' : PRINT} strokeWidth={at % named ? 1 : 1.6} />;
          })}
        </G>
      </Art>
      {marks
        .filter((at) => at % named === 0)
        .map((at) => {
          const line = floor - at * step * by;
          // Clear of the surface, and only where the lens is wide enough to hold it.
          if (Math.abs(line - level) < 6 || line - y > r * 0.6 || y - line > r * (places > 1 ? 0.42 : 0.6)) return null;
          return (
            <Words key={at} x={wall - 24} y={line + 4.4} w={44} align="right" face={seen} size={nib} color={line > level ? '#EFFFFD' : PRINT}>{`${num(at * step, places)}%`}</Words>
          );
        })}
      <Art box={[x - r - 6, y - r - 6, r * 2 + 12, r * 2 + 12]}>
        <Circle cx={x} cy={y} r={r - 3} fill="url(#waterBulge)" />
        <Path d={`M${x - r * 0.72} ${y - r * 0.28}a${r * 0.78} ${r * 0.78} 0 0 1 ${r * 0.62} ${-r * 0.46}`} stroke="#fff" strokeOpacity={0.85} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d={`M${x + r * 0.5} ${y + r * 0.58}a${r * 0.78} ${r * 0.78} 0 0 1 ${-r * 0.24} ${r * 0.14}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={2.6} strokeLinecap="round" fill="none" />
        <Circle cx={x} cy={y} r={r - 1} fill="none" stroke="url(#waterRim)" strokeWidth={6.4} />
        <Circle cx={x} cy={y} r={r + 2.2} fill="none" stroke="#5E430F" strokeWidth={0.8} />
        <Circle cx={x} cy={y} r={r - 4.2} fill="none" stroke="#5E430F" strokeWidth={0.8} />
      </Art>
    </Part>
  );
}

/** A flask it was poured from, stood by when no lens is needed. */
function Flask({ clock, bench, k }: { clock: Clock; bench: number; k: number }): ReactNode {
  const [x, y] = [298, bench + 18];
  return (
    <Arrive clock={clock} kind="drop" at={300} pivot="bottom" box={[x - 56 * k, y - 142 * k, 112 * k, 150 * k]} view={[x - 56, y - 142, 112, 150]}>
      <Art box={[x - 66, y - 146, 150, 164]}>
        <Defs>
          <LinearGradient id="waterFlask" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#6FA39F" stopOpacity={0.55} />
            <Stop offset="0.25" stopColor="#fff" stopOpacity={0.5} />
            <Stop offset="0.8" stopColor="#CFE6E1" stopOpacity={0.4} />
            <Stop offset="1" stopColor="#5B918D" stopOpacity={0.6} />
          </LinearGradient>
          <LinearGradient id="waterCork" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#A9794A" />
            <Stop offset="0.4" stopColor="#D9AE7C" />
            <Stop offset="1" stopColor="#8A5C33" />
          </LinearGradient>
        </Defs>
        <Pool cx={x + 14} cy={y - 1} rx={62} ry={8} color="#2A1508" strength={0.5} />
        <Path d={`M${x - 13} ${y - 128}V${y - 88}L${x - 50} ${y - 12}q-5 12 8 12h84q13 0 8-12L${x + 13} ${y - 88}v-40z`} fill="url(#waterFlask)" stroke="#4B7F7C" strokeWidth={1.3} />
        <Path d={`M${x - 43} ${y - 26}L${x - 49} ${y - 13}q-4 11 8 11h82q12 0 8-11l-6-13q-43 7-86 0z`} fill="#35B3BF" opacity={0.85} />
        <Ellipse cx={x} cy={y - 26} rx={43} ry={4.4} fill="#A7EDEA" />
        <Rect x={x - 17} y={y - 132} width={34} height={6} rx={3} fill="#E6F5F1" stroke="#4B7F7C" strokeWidth={1.1} />
        <Path d={`M${x - 11} ${y - 143}h22l-2 15h-18z`} fill="url(#waterCork)" />
        <Path d={`M${x - 7} ${y - 118}v30l-32 66`} stroke="#fff" strokeOpacity={0.85} strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={`M${x + 20} ${y - 62}h8M${x + 27} ${y - 48}h8M${x + 34} ${y - 34}h7`} stroke={PRINT} strokeWidth={1.1} />
      </Art>
    </Arrive>
  );
}
