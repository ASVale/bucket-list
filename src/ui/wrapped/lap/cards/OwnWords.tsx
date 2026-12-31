/**
 * The person's own words: a note they wrote, on a card slipped out of an
 * envelope, under a lamp. It is theirs alone. The note is on this screen and
 * nowhere else: it is never logged, never named in an id or a key, and never
 * part of any picture; and the card says so in as many words.
 *
 * The card is drawn up out of the envelope. A poke lifts it a little more.
 *
 * How it copes with what a note can be (see also the README):
 *  - a short one is written large on a small card; a long one is written
 *    smaller on a taller card, down to a size that can still be read;
 *  - one longer than that ends in an ellipsis, and the card says that the rest
 *    is with the thing on its list;
 *  - line breaks run on. It is only ever text: a link in it is only words.
 */
import { memo, useMemo } from 'react';
import { useAnimatedStyle } from 'react-native-reanimated';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { StatOf } from '@/core/wrapped';

import { Shade } from '../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, useOrigin, useStage, Words, type Box, type CardProps, type Stage } from '../Card';
import { Arrive, easeOut, Poke, span, useArrive, usePoke, type Clock } from '../motion';
import { face, ink, sizeToFit, widthOf, wobble, wrapToFit } from '../tokens';

export const OWN_WORDS_INK = ink.onDark;
const WALL = '#3A1D2C';
const STAYS = 'Only you see this card. There is no way to send it, and it never goes in the picture.';

/** The envelope, and the card in it. */
const ENV: readonly [x: number, w: number] = [16, 361];
const CARD: readonly [x: number, w: number] = [50, 293];
const INSET = 24;

/** The note as large as it will go in so much room: `cut` when even the smallest will not hold it all. */
function penned(note: string, width: number, room: number): { size: number; lines: string[]; leading: number; cut: boolean } {
  const whole = note.replace(/\s+/g, ' ').trim();
  for (let size = 38; ; size -= size > 22 ? 2 : 1) {
    const least = size <= 14;
    const leading = size * 1.14;
    const { lines } = wrapToFit(whole, face.hand, { width, size, least: size, lines: Math.max(1, Math.floor(room / leading)) });
    const cut = lines.join(' ').replace(/\u00A0/g, ' ') !== whole;
    if (!cut || least) return { size, lines, leading, cut };
  }
}

export function OwnWords({ stat, place }: CardProps<'own-words'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 2300);
  return <Desk stage={stage} clock={clock} stat={stat} />;
}

