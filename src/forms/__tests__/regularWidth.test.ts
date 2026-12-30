import { placeOnStage } from '@/ui/shell/stage';

import { catalogue } from '../catalogue';
import { layoutPad } from '../fridge-pad/layout';
import { measure as measureJobs } from '../shadow-board/metrics';
import { measure as measureAlbum, slotRect } from '../sticker-album/metrics';
import { slipMetrics } from '../date-due-slip/metrics';
import { metricsFor } from '../water-vials/layout';

/** The room each iPad gives a form, upright and lying down, and a phone's. */
const FLAT = [760, 820] as const;
const UPRIGHT = [620, 1180] as const;
const PHONE = [393, 852] as const;
const none = { top: 0, bottom: 0 };

test('every dressed form says how wide it stands, and there is always room for the tabs', () => {
  for (const { id, stage } of Object.values(catalogue)) if (id !== 'plain') expect(stage?.regular).toBeGreaterThanOrEqual(600);
  expect(placeOnStage(912, 760)).toMatchObject({ left: 20, width: 760, tabs: 132 });
  expect(placeOnStage(696, 760)).toMatchObject({ left: 0, width: 620, tabs: 76 });
  expect(placeOnStage(1400, 760)).toMatchObject({ left: 320, tabs: 320, beside: 320 });
});

test('the shadow board hangs more tools across', () => {
  const across = ([w, h]: readonly [number, number]) => measureJobs(w, h, none, { total: 22, dated: true }).columns;
  expect([across(PHONE), across(UPRIGHT), across(FLAT)]).toEqual([3, 5, 6]);
});

test('the shadow board can slide clear of the box and the tool standing in it', () => {
  const m = measureJobs(...PHONE, none, { total: 22 });
  expect(m.covered).toBeGreaterThan(m.bench.h + 60);
});

test('the slip and the pad stay the size of paper, inside the room they have', () => {
  for (const [w, h] of [FLAT, UPRIGHT]) {
    const slip = slipMetrics(w, h, none, 1);
    expect(slip.slip.width).toBeLessThan(450);
    expect(slip.returned!.left).toBeGreaterThan(slip.slip.left + slip.slip.width);
    expect(slip.returned!.left + slip.returned!.width).toBeLessThanOrEqual(w);
    const { pad, door } = layoutPad(w, h, none, 1);
    expect(pad.w).toBeLessThan(450);
    expect(door!.x).toBeGreaterThan(pad.x + pad.w);
    expect(door!.x + door!.w).toBeLessThanOrEqual(w);
  }
  expect(slipMetrics(...PHONE, none, 1).returned).toBeNull();
  expect(layoutPad(...PHONE, none, 1).door).toBeNull();
});

test('an album page of 20 has no empty places at its end', () => {
  const m = measureAlbum(...FLAT, none, [20, 24, 24, 24]);
  const last = slotRect(m, 19, 20);
  const right = m.packet.x + m.packet.w;
  expect(Math.abs(last.x + last.w - right)).toBeLessThan(2);
});

test('a wide rack holds more to a shelf', () => {
  expect(metricsFor(FLAT[0], 0, 640, 15).perShelf).toBeGreaterThan(metricsFor(PHONE[0], 0, 640, 15).perShelf);
});
