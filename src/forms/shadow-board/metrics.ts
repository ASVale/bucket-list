import { grown, PAINTED } from '@/ui/a11y/textScale';

import { toolHeight } from './size';

/** Every size on the board, from the room it has been given. */
export interface Metrics {
  width: number;
  height: number;
  /** Short phones: less air everywhere. */
  compact: boolean;
  /** How much bigger the lettering is than usual (the phone's text size). */
  text: number;

  /** The part that stays put at the top: lamp, sign and steel rail. */
  top: number;
  sign: { x: number; y: number; w: number; h: number };
  lamp: { x: number; y: number; w: number };
  /** The folding rule whose two leaves are the tabs. */
  rule: { x: number; y: number; w: number; h: number };
  rail: { y: number; h: number };
  /** Where the board that slides starts. */
  boardTop: number;

  side: number;
  usable: number;
  columns: number;
  pitch: number;
  headHeight: number;
  rowHeight: number;
  /** Within a slot, from the top of the slot. */
  tool: { y: number; w: number; h: number };
  label: { y: number; h: number; font: number; longest: number };
  tag: { w: number; h: number };
  disc: number;

  /** The bench along the bottom, with the toolbox standing on it. */
  bench: { h: number; box: number; bottom: number };
  /** How much of the foot is taken, tool in the box and all: what the board must be able to slide clear of. */
  covered: number;
}

/** From this width there is an iPad's room, for more tools across. */
const REGULAR = 600;

/** The longest strip of tape a job is written on. */
const LABEL = 200;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function measure(
  width: number,
  height: number,
  insets: { top: number; bottom: number },
  { fontScale = 1, total = 99, dated = false }: { fontScale?: number; total?: number; dated?: boolean } = {},
): Metrics {
  const compact = height < 640;
  const text = grown(fontScale, PAINTED);
  const side = 10;
  const usable = width - side * 2;
  const solo = total === 1;

  // Swing tags need room beside the tools.
  const wide = width >= REGULAR;
  const least = wide ? 118 : width < 440 ? (dated ? 112 : 98) : dated ? 150 : 118;
  const across = (narrowest: number) => (solo ? 1 : clamp(Math.floor(usable / narrowest), 2, wide ? 6 : 5));
  const columns = across(least * (text > 1.12 ? 1.45 : 1));
  const slot = usable / columns;

  const top = Math.max(insets.top, 6);
  const lampW = clamp(width * 0.125, 42, 60);
  const signH = Math.round((compact ? 57 : 58) * (1 + (text - 1) * (compact ? 0.6 : 1)));
  const sign = { x: 8, y: top + 2, w: Math.round(width - 8 - lampW * 1.66), h: signH };
  // The tags grow with their lettering; the steel showing round them does not.
  const railH = Math.round(dated ? 9 + (compact ? 33 : 37) * text : 8);
  const ruleW = Math.min(width - 14, 640);
  const rule = { x: (width - ruleW) / 2, y: sign.y + signH + (compact ? 6 : 9), w: ruleW, h: Math.round((compact ? 35 : 40) * text) };
  const railY = rule.y + rule.h + (compact ? 7 : 9);
  const boardTop = railY + railH;

  const bottom = Math.max(insets.bottom, 8);
  const box = Math.round((compact ? 66 : 76) * (1 + (text - 1) * 0.7));
  const bench = { h: box + 12 + bottom, box, bottom };

  const room = height - boardTop - bench.h;
  const toolW = Math.round(solo ? clamp(Math.min(width * 0.52, room * 0.44), 90, 240) : Math.min(slot * 0.71, 108));
  const toolH = toolHeight(toolW);
  const labelH = Math.round((solo ? 86 : 79) * text);
  const labelY = 9 + toolH + 5;
  // From the slot there would be in usual lettering, so that a tag does not grow twice.
  const usualSlot = usable / across(least);
  const tagW = solo ? 66 : clamp(usualSlot * 0.44, 50, 58);
  // As large as its words ask, while its tool can still be told beside it.
  const tagged = Math.max(1, Math.min(text, (slot * 0.47) / tagW));

  return {
    width, height, compact, text,
    top, sign,
    lamp: { x: width - lampW * 0.62, y: 0, w: lampW },
    rule,
    rail: { y: railY, h: railH },
    boardTop,
    side, usable, columns,
    pitch: 19,
    headHeight: Math.round(33 * text),
    rowHeight: Math.round(labelY + labelH + 12),
    tool: { y: 9, w: toolW, h: toolH },
    label: { y: labelY, h: labelH, font: (solo ? 24 : slot < 108 ? 16.5 : 17.5) * text, longest: Math.min(usable - 7, LABEL * text) },
    tag: {
      w: Math.round(tagW * tagged),
      h: Math.round((solo ? 84 : clamp(usualSlot * 0.62, 71, 82)) * tagged),
    },
    disc: Math.round((solo ? 30 : 23) * text),
    bench,
    covered: bench.h - 12 + Math.round(toolHeight(compact ? 58 : 68) * 0.77) + 10,
  };
}

/** Where things hang within a slot this wide. */
export function placeInSlot(m: Metrics, w: number): { toolX: number; tagX: number; discX: number; labelW: number; labelX: number } {
  const { tool, tag, disc } = m;
  const roomy = w > tool.w + tag.w + 26;
  const toolX = roomy ? (w - tool.w - tag.w * 0.9) / 2 : Math.max(disc * 0.5, (w - tool.w) * 0.36);
  const tagX = roomy ? toolX + tool.w - 2 : w - tag.w - 1;
  const labelW = Math.min(w - 7, m.label.longest);
  return { toolX, tagX, discX: Math.max(1, toolX - disc * 0.45), labelW, labelX: (w - labelW) / 2 };
}
