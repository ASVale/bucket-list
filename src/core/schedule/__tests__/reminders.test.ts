import { createTracker, tick } from '../../tracker';
import type { Collection, Tracker } from '../../types';
import { addDays, dateIn, timeIn, weekdayOf } from '../calendar';
import { setDue, setTarget } from '../due';
import {
  DEFAULT_REMINDER_SETTINGS,
  HIDDEN_DUE,
  HIDDEN_NOTE,
  MAX_PLANNED,
  planReminders,
  type PlannedReminder,
  type ReminderSettings,
} from '../reminders';
import { countOf, pluralOf, shorten, spokenTime } from '../words';

/** Due dates are off in the app. What is here is what they do when they are on. */
jest.mock('@/config/flags', () => ({ flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true } }));

const LONDON = 'Europe/London';
/** Monday lunchtime. */
const now = new Date('2026-12-28T12:00:00Z');

const make = (id: string, titles: string[], over: Partial<Collection> = {}): Collection => ({
  id,
  title: id,
  kind: 'queue',
  formId: 'plain',
  ranked: true,
  wording: { done: 'watched', todo: 'to watch', noun: 'film' },
  items: titles.map((title, i) => ({ id: `${id}${i}`, title })),
  ...over,
});
const diy = make('DIY', ['Paint the spare room', 'Fix the gate', 'Bleed the radiators'], {
  wording: { done: 'done', todo: 'to do', noun: 'job' },
});
const films = make('Films', Array.from({ length: 10 }, (_, i) => `Film ${i}`));

const only = (...kinds: (keyof ReminderSettings)[]): Partial<ReminderSettings> => ({
  eveningBefore: false,
  morningOf: false,
  overdue: false,
  paceCheckIns: false,
  ...Object.fromEntries(kinds.map((kind) => [kind, true])),
});
function plan(
  lists: [Collection, Tracker][],
  settings: Partial<ReminderSettings> = {},
  at = now,
  tz = LONDON,
): PlannedReminder[] {
  return planReminders({
    collections: lists.map(([collection]) => collection),
    trackers: Object.fromEntries(lists.map(([collection, tracker]) => [collection.id, tracker])),
    settings: { ...DEFAULT_REMINDER_SETTINGS, enabled: true, ...settings },
    now: at,
    tz,
  });
}
const lines = (reminders: PlannedReminder[]) =>
  reminders.map(({ fireAt, body }) => `${dateIn(fireAt, LONDON)} ${timeIn(fireAt, LONDON)} ${body}`);
const fresh = createTracker(diy);

