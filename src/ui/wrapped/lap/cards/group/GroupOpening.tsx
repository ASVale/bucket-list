/**
 * How a group's year opens: the reception desk of a small guest house. The
 * visitors' book lies open with how many things were done written large in it,
 * and on the board behind hangs a key for everybody who has joined.
 *
 * The keys are the members, not the ones who ticked: they are all alike, and
 * nothing on the card says that somebody ticked nothing.
 *
 * How it copes with what a year can hold (see also the README):
 *  - one thing: the word is written where the figure would be;
 *  - a figure of four or five digits is written smaller, on the same line;
 *  - a long group name takes three lines of the left-hand page, then is cut;
 *  - up to ten keys hang in one row, more in two;
 *  - a short phone lowers the board and closes the book up a little.
 */
import { memo } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Shade, Stud } from '../../bits';
import { Art, Caption, captionOf, Card, OVER, Over, Part, Room, sentences, squeeze, useStage, Words, type GroupCardProps, type Stage } from '../../Card';
import { Arrive, Poke, useArrive, usePoke, type Clock } from '../../motion';
import { face, ink, sizeToFit, wrapToFit } from '../../tokens';

export const GROUP_OPENING_INK = ink.onDark;
const WALL = '#5C3150';
const PEN = '#1F2F63';
const PRINT = '#7A5A3C';

export function GroupOpening({ stat, place, story }: GroupCardProps<'group-opening'>) {
  const stage = useStage(place);
  const clock = useArrive(place, 3000);
  const { headline, line, spoken, data } = stat;
  return <Desk stage={stage} clock={clock} headline={headline} line={line} spoken={spoken} members={data.members} name={story.group.name} />;
}

/** The headline as it is written in the book: the count by itself, and the rest of the sentence. */
export function written(headline: string): { count: string; rest: string } {
  const at = headline.indexOf(' ');
  return at < 0 ? { count: headline, rest: '' } : { count: headline.slice(0, at), rest: headline.slice(at + 1) };
}

interface DeskProps {
  stage: Stage;
  clock: Clock;
  headline: string;
  line: string;
  spoken: string;
  members: number;
  name: string;
}

/** The book's own points: it is drawn 372 wide and 262 tall and set down where there is room. */
const BOOK = { w: 372, h: 262 };

