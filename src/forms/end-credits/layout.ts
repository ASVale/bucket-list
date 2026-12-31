import { grown, PAINTED } from '@/ui/a11y/textScale';

/** Where everything goes, for the room the form has been given. */
export interface Box { x: number; y: number; w: number; h: number }

export interface CreditsLayout {
  /** From 600 pt: a screen in an auditorium. Below it the phone is the screen. */
  wide: boolean;
  /** Tonight's card stands beside the roll and not in it. */
  beside: boolean;
  screen: Box;
  header: Box;
  /** Null when it is the first thing in the roll. */
  card: Box | null;
  tabs: Box;
  roll: Box;
  dock: Box;
  /** The columns of a credit, from the left of the roll. */
  cols: { pad: number; left: number; gutter: number; right: number; end: number };
  type: { name: number; aside: number; role: number; card: number };
  scale: number;
}

export const REGULAR = 600;
/** The jump strip down the edge of a long roll. */
export const STRIP = 30;

export function layoutCredits(
  room: { width: number; height: number; column?: { left: number; width: number } },
  insets: { top: number; bottom: number },
  fontScale: number,
  /** The roll shown is long enough for the strip. */
  strip: boolean,
  /** The left column holds dates, which need more of the line than a number on the bill. */
  dated: boolean,
): CreditsLayout {
  const width = room.column?.width ?? room.width;
  const scale = grown(fontScale, PAINTED);
  const wide = width >= REGULAR;
  const columns = (w: number, roomy: boolean) => {
    const pad = roomy ? 22 : w < 350 ? 8 : 12;
    const end = 46;
    const left = Math.round((roomy ? 108 : w < 350 ? 84 : 98) * (dated ? 1 : 0.8) * Math.min(1.12, scale));
    const gutter = roomy ? 18 : w < 350 ? 9 : 13;
    return { pad, left, gutter, end, right: w - pad * 2 - left - gutter - end - (strip ? STRIP - pad / 2 : 0) };
  };
  if (!wide) {
    const headerH = Math.round(46 * scale);
    const tabsH = 52;
    const small = room.height < 640;
    const foot = Math.max(insets.bottom, small ? 10 : 18);
    const dockH = Math.round(54 * scale);
    const dock = { x: 18, y: room.height - foot - dockH, w: width - 36, h: dockH };
    const top = insets.top + (small ? 2 : 6);
    const roll = { x: 0, y: top + headerH + tabsH, w: width, h: 0 };
    roll.h = dock.y - roll.y - 10;
    return {
      wide, beside: false, screen: { x: 0, y: 0, w: width, h: room.height },
      header: { x: 8, y: top, w: width - 16, h: headerH },
      card: null, tabs: { x: 18, y: top + headerH, w: width - 36, h: tabsH }, roll, dock,
      cols: columns(width, false), type: { name: 17 * scale, aside: 14.5 * scale, role: 11 * scale, card: (width < 350 ? 30 : 38) * scale }, scale,
    };
  }
  const left = room.column?.left ?? 0;
  const lying = room.height < 1000;
  const seats = lying ? 104 : 168;
  const top = insets.top + (lying ? 20 : 34);
  const screen = { x: left + 18, y: top, w: width - 36, h: room.height - top - seats };
  const header = { x: screen.x + 14, y: screen.y + 12, w: screen.w - 28, h: Math.round(50 * scale) };
  const dockH = Math.round(56 * scale);
  const under = header.y + header.h + 8;
  const floor = screen.y + screen.h;
  const type = { name: 19 * scale, aside: 16 * scale, role: 12 * scale, card: (lying ? 34 : 52) * scale };
  if (lying) {
    const side = Math.round(Math.min(300, screen.w * 0.4));
    const x = screen.x + 22;
    const dock = { x, y: floor - 22 - dockH, w: side, h: dockH };
    const roll = { x: x + side + 14, y: under + 56, w: screen.x + screen.w - (x + side + 14) - 8, h: 0 };
    roll.h = floor - roll.y - 8;
    return {
      wide, beside: true, screen, header, dock, roll,
      card: { x, y: under + 6, w: side, h: dock.y - under - 6 - 78 },
      tabs: { x: roll.x + 16, y: under, w: roll.w - 32, h: 56 },
      cols: columns(roll.w, false), type: { ...type, name: 17.5 * scale, aside: 15 * scale, role: 11.5 * scale }, scale,
    };
  }
  const card = { x: screen.x + 34, y: under + 6, w: screen.w - 68, h: Math.round(262 * scale) };
  const tabs = { x: card.x, y: card.y + card.h + 14, w: card.w, h: 58 };
  const dock = { x: screen.x + (screen.w - 360) / 2, y: floor - 20 - dockH, w: 360, h: dockH };
  const roll = { x: screen.x + 14, y: tabs.y + tabs.h, w: screen.w - 28, h: 0 };
  roll.h = dock.y - roll.y - 10;
  return { wide, beside: true, screen, header, card, tabs, dock, roll, cols: columns(roll.w, true), type, scale };
}