describe('items due', () => {
  it('reminds the evening before, the morning of, and once the morning after', () => {
    const reminders = plan([[diy, setDue(fresh, 'DIY0', '2027-01-01')]]);
    expect(lines(reminders)).toEqual([
      '2026-12-31 18:30 Paint the spare room is due tomorrow',
      '2027-01-01 09:00 Paint the spare room is due today',
      "2027-01-02 09:00 Paint the spare room is still to do whenever you're ready",
    ]);
    expect(reminders[0]).toMatchObject({
      id: 'due-eve:DIY:2027-01-01',
      title: 'DIY',
      data: { collectionId: 'DIY', itemId: 'DIY0' },
    });
  });

  it('is off until switched on, and each kind has its own switch', () => {
    const list: [Collection, Tracker] = [diy, setDue(fresh, 'DIY0', '2027-01-01')];
    expect(plan([list], { enabled: false })).toEqual([]);
    expect(plan([list], only('morningOf')).map((r) => r.id)).toEqual(['due-day:DIY:2027-01-01']);
    expect(plan([list], { muted: ['DIY'] })).toEqual([]);
  });

  it('never plans anything in the past', () => {
    const t = setDue(setDue(fresh, 'DIY0', '2026-12-28'), 'DIY1', '2026-12-01');
    expect(lines(plan([[diy, t]]))).toEqual([
      "2026-12-29 09:00 Paint the spare room is still to do whenever you're ready",
    ]);
  });

  it('forgets items once they are done', () => {
    expect(plan([[diy, tick(setDue(fresh, 'DIY0', '2027-01-01'), 'DIY0', now)]])).toEqual([]);
  });

  it('puts items due together on one list into one reminder', () => {
    const t = setDue(setDue(fresh, 'DIY1', '2027-01-01'), 'DIY2', '2027-01-01');
    const [first] = plan([[diy, t]]);
    expect(first.body).toBe('Two jobs are due tomorrow, starting with Fix the gate');
    expect(first.data).toEqual({ collectionId: 'DIY' });
  });

  it('says the time, and warns an hour ahead when it is early', () => {
    const afternoon = setDue(fresh, 'DIY0', { on: '2027-01-01', at: '14:30' });
    expect(lines(plan([[diy, afternoon]], only('eveningBefore', 'morningOf')))).toEqual([
      '2026-12-31 18:30 Paint the spare room is due tomorrow at 2.30 pm',
      '2027-01-01 09:00 Paint the spare room is due today at 2.30 pm',
    ]);
    const early = setDue(fresh, 'DIY0', { on: '2027-01-01', at: '09:00' });
    expect(lines(plan([[diy, early]], only('morningOf')))).toEqual([
      '2027-01-01 08:00 Paint the spare room is due today at 9 am',
    ]);
    // Quiet hours last until it is due: the evening before has to do.
    const dawn = setDue(fresh, 'DIY0', { on: '2027-01-01', at: '07:00' });
    expect(plan([[diy, dawn]], only('morningOf'))).toEqual([]);
  });

  it('avoids quiet hours: evenings come earlier, mornings later', () => {
    const list: [Collection, Tracker] = [diy, setDue(fresh, 'DIY0', '2027-01-01')];
    const quietHours = { on: true, from: '18:00', to: '10:30' };
    const times = (settings: Partial<ReminderSettings>) =>
      plan([list], settings).map(({ fireAt }) => timeIn(fireAt, LONDON));
    expect(times({ quietHours })).toEqual(['17:59', '10:30', '10:30']);
    expect(times({ quietHours: { ...quietHours, on: false } })).toEqual(['18:30', '09:00', '09:00']);
    expect(times({ quietHours: { on: true, from: '08:00', to: '12:00' } })).toEqual(['18:30', '12:00', '12:00']);
    expect(times({ quietHours: { on: true, from: '00:00', to: '23:59' } })).toEqual(['23:59', '23:59']);
  });

  it('fires at the same wall-clock time either side of a clock change', () => {
    const t = setDue(fresh, 'DIY0', '2027-03-28');
    const [eve, day] = plan([[diy, t]]);
    expect([eve.fireAt.toISOString(), day.fireAt.toISOString()]).toEqual([
      '2027-03-27T18:30:00.000Z',
      '2027-03-28T08:00:00.000Z',
    ]);
  });

  it('plans the soonest fifty and picks up the rest when planned again', () => {
    const many = make('Many', Array.from({ length: 80 }, (_, i) => `Thing ${i}`));
    const t = many.items.reduce(
      (all, item, i) => setDue(all, item.id, addDays('2027-01-01', i)),
      createTracker(many),
    );
    const first = plan([[many, t]], only('morningOf'));
    expect(first).toHaveLength(MAX_PLANNED);
    expect(first.every((r, i) => i === 0 || first[i - 1].fireAt <= r.fireAt)).toBe(true);
    const later = plan([[many, t]], only('morningOf'), new Date('2027-02-15T12:00:00Z'));
    expect(later).toHaveLength(80 - 46);
    expect(new Set([...first, ...later].map((r) => r.id)).size).toBe(80);
  });
});

describe('pace check-ins', () => {
  const pace = only('paceCheckIns');
  // Ten films in ten weeks from today.
  const aiming = setTarget(createTracker(films), '2027-03-07', now, LONDON);

  it('speaks up on the first Saturday the list is behind, once', () => {
    const reminders = plan([[films, aiming]], pace);
    expect(reminders).toHaveLength(1);
    expect(weekdayOf(dateIn(reminders[0].fireAt, LONDON))).toBe(6);
    expect(lines(reminders)).toEqual(['2027-01-09 10:00 One film to go to stay on track for March']);
    expect(reminders[0].data).toEqual({ collectionId: 'Films' });
  });

  it('counts what is needed by then and names a close deadline by its day', () => {
    const at = new Date('2027-02-15T12:00:00Z');
    expect(lines(plan([[films, aiming]], pace, at))).toEqual([
      '2027-02-20 10:00 Seven films to go to stay on track for 7 March',
    ]);
  });

  it('is quiet for a list that will not be behind', () => {
    const done = films.items.slice(0, 9).reduce((t, item) => tick(t, item.id, now), aiming);
    expect(plan([[films, done]], pace)).toEqual([]);
  });

  it('has at most one check-in a week however many lists have targets', () => {
    const other = make('Other', Array.from({ length: 10 }, (_, i) => `O${i}`));
    const t = setTarget(createTracker(other), '2027-03-06', now, LONDON);
    const reminders = plan([[films, aiming], [other, t]], pace);
    expect(reminders.map((r) => r.id)).toEqual(['pace:Other:2027-01-09', 'pace:Films:2027-01-16']);
  });

  it('names the year when the deadline is a long way off', () => {
    const far = setTarget(createTracker(films), '2028-06-30', now, LONDON);
    expect(plan([[films, far]], pace)[0].body).toMatch(/ for June 2028$/);
  });
});