const Desk = memo(function Desk({ stage, clock, headline, line, spoken, members, name }: DeskProps) {
  const over = stage.top + OVER;
  const caption = sentences(line);
  const captionBottom = stage.bottom - 20;
  const captionTop = captionBottom - captionOf(caption).height;

  const rows = members > 10 ? 2 : 1;
  const boardAt = over + 22;
  const boardFull = rows === 2 ? 196 : 146;
  // The board and the book give way together; the words and the edge of the desk do not.
  const k = squeeze(stage, OVER + 22 + 96 + (captionBottom - captionTop) + 20, boardFull + BOOK.h, 0.7);
  // What a tall phone has over goes to the board first, then to the room between things.
  const extra = Math.max(0, captionTop - 60 - boardAt - (boardFull + BOOK.h) * k);
  const boardH = boardFull * k + Math.min(30, extra * 0.2);
  const spare = Math.max(0, captionTop - 60 - (boardAt + boardH) - BOOK.h * k);
  const bookW = BOOK.w * Math.max(k, 0.9);
  const bookH = BOOK.h * k;
  const bookTop = boardAt + boardH + Math.min(96, 12 + spare * 0.62);
  const bookBottom = bookTop + bookH;
  /** The back edge of the desk, above the head of the book so that there is room for the bell, and its front edge. */
  const back = bookTop - Math.min(34, (bookTop - boardAt - boardH) * 0.42);
  const front = Math.min(captionTop - 24, bookBottom + 58);

  return (
    <Card
      stage={stage}
      spoken={spoken}
      ground={WALL}
      grain={0.3}
      wall={
        <Room stage={stage}>
          <Defs>
            <RadialGradient id="gopLamp" cx="50%" cy="16%" r="78%">
              <Stop offset="0" stopColor="#FFCF9A" stopOpacity={0.5} />
              <Stop offset="0.5" stopColor="#B9687E" stopOpacity={0.14} />
              <Stop offset="1" stopColor="#1C0A1A" stopOpacity={0.55} />
            </RadialGradient>
            <Pattern id="gopPaper" width={44} height={58} patternUnits="userSpaceOnUse">
              <Path d="M22 8q7 8 0 17-7-9 0-17zM22 25v9M22 29q-8-1-10-8 8 0 10 8zM22 29q8-1 10-8-8 0-10 8z" fill="none" stroke="#F0B9A4" strokeOpacity={0.17} strokeWidth={1.300} strokeLinejoin="round" />
              <Path d="M0 37q7 8 0 17M44 37q-7 8 0 17M0 54v4M44 54v4M0 0v5M44 0v5M0 58q8-1 10-8-8 0-10 8zM44 58q-8-1-10-8 8 0 10 8z" fill="none" stroke="#F0B9A4" strokeOpacity={0.17} strokeWidth={1.300} strokeLinejoin="round" />
            </Pattern>
            <LinearGradient id="gopTop" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#5B2C17" />
              <Stop offset="0.5" stopColor="#8A4A28" />
              <Stop offset="1" stopColor="#A9633A" />
            </LinearGradient>
            <LinearGradient id="gopFront" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#4A2212" />
              <Stop offset="1" stopColor="#2A1009" />
            </LinearGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#gopPaper)" />
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#gopLamp)" />
          {/* The desk: its polished top, its rounded front edge, and the panels below. */}
          <Rect x={-stage.left} y={back - 5} width={stage.span} height={5} fill="#1C0A1A" opacity={0.4} />
          <Rect x={-stage.left} y={back} width={stage.span} height={front - back} fill="url(#gopTop)" />
          <Path d={`M${-stage.left} ${back + 16}q${stage.span * 0.3} 7 ${stage.span * 0.55} 1t${stage.span * 0.45} 3M${-stage.left} ${back + 44}q${stage.span * 0.25}-6 ${stage.span * 0.5} 0t${stage.span * 0.5}-2M${-stage.left} ${front - 26}q${stage.span * 0.3} 6 ${stage.span * 0.6} 1t${stage.span * 0.4} 2`} stroke="#3E1A0C" strokeOpacity={0.4} strokeWidth={1.300} fill="none" />
          <Rect x={-stage.left} y={back} width={stage.span} height={1.400} fill="#F3B98A" opacity={0.45} />
          <Rect x={-stage.left} y={front - 2} width={stage.span} height={13} fill="#C27A4A" />
          <Rect x={-stage.left} y={front - 1} width={stage.span} height={2.400} fill="#FFD7AC" opacity={0.7} />
          <Rect x={-stage.left} y={front + 6} width={stage.span} height={5} fill="#6B3318" />
          <Rect x={-stage.left} y={front + 11} width={stage.span} height={stage.h - front} fill="url(#gopFront)" />
          <Rect x={-stage.left} y={front + 11} width={stage.span} height={9} fill="#120503" opacity={0.5} />
          <Rect x={14} y={front + 26} width={365} height={Math.max(10, stage.h - front - 10)} rx={2} fill="none" stroke="#7A4022" strokeOpacity={0.55} strokeWidth={1.600} />
        </Room>
      }>
      <Over y={over} color="#F2C9A8">Room for all of you</Over>

      <Arrive clock={clock} kind="fade" at={0} box={[24, boardAt, 345, boardH + 24]}>
        <KeyBoard clock={clock} members={members} rows={rows} top={boardAt} height={boardH} />
      </Arrive>

      <Bell clock={clock} x={334} y={bookTop + 3} size={Math.min(1.25, Math.max(0.62, (bookTop - boardAt - boardH - 4) / 42))} />

      <Arrive clock={clock} kind="land" at={120} box={[196.5 - bookW / 2, bookTop, bookW, bookH]}>
        <Part box={[196.5 - bookW / 2, bookTop, bookW, bookH]} view={[0, 0, BOOK.w, (BOOK.w * bookH) / bookW]}>
          <Book clock={clock} h={(BOOK.w * bookH) / bookW} headline={headline} name={name} members={members} />
        </Part>
      </Arrive>

      <Arrive clock={clock} kind="rise" at={2000} box={[0, captionTop - 6, 393, captionBottom - captionTop + 12]}>
        <Caption bottom={captionBottom} {...caption} color="#FBE9D2" soft="#DDB79A" />
      </Arrive>
    </Card>
  );
});

