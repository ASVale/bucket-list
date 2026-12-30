import { createElement, memo, useEffect, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { AVATARS } from '@/core/rewards/catalogue/avatars';

import { colors } from '../tokens';
import { block, inked, inks, uninked, type Inks } from './inks';
import type { Art } from './parts';
import { loadArt, paperOf, peekArt, resolveAvatarId } from './registry';

export interface AvatarProps {
  /** A catalogue avatar id. Anything else shows the default avatar. */
  id: string | null | undefined;
  /** Outer diameter in points, ring included. 24 to 320. */
  size: number;
  /** A sticker border: `true` for card white, or a colour (the highlighter, say, for "chosen"). */
  ring?: boolean | string;
  /** Show the bare, uninked block instead: a shape to wonder about, and no name. */
  locked?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Below this the drawings leave out whiskers, glints and small print. */
const FINE = 64;
/** From this size up the print gets its speckle. */
const SPECKLED = 128;

const LOCKED_LABEL = 'An avatar not yet unlocked';
const names = new Map(AVATARS.map((avatar) => [avatar.id, avatar.name]));

const inkSets = new Map<string, Inks>();
function inksOn(paper: string): Inks {
  let set = inkSets.get(paper);
  if (!set) inkSets.set(paper, (set = inked(paper)));
  return set;
}
const raised = uninked(block.raised);
const light = uninked(block.light);
const shade = uninked(block.shade);

/** Small strokes scattered over the block, the same every time. */
function scatter(seed: number, count: number, reach: number, ringOnly = false): string {
  let state = seed;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  let d = '';
  for (let i = 0; i < count; i++) {
    const angle = next() * Math.PI * 2;
    const r = ringOnly ? 37 + next() * 11 : Math.sqrt(next()) * 49;
    const x = 50 + Math.cos(angle) * r;
    const y = 50 + Math.sin(angle) * r;
    // Gouges follow the edge of the block; speckle goes any way it likes.
    const dx = ringOnly ? -Math.sin(angle) * reach : (next() - 0.5) * reach;
    const dy = ringOnly ? Math.cos(angle) * reach : (next() - 0.5) * reach;
    d += `M${x.toFixed(1)} ${y.toFixed(1)}l${dx.toFixed(1)} ${dy.toFixed(1)}`;
  }
  return d;
}

let marks: { salt: string; pepper: string; gouges: string } | undefined;
const printMarks = () =>
  (marks ??= {
    salt: scatter(7, 80, 1.4),
    pepper: scatter(23, 46, 1.2),
    gouges: scatter(11, 30, 5, true),
  });

function turnOf(id: string): number {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i) * (i + 1);
  return sum % 360;
}

function useArt(id: string): Art | null {
  const [, redraw] = useState(0);
  const art = peekArt(id) ?? null;
  useEffect(() => {
    if (art) return;
    let live = true;
    loadArt(id).then(
      () => live && redraw((n) => n + 1),
      // Not fetched: the roundel stays as a plain disc of its own colour.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [id, art]);
  return art;
}

/**
 * Someone's avatar: an animal with a hobby, printed on a paper roundel.
 * The roundel appears at once in the avatar's colour; the drawing is fetched
 * the first time that avatar is shown and is instant after that.
 */
export const Avatar = memo(function Avatar({ id, size, ring, locked = false, style }: AvatarProps) {
  const avatarId = resolveAvatarId(id);
  // Drawn with createElement: the drawing is looked up, not made, on each render.
  const drawing = useArt(avatarId);
  const border = ring ? Math.max(2, Math.round(size * 0.055)) : 0;
  const inner = size - border * 2;
  const fine = inner >= FINE;
  const speckled = inner >= SPECKLED;
  const paper = locked ? block.ground : paperOf(avatarId);

  let print = null;
  if (drawing && locked) {
    print = (
      <>
        {fine ? (
          <>
            <Path
              d={printMarks().gouges}
              stroke={block.shade}
              strokeWidth={0.9}
              strokeLinecap="round"
              opacity={0.45}
            />
            <G transform="translate(-1 -1)">
              {createElement(drawing, { c: light, fine: false, bare: true })}
            </G>
            <G transform="translate(1.1 1.1)">
              {createElement(drawing, { c: shade, fine: false, bare: true })}
            </G>
          </>
        ) : null}
        {createElement(drawing, { c: raised, fine: false, bare: true })}
      </>
    );
  } else if (drawing) {
    print = (
      <>
        {createElement(drawing, { c: inksOn(paper), fine })}
        {speckled ? (
          <G transform={`rotate(${turnOf(avatarId)} 50 50)`}>
            <Path
              d={printMarks().salt}
              stroke={paper}
              strokeWidth={0.7}
              strokeLinecap="round"
              opacity={0.6}
            />
            <Path
              d={printMarks().pepper}
              stroke={inks.ink}
              strokeWidth={0.6}
              strokeLinecap="round"
              opacity={0.16}
            />
          </G>
        ) : null}
      </>
    );
  }

  const roundel = (
    <View
      style={[
        {
          width: inner,
          height: inner,
          borderRadius: inner / 2,
          overflow: 'hidden',
          backgroundColor: paper,
        },
        border ? null : style,
      ]}
      {...(border ? null : labelled(locked, avatarId))}>
      {print ? (
        <Svg width={inner} height={inner} viewBox="0 0 100 100">
          {print}
        </Svg>
      ) : null}
    </View>
  );
  if (!border) return roundel;
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          padding: border,
          backgroundColor: typeof ring === 'string' ? ring : colors.card,
        },
        style,
      ]}
      {...labelled(locked, avatarId)}>
      {roundel}
    </View>
  );
});

/** One image to a screen reader, named after the animal; the drawing inside is decoration. */
function labelled(locked: boolean, id: string) {
  return {
    accessible: true,
    accessibilityRole: 'image',
    accessibilityLabel: locked ? LOCKED_LABEL : (names.get(id) ?? 'Avatar'),
  } as const;
}
