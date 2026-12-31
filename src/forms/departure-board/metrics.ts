import { PixelRatio } from 'react-native';

import type { BoardWords } from './wording';

/** Name flaps on a phone. A wider board has more, as many as fit. */
const MIN_NAME_CELLS = 12;
export const STATUS_CELLS = 9;

/** One strip of flaps: every cell the same size. */
export interface CellSize {
  /** Distance from the left of one cell to the left of the next. */
  pitch: number;
  width: number;
  height: number;
  font: number;
}

export interface BoardMetrics {
  width: number;
  height: number;
  pad: number;
  name: CellSize;
  nameCells: number;
  /** Flaps for the region, between the two. 0 on a phone, and where no row has one. */
  regionCells: number;
  regionX: number;
  status: CellSize;
  /** Left edge of the status strip, measured from the screen edge. */
  statusX: number;
  rowHeight: number;
  headerTop: number;
  headerHeight: number;
  listTop: number;
  /** Height of the window the rows scroll through, signs included. */
  listHeight: number;
  signHeight: number;
  signGap: number;
  /** Rows of Arrivals kept in view under the docked sign. */
  dockRows: number;
  dockHeight: number;
  readoutTop: number;
  controlsTop: number;
  controlsHeight: number;
  /** How much bigger than usual the words are: the signs, the readout and the desk are as much taller. The flaps are figures of one size. */
  grown: number;
}

/** What the rows and signs are drawn from: where everything is, and what it says. */
export interface Board extends BoardMetrics {
  words: BoardWords;
}

/** Advance width of Space Mono, in ems. */
export const ADVANCE = 0.612;

/** The split and the hinge pins; finer on small flaps, so 6 is never an 8. */
export const splitOf = (height: number) =>
  height < 32 ? { split: 0.7, pin: 3.5, alpha: 0.5 } : { split: 1, pin: 5, alpha: 1 };

export const HEADER_HEIGHT = 44;
export const READOUT_HEIGHT = 50;
export const CONTROLS_HEIGHT = 54;
/** What the line under the board needs over its usual height when its words are bigger. */
export const moreReadout = (grown: number) => Math.round((grown - 1) * 28);

const snap = (value: number) => PixelRatio.roundToNearestPixel(value);

function cell(pitch: number, gap: number, height: number, maxFont: number): CellSize {
  const width = snap(pitch - gap);
  return {
    pitch: snap(pitch),
    width,
    height,
    font: Math.min(maxFont, Math.floor(((width - 1.5) / ADVANCE) * 2) / 2),
  };
}

/** From this width it is an airport's own board: taller rows and a third column. */
export const REGULAR = 600;

function wideMetrics(
  width: number,
  height: number,
  insets: { top: number; bottom: number },
  regions: boolean,
  grown: number,
): BoardMetrics {
  const pad = width < 700 ? 16 : 20;
  const between = 12;
  const inner = width - pad * 2;
  const cellHeight = 41;
  const status = cell(width < 700 ? 16.5 : 18, 1.5, cellHeight - 9, 17);
  const regionCells = regions ? (width < 700 ? 9 : 10) : 0;
  const statusWidth = status.pitch * STATUS_CELLS;
  const regionWidth = regionCells ? status.pitch * regionCells + between : 0;
  const nameSpace = inner - statusWidth - regionWidth - between;
  const nameCells = Math.max(MIN_NAME_CELLS, Math.floor(nameSpace / 28));
  const namePitch = Math.floor((nameSpace / nameCells) * 4) / 4;

  const headerTop = insets.top + 4;
  const listTop = headerTop + HEADER_HEIGHT + 6;
  const controlsHeight = Math.round(CONTROLS_HEIGHT * grown);
  const controlsTop = height - Math.max(insets.bottom, 14) - controlsHeight - 4;
  const readoutTop = controlsTop - READOUT_HEIGHT - moreReadout(grown) - 10;
  const listHeight = readoutTop - 10 - listTop;
  const rowHeight = 48;
  const signHeight = Math.round(60 * grown);
  const signGap = 8;
  const dockRows = listHeight > 840 ? 5 : 3;
  const statusX = snap(width - pad - status.pitch * STATUS_CELLS + (status.pitch - status.width));
  return {
    width, height, pad, nameCells,
    name: cell(namePitch, 2, cellHeight, 28),
    status, statusX,
    regionCells,
    regionX: snap(statusX - between - status.pitch * regionCells),
    rowHeight, headerTop, headerHeight: HEADER_HEIGHT, listTop, listHeight, signHeight, signGap, dockRows,
    dockHeight: signHeight + signGap + dockRows * rowHeight,
    readoutTop, controlsTop, controlsHeight, grown,
  };
}

/** Everything is fixed arithmetic, so the flap overlay knows where rows are. */
export function boardMetrics(
  width: number,
  height: number,
  insets: { top: number; bottom: number },
  /** Whether the rows have regions to show, given the width for them. */
  regions = false,
  /** How much bigger than usual the words are. */
  grown = 1,
): BoardMetrics {
  if (width >= REGULAR) return wideMetrics(width, height, insets, regions, grown);
  const roomy = height >= 700;
  const pad = width < 360 ? 10 : 14;
  const space = Math.min(width, 520) - pad * 2;
  const between = width < 360 ? 6 : 8;

  // The status strip takes about 30% of the row; the name gets the rest.
  const statusPitch = Math.floor(((space * (width < 360 ? 0.345 : 0.32)) / STATUS_CELLS) * 2) / 2;
  const nameSpace = width - pad * 2 - between - statusPitch * STATUS_CELLS;
  const nameCells = Math.max(
    MIN_NAME_CELLS,
    Math.floor(nameSpace / ((space - between - statusPitch * STATUS_CELLS) / MIN_NAME_CELLS)),
  );
  const namePitch = Math.floor((nameSpace / nameCells) * 4) / 4;
  const cellHeight = width < 360 ? 34 : 37;

  const headerTop = insets.top + 2;
  const listTop = headerTop + HEADER_HEIGHT + 4;
  const controlsHeight = Math.round(CONTROLS_HEIGHT * grown);
  const controlsTop = height - Math.max(insets.bottom, 12) - controlsHeight - 4;
  const readoutTop = controlsTop - READOUT_HEIGHT - moreReadout(grown) - 8;
  const listHeight = readoutTop - 8 - listTop;

  const rowHeight = 44;
  const signHeight = Math.round((roomy ? 54 : 48) * grown);
  const signGap = 6;
  const dockRows = listHeight >= 540 ? 2 : 1;

  const status = cell(statusPitch, 1.5, cellHeight - 8, 15);
  return {
    width,
    height,
    pad,
    nameCells,
    regionCells: 0,
    regionX: 0,
    name: cell(namePitch, 2, cellHeight, 26),
    status,
    statusX: snap(width - pad - status.pitch * STATUS_CELLS + (status.pitch - status.width)),
    rowHeight,
    headerTop,
    headerHeight: HEADER_HEIGHT,
    listTop,
    listHeight,
    signHeight,
    signGap,
    dockRows,
    dockHeight: signHeight + signGap + dockRows * rowHeight,
    readoutTop,
    controlsTop,
    controlsHeight,
    grown,
  };
}