const Desk = memo(function Desk({ stage, clock, stat }: { stage: Stage; clock: Clock; stat: StatOf<'own-words'> }) {
  const { note, thing } = stat.data;
  const { u } = useOrigin();
  const caption = { lead: stat.line, rest: STAYS };
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;
  const over = stage.top + OVER;

  const plan = useMemo(() => {
    const pocket = stage.clear > 700 ? 142 : 104;
    const envBottom = captionTop - 26;
    const envTop = envBottom - pocket;
    const most = envTop - (over + 24);
    // A head for the thing's name, the note, and a little under it before the envelope's edge.
    const head = 50;
    const words = penned(note, CARD[1] - INSET * 2, most - head - 26);
    const tall = Math.max(158, head + words.lines.length * words.leading + (words.cut ? 40 : 26));
    // A short note's card and its envelope sit together in the middle of the wall.
    const up = Math.max(0, most - tall) * 0.42;
    return { pocket, envTop: envTop - up, words, tall, head, top: envTop - up - tall };
  }, [note, stage, captionTop, over]);
  const { pocket, envTop, words, tall, head, top } = plan;
  const bottom = envTop + pocket;
  // How far the card goes down, out of sight behind the envelope's front.
  const deep = tall + pocket * 0.8;
  const [cx, cw] = CARD;

  // Out of the envelope: from all but its top edge down in it, to where it rests.
  const far = Math.min(tall - 24, pocket + 60);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - easeOut(span(clock.value, 350, 1150))) * far * u }] }));
  const wrote = useAnimatedStyle(() => ({ opacity: span(clock.value, 700, 600) }));
  const lift = usePoke('hop');
  const title = useMemo(() => wrapToFit(thing.title, face.bookItalic, { width: cw - 90, size: 17, least: 12, lines: 1 }), [thing.title, cw]);
  const named = widthOf(title.lines[0], face.bookItalic, title.size);
  const out: Box = [0, 0, 393, bottom - 6];
  const seal = sizeToFit('PRIVATE', face.over, 78, 19, 12, 0.18);

  return (
    <Card stage={stage} spoken={`${stat.spoken}${/[.!?…]$/.test(stat.spoken.trim()) ? '' : '.'} ${STAYS}`} ground={WALL} grain={0.18} wall={<Papered stage={stage} />}>
      <Over y={over} color="#E9C08A">{stat.headline}</Over>

      {/* The envelope's back and its open flap, lined. */}
      <Art box={[ENV[0] - 10, envTop - 120, ENV[1] + 30, pocket + 146]}>
        <Defs>
          <Pattern id="ownLining" width={30} height={30} patternUnits="userSpaceOnUse">
            <Rect width={30} height={30} fill="#2F6B6C" />
            {[[8, 8, '#F0C9A0'], [23, 23, '#E58B72']].map(([fx, fy, fill]) => (
              <G key={String(fill)} transform={`translate(${fx} ${fy})`}>
                <Path d="M2 3q5 1 6 6M-3 -2q-5 -1 -6 -6" stroke="#8FC0A8" strokeWidth={1.1} fill="none" />
                {[0, 72, 144, 216, 288].map((turn) => (
                  <Ellipse key={turn} cx={0} cy={-3} rx={1.9} ry={2.6} fill={String(fill)} transform={`rotate(${turn})`} />
                ))}
                <Circle r={1.4} fill="#F7E8B8" />
              </G>
            ))}
            <Circle cx={23} cy={7} r={1.2} fill="#F7E8B8" />
            <Circle cx={7} cy={23} r={1.2} fill="#F7E8B8" />
          </Pattern>
          <LinearGradient id="ownFlap" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity={0} />
            <Stop offset="0.8" stopColor="#120510" stopOpacity={0.12} />
            <Stop offset="1" stopColor="#120510" stopOpacity={0.5} />
          </LinearGradient>
        </Defs>
        <Shade x={ENV[0]} y={envTop} w={ENV[1]} h={pocket} rx={4} far={11} color="#12040C" strength={0.7} />
        <Path d={flap(envTop, 0)} fill="#12040C" opacity={0.3} transform="translate(5 5)" />
        <Path d={flap(envTop, 0)} fill="#E8D9BC" />
        <Path d={flap(envTop, 7)} fill="url(#ownLining)" />
        <Path d={flap(envTop, 7)} fill="url(#ownFlap)" />
        <Rect x={ENV[0]} y={envTop - 1} width={ENV[1]} height={pocket} rx={3} fill="#1F4B4E" />
      </Art>

      {/* The card, coming up out of it. */}
      <Part box={out} clip>
        <Part box={[cx, top, cw, deep]} pivot="bottom" style={slide}>
          <Part box={[cx, top, cw, deep]} pivot="bottom" style={lift.style}>
            <Art box={[cx - 8, top - 6, cw + 24, deep + 14]}>
              <Defs>
                <LinearGradient id="ownCard" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#FFFBEE" />
                  <Stop offset="0.6" stopColor="#F8EFDA" />
                  <Stop offset="1" stopColor="#E9DBBC" />
                </LinearGradient>
                <LinearGradient id="ownTuck" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#5A3A22" stopOpacity={0} />
                  <Stop offset="0.6" stopColor="#5A3A22" stopOpacity={0.42} />
                </LinearGradient>
                <Pattern id="ownLaid" width={4} height={40} patternUnits="userSpaceOnUse">
                  <Path d="M0 .5h4M0 4.5h4M0 8.5h4M0 12.5h4M0 16.5h4M0 20.5h4M0 24.5h4M0 28.5h4M0 32.5h4M0 36.5h4" stroke="#B59E6E" strokeOpacity={0.16} strokeWidth={0.7} />
                </Pattern>
              </Defs>
              <Shade x={cx} y={top} w={cw} h={deep} rx={3} far={8} color="#12040C" strength={0.55} />
              <Rect x={cx} y={top} width={cw} height={deep} rx={3} fill="url(#ownCard)" />
              <Rect x={cx} y={top} width={cw} height={deep} rx={3} fill="url(#ownLaid)" />
              <Rect x={cx + 0.8} y={top + 0.8} width={cw - 1.6} height={deep - 2} rx={2.4} fill="none" stroke="#C39536" strokeWidth={1.6} />
              <Rect x={cx + 7} y={top + 7} width={cw - 14} height={deep} rx={1} fill="none" stroke="#C39536" strokeOpacity={0.5} strokeWidth={0.7} />
              {/* A rule either side of the thing's name. */}
              <Path d={`M${cx + INSET - 4} ${top + 29}H${196.5 - named / 2 - 9}M${196.5 + named / 2 + 9} ${top + 29}H${cx + cw - INSET + 4}`} stroke="#C39536" strokeWidth={0.9} />
              {/* What the envelope's edge keeps in shade. */}
              <Rect x={cx} y={envTop - 16} width={cw} height={pocket} fill="url(#ownTuck)" />
            </Art>
            <Words x={196.5} y={top + 34} align="centre" w={cw} face={face.bookItalic} size={title.size} color="#8A5A1E">{title.lines[0]}</Words>
            <Part box={[cx, top, cw, tall]} style={wrote}>
              {words.lines.map((line, at) => (
                <Words key={at} x={cx + INSET} y={top + head + words.size * 0.8 + at * words.leading} w={cw - INSET} face={face.hand} size={words.size} color="#25325A">{line}</Words>
              ))}
              {words.cut ? <Words x={cx + cw - INSET} y={top + tall - 13} align="right" w={240} face={face.captionSoft} size={12} color="#8A6A48">The rest is where you wrote it, on your list.</Words> : null}
            </Part>
          </Part>
        </Part>
      </Part>

      {/* The front of the envelope, over the foot of the card. */}
      <Art box={[ENV[0] - 4, envTop - 6, ENV[1] + 8, pocket + 12]}>
        <Defs>
          <LinearGradient id="ownPaper" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FBF0D8" />
            <Stop offset="1" stopColor="#DFCDA8" />
          </LinearGradient>
        </Defs>
        <Path d={`M${ENV[0]} ${envTop}L${ENV[0] + 176} ${envTop + pocket * 0.62}Q196.5 ${envTop + pocket * 0.72} ${ENV[0] + ENV[1] - 176} ${envTop + pocket * 0.62}L${ENV[0] + ENV[1]} ${envTop}V${bottom - 4}q0 4 -4 4H${ENV[0] + 4}q-4 0 -4 -4Z`} fill="#6A4A34" opacity={0.35} transform="translate(0 -2.5)" />
        <Path d={`M${ENV[0]} ${envTop}L${ENV[0] + 176} ${envTop + pocket * 0.62}Q196.5 ${envTop + pocket * 0.72} ${ENV[0] + ENV[1] - 176} ${envTop + pocket * 0.62}L${ENV[0] + ENV[1]} ${envTop}V${bottom - 4}q0 4 -4 4H${ENV[0] + 4}q-4 0 -4 -4Z`} fill="#EBDCBC" />
        <Path d={`M${ENV[0]} ${envTop}L${ENV[0] + 176} ${envTop + pocket * 0.62}M${ENV[0] + ENV[1]} ${envTop}L${ENV[0] + ENV[1] - 176} ${envTop + pocket * 0.62}`} stroke="#FFFBEE" strokeWidth={1.3} />
        {/* The bottom fold, laid over the two sides. */}
        <Path d={`M${ENV[0] + 2} ${bottom - 1}L${196.5 - 22} ${envTop + pocket * 0.5}Q196.5 ${envTop + pocket * 0.38} ${196.5 + 22} ${envTop + pocket * 0.5}L${ENV[0] + ENV[1] - 2} ${bottom - 1}Z`} fill="#6A4A34" opacity={0.26} transform="translate(0 -2.5)" />
        <Path d={`M${ENV[0] + 2} ${bottom}L${196.5 - 22} ${envTop + pocket * 0.5}Q196.5 ${envTop + pocket * 0.38} ${196.5 + 22} ${envTop + pocket * 0.5}L${ENV[0] + ENV[1] - 2} ${bottom}Z`} fill="url(#ownPaper)" />
        <Path d={`M${ENV[0] + 5} ${bottom - 2}L${196.5 - 22} ${envTop + pocket * 0.5}Q196.5 ${envTop + pocket * 0.38} ${196.5 + 22} ${envTop + pocket * 0.5}L${ENV[0] + ENV[1] - 5} ${bottom - 2}`} stroke="#FFFBEE" strokeWidth={1.2} fill="none" />
      </Art>
      {/* A rubber stamp: whose it is. */}
      <Arrive clock={clock} kind="thump" at={1550} turn={-7} box={[196.5 - 52, bottom - 48, 104, 32]}>
        <Art>
          <Rect x={196.5 - 49} y={bottom - 45} width={98} height={26} rx={2.5} fill="none" stroke="#A8302F" strokeWidth={2} strokeOpacity={0.82} />
          <Rect x={196.5 - 46} y={bottom - 42} width={92} height={20} rx={1.5} fill="none" stroke="#A8302F" strokeWidth={0.7} strokeOpacity={0.7} />
        </Art>
        <Words x={196.5} y={bottom - 32 + seal * 0.36} align="centre" w={120} face={face.over} size={seal} spacing={seal * 0.18} color="#A8302F" opacity={0.86}>PRIVATE</Words>
      </Arrive>

      <Arrive clock={clock} kind="rise" at={1650} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#FBEBD6" soft="#DDB9B0" />
      </Arrive>
      <Poke box={[cx + 10, top, cw - 20, tall]} onPoke={lift.poke} />
    </Card>
  );
});

