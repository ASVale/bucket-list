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
  /** Within a slot: the tool is a small sign, and the job is lettered beside it. */
  tool: { x: number; y: number; w: number; h: number };
  label: { x: number; y: number; h: number; font: number; longest: number };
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
const LABEL = 260;

/** Beside the tool, each side of it. */
const GAP = 5;
/** How wide the next tool is, standing in the box. */
export const BOXED = 56;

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

  const wide = width >= REGULAR;
  /** An iPad standing up: the jobs are few, so each may be larger. */
  const tall = wide && height >= 1000;
  const least = wide ? 182 : 140;
  const across = (narrowest: number) => (solo ? 1 : clamp(Math.floor(usable / narrowest), 1, 4));
  // Bigger names want longer strips, and so fewer of them across.
  const columns = across(least * (text > 1.12 ? 1.45 : 1));
  const slot = usable / columns;

  const top = Math.max(insets.top, 6);
  const lampW = clamp(width * 0.1, 36, 50);
  const signH = Math.round((compact ? 56 : 52) * (1 + (text - 1) * (compact ? 0.6 : 1)));
  const sign = { x: 8, y: top + 2, w: Math.round(width - 8 - lampW * 1.75), h: signH };
  // The tags grow with their lettering; the steel showing round them does not.
  const railH = Math.round(dated ? 9 + (compact ? 33 : 37) * text : 8);
  const ruleW = Math.min(width - 14, 640);
  const rule = { x: (width - ruleW) / 2, y: sign.y + signH + (compact ? 5 : 7), w: ruleW, h: Math.round((compact ? 34 : 37) * text) };
  const railY = rule.y + rule.h + (compact ? 6 : 7);
  const boardTop = railY + railH;

  const bottom = Math.max(insets.bottom, 8);
  const box = Math.round((compact ? 58 : 64) * (1 + (text - 1) * 0.7));
  const bench = { h: box + 8 + bottom, box, bottom };

  const toolW = Math.round(solo ? clamp(width * 0.24, 72, 130) : tall ? 70 : clamp(slot * 0.25, 38, 56));
  const toolH = toolHeight(toolW);
  const labelH = Math.round((solo ? 104 : tall ? 104 : 76) * text);
  const labelY = 4 + Math.max(0, (toolH - labelH) / 2);
  const toolY = 4 + Math.max(0, (labelH - toolH) / 2);
  const labelX = GAP + toolW + GAP;
  // From the slot there would be in usual lettering, so that a tag does not grow twice.
  const usualSlot = usable / across(least);
  const tagW = solo ? 66 : clamp(usualSlot * 0.44, 50, 58);
  // As large as its words ask, while its tool can still be told beside it.
  const tagged = Math.max(1, Math.min(text, (slot * 0.47) / tagW));

  return {
    width, height, compact, text,
    top, sign,
    lamp: { x: width - lampW * 0.5, y: 0, w: lampW },
    rule,
    rail: { y: railY, h: railH },
    boardTop,
    side, usable, columns,
    pitch: 19,
    headHeight: Math.round(30 * text),
    rowHeight: Math.round(Math.max(labelH, toolH) + 9),
    tool: { x: GAP, y: toolY, w: toolW, h: toolH },
    label: { x: labelX, y: labelY, h: labelH, font: (solo ? 26 : slot < 160 ? 17 : tall ? 24 : wide ? 20 : 19) * text, longest: Math.min((columns > 2 ? usable / 2 : slot) - labelX - 3, LABEL * text) },
    tag: {
      w: Math.round(tagW * tagged),
      h: Math.round((solo ? 84 : clamp(usualSlot * 0.62, 71, 82)) * tagged),
    },
    disc: Math.round((solo ? 26 : 20) * text),
    bench,
    covered: bench.h - 12 + Math.round(toolHeight(BOXED) * 0.77) + 10,
  };
}

/** Where things hang within a slot this wide. */
export function placeInSlot(m: Metrics, w: number, tagged = false): { toolX: number; tagX: number; labelW: number; labelX: number } {
  const { tool, tag, label } = m;
  // A date hangs at the end of its strip, which is as much shorter.
  const labelW = Math.min(w - label.x - 3 - (tagged ? tag.w + 2 : 0), label.longest);
  return { toolX: tool.x, tagX: label.x + labelW + 2, labelW, labelX: label.x };
}
