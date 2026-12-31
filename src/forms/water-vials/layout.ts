/**
 * The rack's measurements for one screen width. The mockup is 284 wide; a
 * phone is 320–430, so everything is derived from the width of a column.
 * `y` values are measured from the top of a shelf row.
 */
export const PER_SHELF = 4;

/** Beyond this the rack stops growing and sits in the middle (tablet, web). */
const MAX_RACK_WIDTH = 520;

/** From this width more vials stand on each shelf, rather than bigger ones. */
export const REGULAR = 600;
/** Fewer than this and the names under them stop fitting. */
const NARROWEST = 84;

export interface Metrics {
  perShelf: number;
  /** Full width of a shelf row. */
  width: number;
  /** Left edge of the first column. */
  left: number;
  /** Width of one column. */
  pitch: number;
  /** Outer radius of a tube. */
  radius: number;
  /** Tube length, rim to the bottom of the bowl. */
  tubeHeight: number;
  /** Top of the rim: the room above is for the cork, and for it to drop from. */
  rimY: number;
  railTop: number;
  railDepth: number;
  railFront: number;
  /** Height of the drawing, including the shadow under the rail. */
  canvasHeight: number;
  labelY: number;
  labelHeight: number;
  rowHeight: number;
}

/**
 * A lone vial is the whole exhibit, so it is shown larger: as large as the
 * width allows and the height left between the header and the dock.
 */
function soloScale(width: number, height: number, pitch: number): number {
  const byWidth = (width - 40) / (2.1 * pitch);
  const byHeight = (height - 430) / (1.96 * pitch);
  return Math.max(1.42, Math.min(2.4, byWidth, byHeight));
}

/**
 * An iPad's rack: the largest vials that let every shelf be seen at once, or
 * failing that a full rack to scroll. What height is over goes between shelves.
 */
function wideMetrics(width: number, room: number, count: number, text: number): Metrics {
  const most = Math.floor((width - 56) / NARROWEST);
  const tried = [];
  for (let perShelf = 4; perShelf <= most; perShelf++) {
    const m = measured(width, width, perShelf, 28, 0, text);
    const shelves = Math.max(1, Math.ceil(count / perShelf));
    tried.push({ m, shelves, spare: room - shelves * m.rowHeight });
  }
  const whole = tried.find(({ m, spare }) => spare >= 0 && m.perShelf >= Math.min(count, 5));
  if (!whole) return tried[tried.length - 1 - (most > 6 ? 1 : 0)].m;
  return { ...whole.m, rowHeight: whole.m.rowHeight + Math.min(56, Math.floor(whole.spare / whole.shelves)) };
}

/**
 * `soloHeight` is the screen height when the rack holds a single vial, else 0.
 * `room` is the height the shelves have between heading and dock.
 * `text` is how much larger the names are than usual.
 */
export function metricsFor(width: number, soloHeight = 0, room = 0, count = 0, text = 1): Metrics {
  if (width >= REGULAR && !soloHeight) return wideMetrics(width, room, count, text);
  const rack = Math.min(width, MAX_RACK_WIDTH);
  return measured(width, rack, PER_SHELF, Math.round(rack * 0.036), soloHeight, text);
}

function measured(width: number, rack: number, perShelf: number, side: number, soloHeight = 0, text = 1): Metrics {
  const column = (rack - side * 2) / perShelf;
  const pitch = column * (soloHeight ? soloScale(width, soloHeight, column) : 1);
  const radius = pitch * 0.268;
  const tubeHeight = Math.round(radius * 5.3);
  const rimY = Math.round(radius * 1.34);
  const railDepth = Math.round(radius * 0.46);
  const railFront = Math.round(radius * 0.5);
  const railTop = rimY + tubeHeight - Math.round(railDepth * 0.62);
  const railBottom = railTop + railDepth + railFront;
  const labelY = railBottom + 7;
  // In larger letters a name may take a second line over its temperature.
  const labelHeight = Math.round(42 * text) + (text > 1 ? 14 : 0);
  return {
    perShelf,
    width,
    left: (width - rack) / 2 + side,
    pitch,
    radius,
    tubeHeight,
    rimY,
    railTop,
    railDepth,
    railFront,
    canvasHeight: railBottom + 16,
    labelY,
    labelHeight,
    rowHeight: labelY + labelHeight + 8,
  };
}

/** Left edge of the first column when a lone, short shelf is centred. */
export function shelfLeft(m: Metrics, count: number, alone: boolean): number {
  return alone && count < m.perShelf ? (m.width - count * m.pitch) / 2 : m.left;
}
