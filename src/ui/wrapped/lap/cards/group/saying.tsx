/**
 * What the group's own cards share about words: who may be named on an object,
 * and by what; and a caption with room for a dozen names.
 *
 * Whether anybody is named, and whether they are "you", is the engine's to say
 * (`core/wrapped/group/words.ts`). A card never decides it from the data: it
 * reads it back off the engine's own line, so a sign and the sentence under it
 * cannot disagree.
 */
import type { MemberRef } from '@/core/wrapped';
import type { FontName } from '@/theme/fonts';

import { Words } from '../../Card';
import { baselineOf, face, STAGE_WIDTH, wrapToFit } from '../../tokens';

const YOU = 'You';

/** What to letter for one member where the engine's words have just named them: their name, or "You". */
export const lettered = (said: string): string => (said.toLowerCase() === 'you' ? YOU : said);

/**
 * What to letter for each of `members`, given the part of the engine's line
 * that lists them all ("Joss, Priya and you"). The one who is not there by
 * name is whoever is reading.
 */
export function letteredAll(members: readonly MemberRef[], listed: string): string[] {
  const named = new Set(listed.toLowerCase().split(/, | and /).map((one) => one.trim()));
  const you = named.has('you');
  return members.map(({ name }) => (you && !named.has(name.toLowerCase()) ? YOU : name));
}

/** `wrapToFit` for a person's name: a double-barrelled one may break after its hyphen, as it would be written. */
export function wrapName(name: string, type: FontName, how: Parameters<typeof wrapToFit>[2]) {
  const set = wrapToFit(name, type, { ...how, lines: 1 });
  // On one line if that is not much smaller; else broken at the hyphens.
  if (how.lines === 1 || !name.includes('-') || (!set.lines[0].endsWith('…') && set.size >= (how.single ?? how.size))) return how.lines === 1 ? set : wrapToFit(name, type, how);
  const broken = wrapToFit(name.replace(/-/g, '- '), type, { ...how, single: undefined });
  return { size: broken.size, lines: broken.lines.map((line) => line.replace(/- /g, '-')) };
}

export interface FootSpec {
  lead: string;
  rest?: string;
  w?: number;
  size?: number;
  softSize?: number;
  /** The most lines of each part. */
  lines?: number;
  softLines?: number;
}

/** How the caption breaks, and how tall it is. As `captionOf`, with more lines for more names. */
export function footOf({ lead, rest = '', w = STAGE_WIDTH - 60, size = 17, softSize = 15.5, lines = 4, softLines = 3 }: FootSpec) {
  const strong = wrapToFit(lead, face.caption, { width: w, size, least: size - 3.5, lines, single: size - 2 });
  const soft = rest ? wrapToFit(rest, face.captionSoft, { width: w, size: Math.min(softSize, strong.size - 0.5), least: Math.min(softSize, strong.size - 0.5) - 2, lines: softLines }) : null;
  const strongLeading = strong.size * 1.24;
  const softLeading = soft ? soft.size * 1.3 : 0;
  return { strong, soft, strongLeading, softLeading, height: strong.lines.length * strongLeading + (soft ? 3 + soft.lines.length * softLeading : 0) };
}

/** The words under a card, sat on `bottom` and growing upwards. */
export function Foot({ x = 30, bottom, color, soft: softColor, align = 'left', ...spec }: FootSpec & { x?: number; bottom: number; color: string; soft: string; align?: 'left' | 'centre' }) {
  const { strong, soft, strongLeading, softLeading, height } = footOf(spec);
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
