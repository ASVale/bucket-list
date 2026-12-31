/**
 * The cover: a painted sign hung from the picture rail, over a shelf of the
 * sort of things a year leaves behind. It waits for a tap.
 *
 * Nothing on the shelf claims to be the person's: the fells, the print, the
 * mats and the map are the app's own objects, set out as a still life. Only
 * the year, and the name on the luggage label when it is known, are theirs.
 *
 * A group's cover is the same with one thing more: the group's name on a board
 * of its own (`name`), hung under the sign by two cords. The shelf gives a
 * little height to make room for it.
 *
 * The sample's cover says on that board that the year is made up.
 *
 * `bare` is the same wall for a year with nothing in it and nothing waiting:
 * the sign, and an empty shelf.
 */
import { memo } from 'react';
import { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { CardPlace } from '../Story';
import { CardEdge, Gold, Knit, LuggageLabel, Shade, Stud } from './bits';
import { Art, Card, Part, Room, squeeze, useStage, Words, type Box, type Stage } from './Card';
import { Arrive, useArrive, useEnter, type Clock } from './motion';
import { face, ink, sizeToFit, stuff, widthOf, wobble, wrapToFit } from './tokens';

export const COVER_INK = ink.onDark;
const WALL = '#1B302B';
const ARRIVAL = 2600;

export interface CoverProps {
  place: CardPlace;
  /** What goes on the sign in large: "2026". */
  label: string;
  /** The line under it on the sign. */
  line: string;
  /** What is written on the luggage label. */
  tag: string;
  spoken: string;
  /** What goes on a board under the sign: a group's name, as its members typed it, or the sample's few plain words. */
  name?: string;
  /** Nothing on the shelf, and no "tap to begin". */
  bare?: boolean;
}

/** The board a group's name is painted on, under the sign (whose foot is at 344): a line, or two when the name is long. */
function boardOf(name: string) {
  const text = wrapToFit(name, face.display, { width: 208, size: 21, least: 14, lines: 2, single: 16.5 });
  const leading = text.size * 1.12;
  const h = text.lines.length * leading + 18;
  const w = Math.min(252, Math.max(132, ...text.lines.map((line) => widthOf(line, face.display, text.size, text.size * 0.02) + 48)));
  return { ...text, leading, w, h, top: 357 };
}

export function Cover({ place, label, line, tag, spoken, name, bare }: CoverProps) {
  const stage = useStage(place);
  const clock = useArrive(place, ARRIVAL);
  // With the Back and Next buttons along the bottom there is no need to say "tap".
  return <Scene stage={stage} clock={clock} label={label} line={line} tag={tag} spoken={spoken} name={name} bare={bare} prompt={!place.buttons && !bare} />;
}

const Scene = memo(function Scene({ stage, clock, label, line, tag, spoken, name, bare, prompt }: { stage: Stage; clock: Clock; label: string; line: string; tag: string; spoken: string; name?: string; bare?: boolean; prompt: boolean }) {
  const { top, bottom } = stage;
  // Sign, shelf-top things and what hangs below the shelf all shrink together on a short phone.
  const board = name ? boardOf(name) : null;
  const hangs = board ? board.top + board.h + 6 - 344 : 0;
  const k = squeeze(stage, 127, 632 + hangs, board ? 0.6 : 0.68);
  const rail = top + 10;
  const shelf = bottom - 64 - 177 * k - 23;
  /** A drawing made for the prototype's shelf (at y 596), moved to this one and shrunk about `cx`. */
  const seat = (view: Box, cx = 196.5): { box: Box; view: Box } => ({
    box: [cx + (view[0] - cx) * k, shelf + (view[1] - 596) * k, view[2] * k, view[3] * k],
    view,
  });
  const year = sizeToFit(label, face.display, 208, 94, 30, 1 / 94);
  const fade = useEnter(clock, 'fade', 1500);

  return (
    <Card
      stage={stage}
      spoken={spoken}
      ground={WALL}
      grain={0.2}
      wall={
        <Room stage={stage}>
          <Defs>
            <RadialGradient id="coverWall" cx="12%" cy="6%" r="120%">
              <Stop offset="0" stopColor="#55796C" />
              <Stop offset="0.5" stopColor="#33544B" />
              <Stop offset="1" stopColor={WALL} />
            </RadialGradient>
            <LinearGradient id="coverUnder" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000" stopOpacity={0.5} />
              <Stop offset="1" stopColor="#000" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={-stage.left} width={stage.span} height={stage.h} fill="url(#coverWall)" />
          {/* The picture rail and its shadow. */}
          <Rect x={-stage.left} y={rail + 6} width={stage.span} height={6} fill="#20362F" opacity={0.55} />
          <Rect x={-stage.left} y={rail} width={stage.span} height={7} fill="#476A5E" />
          <Rect x={-stage.left} y={rail} width={stage.span} height={1.5} fill="#7FA194" opacity={0.7} />
          {/* The shelf, and the dark under it. */}
          <Rect x={-stage.left} y={shelf + 22} width={stage.span} height={70} fill="url(#coverUnder)" />
          <Rect x={-stage.left} y={shelf} width={stage.span} height={23} fill="#9A6B3C" />
          <Path d={`M${-stage.left} ${shelf + 8}h${stage.span}M${-stage.left} ${shelf + 14.5}h${stage.span}`} stroke="#3B200A" strokeOpacity={0.22} strokeWidth={1} />
          <Rect x={-stage.left} y={shelf} width={stage.span} height={2} fill="#E3B98A" opacity={0.8} />
          <Rect x={-stage.left} y={shelf + 20} width={stage.span} height={3} fill="#4A2D12" />
        </Room>
      }>
      {/* The signboard, hung from the rail by two cords. */}
      <Arrive clock={clock} kind="sway" at={100} box={[196.5 - 140.5 * k, rail, 281 * k, (280 + hangs) * k]} view={[56, 78, 281, 280 + hangs]} pivot={[196, 86]}>
        <Art>
          <Defs>
            <Stud />
          </Defs>
          <Path d="M196 86L92 164M196 86L300 164" stroke={stuff.string} strokeWidth={1.4} fill="none" />
          <Circle cx={196} cy={85} r={4} fill="url(#lapStud)" />
          {board ? <NameBoard {...board} /> : null}
          <G transform="rotate(-1.4 196 250)">
            <Shade x={70} y={160} w={252} h={184} rx={5} far={9} color="#0B1512" strength={0.5} />
            <Rect x={70} y={160} width={252} height={184} rx={5} fill="#EFE3C2" />
            <Rect x={70} y={160} width={252} height={3} rx={1.5} fill="#fff" opacity={0.6} />
            <Rect x={70} y={338} width={252} height={6} rx={3} fill="#7A5A2A" opacity={0.14} />
            <Rect x={79} y={169} width={234} height={166} rx={2} fill="none" stroke={stuff.claret} strokeWidth={2.2} />
            <Rect x={84} y={174} width={224} height={156} rx={1} fill="none" stroke={stuff.claret} strokeWidth={0.8} />
            <Path d="M118 211h62M212 211h62" stroke="#22382F" strokeWidth={1} />
            <Path d="M196 206l5 5-5 5-5-5z" fill="#C4963A" />
          </G>
        </Art>
        <Part box={[62, 152, 270, 202]} pivot={[196, 250]} style={TILTED}>
          <Words x={197} y={201} align="centre" face={face.over} size={14.5} spacing={4.4} color="#22382F">THE LAP OF HONOUR</Words>
          <Words x={199.5} y={295.5 - (94 - year) * 0.34} align="centre" face={face.display} size={year} spacing={year / 94} color="#D2A445">{label}</Words>
          <Words x={196} y={292 - (94 - year) * 0.34} align="centre" face={face.display} size={year} spacing={year / 94} color={stuff.claret}>{label}</Words>
          <Words x={196} y={320} align="centre" face={face.italic} size={sizeToFit(line, face.italic, 212, 14.5, 10)} color="#22382F">{line}</Words>
        </Part>
        {board ? (
          <Part box={[62, 344, 270, hangs + 14]} pivot={[196, 250]} style={TILTED}>
            {board.lines.map((text, at) => (
              <Words key={at} x={196.5} y={board.top + board.h / 2 + (at - (board.lines.length - 1) / 2) * board.leading + board.size * 0.34} align="centre" w={252} face={face.display} size={board.size} spacing={board.size * 0.02} color="#F6E3A8">{text}</Words>
            ))}
          </Part>
        ) : null}
      </Arrive>

      {bare ? null : (
        <>
          {/* The fells, cut out of card. */}
          <Arrive clock={clock} kind="drop" at={250} pivot="bottom" {...seat([4, 404, 176, 196])}>
            <Art>
              <Path d="M24 600V530q40-70 60-60t36-36q20 10 50 80v86z" fill="#0B1512" opacity={0.2} />
              <Path d="M10 596V528C24 500 36 474 50 468C60 464 66 476 74 474C86 470 92 436 106 432C120 428 128 470 140 486C148 496 156 506 160 512V596Z" fill="#8FAAB0" />
              <Path d="M106 432C92 436 86 470 74 474C66 476 60 464 50 468C36 474 24 500 10 528V560C40 520 60 500 78 500C90 480 98 452 106 432Z" fill="#EEF4F0" opacity={0.42} />
              <Path d="M10 528C24 500 36 474 50 468C60 464 66 476 74 474C86 470 92 436 106 432C120 428 128 470 140 486C148 496 156 506 160 512" fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={1} />
              <Path d="M10 596V560C22 548 34 536 46 534C60 532 68 548 80 540C92 532 100 506 114 506C128 506 136 536 148 542C154 545 158 548 160 552V596Z" fill="#4F757D" />
              <Path d="M114 506C100 506 92 532 80 540C68 548 60 532 46 534C34 536 22 548 10 560V582C40 556 70 560 90 548C100 530 106 516 114 506Z" fill="#CFE3DF" opacity={0.22} />
              <Path d="M10 560C22 548 34 536 46 534C60 532 68 548 80 540C92 532 100 506 114 506C128 506 136 536 148 542C154 545 158 548 160 552" fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={1} />
              <Path d="M10 596V578C30 566 46 562 62 566C80 570 92 560 110 562C130 564 146 574 160 582V596Z" fill="#23434B" />
              <Path d="M10 578C30 566 46 562 62 566C80 570 92 560 110 562C130 564 146 574 160 582" fill="none" stroke="#fff" strokeOpacity={0.25} strokeWidth={1} />
              <Path d="M106 432v-19" stroke="#2A2118" strokeWidth={1.2} />
              <Path d="M106 413l13 4.5-13 4.5z" fill="#C8312F" />
              <Rect x={8} y={590} width={154} height={7} rx={1.5} fill="#B98B58" />
              <Rect x={8} y={590} width={154} height={1.5} fill="#E7C69A" />
            </Art>
          </Arrive>

          {/* A photo print, leaning. */}
          <Arrive clock={clock} kind="drop" at={380} pivot="bottom" {...seat([108, 470, 134, 130])}>
            <Art>
              <Defs>
                <LinearGradient id="coverSky" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#F3D9A8" />
                  <Stop offset="1" stopColor="#BFD9DC" />
                </LinearGradient>
              </Defs>
              <G transform="rotate(-7 172 596)">
                <Shade x={130} y={486} w={86} h={110} far={7} color="#0B1512" strength={0.4} />
                <Rect x={130} y={486} width={86} height={110} fill="#FBF8EE" />
                <Rect x={137} y={493} width={72} height={80} fill="url(#coverSky)" />
                <Circle cx={191} cy={512} r={8} fill="#FBF3D2" />
                <Path d="M137 536l16-12 14 9 18-15 24 16v6h-72z" fill="#7C9BA1" />
                <Rect x={137} y={540} width={72} height={33} fill="#2F7D8C" />
                <Path d="M143 549h22M170 556h30M148 564h18M180 546h20" stroke="#BEE3E4" strokeWidth={1} opacity={0.7} strokeLinecap="round" />
                <Circle cx={170} cy={552} r={2.6} fill="#3B2A1E" />
                <Path d="M163 554q7-5 14 0" stroke="#F3E9D2" strokeWidth={1.2} fill="none" />
                <Rect x={130} y={486} width={86} height={110} fill="none" stroke="#B9B29C" strokeWidth={0.6} />
              </G>
            </Art>
            <Words x={172.1} y={588.9} align="centre" w={80} face={face.handLight} size={12.5} color="#39424A" turn={-7}>all of it</Words>
          </Arrive>

          {/* A corner of the gold-leaf map, framed. */}
          <Arrive clock={clock} kind="drop" at={500} pivot="bottom" {...seat([300, 458, 100, 142])}>
            <Art>
              <Defs>
                <Gold />
              </Defs>
              <G transform="translate(-9 0) rotate(4 356 596)">
                <Shade x={322} y={474} w={66} h={122} far={8} color="#0B1512" strength={0.42} />
                <Rect x={322} y={474} width={66} height={122} fill="#3A2716" />
                <Rect x={322} y={474} width={66} height={2} fill="#7B5A3A" />
                <Rect x={328} y={480} width={54} height={110} fill="#121A26" />
                <Path d="M328 496q14-10 22 2t16 4q10 6 16-4v40q-12 10-22 2t-18 8q-8 4-14-4z" fill="url(#lapGold)" />
                <Path d="M344 552q10-8 20 0t18-2v30q-16 8-26 0t-12-8z" fill="url(#lapGold)" />
                <Path d="M350 508l10-4 8 8-2 12-12 2-6-8z" fill="#E2694B" />
                <Path d="M334 486h3M346 488h2M372 486h4M338 546h3M374 540h3M332 580h4M372 584h3" stroke="#F4DC92" strokeWidth={1} strokeLinecap="round" opacity={0.35} />
                <Rect x={328} y={480} width={54} height={110} fill="none" stroke="#000" strokeOpacity={0.5} />
              </G>
            </Art>
          </Arrive>

          {/* A tower of beer mats, and one stood against it with the year on. */}
          <Arrive clock={clock} kind="drop" at={600} pivot="bottom" {...seat([214, 514, 78, 88])}>
            <Art>
              <Defs>
                <CardEdge />
              </Defs>
              <Ellipse cx={258} cy={598} rx={34} ry={5} fill="#0B1512" opacity={0.3} />
              {MATS.map((d, at) => (
                <G key={at}>
                  <Path d={d.side} fill="url(#lapCard)" />
                  <Path d={d.lip} fill="none" stroke="#7A6436" strokeWidth={0.7} opacity={0.75} />
                </G>
              ))}
              <Ellipse cx={252} cy={530} rx={29} ry={5.6} fill={stuff.matRed} />
              <Ellipse cx={252} cy={530} rx={24} ry={3.8} fill="none" stroke={stuff.card} strokeWidth={1} />
            </Art>
          </Arrive>
          <Arrive clock={clock} kind="drop" at={780} pivot="bottom" {...seat([262, 526, 76, 74])}>
            <Art>
              <G transform="rotate(8 300 596)">
                <Ellipse cx={300} cy={567} rx={27} ry={29.5} fill="#C9B58A" />
                <Ellipse cx={298.5} cy={566} rx={27} ry={29.5} fill={stuff.card} />
                <Ellipse cx={298.5} cy={566} rx={22.5} ry={25} fill="none" stroke={stuff.bottle} strokeWidth={3} />
                <Ellipse cx={298.5} cy={566} rx={18.5} ry={21} fill="none" stroke={stuff.bottle} strokeWidth={0.8} />
              </G>
            </Art>
            {/^\d{4}$/.test(label) ? (
              <Words x={301.9} y={572} align="centre" w={60} face={face.display} size={17} color={stuff.matRed} turn={8}>{`’${label.slice(2)}`}</Words>
            ) : null}
          </Arrive>

          {/* A scarf over the edge of the shelf. */}
          <Arrive clock={clock} kind="drop" at={620} pivot="top" {...seat([40, 586, 84, 190], 80)}>
            <Art>
              <Defs>
                <Knit />
              </Defs>
              <Shade x={50} y={598} w={62} h={146} far={7} color="#0B1512" strength={0.36} />
              <Path d="M49 600v-9q31-9 62 0v9z" fill={stuff.woolClaret} />
              {SCARF.map((stripe, at) => (
                <Rect key={at} x={49} y={stripe} width={62} height={at === 8 ? 12 : 17.4} fill={at % 2 ? stuff.woolSky : stuff.woolClaret} />
              ))}
              {FRINGE.map((d, at) => (
                <Path key={at} d={d} stroke={at % 2 ? stuff.woolSky : stuff.woolClaret} strokeWidth={2.6} strokeLinecap="round" />
              ))}
              <Path d="M49 591q31-9 62 0v153h-62z" fill="url(#lapKnit)" />
              <Path d="M49 591q31-9 62 0v5q-31-8-62 0z" fill="#fff" opacity={0.22} />
              <Rect x={49} y={619} width={62} height={12} fill="#000" opacity={0.26} />
              <Rect x={49} y={596} width={7} height={148} fill="#000" opacity={0.14} />
              <Rect x={102} y={596} width={9} height={148} fill="#000" opacity={0.2} />
            </Art>
          </Arrive>
        </>
      )}

      {/* A luggage label on a string. */}
      <Arrive clock={clock} kind="sway" at={900} pivot={[246, 606]} {...seat([222, 600, 150, 124], 297)}>
        <Art>
          <Path d="M246 606q-4 34 6 60" stroke={stuff.string} strokeWidth={1.2} fill="none" />
          <G transform="translate(-24 0) rotate(5 276 668)">
            <LuggageLabel x={260} y={648} w={124} h={52} through="#243E37" />
          </G>
        </Art>
        <Words x={307.7} y={685.9} align="centre" w={104} face={face.hand} size={sizeToFit(tag, face.hand, 88, 22.5, 12)} color={stuff.manilaInk} turn={5}>{tag}</Words>
      </Arrive>

      {prompt ? (
        <Part box={[96, bottom - 58, 201, 46]} style={fade}>
          <Words x={196.5} y={bottom - 38} align="centre" face={face.over} size={13} spacing={3.8} color="#EADFC3">TAP TO BEGIN</Words>
          <Art>
            <Path d={`M178 ${bottom - 25}h37M209 ${bottom - 30}l6 5-6 5`} stroke="#EADFC3" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </Art>
        </Part>
      ) : null}
    </Card>
  );
});

/** The board itself: claret paint with a gilt line, on two cords from the foot of the sign, tilted as the sign is. */
function NameBoard({ w, h, top }: { w: number; h: number; top: number }) {
  const [x, y] = [196 - w / 2, top];
  const holes = [x + 20, x + w - 20];
  return (
    <G transform="rotate(-1.4 196 250)">
      {holes.map((cx) => (
        <Path key={cx} d={`M${cx} 338V${y + 7}`} stroke={stuff.string} strokeWidth={1.4} />
      ))}
      <Shade x={x} y={y} w={w} h={h} rx={4} far={7} color="#0B1512" strength={0.5} />
      <Rect x={x} y={y} width={w} height={h} rx={4} fill="#7E1C27" />
      <Rect x={x} y={y} width={w} height={2} rx={1} fill="#fff" opacity={0.28} />
      <Rect x={x} y={y + h - 3} width={w} height={3} rx={1.5} fill="#3A0A10" opacity={0.55} />
      <Rect x={x + 5} y={y + 5} width={w - 10} height={h - 10} rx={2} fill="none" stroke="#D2A445" strokeWidth={1.1} />
      {holes.map((cx) => (
        <Circle key={cx} cx={cx} cy={y + 5} r={2.6} fill="url(#lapStud)" />
      ))}
    </G>
  );
}

const TILTED = { transform: [{ rotate: '-1.4deg' }] };

/** Eleven mats in a pile, each a touch out of line with the one below. */
const MATS = Array.from({ length: 11 }, (_, at) => {
  const x = 252 - 29 + (wobble(at, 3) - 0.5) * 5;
  const y = 596 - (at + 1) * 6;
  return {
    side: `M${x.toFixed(1)} ${y}v5.2a29 5 0 0 0 58 0v-5.2a29 5 0 0 1 -58 0z`,
    lip: `M${x.toFixed(1)} ${y + 5.2}a29 5 0 0 0 58 0`,
  };
});
const SCARF = Array.from({ length: 9 }, (_, at) => 596 + at * 17);
const FRINGE = Array.from({ length: 16 }, (_, at) => {
  const x = 51 + at * 3.9;
  return `M${x.toFixed(1)} 742l${((wobble(at, 5) - 0.5) * 5).toFixed(1)} ${(20 + wobble(at, 6) * 7).toFixed(1)}`;
});