/** The board behind the desk: a hook and a key for each member, every one the same. */
function KeyBoard({ clock, members, rows, top, height }: { clock: Clock; members: number; rows: number; top: number; height: number }) {
  const across = rows === 2 ? Math.ceil(members / 2) : members;
  const w = Math.min(345, Math.max(178, across * 62 + 30));
  const x = 196.5 - w / 2;
  const row = (height - 30) / rows;
  const step = Math.min(62, (w - 30) / across);
  const key = Math.min(1.7, step / 30, row / 66);
  const hooks = Array.from({ length: members }, (_, at) => {
    const line = Math.floor(at / across);
    const inRow = Math.min(across, members - line * across);
    return { cx: 196.5 + ((at % across) - (inRow - 1) / 2) * step, y: top + 15 + line * row + (row - 55 * key) / 2 };
  });
  return (
    <>
      <Art>
        <Defs>
          <LinearGradient id="gopBoard" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#8E4E2B" />
            <Stop offset="1" stopColor="#5A2A15" />
          </LinearGradient>
          <LinearGradient id="gopBaize" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#2F6A55" />
            <Stop offset="1" stopColor="#173E33" />
          </LinearGradient>
          <Stud />
        </Defs>
        <Shade x={x} y={top} w={w} h={height} rx={5} far={10} color="#1C0A1A" strength={0.55} />
        <Rect x={x} y={top} width={w} height={height} rx={5} fill="url(#gopBoard)" />
        <Rect x={x + 0.8} y={top + 0.8} width={w - 1.6} height={height - 1.6} rx={4.500} fill="none" stroke="#E9A272" strokeOpacity={0.55} strokeWidth={1.300} />
        <Rect x={x + 10} y={top + 10} width={w - 20} height={height - 20} rx={2} fill="url(#gopBaize)" />
        <Path d={`M${x + 10} ${top + 10}h${w - 20}v5h-${w - 25}v${height - 25}h-5z`} fill="#07201A" opacity={0.5} />
        <Path d={`M${x + 10} ${top + height - 10}h${w - 20}v-${height - 20}`} stroke="#E9A272" strokeOpacity={0.4} strokeWidth={1.200} fill="none" />
      </Art>
      {hooks.map(({ cx, y }, at) => (
        <Key key={at} clock={clock} at={420 + at * Math.min(130, 900 / members)} cx={cx} y={y} size={key} />
      ))}
    </>
  );
}

