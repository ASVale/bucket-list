/**
 * What every card of the lap of honour is built from: the stage it is composed
 * on, the wall behind it, and the few pieces a card is assembled out of.
 *
 * A card is drawn in the prototype's own points: a stage 393 points wide,
 * whatever the screen. `stage.u` is one of those points in pixels, and `Part`,
 * `Art` and `Words` all take stage points, so a number read off the prototype
 * can be used as it is. Only the height changes from phone to phone
 * (`stage.h`), and each card says what gives when there is less of it.
 *
 * `README.md` beside this file is the guide to adding a card.
 */
import { createContext, memo, useContext, useMemo, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import type { EdgeInsets } from 'react-native-safe-area-context';
import Svg from 'react-native-svg';

import type { Cast, GroupOnlyKind, GroupStat, GroupStatOf, GroupWrapped, Period, Stat, StatKind, StatOf } from '@/core/wrapped';
import { Grain } from '@/forms/shared/Grain';
import type { FontName } from '@/theme/fonts';

import { STEPS_ROOM, type CardPlace } from '../Story';
import { baselineOf, face, SHORT_HEIGHT, STAGE_HEIGHT, STAGE_WIDTH, widthOf, wrapToFit } from './tokens';

/**
 * What a card may read of the story besides its own stat. A person's `Wrapped`
 * is one and so is a group's `GroupWrapped`, which is how the cards that tell a
 * stat both can have (`SharedKind`) are drawn once and used in both.
 */
export interface Told {
  period: Period;
  /** Every stat the engine made, told or not. */
  candidates: readonly { stat: Stat | GroupStat }[];
  summary: { topLists: readonly { cast: Cast; count: number }[] };
}

/** What every card is given. `wrapped` is the whole year, for a card that draws on more than its own stat. */
export interface CardProps<K extends StatKind = StatKind> {
  stat: StatOf<K>;
  place: CardPlace;
  wrapped: Told;
}

/** What a card only a group's story has is given (`cards/group`). `story` is the group's whole year. */
export interface GroupCardProps<K extends GroupOnlyKind = GroupOnlyKind> {
  stat: GroupStatOf<K>;
  place: CardPlace;
  story: GroupWrapped;
}

/** The phone-shaped area a card is composed in, and the wall it sits on. */
export interface Stage {
  /** Where the stage is on the wall, in pixels. It is always the full height of the place. */
  x: number;
  width: number;
  height: number;
  /** One prototype point, in pixels. */
  u: number;
  /** The stage's height in prototype points: 852 on the phone the prototype was drawn for, 698 on a 320 x 568 one. */
  h: number;
  /** The first point clear of the marks along the top, and the last one clear of the home bar. */
  top: number;
  bottom: number;
  /** How far the wall runs on past the stage's left edge, and how wide the wall is, in points. */
  left: number;
  span: number;
  /** The whole place, in pixels. */
  room: { width: number; height: number };
  /** There is wall to either side: a tablet or a wide window. */
  wide: boolean;
  /** The room a card has to itself, top to bottom, in points: about 620 on the smallest phone, 800 in a tall browser window. */
  clear: number;
}

const WIDE_FROM = 600;
/** The row of marks and the cross take this much below the top inset. */
const BAR = 46;

/**
 * Where the stage goes in a place.
 *
 * On a phone it is the whole place. From 600 points wide it is a phone's shape
 * at the full height, centred, and everything on it is larger: never a small
 * phone in the middle of a big wall, and never a stretched one.
 */
export function stageOf(place: { width: number; height: number; insets: EdgeInsets; buttons?: boolean }): Stage {
  const { width: roomWidth, height, insets, buttons } = place;
  const wide = roomWidth >= WIDE_FROM;
  // A window squatter than the shortest phone gets a narrower stage rather than a card with no room in it.
  const width = Math.round(Math.min(roomWidth, (height * STAGE_WIDTH) / (wide ? STAGE_HEIGHT : SHORT_HEIGHT)));
  const u = width / STAGE_WIDTH;
  const h = height / u;
  const x = Math.round((roomWidth - width) / 2);
  const top = (insets.top + BAR) / u;
  const bottom = h - (buttons ? insets.bottom + STEPS_ROOM : Math.max(insets.bottom, 8)) / u;
  return { x, width, height, u, h, top, bottom, left: x / u, span: roomWidth / u, room: { width: roomWidth, height }, wide, clear: bottom - top };
}

/** The stage for a place, the same object until the place changes size. */
export function useStage({ width, height, insets, buttons }: CardPlace): Stage {
  const { top, bottom, left, right } = insets;
  return useMemo(() => stageOf({ width, height, insets: { top, bottom, left, right }, buttons }), [width, height, top, bottom, left, right, buttons]);
}

/**
 * How much a card must shrink what is tall in it. `fixed` is the height of
 * what cannot shrink (gaps, a caption), `flexible` of what can, both at the
 * prototype's size: the answer is 1 when it all fits in the stage's clear room
 * and less, down to `least`, when it does not.
 */
export const squeeze = (stage: Stage, fixed: number, flexible: number, least = 0.6) =>
  Math.max(least, Math.min(1, (stage.clear - fixed) / flexible));

/** The baseline of the small capitals over a card, below `stage.top`. */
export const OVER = 26;

/** x, y, width and height in stage points. */
export type Box = readonly [x: number, y: number, w: number, h: number];

/** Where the enclosing piece is, so that what is inside it can be placed in stage points too. */
const Origin = createContext({ u: 1, x: 0, y: 0, w: STAGE_WIDTH, h: STAGE_HEIGHT });
export const useOrigin = () => useContext(Origin);

export interface CardFrameProps {
  stage: Stage;
  /** The whole of what the card says, for a screen reader: `stat.spoken`. */
  spoken: string;
  /** The wall's base colour, behind everything. It must be opaque: the next card waits behind this one. */
  ground: string;
  /** The wall itself: a `Room`, drawn across the whole place. */
  wall?: ReactNode;
  /** How much paper grain lies over the wall, 0 to 1. None unless said. */
  grain?: number;
  children: ReactNode;
}

/**
 * The frame of a card: its wall across the whole place, and the stage on it.
 * To a screen reader the card is one picture that says `spoken`.
 */
export function Card({ stage, spoken, ground, wall, grain, children }: CardFrameProps) {
  const origin = useMemo(() => ({ u: stage.u, x: 0, y: 0, w: STAGE_WIDTH, h: stage.h }), [stage.u, stage.h]);
  return (
    <View style={[styles.card, { backgroundColor: ground }]} accessible accessibilityRole="image" accessibilityLabel={spoken}>
      {wall}
      {grain ? <Grain opacity={grain} frequency={0.9} octaves={2} /> : null}
      <View style={[styles.stage, { left: stage.x, width: stage.width, height: stage.height }]} pointerEvents="box-none">
        <Origin.Provider value={origin}>{children}</Origin.Provider>
      </View>
    </View>
  );
}

/**
 * The wall, drawn in stage points across the whole place: x runs from
 * `-stage.left` for `stage.span` points, so a rail or a skirting board drawn
 * that wide carries on past the stage on a tablet.
 */
export function Room({ stage, children }: { stage: Stage; children: ReactNode }) {
  return (
    <Svg
      width={stage.room.width}
      height={stage.room.height}
      viewBox={`${-stage.left} 0 ${stage.span} ${stage.h}`}
      style={styles.room}
      pointerEvents="none">
      {children}
    </Svg>
  );
}

/** Where a piece turns and grows from. */
export type Pivot = 'top' | 'bottom' | 'centre' | readonly [x: number, y: number];

export interface PartProps {
  /** Where it is, in stage points. */
  box: Box;
  /**
   * The points its insides are drawn in, when they are not the box's own: a
   * drawing made at one place and size (the prototype's, say) shown at
   * another. Everything inside, lettering too, is moved and scaled to suit.
   */
  view?: Box;
  /** What it turns about: an edge, its middle, or a point (in the points its insides are drawn in). Its middle unless said. */
  pivot?: Pivot;
  /** An animated style from `motion.tsx`: transforms and opacity only. */
  style?: StyleProp<AnimatedStyle<ViewStyle>>;
  /** It hides what falls outside its box. */
  clip?: boolean;
  children?: ReactNode;
}

/**
 * One piece of a card that moves as a whole: a view at `box`, holding `Art`,
 * `Words` and other parts, all still placed in stage points.
 */
export function Part({ box, view, pivot = 'centre', style, clip, children }: PartProps) {
  const from = useOrigin();
  const [x, y, w, h] = box;
  const [vx, vy, vw, vh] = view ?? box;
  const origin = useMemo(() => ({ u: (from.u * w) / vw, x: vx, y: vy, w: vw, h: vh }), [from.u, w, vx, vy, vw, vh]);
  const at: ViewStyle = {
    position: 'absolute',
    left: (x - from.x) * from.u,
    top: (y - from.y) * from.u,
    width: w * from.u,
    height: h * from.u,
    overflow: clip ? 'hidden' : 'visible',
    transformOrigin:
      pivot === 'top' ? '50% 0%' : pivot === 'bottom' ? '50% 100%' : pivot === 'centre' ? '50% 50%' : [(pivot[0] - vx) * origin.u, (pivot[1] - vy) * origin.u, 0],
  };
  return (
    <Animated.View style={[at, style]} pointerEvents="box-none">
      <Origin.Provider value={origin}>{children}</Origin.Provider>
    </Animated.View>
  );
}

/**
 * A drawing, in stage points. With no `box` it covers the part it is in. The
 * numbers inside are the prototype's own: its view box is the box.
 */
export function Art({ box, children }: { box?: Box; children: ReactNode }) {
  const from = useOrigin();
  const [x, y, w, h] = box ?? [from.x, from.y, from.w, from.h];
  return (
    <Svg
      width={w * from.u}
      height={h * from.u}
      viewBox={`${x} ${y} ${w} ${h}`}
      style={[styles.art, { left: (x - from.x) * from.u, top: (y - from.y) * from.u }]}
      pointerEvents="none">
      {children}
    </Svg>
  );
}

export interface WordsProps {
  /** Left edge, middle or right edge of the line, by `align`, in stage points. */
  x: number;
  /** The baseline of the first line, in stage points: the same number as an SVG text's y. */
  y: number;
  face: FontName;
  /** Size in stage points. */
  size: number;
  color: string;
  align?: 'left' | 'centre' | 'right';
  /** Letter spacing in stage points. */
  spacing?: number;
  /** The room it has, in stage points. The whole stage unless said. */
  w?: number;
  /** Line height in stage points, for more than one line. */
  leading?: number;
  /** The most lines it may take. One unless said. */
  lines?: number;
  /** Degrees, about the start of the baseline. */
  turn?: number;
  opacity?: number;
  children: string | number;
}

/**
 * A line of lettering, placed by its baseline. Real text, never drawn, so it
 * is the face the app loaded and it stays sharp at any size.
 */
export const Words = memo(function Words({ x, y, face: name, size, color, align = 'left', spacing = 0, w = STAGE_WIDTH, leading, lines = 1, turn, opacity, children }: WordsProps) {
  const from = useOrigin();
  const u = from.u;
  const lineHeight = leading ?? size * 1.25;
  const left = align === 'left' ? x : align === 'centre' ? x - w / 2 : x - w;
  const top = y - baselineOf(name, size, lineHeight);
  // A slanted letter hangs out of its line at either end, and a line of text is clipped to its box: this is room for it.
  const hang = size * 0.3;
  const style: TextStyle = {
    position: 'absolute',
    left: (left - hang - from.x) * u,
    top: (top - from.y) * u,
    width: (w + hang * 2) * u,
    // A browser holds a single line to the width of what it is in, unless told otherwise.
    maxWidth: (w + hang * 2) * u,
    fontFamily: name,
    fontSize: size * u,
    lineHeight: lineHeight * u,
    letterSpacing: spacing * u,
    color,
    textAlign: align === 'centre' ? 'center' : align,
    // Spacing is added after every letter, the last one too: this puts a centred or right-hand line back where it belongs.
    paddingLeft: (align === 'left' ? hang : hang + spacing) * u,
    paddingRight: hang * u,
    opacity,
    ...(turn ? { transform: [{ rotate: `${turn}deg` }], transformOrigin: [(hang + (align === 'left' ? 0 : align === 'centre' ? w / 2 : w)) * u, baselineOf(name, size, lineHeight) * u, 0] } : null),
  };
  return (
    <Text style={[styles.words, style]} numberOfLines={lines} allowFontScaling={false} selectable={false} aria-hidden>
      {children}
    </Text>
  );
});

/** The small spaced capitals over a card. They close up, and then shrink, before they would run off the stage. */
export function Over({ x = 30, y, color, align = 'left', w = STAGE_WIDTH - 60, children }: { x?: number; y: number; color: string; align?: 'left' | 'centre'; w?: number; children: string }) {
  const text = children.toUpperCase();
  const fit = (spacing: number, size: number) => widthOf(text, face.over, size, spacing) <= w;
  const [spacing, size] = fit(3.6, 13.5) ? [3.6, 13.5] : fit(2.4, 13.5) ? [2.4, 13.5] : fit(1.6, 12.5) ? [1.6, 12.5] : [1, 11.5];
  return (
    <Words x={x} y={y} w={align === 'centre' ? STAGE_WIDTH : w} face={face.over} size={size} spacing={spacing} color={color} align={align}>
      {text}
    </Words>
  );
}

/** A stat's line as the two parts a caption has: its first sentence, and whatever follows. */
export function sentences(line: string): { lead: string; rest: string } {
  const found = /^(.+?[.?!])\s+(\S.*)$/s.exec(line.trim());
  return found ? { lead: found[1], rest: found[2] } : { lead: line.trim(), rest: '' };
}

export interface CaptionSpec {
  lead: string;
  rest?: string;
  /** The room across, in stage points. */
  w?: number;
  /** Sizes of the two parts, in stage points, before any shrinking. */
  size?: number;
  softSize?: number;
}

/**
 * How a caption breaks: at most two lines of the lead and three of the rest,
 * shrinking a little before it cuts anything. Worked out from the faces'
 * own widths, so a card can ask how tall its caption is before it places
 * anything above it.
 */
export function captionOf({ lead, rest = '', w = STAGE_WIDTH - 60, size = 17, softSize = 15.5 }: CaptionSpec) {
  const strong = wrapToFit(lead, face.caption, { width: w, size, least: size - 3, lines: 2 });
  const soft = rest ? wrapToFit(rest, face.captionSoft, { width: w, size: softSize, least: softSize - 2.5, lines: 3 }) : null;
  const strongLeading = strong.size * 1.24;
  const softLeading = soft ? soft.size * 1.3 : 0;
  return {
    strong,
    soft,
    strongLeading,
    softLeading,
    height: strong.lines.length * strongLeading + (soft ? 3 + soft.lines.length * softLeading : 0),
  };
}

/**
 * The two lines under a card: a strong one and a soft one. `bottom` is where
 * its last line's foot goes, so a longer caption grows upwards and never off
 * the stage; `captionOf(...).height` says how far.
 */
export function Caption({ x = 30, bottom, color, soft: softColor, align = 'left', ...spec }: CaptionSpec & { x?: number; bottom: number; color: string; soft: string; align?: 'left' | 'centre' | 'right' }) {
  const { strong, soft, strongLeading, softLeading, height } = captionOf(spec);
  const w = spec.w ?? STAGE_WIDTH - 60;
  const top = bottom - height;
  return (
    <>
      {strong.lines.map((line, at) => (
        <Words key={`a${at}`} x={x} y={top + at * strongLeading + baselineOf(face.caption, strong.size, strongLeading)} w={w} face={face.caption} size={strong.size} leading={strongLeading} color={color} align={align}>
          {line}
        </Words>
      ))}
      {soft?.lines.map((line, at) => (
        <Words key={`b${at}`} x={x} y={top + strong.lines.length * strongLeading + 3 + at * softLeading + baselineOf(face.captionSoft, soft.size, softLeading)} w={w} face={face.captionSoft} size={soft.size} leading={softLeading} color={softColor} align={align}>
          {line}
        </Words>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, overflow: 'hidden' },
  room: { position: 'absolute', left: 0, top: 0 },
  stage: { position: 'absolute', top: 0 },
  art: { position: 'absolute' },
  // A finger held on the card is looking at it, not picking out a word.
  words: Platform.select({ web: { userSelect: 'none' } as TextStyle, default: {} }),
});
