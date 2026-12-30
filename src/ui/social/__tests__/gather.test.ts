import type { Activity } from '@/services/backend/types';

import { gather } from '../gather';

const now = new Date('2026-12-29T12:00:00');
const person = (id: string) => ({ id, username: id, displayName: id, avatarId: null, titleId: null });
const tick = (id: string, who: string, list: string, at: string): Activity => ({
  id, at, kind: 'ticked', person: person(who),
  list: { id: list, title: list, wording: { noun: 'thing', done: 'got', todo: 'to get' } },
  item: { id, title: id },
});
const shape = (feed: Activity[]) =>
  gather(feed, now).map((row) => ('heading' in row ? '#' : `${row.id}+${row.more.length}`));

test('a run by one person on one list becomes one entry', () => {
  const at = '2026-12-28T10:00:00';
  expect(shape([tick('a', 'r', 'shop', at), tick('b', 'r', 'shop', at), tick('c', 'r', 'shop', at), tick('d', 't', 'shop', at)]))
    .toEqual(['#', 'a+2', 'd+0']);
});

test('two in a row stay two, and another list or day ends the run', () => {
  const at = '2026-12-28T10:00:00';
  expect(shape([tick('a', 'r', 'shop', at), tick('b', 'r', 'shop', at), tick('c', 'r', 'films', at)])).toEqual(['#', 'a+0', 'b+0', 'c+0']);
  expect(shape([tick('a', 'r', 'shop', '2026-12-29T09:00:00'), tick('b', 'r', 'shop', at), tick('c', 'r', 'shop', at)]))
    .toEqual(['#', 'a+0', '#', 'b+0', 'c+0']);
});

test('nothing in, nothing out', () => expect(gather([], now)).toEqual([]));