/** A brass key on its hook, with a turned wooden fob: it swings to a stop. */
const Key = memo(function Key({ clock, at, cx, y, size }: { clock: Clock; at: number; cx: number; y: number; size: number }) {
  return (
    <Arrive clock={clock} kind="sway" at={at} pivot={[cx, y]} box={[cx - 20 * size, y - 6 * size, 40 * size, 80 * size]}>
      <Part box={[cx - 20 * size, y - 6 * size, 40 * size, 80 * size]} view={[-20, -6, 40, 80]}>
        <Art>
          <Defs>
            <Stud />
            <LinearGradient id="gopFob" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#B4433A" />
              <Stop offset="0.3" stopColor="#E98468" />
              <Stop offset="1" stopColor="#7C211F" />
            </LinearGradient>
          </Defs>
          <G transform="translate(3 4)" opacity={0.34}>
            <Circle cx={0} cy={10} r={6} fill="none" stroke="#04140F" strokeWidth={3.400} />
            <Path d="M0 16v26M0 36h6M0 41h7" stroke="#04140F" strokeWidth={3.400} />
            <Rect x={-10} y={22} width={9} height={30} rx={4.500} fill="#04140F" />
          </G>
          {/* The fob, on a loop of its own, half behind the key. */}
          <Path d="M-1 4Q-9 12-6.500 24" stroke="#D8C89B" strokeWidth={1.300} fill="none" />
          <Path d="M-6.500 23q5 0 5 6 0 4-1.500 8 2.500 4 2.500 9 0 8-6 8t-6-8q0-5 2.500-9-1.500-4-1.500-8 0-6 5-6z" fill="url(#gopFob)" />
          <Path d="M-10 37h7M-12 47h11" stroke="#F6E9C9" strokeWidth={1.300} opacity={0.75} />
          {/* The key: bow, collar, shank and bit. */}
          <Circle cx={0} cy={10} r={6} fill="none" stroke="#7A5614" strokeWidth={4} />
          <Circle cx={0} cy={10} r={6} fill="none" stroke="#E3BF62" strokeWidth={2.600} />
          <Path d="M-5 6.500A6 6 0 0 1 2 4.300" stroke="#FFF3C4" strokeWidth={1.300} fill="none" strokeLinecap="round" />
          <Path d="M0 16v28" stroke="#7A5614" strokeWidth={4.200} strokeLinecap="round" />
          <Path d="M-.4 16v28" stroke="#E3BF62" strokeWidth={2.600} strokeLinecap="round" />
          <Rect x={-3.600} y={16} width={7.200} height={3} rx={1} fill="#F6E6A8" stroke="#7A5614" strokeWidth={0.600} />
          <Path d="M1 34h7v3.600h-3v2h3v4H1z" fill="#D9AE4E" stroke="#7A5614" strokeWidth={0.700} />
          {/* The hook it hangs from. */}
          <Circle cx={0} cy={-1} r={2.800} fill="url(#lapStud)" />
          <Path d="M0 0q0 5 3 5t3-3" stroke="#C39536" strokeWidth={1.700} fill="none" strokeLinecap="round" />
        </Art>
      </Part>
    </Arrive>
  );
});

/** The brass bell on the desk. It answers a touch. */
function Bell({ clock, x, y, size }: { clock: Clock; x: number; y: number; size: number }) {
  const hop = usePoke('wob');
  const box = [x - 26 * size, y - 40 * size, 52 * size, 48 * size] as const;
  return (
    <>
      <Arrive clock={clock} kind="fade" at={0} box={box}>
        <Part box={box} pivot="bottom" style={hop.style}>
          <Part box={box} view={[-26, -40, 52, 48]}>
            <Art>
              <Defs>
                <LinearGradient id="gopDome" x1="0" y1="0" x2="1" y2="0.3">
                  <Stop offset="0" stopColor="#C39536" />
                  <Stop offset="0.28" stopColor="#FFF3C4" />
                  <Stop offset="0.55" stopColor="#D9AE4E" />
                  <Stop offset="1" stopColor="#6E4D10" />
                </LinearGradient>
              </Defs>
              <Ellipse cx={3} cy={3} rx={24} ry={4.500} fill="#1C0A05" opacity={0.45} />
              <Rect x={-20} y={-4} width={40} height={6} rx={3} fill="#2A1410" />
              <Rect x={-20} y={-4} width={40} height={1.600} rx={0.800} fill="#A9633A" opacity={0.8} />
              <Path d="M-19-4q0-24 19-24T19-4z" fill="url(#gopDome)" />
              <Path d="M-19-4h38" stroke="#6E4D10" strokeWidth={2} />
              <Path d="M-13-10q1-10 9-13" stroke="#FFFBE6" strokeWidth={2.200} strokeLinecap="round" fill="none" opacity={0.85} />
              <Rect x={-2} y={-34} width={4} height={7} fill="#8C661C" />
              <Ellipse cx={0} cy={-34.500} rx={5} ry={2.600} fill="#F6E6A8" stroke="#8C661C" strokeWidth={0.800} />
            </Art>
          </Part>
        </Part>
      </Arrive>
      <Poke box={box} onPoke={hop.poke} />
    </>
  );
}

