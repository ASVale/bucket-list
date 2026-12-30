/* eslint-disable @typescript-eslint/no-require-imports -- a mock is loaded where it is made */
import type { ItemView } from '@/core';
import ready from '@/data/community/uk-national-parks.json';

import { ring, strand } from '../decode';
import { closeTo, layoutSheet } from '../layout';
import { tint } from '../palette';
import { LORE, parkOf, sitesOf } from '../parks';
import { onSheet, spotOf } from '../place';
import { sheet } from '../sheet';

jest.mock('@shopify/react-native-skia', () => require('../../testing').drawsNothing());

const item = (id: string, more: Partial<ItemView> = {}): ItemView => ({ id, title: id, status: 'todo', ...more });
const inset = { top: 47, bottom: 34 };

describe('the survey sheet', () => {
  it('has hills for each of the fifteen, near where their highest ground is', () => {
    expect(Object.keys(LORE)).toHaveLength(15);
    for (const [id, { at }] of Object.entries(LORE)) {
      const { c, size, rings } = sheet.nests[id];
      const top = spotOf(at[0], at[1]);
      expect(Math.abs(top.x - c[0])).toBeLessThan(size[0] * 1.25);
      expect(Math.abs(top.y - c[1])).toBeLessThan(size[1] * 1.25);
      expect(rings.length).toBeGreaterThan(0);
    }
  });

  it('knows all fifteen by the ids of the ready-made list as well', () => {
    expect(ready.items.map(({ id }) => parkOf(id)).sort()).toEqual(Object.keys(LORE).sort());
  });

  it('draws the higher rings after the lower, so that paint goes on in order', () => {
    for (const { rings } of [...Object.values(sheet.nests), ...sheet.hills]) {
      const levels = rings.map(([level]) => level);
      expect(levels).toEqual([...levels].sort((a, b) => a - b));
    }
  });

  it('closes a ring and leaves a river open', () => {
    const line = sheet.nests.dartmoor.edge[0];
    expect(ring(line).endsWith('Z')).toBe(true);
    expect(strand(line).endsWith('Z')).toBe(false);
  });

  it('gives places in the same spot room, and leaves out what is not in Britain', () => {
    const sites = sitesOf([
      item('a', { lat: 53, lng: -2 }), item('b', { lat: 53, lng: -2 }), item('c', { lat: 53, lng: -2 }),
      item('far', { lat: 40.7, lng: -74 }), item('nowhere'), item('eryri', { title: 'Eryri (Snowdonia)', lat: 53, lng: -4 }),
    ], onSheet);
    expect(sites.map((site) => site.item.id)).toEqual(['a', 'b', 'c', 'eryri']);
    expect(new Set(sites.map(({ spot }) => `${spot.x},${spot.y}`)).size).toBe(4);
    expect(sites[3]).toMatchObject({ plain: false, name: 'Eryri' });
  });

  it.each([[393, 852], [320, 568], [820, 1180], [1180, 820], [1366, 1024], [430, 932]])('fits a room of %d by %d', (width, height) => {
    const layout = layoutSheet(width, height, inset);
    const { frame, map, drawer, compass, cartouche, origin, s } = layout;
    expect(frame.x1).toBeLessThanOrEqual(map.w);
    expect(frame.y1).toBeLessThanOrEqual(map.h);
    expect(compass.x + compass.size).toBeLessThanOrEqual(frame.x1);
    expect(cartouche.y + cartouche.h).toBeLessThan(compass.y);
    expect(drawer.x + drawer.w).toBe(width);
    expect(drawer.y + drawer.h).toBe(height);
    // Every park is on the paper.
    for (const { c, size } of Object.values(sheet.nests)) {
      expect(origin.x + (c[0] - size[0]) * s).toBeGreaterThan(frame.x0);
      expect(origin.x + (c[0] + size[0]) * s).toBeLessThan(frame.x1);
      expect(origin.y + (c[1] - size[1]) * s).toBeGreaterThan(frame.y0);
      expect(origin.y + (c[1] + size[1]) * s).toBeLessThan(frame.y1);
    }
  });

  it('comes close enough to a park to fill the room, and no closer', () => {
    const layout = layoutSheet(393, 852, inset);
    const { c, size } = sheet.nests.dartmoor;
    const view = closeTo(layout, { x: c[0], y: c[1] }, size);
    expect(view.k).toBeGreaterThan(3);
    expect(size[0] * 2 * layout.s * view.k).toBeLessThanOrEqual(layout.map.w);
  });

  it('tints by height: green low down, brown high up', () => {
    const [low, high] = [tint(0), tint(800)];
    expect(low[1]).toBeGreaterThan(low[0]);
    expect(high[0]).toBeGreaterThan(high[1]);
    expect(tint(5000)).toEqual(tint(1250));
  });
});
