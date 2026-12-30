import type { ItemView } from '@/core';

import type { Row } from '../engines/rows';
import { stamp } from '../shared/dates';
import type { StripRun } from './flaps/FlapOverlay';
import { ripple, scramble } from './flaps/sequence';
import { STATUS_CELLS, type Board, type BoardMetrics } from './metrics';
import type { Tone } from './palette';
import { boardName, centre, fit, padRight, regionName, toFlaps } from './text';

/** What one row of the board spells. */
export interface RowText {
  name: string;
  /** The part of the world it is in, where the board has a column for it. */
  region: string;
  status: string;
  tone: Tone;
  /** The plain title, for names the flaps cannot spell at all. */
  raw?: string;
}

export type Landing = { id: string; phase: 'landed' | 'dated'; date: string };

/** One line of the scrolling board. Heights and tops are exact points. */
export type Entry =
  | { kind: 'space' | 'sign'; key: string; top: number; height: number }
  | { kind: 'row'; key: string; top: number; height: number; text: RowText; row: Row }
  | { kind: 'note' | 'blank'; key: string; top: number; height: number; text: RowText };

export interface ListScene {
  kind: 'list';
  entries: Entry[];
  /** Top of the Arrivals sign in the content; Infinity when there is none. */
  arrivalsTop: number;
  /** The landing this scene is showing a stage of, if any. */
  landing: Landing | null;
}

/** The randomiser has the board: a fixed page of rows, no scrolling. */
export interface PickScene {
  kind: 'pick';
  rows: RowText[];
  /** Changes with every roll; a new number means the flaps scramble. */
  roll: number;
}

export type Scene = ListScene | PickScene;

export const rowText = (
  { nameCells, regionCells }: BoardMetrics,
  name: string,
  status = '',
  tone: Tone = 'white',
  region = '',
): RowText => ({
  name: padRight(fit(name, nameCells), nameCells),
  region: padRight(regionCells ? regionName(region, regionCells) : '', regionCells),
  status: centre(status, STATUS_CELLS),
  tone,
});

export const blankRow = (metrics: BoardMetrics) => rowText(metrics, '');

export function itemText(row: Row, landing: Landing | null, board: Board): RowText {
  const { item, status } = row;
  const name = boardName(item, board.nameCells);
  const { flaps } = board.words;
  const spell = (text: string, tone: Tone) => rowText(board, name, text, tone, item.group);
  const spelled =
    status === 'done'
      ? spell(stamp(item.doneAt) || flaps.landed, 'landed')
      : landing?.id === item.id
        ? spell(landing.phase === 'landed' ? flaps.landed : landing.date, 'landed')
        : status === 'next'
          ? spell('NEXT UP', 'next')
          : spell(flaps.someday, 'someday');
  return name ? spelled : { ...spelled, raw: item.title };
}

/** The whole tall board: departures, the Arrivals sign, arrivals. */
export function listScene(
  todo: Row[],
  done: Row[],
  landing: Landing | null,
  board: Board,
): ListScene {
  const { signHeight, signGap, rowHeight, listHeight, words: { flaps } } = board;
  const entries: Entry[] = [];
  let top = 0;
  const add = (kind: 'space' | 'sign', key: string, height: number) => {
    entries.push({ kind, key, top, height });
    top += height;
  };
  const line = (kind: 'note' | 'blank', key: string, text: RowText) => {
    entries.push({ kind, key, top, height: rowHeight, text });
    top += rowHeight;
  };
  // Keyed by slot, not by item: like the real thing, rows stay put and their
  // flaps change, so nothing is unmounted when a row leaves.
  const section = (prefix: string, rows: Row[]) =>
    rows.forEach((row, index) => {
      entries.push({
        kind: 'row',
        key: `${prefix}${index}`,
        top,
        height: rowHeight,
        text: itemText(row, landing, board),
        row,
      });
      top += rowHeight;
    });

  // Room for the Departures sign, which floats above the list.
  add('space', 'top', signHeight + signGap);
  let arrivalsTop = Infinity;

  if (todo.length + done.length === 0) {
    line('note', 'n0', rowText(board, 'TURN ME OVER', 'ADD SOME', 'someday'));
  } else {
    if (todo.length > 0) section('d', todo);
    else {
      line('note', 'n0', rowText(board, flaps.noMore[0]));
      line('note', 'n1', rowText(board, flaps.noMore[1], 'COMPLETE', 'landed'));
    }
    add('space', 'gap', signGap);
    arrivalsTop = top;
    add('sign', 'arrivals', signHeight + signGap);
    if (done.length > 0) section('a', done);
    else line('note', 'n2', rowText(board, ...flaps.none, 'someday'));
  }
  // A short list still hangs on a full-size board.
  for (let index = 0; top < listHeight; index++) line('blank', `b${index}`, blankRow(board));
  return { kind: 'list', entries, arrivalsTop, landing };
}