/** The visitors' book, open: whose it is on the left, and what they did on the right. */
function Book({ clock, h, headline, name, members }: { clock: Clock; h: number; headline: string; name: string; members: number }) {
  const { count, rest } = written(headline);
  const figure = /^\d/.test(count);
  const foot = h - 16;
  const [left, right] = [105, 270];
  const big = sizeToFit(count, face.formItalic, 136, Math.min(104, h * 0.4), 40);
  const under = wrapToFit(rest, face.hand, { width: 140, size: 27, least: 17, lines: 3 });
  const underLead = under.size * 0.95;
  const block = big * 0.74 + 14 + under.lines.length * underLead;
  const bigAt = 18 + (foot - 18 - block) / 2 + big * 0.74;

  const whose = wrapToFit(name, face.hand, { width: 138, size: 34, least: 17, lines: 3, single: 24 });
  const whoseLead = whose.size * 0.92;
  const whoseMid = 62 + (foot - 62 - 34) / 2;
  const whoseAt = whoseMid - ((whose.lines.length - 1) * whoseLead) / 2 + whose.size * 0.24;

  return (
    <>
      <Art>
        <Defs>
          <LinearGradient id="gopLeaf" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#F1E3C3" />
            <Stop offset="0.7" stopColor="#FFF8E6" />
            <Stop offset="1" stopColor="#CDB88E" />
          </LinearGradient>
          <LinearGradient id="gopLeaf2" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#BFA77A" />
            <Stop offset="0.14" stopColor="#F4E8CB" />
            <Stop offset="0.4" stopColor="#FFFAEB" />
            <Stop offset="1" stopColor="#EEDFBD" />
          </LinearGradient>
          <LinearGradient id="gopHide" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#2F6A55" />
            <Stop offset="1" stopColor="#123329" />
          </LinearGradient>
        </Defs>
        <Shade x={6} y={12} w={360} h={h - 16} rx={6} far={11} color="#1C0A05" strength={0.6} />
        {/* The covers, the leaves under, and the two pages that show. */}
        <Rect x={5} y={7} width={362} height={h - 11} rx={6} fill="url(#gopHide)" />
        <Rect x={6} y={8} width={360} height={h - 13} rx={5.500} fill="none" stroke="#D9AE4E" strokeOpacity={0.7} strokeWidth={1.100} />
        {[6, 4, 2].map((out) => (
          <Path key={out} d={`M186 ${15 + out}Q120 ${4 + out} ${16 - out} ${11 + out * 0.6}V${foot + out * 0.8}Q120 ${foot - 6 + out} 186 ${foot + 5 + out * 0.4}Q252 ${foot - 6 + out} ${356 + out} ${foot + out * 0.8}V${11 + out * 0.6}Q252 ${4 + out} 186 ${15 + out}z`} fill={out === 4 ? '#D8C49A' : '#EFE1BE'} stroke="#A98F5E" strokeWidth={0.500} />
        ))}
        <Path d={`M186 15Q120 3 17 10V${foot}Q120 ${foot - 7} 186 ${foot + 5}z`} fill="url(#gopLeaf)" />
        <Path d={`M186 15Q252 3 355 10V${foot}Q252 ${foot - 7} 186 ${foot + 5}z`} fill="url(#gopLeaf2)" />
        <Path d={`M186 15V${foot + 5}`} stroke="#7A6238" strokeOpacity={0.7} strokeWidth={1.200} />
        {/* The printed page: a double rule under its heading, and the lines to sign on. */}
        <Path d="M34 50q70-4 142 1M34 53q70-4 142 1" stroke={PRINT} strokeWidth={0.900} fill="none" />
        {Array.from({ length: Math.floor((foot - 80) / 24) }, (_, at) => 80 + at * 24).map((y) => (
          <G key={y}>
            <Path d={`M30 ${y}q76-4 150 1`} stroke="#7FA0B8" strokeOpacity={0.4} strokeWidth={0.900} fill="none" />
            <Path d={`M196 ${y + 1}q72-5 146-1`} stroke="#7FA0B8" strokeOpacity={0.4} strokeWidth={0.900} fill="none" />
          </G>
        ))}
        <Path d={`M330 12V${foot - 3}`} stroke="#C7584E" strokeOpacity={0.35} strokeWidth={0.900} />
        {/* A ribbon to keep the place. */}
        <Path d={`M182 14q3 ${h * 0.5}-3 ${h - 6}l4-4 5 5q5-${h * 0.5} 1-${h - 3}z`} fill="#A3162A" />
        <Path d={`M184 16q3 ${h * 0.5}-1 ${h - 14}`} stroke="#E8707A" strokeWidth={0.800} fill="none" opacity={0.7} />
      </Art>

      <Words x={left} y={42} align="centre" w={150} face={face.engravedBold} size={12.5} spacing={1.7} color={PRINT}>VISITORS’ BOOK</Words>
      <Arrive clock={clock} kind="fade" at={620} box={[24, 56, 156, foot - 56]}>
        {whose.lines.map((text, at) => (
          <Words key={at} x={left} y={whoseAt + at * whoseLead} align="centre" w={152} face={face.hand} size={whose.size} color={PEN} turn={-2}>{text}</Words>
        ))}
        <Words x={left} y={foot - 18} align="centre" w={150} face={face.formItalic} size={16} color={PRINT}>{members === 1 ? 'your key is up there' : 'a key each, up there'}</Words>
      </Arrive>

      <Arrive clock={clock} kind="rise" at={1000} box={[194, 14, 156, bigAt]}>
        <Words x={right} y={bigAt} align="centre" w={156} face={face.formItalic} size={big} leading={big * 1.2} spacing={figure ? -1.5 : 0} color={PEN}>{count}</Words>
      </Arrive>
      <Arrive clock={clock} kind="fade" at={1350} box={[194, bigAt, 156, foot - bigAt]}>
        {under.lines.map((text, at) => (
          <Words key={at} x={right} y={bigAt + 14 + under.size * 0.7 + at * underLead} align="centre" w={156} face={face.hand} size={under.size} color={PEN} turn={-2}>{text}</Words>
        ))}
      </Arrive>
      <Arrive clock={clock} kind="land" at={1500} turn={0} box={[222, foot - 26, 150, 44]}>
        <Pen y={foot - 2} />
      </Arrive>
    </>
  );
}

