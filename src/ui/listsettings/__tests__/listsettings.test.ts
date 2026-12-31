import {
  createTracker,
  DEFAULT_REMINDER_SETTINGS,
  paceFor,
  tick,
  toViews,
  type Collection,
} from '@/core';

import { toChecklist, toExport } from '../exportList';
import { paceSentence, reminderSentence, sharingProblem } from '../words';

const list: Collection = {
  id: 'l',
  title: 'Pubs',
  kind: 'set',
  formId: 'beer-mats',
  ranked: true,
  wording: { done: 'visited', todo: 'to visit', noun: 'pub' },
  items: Array.from({ length: 12 }, (_, index) => ({ id: `p${index}`, title: `Pub ${index}` })),
};
const now = new Date(2026, 0, 1, 12);
const paceTo = (finishBy: string, tracker = createTracker(list)) =>
  paceFor(tracker, { finishBy, setOn: '2026-01-01' }, now);

describe('paceSentence', () => {
  test('says how many, of what, how often', () => {
    expect(paceSentence(paceTo('2026-12-31'), list.wording)).toBe('One pub a month gets you there.');
    expect(paceSentence(paceTo('2028-12-31'), list.wording)).toBe('One pub every 3 months gets you there.');
  });

  test('the last week, the day gone, and finished', () => {
    expect(paceSentence(paceTo('2026-01-05'), list.wording)).toBe('12 pubs to go in the 5 days left.');
    expect(paceSentence(paceTo('2025-12-30'), list.wording)).toBe(
      'The day has gone, with 12 pubs left. Give it a new one?',
    );
    const all = list.items.reduce((tracker, item) => tick(tracker, item.id, now), createTracker(list));
    expect(paceSentence(paceTo('2026-12-31', all), list.wording)).toBe(
      'Nothing left: every pub on it is visited.',
    );
  });
});

describe('reminderSentence', () => {
  const on = { ...DEFAULT_REMINDER_SETTINGS, enabled: true };
  test('the app-wide switch comes first, then this list’s own', () => {
    expect(reminderSentence(DEFAULT_REMINDER_SETTINGS, true)).toMatch(/whole app/);
    expect(reminderSentence(on, true)).toMatch(/keeps quiet/);
  });
  test('only promises what is switched on', () => {
    expect(reminderSentence({ ...on, overdue: false, paceCheckIns: false }, false)).toBe(
      'When something is due: the evening before and on the morning.',
    );
    expect(
      reminderSentence(
        { ...on, eveningBefore: false, morningOf: false, overdue: false, paceCheckIns: false },
        false,
      ),
    ).toMatch(/switched off/);
  });
});

test('every sharing problem has a sentence', () => {
  expect(sharingProblem({ kind: 'not-signed-in' })).toMatch(/account/);
  expect(sharingProblem({ kind: 'failed' })).toMatch(/nothing was changed/);
  expect(sharingProblem({ kind: 'not-allowed', reason: 'too-many-lists' })).toMatch(/as many lists into groups as one person can/);
  expect(sharingProblem({ kind: 'invalid', fields: { items: 'too-long' } })).toMatch(/2,000 things is the most/);
  expect(sharingProblem({ kind: 'invalid', fields: { items: 'too-many-links' } })).toMatch(/^Something on it has a web address/);
  expect(sharingProblem({ kind: 'invalid', fields: { title: 'bad-characters' } })).toMatch(/^Its name has hidden characters/);
});

describe('export', () => {
  const collection: Collection = {
    ...list,
    items: [
      { id: 'a', title: 'The Mayflower', subtitle: 'Rotherhithe', group: 'South' },
      { id: 'b', title: 'The Flask', group: 'North' },
    ],
  };
  const tracker = tick(createTracker(collection), 'a', now);
  tracker.entries.a = { ...tracker.entries.a, note: 'Private thought' };
  const items = toViews(collection, tracker);

  test('the checklist is plain text by section, without notes', () => {
    const text = toChecklist(collection, items);
    expect(text).toBe('Pubs\n1 of 2 visited\n\nNorth\n[ ] The Flask\n\nSouth\n[x] The Mayflower, Rotherhithe');
  });

  test('the data copy has everything, notes included', () => {
    const data = JSON.parse(JSON.stringify(toExport(collection, items, now)));
    expect(data).toMatchObject({ title: 'Pubs', version: 1, style: 'beer-mats' });
    expect(data.items).toHaveLength(2);
    expect(data.items[1]).toMatchObject({ title: 'The Mayflower', done: true, note: 'Private thought' });
    expect(data.items[0]).toEqual({ title: 'The Flask', section: 'North', done: false });
  });
});