describe('Wrapped is ready', () => {
  const year = (years: number[], at = now, settings: Partial<ReminderSettings> = {}) =>
    planReminders({
      collections: [films], trackers: { Films: createTracker(films) }, yearsWithTicks: years,
      settings: { ...DEFAULT_REMINDER_SETTINGS, enabled: true, ...settings }, now: at, tz: LONDON,
    });
  const spring = new Date('2027-04-02T12:00:00Z');

  it('is said once, on the morning it opens, and leads to it', () => {
    const [reminder, ...others] = year([2026, 2027], spring);
    expect(others).toEqual([]);
    expect(lines([reminder])).toEqual(['2027-12-01 10:00 Everything you got up to in 2027, told a card at a time']);
    expect(reminder).toMatchObject({ id: 'wrapped:2027', title: 'Your Wrapped is ready', data: { to: 'wrapped' } });
  });

  it('is not said of a year with nothing in it, once it has opened, or with notifications off', () => {
    expect(year([2026], spring)).toEqual([]);
    expect(year([2027], new Date('2027-12-01T10:00:00Z'))).toEqual([]);
    expect(year([2027], spring, { enabled: false })).toEqual([]);
  });

  it('waits for quiet hours to end', () => {
    const quietHours = { on: true, from: '22:00', to: '11:30' };
    expect(lines(year([2027], spring, { quietHours }))[0]).toMatch(/^2027-12-01 11:30 /);
  });
});

it('writes every line without emoji, exclamation or blame', () => {
  const full = setTarget(setDue(createTracker(films), 'Films0', '2027-01-01'), '2027-03-07', now, LONDON);
  const reminders = plan([[films, full]]);
  expect(reminders).toHaveLength(4);
  for (const { title, body } of reminders) {
    expect(`${title} ${body}`).not.toMatch(/[!\u{1F300}-\u{1FAFF}]|overdue|missed|failed|late\b/u);
    expect(body.length).toBeLessThan(110);
  }
});

it('names nothing when details are hidden, and is the same plan otherwise', () => {
  const full = setTarget(setDue(createTracker(films), 'Films0', '2027-01-01'), '2027-03-07', now, LONDON);
  const shown = plan([[films, full]]);
  const hidden = plan([[films, full]], { hideDetails: true });
  expect(hidden).toHaveLength(4);
  expect(hidden).toEqual(
    shown.map((reminder) => ({
      ...reminder,
      title: reminder.id.includes('due') ? HIDDEN_DUE : HIDDEN_NOTE,
      body: '',
    })),
  );
});

describe('words', () => {
  it('counts in the list’s own noun', () => {
    expect(['film', 'country', 'beach', 'box set', 'person', 'day', 'series'].map(pluralOf)).toEqual([
      'films', 'countries', 'beaches', 'box sets', 'people', 'days', 'series',
    ]);
    expect(['Munro', 'lido', 'photo', 'potato', 'match'].map(pluralOf)).toEqual(['Munros', 'lidos', 'photos', 'potatoes', 'matches']);
    expect([countOf(1, 'film'), countOf(2, 'film'), countOf(14, 'film')]).toEqual(['one film', 'two films', '14 films']);
  });

  it('says times and shortens titles', () => {
    expect(['00:00', '09:00', '12:05', '14:30'].map(spokenTime)).toEqual(['12 am', '9 am', '12.05 pm', '2.30 pm']);
    expect(shorten('abcdef', 4)).toBe('abc…');
    expect(shorten('abcd', 4)).toBe('abcd');
  });
});
