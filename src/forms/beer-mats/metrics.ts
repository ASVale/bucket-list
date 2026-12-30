export interface Rect {
  x: number;
  y: number;
  /** Mats are as wide as they are tall. */
  size: number;
}

export interface Metrics {
  width: number;
  height: number;
  /** Top of the usable screen. */
  top: number;
  /** A short phone: everything closes up a little. */
  compact: boolean;
  /** An iPad or a phone on its side: the towel is one row, not two. */
  wide: boolean;
  plate: { y: number; h: number };
  /** The two pump clips that are the tabs. Their handles go up behind the plate. */
  clips: { y: number; w: number; h: number; gap: number };
  /** The names of the parts of the bar. No height where there is no room for them. */
  plaques: { y: number; h: number };
  /** Bottom of the back ledge, where the bar top starts. */
  ledge: number;
  /** The stretch of bar that can be seen. */
  stage: { y: number; h: number };
  towel: { y: number; h: number; row1: number; row2: number };
  columns: number;
  /** Mat diameter. */
  mat: number;
}

/** From this width the bar has more mats across. */
const REGULAR = 600;

export function measure(
  width: number,
  height: number,
  insets: { top: number; bottom: number },
  { plaques: hasPlaques = true, next = true }: { plaques?: boolean; /** The towel has the next one on it. */ next?: boolean } = {},
): Metrics {
  const compact = height < 640;
  const wide = width >= 680;
  const top = insets.top;

  const plate = { y: top + (compact ? 6 : 10), h: compact ? 44 : 54 };
  const clips = { y: plate.y + plate.h + (compact ? 7 : 10), w: Math.min((width - 26) / 2, 236), h: compact ? 44 : 50, gap: wide ? 34 : 10 };
  // On a short phone the names are on the bar alone, and the mats get the room.
  const plaqueH = hasPlaques && !compact ? 30 : 0;
  const plaques = { y: clips.y + clips.h + 11, h: plaqueH };
  const ledge = plaqueH > 0 ? plaques.y + plaqueH + 11 : clips.y + clips.h + (compact ? 7 : 12);

  const row1 = next ? (compact ? 70 : 88) : 0;
  const row2 = compact ? 54 : 64;
  const under = Math.max(insets.bottom, 6);
  const towelH = 20 + (wide ? Math.max(row1, row2) : row1 + row2) + under;
  const towel = { y: height - towelH, h: towelH, row1, row2 };

  const stage = { y: ledge, h: Math.max(80, towel.y - ledge) };
  const columns = width >= REGULAR ? Math.max(4, Math.min(8, Math.round(width / 150))) : 3;
  const mat = Math.round(Math.min(((width - 12) / columns) * 0.87, 138));

  return { width, height, top, compact, wide, plate, clips, plaques, ledge, stage, towel, columns, mat };
}