/** The open flap, standing up behind the card; `by` in from its edge for the lining. */
function flap(y: number, by: number): string {
  const [x, w] = ENV;
  return `M${x + by} ${y}L${x + 13 + by} ${y - 92 + by}q3 -14 17 -14H${x + w - 30 - by}q14 0 17 14L${x + w - by} ${y}Z`;
}

/** The wall: plum damask, with a lamp somewhere over the left shoulder. */
const Papered = memo(function Papered({ stage }: { stage: Stage }) {
  const [left, wide] = [-stage.left, stage.span];
  return (
    <Room stage={stage}>
      <Defs>
        <Pattern id="ownDamask" width={66} height={92} patternUnits="userSpaceOnUse">
          {[[33, 46], [0, 0], [66, 0], [0, 92], [66, 92]].map(([px, py], at) => (
            <G key={at} transform={`translate(${px} ${py})`} opacity={0.5}>
              <Path d="M0 -32C9 -22 9 -12 0 -4C-9 -12 -9 -22 0 -32Z" fill="#6A3A50" />
              <Path d="M0 32C7 24 7 14 0 6C-7 14 -7 24 0 32Z" fill="#6A3A50" />
              <Path d="M3 0C10 -10 22 -10 25 -1C20 -4 15 -2 14 3C12 8 6 7 3 0ZM-3 0C-10 -10 -22 -10 -25 -1C-20 -4 -15 -2 -14 3C-12 8 -6 7 -3 0Z" fill="#6A3A50" />
              <Path d="M4 6C10 10 13 17 9 24C8 17 5 13 1 11ZM-4 6C-10 10 -13 17 -9 24C-8 17 -5 13 -1 11Z" fill="#6A3A50" />
              <Circle r={2.4} fill="#8A5468" />
              <Path d="M0 -26v14M0 26v-12" stroke="#4A2436" strokeWidth={1} />
            </G>
          ))}
        </Pattern>
        <RadialGradient id="ownLamp" cx="28%" cy="14%" r="80%">
          <Stop offset="0" stopColor="#FFC98A" stopOpacity={0.42} />
          <Stop offset="1" stopColor="#FFC98A" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="ownDusk" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.35" stopColor="#170812" stopOpacity={0} />
          <Stop offset="1" stopColor="#170812" stopOpacity={0.72} />
        </LinearGradient>
      </Defs>
      <Rect x={left} width={wide} height={stage.h} fill="#4B2639" />
      <Rect x={left} width={wide} height={stage.h} fill="url(#ownDamask)" />
      <Rect x={left} width={wide} height={stage.h} fill="url(#ownLamp)" />
      <Rect x={left} width={wide} height={stage.h} fill="url(#ownDusk)" />
      {Array.from({ length: 5 }, (_, at) => (
        <Circle key={at} cx={40 + wobble(at, 3) * 300} cy={stage.top + 40 + wobble(at, 4) * 260} r={0.9} fill="#FFDDA8" opacity={0.35} />
      ))}
    </Room>
  );
});