export function pickScene(
  item: ItemView,
  revealed: boolean,
  roll: number,
  board: Board,
): PickScene {
  const { listHeight, signHeight, signGap, rowHeight, nameCells: cells, words: { flaps } } = board;
  const count = Math.ceil((listHeight - signHeight - signGap) / rowHeight);
  const rows = Array.from({ length: count }, () => blankRow(board));
  const name = boardName(item, cells);
  const been = item.status === 'done';
  rows[0] = {
    ...rowText(board, name, been ? flaps.again : flaps.boarding, been ? 'landed' : 'next', item.group),
    ...(name ? {} : { raw: item.title }),
  };
  if (revealed) {
    // The small print turns up after the destination has landed. Real facts only.
    const extra: RowText[] = [];
    if (been) {
      const date = stamp(item.doneAt);
      extra.push(
        date ? rowText(board, flaps.been, date, 'landed') : rowText(board, flaps.been),
        rowText(board, flaps.askAgain),
      );
    } else {
      const code = toFlaps(String(item.facts?.iso2 ?? ''));
      if (item.group) {
        extra.push(
          rowText(board, regionName(item.group, cells), code ? `GATE ${code}` : '', 'white'),
        );
      }
      if (item.rank) extra.push(rowText(board, 'IN THE QUEUE', `NO ${item.rank}`, 'someday'));
    }
    extra.slice(0, count - 1).forEach((text, index) => (rows[index + 1] = text));
  }
  return { kind: 'pick', rows, roll };
}

interface Slot {
  /** From the top of the list window. */
  y: number;
  text: RowText;
}

function slotsOf(scene: Scene, scrollY: number, metrics: BoardMetrics): Slot[] {
  const { signHeight, signGap, rowHeight, listHeight } = metrics;
  if (scene.kind === 'pick') {
    return scene.rows.map((text, index) => ({ y: signHeight + signGap + index * rowHeight, text }));
  }
  const slots: Slot[] = [];
  for (const entry of scene.entries) {
    const y = entry.top - scrollY;
    if (y > listHeight) break;
    if ('text' in entry && y > signHeight - rowHeight) slots.push({ y, text: entry.text });
  }
  return slots;
}

export type Style = 'ripple' | 'arrive' | 'spin';

/** How long the last, deciding row takes to stop in a spin. */
export const SPIN_MS = 1000;

/**
 * The flaps that must turn to get from one scene to another, for the rows on
 * screen. A slot keeps its place and changes what it says, so a row that
 * leaves is closed up by the rows below spelling out the next one along.
 */
export function stripsBetween(
  from: Scene,
  to: Scene,
  scroll: { from: number; to: number },
  style: Style,
  metrics: BoardMetrics,
): StripRun[] {
  const { pad, statusX, regionX, regionCells, name, status, rowHeight } = metrics;
  const before = slotsOf(from, scroll.from, metrics);
  const after = slotsOf(to, scroll.to, metrics);
  const nameInset = (rowHeight - name.height) / 2;
  const statusInset = (rowHeight - status.height) / 2;
  const space = to.kind === 'list' ? ('content' as const) : ('window' as const);
  const offset = to.kind === 'list' ? scroll.to : 0;

  let turning = 0;
  return after.flatMap(({ y, text }, index) => {
    const was =
      before.find((slot) => Math.abs(slot.y - y) < rowHeight / 2)?.text ??
      blankRow(metrics);
    const oldName = { text: was.name, tone: 'white' as const };
    const newName = { text: text.name, tone: 'white' as const };
    const oldStatus = { text: was.status, tone: was.tone };
    const newStatus = { text: text.status, tone: text.tone };

    const oldRegion = { text: was.region, tone: 'white' as const };
    const newRegion = { text: text.region, tone: 'white' as const };
    let nameCells;
    let statusCells;
    let region;
    if (style === 'spin') {
      // Lower rows give up first; the top row is the last thing moving.
      const top = index === 0;
      const last = after.length - 1;
      const duration = top ? SPIN_MS : 520 + (1 - index / Math.max(1, last)) * 360;
      nameCells = scramble(oldName, newName, {
        delay: index * 18,
        duration,
        stagger: top ? 24 : 12,
        pitch: name.pitch,
      });
      region = ripple(oldRegion, newRegion, { delay: top ? SPIN_MS - 160 : 40 + index * 18, pitch: status.pitch });
      statusCells = ripple(oldStatus, newStatus, {
        delay: top ? SPIN_MS - 80 : 60 + index * 18,
        pitch: status.pitch,
      });
    } else {
      const changes =
        was.name !== text.name || was.status !== text.status || was.tone !== text.tone;
      const delay = (style === 'arrive' ? 46 : 26) * turning;
      if (changes) turning++;
      nameCells = ripple(oldName, newName, { delay, pitch: name.pitch });
      region = ripple(oldRegion, newRegion, { delay: delay + 20, pitch: status.pitch });
      statusCells = ripple(oldStatus, newStatus, { delay: delay + 40, pitch: status.pitch });
    }
    return [
      { x: pad, y: y + offset + nameInset, space, size: 'big' as const, cells: nameCells },
      ...(regionCells
        ? [{ x: regionX, y: y + offset + statusInset, space, size: 'small' as const, cells: region }]
        : []),
      {
        x: statusX,
        y: y + offset + statusInset,
        space,
        size: 'small' as const,
        cells: statusCells,
      },
    ];
  });
}