/** A fountain pen left lying across the corner of the page. */
function Pen({ y }: { y: number }) {
  return (
    <Art>
      <Defs>
        <LinearGradient id="gopPen" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7E9BD0" />
          <Stop offset="0.4" stopColor="#2A427E" />
          <Stop offset="1" stopColor="#101B3C" />
        </LinearGradient>
      </Defs>
      <G transform={`rotate(-7 300 ${y})`}>
        <Path d={`M240 ${y + 4}h110l6 4H252z`} fill="#3A2A14" opacity={0.28} />
        <Path d={`M236 ${y}l20-4.500v9z`} fill="#E3BF62" stroke="#7A5614" strokeWidth={0.600} />
        <Path d={`M237 ${y}h14`} stroke="#5A3E08" strokeWidth={0.700} />
        <Path d={`M256 ${y - 5}h20v10h-20z`} fill="#0D1530" />
        <Path d={`M276 ${y - 6}h74q8 0 8 6t-8 6h-74z`} fill="url(#gopPen)" />
        <Rect x={276} y={y - 6.500} width={3.500} height={13} fill="#E3BF62" />
        <Rect x={305} y={y - 6.500} width={2} height={13} fill="#E3BF62" />
        <Path d={`M309 ${y - 5}h34q4 0 4 2.500`} stroke="#F6E6A8" strokeWidth={2} fill="none" strokeLinecap="round" />
      </G>
    </Art>
  );
}
