/** The same lists on every device: `src/services/sync` against the real migrations. */
import { ownTrackers } from '@/core/mine';

import { addPerson, befriend, buildWorld, refused, startDatabase, type Actor, type TestDatabase, type World } from './harness';
import { listOf, Phone, plain, sameName, samples } from './sync.device';

let db: TestDatabase;
let w: World;
let people = 500;

beforeAll(async () => {
  db = await startDatabase();
  w = await buildWorld(db);
});
afterAll(async () => db.close());

const person = () => addPerson(db, ++people, `person${people}`);
/** Until nobody has anything left to say. */
async function all(...phones: Phone[]) {
  for (let time = 0; time < 3; time += 1) for (const phone of phones) expect(await phone.sync()).toBe(true);
  for (const phone of phones) expect(phone.waiting()).toEqual([]);
}
const wait = () => new Promise((done) => setTimeout(done, 20));
const agree = (...phones: Phone[]) => phones.slice(1).forEach((phone) => expect(phone.view()).toEqual(phones[0]!.view()));

describe('one person, two devices', () => {
  let me: Actor;
  let phone: Phone;
  let pad: Phone;
  beforeEach(async () => {
    me = await person();
    phone = new Phone(db, me.id);
    pad = new Phone(db, me.id, 90_000);
  });

  test('everything on a list arrives on the other, as it was', async () => {
    phone.make({
      ...listOf('trip', ['a', 'b', 'c', 'd']), kind: 'set', sharedWith: 'Rachel',
      items: [
        { id: 'a', title: 'Porto', subtitle: 'By train', group: 'Portugal', tags: ['sea', 'food'], facts: { year: 1999, by: 'us' }, lat: 41.1, lng: -8.6 },
        { id: 'b', title: 'Bread', details: { kind: 'recipe', ingredients: [{ name: 'Flour' }], method: ['Bake.'] } as never },
        { id: 'c', title: 'Third' }, { id: 'd', title: 'Fourth' },
      ],
    }, { origin: 'community', fixed: true });
    phone.tick('trip', 'a', new Date('2026-05-01T09:30:00.000Z'));
    phone.tick('trip', 'b', new Date('2026-06-01T09:30:00.000Z'));
    phone.rate('trip', 'a', 'loved');
    phone.rate('trip', 'b', 'loved');
    phone.note('trip', 'a', 'Two lines\nof it. “Quoted”, and 🍞');
    const picture = { id: 'f'.repeat(32), width: 100, height: 80, crop: { x: 0, y: 0, size: 80 }, addedAt: '2026-05-02T00:00:00.000Z' } as never;
    phone.edit('trip', (tracker) => ({
      ...tracker, queue: ['d', 'c'], shortlist: ['c'], lookBack: true, target: { finishBy: '2027-06-01', setOn: '2026-12-31' },
      customItems: [{ id: 'mine-1', title: 'Typed in' }],
      entries: {
        ...tracker.entries,
        a: { ...tracker.entries.a!, pictures: [picture], pictureOffered: true, visits: [{ id: 'v1', at: '2026-07-01T10:00:00.000Z', note: 'Again', picture }], letterboxd: { link: 'https://letterboxd.com/x' } as never },
        d: { itemId: 'd', status: 'todo', due: { on: '2027-02-03', at: '09:05' } },
      },
    }));
    phone.edit('trip', (tracker) => ({ ...tracker, queue: ['d', 'mine-1', 'c'] }));
    phone.pins = ['trip'];
    await all(phone, pad);
    agree(phone, pad);
    const got = pad.lists.lists.trip!;
    expect(got).toMatchObject({ title: 'List trip', sharedWith: 'Rachel', kind: 'set' });
    expect(got.items[0]).toEqual({ id: 'a', title: 'Porto', subtitle: 'By train', group: 'Portugal', tags: ['sea', 'food'], facts: { year: 1999, by: 'us' }, lat: 41.1, lng: -8.6 });
    expect(pad.lists.trackers.trip).toMatchObject({ queue: ['d', 'mine-1', 'c'], ratings: { loved: phone.lists.trackers.trip!.ratings.loved }, lookBack: true, target: { finishBy: '2027-06-01', setOn: '2026-12-31' }, shortlist: expect.arrayContaining(['c']) });
    expect(pad.entry('trip', 'a')).toMatchObject({ doneAt: '2026-05-01T09:30:00.000Z', sentiment: 'loved', note: 'Two lines\nof it. “Quoted”, and 🍞', visits: [{ id: 'v1', note: 'Again' }], pictures: [{ id: 'f'.repeat(32) }] });
    expect(pad.entry('trip', 'd')!.due).toEqual({ on: '2027-02-03', at: '09:05' });
    expect(pad.lists.meta.trip).toMatchObject({ origin: 'community', fixed: true, visibility: 'groups' });
    expect(pad.pins).toEqual(['trip']);
  });

  test('two things ticked offline are both ticked, and the later of two notes is kept', async () => {
    phone.make(listOf('l', ['a', 'b', 'c']));
    await all(phone, pad);
    phone.tick('l', 'a');
    phone.note('l', 'c', 'The earlier');
    pad.tick('l', 'b');
    await new Promise((done) => setTimeout(done, 5));
    pad.note('l', 'c', 'The later');
    // The earlier one is told last.
    await all(pad, phone);
    agree(phone, pad);
    expect(phone.done('l')).toEqual(['a', 'b']);
    expect(phone.entry('l', 'c')!.note).toBe('The later');
  });

  test('a thing taken off does not come back, nor does a tick, from a device that had not heard', async () => {
    phone.make(listOf('l', ['a', 'b', 'c']));
    phone.tick('l', 'b');
    await all(phone, pad);
    pad.offline = true;
    pad.note('l', 'a', 'Written on the other');
    phone.editList('l', { items: phone.lists.lists.l!.items.filter(({ id }) => id !== 'a') });
    phone.edit('l', (tracker) => ({ ...tracker, queue: ['c'] }));
    phone.untick('l', 'b');
    await all(phone);
    pad.offline = false;
    await all(pad, phone);
    agree(phone, pad);
    expect(phone.items('l').map(({ id }) => id)).toEqual(['b', 'c']);
    expect(pad.done('l')).toEqual([]);
  });

  test('a deleted list goes everywhere, and stays if something was done on it since', async () => {
    phone.make(listOf('one', ['a']));
    phone.make(listOf('two', ['a']));
    await all(phone, pad);
    phone.drop('one');
    phone.drop('two');
    await new Promise((done) => setTimeout(done, 5));
    pad.tick('two', 'a');
    await all(phone, pad);
    agree(phone, pad);
    expect(Object.keys(pad.lists.lists)).toEqual(['two']);
    expect(phone.done('two')).toEqual(['a']);
  });

  test('erasing the device, or signing out, deletes nothing in the account', async () => {
    phone.make(listOf('l', ['a']));
    await all(phone);
    phone.lists = { lists: {}, trackers: {}, meta: {}, order: [] };
    phone.open();
    await all(phone);
    expect(Object.keys(phone.lists.lists)).toEqual(['l']);
    phone.engine.stop();
    phone.drop('l');
    expect(await phone.sync()).toBe(true);
    expect(Object.keys(phone.lists.lists)).toEqual(['l']);
  });

  test('the order on the home page, the archive and who may see it go with it', async () => {
    for (const id of ['x', 'y', 'z']) phone.make(listOf(id, ['a']));
    await all(phone, pad);
    agree(phone, pad);
    expect(pad.lists.order).toEqual(['z', 'y', 'x']);
    pad.lists = { ...pad.lists, order: ['x', 'z', 'y'] };
    pad.editMeta('y', { archived: true, visibility: 'private' });
    await all(pad, phone);
    expect(phone.lists.order).toEqual(['x', 'z', 'y']);
    expect(phone.lists.meta.y).toMatchObject({ archived: true, visibility: 'private' });
    agree(phone, pad);
  });

  test('a list of thousands goes in batches, and comes back whole', async () => {
    phone.make(listOf('big', Array.from({ length: 1500 }, (_, at) => `t${at}`)));
    for (let at = 0; at < 50; at += 1) phone.tick('big', `t${at * 7}`);
    await all(phone, pad);
    agree(phone, pad);
    // Nothing is fetched again once it is there.
    pad.asked = [];
    await all(pad);
    expect(pad.asked.map(({ name }) => name)).toEqual(['sync_look', 'sync_look', 'sync_look']);
    phone.tick('big', 't5');
    await all(phone);
    pad.asked = [];
    await all(pad);
    expect(Math.max(...pad.asked.map(({ answer }) => JSON.stringify(answer).length))).toBeLessThan(1000);
  });

  test('what is too large is told, kept on the device, and does not hold up the rest', async () => {
    phone.make(listOf('l', ['a', 'b']));
    await all(phone);
    phone.note('l', 'a', 'x'.repeat(3000).slice(0, 2000));
    phone.edit('l', (tracker) => ({ ...tracker, customItems: Array.from({ length: 2005 }, (_, at) => ({ id: `n${at}`, title: 'n' })) }));
    phone.tick('l', 'b');
    expect(await phone.sync()).toBe(true);
    expect(phone.engine.refused().map(({ why }: { why: string }) => why)).toContain('too_many_items');
    expect(phone.items('l')).toHaveLength(2007);
    await pad.sync();
    expect(pad.done('l')).toEqual(['b']);
    expect(pad.items('l')).toHaveLength(2000);
  });

  test('a deleted list that stays, because it was used later elsewhere, has what was not sent when it was deleted', async () => {
    phone.make(listOf('l', ['a', 'b', 'c']));
    await all(phone, pad);
    phone.offline = true;
    phone.tick('l', 'a');
    phone.note('l', 'a', 'Not sent');
    phone.editMeta('l', { visibility: 'public' });
    phone.drop('l');
    phone.open();
    pad.clock.last = Math.max(pad.clock.last, phone.clock.last + 100);
    await new Promise((done) => setTimeout(done, 150));
    pad.tick('l', 'b');
    await all(pad);
    phone.offline = false;
    await all(phone, pad);
    agree(phone, pad);
    expect(pad.done('l')).toEqual(['a', 'b']);
    expect(phone.entry('l', 'a')!.note).toBe('Not sent');
    // Nobody is shown a list that they had already deleted.
    expect(pad.lists.meta.l!.visibility).not.toBe('public');
  });

  // Seeds 7246 and 7293 of the random runs.
  test('a list deleted just after the app is opened, before anything is sent, does not come back', async () => {
    phone.make(listOf('gone', ['a', 'b']));
    await all(phone, pad);
    phone.open();
    phone.tick('gone', 'a');
    phone.drop('gone');
    // And closed again before it was known who was there.
    await Promise.resolve();
    phone.open();
    await all(phone, pad, phone);
    expect(phone.lists.lists.gone).toBeUndefined();
    expect(pad.lists.lists.gone).toBeUndefined();
  });
});

describe('the first time on a device', () => {
  test('an example that nobody touched is not sent, and one that was is sent without its ticks as theirs', async () => {
    const me = await person();
    const phone = new Phone(db, me.id, 0, true);
    phone.tick('films', 'jaws');
    await all(phone);
    expect(await me.value('select count(*)::int from trackers where owner_id = $1', [me.id])).toBe(1);
    expect((await me.rows(`select item_id from entries where status = 'done'`)).map((row) => row.item_id)).toEqual(['jaws']);
    const pad = new Phone(db, me.id, 0, true);
    await all(pad, phone);
    agree(phone, pad);
    expect(pad.done('films')).toEqual(['jaws']);
    expect(pad.entry('films', 'heat')).toEqual(samples[0]!.tracker.entries.heat);
    expect(phone.copies).toHaveLength(1);
    expect(pad.copies).toHaveLength(0);
  });

  // Seed 71116 of the random runs: the example took the note's place on every device.
  test('an untouched example does not take the place of a note, on a list whose first sending was cut short', async () => {
    const me = await person();
    const phone = new Phone(db, me.id, 0, true);
    const list = samples.find(({ tracker }) => Object.values(tracker.entries).some(({ from }) => from === 'example'))!;
    const [one, two] = Object.values(list.tracker.entries).filter(({ from }) => from === 'example').map(({ itemId }) => itemId);
    const { t } = await me.value('select sync_make_list($1, $2, $3)', [list.collection.id, Date.now() - 1000, JSON.stringify({ title: 'T', kind: 'queue', form: 'plain', words: { done: 'a', todo: 'b', noun: 'c' }, made: list.collection.id })]) as { t: string };
    await me.value('select sync_list($1, 0, $2)', [t, JSON.stringify([
      { k: 'item', i: one, s: 0, f: { new: true, custom: false, title: 'One' } }, { k: 'note', i: one, s: Date.now() - 500, f: { note: { t: 'Really mine' } } }])]);
    phone.editList(list.collection.id, { title: 'Touched here' });
    await all(phone);
    const other = new Phone(db, me.id);
    await all(other, phone);
    for (const device of [phone, other]) expect(device.entry(list.collection.id, one!)).toMatchObject({ status: 'todo', note: 'Really mine' });
    if (two) expect(phone.entry(list.collection.id, two)!.from).toBe('example');
  });

  // Seed 1000114 of the random runs.
  test('what was written on one of the app’s own things is not hidden by a device that sends the thing for it', async () => {
    const me = await person();
    const [phone, pad] = [new Phone(db, me.id, 0, true), new Phone(db, me.id, 0, true)];
    const { id, items: [first] } = samples[0]!.collection;
    // The list got there, and none of its things.
    await me.value('select sync_make_list($1, $2, $3)', [id, Date.now() - 1000, JSON.stringify({ title: 'T', kind: 'queue', form: 'plain', words: { done: 'a', todo: 'b', noun: 'c' }, made: id })]);
    phone.subtitle(id, first!.id, 'My own words');
    await new Promise((done) => setTimeout(done, 20));
    pad.tick(id, first!.id);
    await all(pad, phone);
    agree(phone, pad);
    expect(pad.items(id).find((item) => item.id === first!.id)!.subtitle).toBe('My own words');
  });

  // Seed 1040268 of the random runs, and what else could have gone the same way.
  test('everything said of a thing that had not got there is kept, not only the first of it', async () => {
    const me = await person();
    const { id, items } = samples[0]!.collection;
    await me.value('select sync_make_list($1, $2, $3)', [id, Date.now() - 1000, JSON.stringify({ title: 'T', kind: 'queue', form: 'plain', words: { done: 'a', todo: 'b', noun: 'c' }, made: id })]);
    const phone = new Phone(db, me.id);
    await all(phone);
    const one = phone.items(id).at(-1)!.id;
    expect(items.map((item) => item.id)).toContain(one);
    phone.rename(id, one, 'Another name');
    phone.subtitle(id, one, 'My own words');
    phone.tick(id, one);
    phone.rate(id, one, 'loved');
    phone.note(id, one, 'And a note');
    const before = phone.entry(id, one)!;
    await all(phone);
    const other = new Phone(db, me.id);
    await all(other, phone);
    agree(phone, other);
    expect(other.items(id).find((item) => item.id === one)).toMatchObject({ title: 'Another name', subtitle: 'My own words' });
    expect(other.entry(id, one)).toMatchObject({ status: 'done', note: 'And a note', doneAt: before.doneAt });
    expect(other.lists.trackers[id]!.ratings.loved).toContain(one);
  });

  test('when one change to a thing is refused, the rest of what was said of it is taken', async () => {
    const me = await person();
    const [phone, pad] = [new Phone(db, me.id), new Phone(db, me.id)];
    phone.make(listOf('l', ['a']));
    await all(phone, pad);
    phone.rename('l', 'a', 'x'.repeat(5000));
    await wait();
    phone.subtitle('l', 'a', 'My own words');
    phone.tick('l', 'a');
    phone.note('l', 'a', 'And a note');
    expect(await phone.sync()).toBe(true);
    expect(phone.engine.refused()).toHaveLength(1);
    await all(pad);
    expect(pad.items('l')[0]).toMatchObject({ title: 'Thing a', subtitle: 'My own words' });
    expect(pad.entry('l', 'a')).toMatchObject({ status: 'done', note: 'And a note' });
  });

  // Seeds 130244 and 130498 of the random runs.
  test('the note that came with an example gives way to one of the person’s, whichever is sent first', async () => {
    for (const isFirst of [true, false]) {
      const me = await person();
      const phone = new Phone(db, me.id, 0, true);
      const { t } = await me.value('select sync_make_list($1, $2, $3)', ['films', Date.now() - 1000, JSON.stringify({ title: 'Films', kind: 'queue', form: 'plain', words: { done: 'a', todo: 'b', noun: 'c' }, made: 'films' })]) as { t: string };
      const write = () => me.value('select sync_list($1, 0, $2)', [t, JSON.stringify([
        { k: 'item', i: 'ran', s: 0, f: { new: true, custom: false, title: 'Ran' } }, { k: 'note', i: 'ran', s: Date.now() - 900, f: { note: { t: 'Really mine' } } }])]);
      expect(phone.entry('films', 'ran')).toMatchObject({ from: 'example', note: 'Example ran' });
      phone.rate('films', 'ran', 'meh');
      expect(phone.entry('films', 'ran')).toMatchObject({ status: 'done', note: 'Example ran' });
      if (isFirst) await write();
      await all(phone);
      if (!isFirst) await write();
      await all(phone);
      expect(phone.entry('films', 'ran')).toMatchObject({ status: 'done', note: 'Really mine' });
    }
  });

  test('the same list on two devices becomes one with what is on either', async () => {
    const me = await person();
    const [phone, pad] = [new Phone(db, me.id, 0, true), new Phone(db, me.id, 0, true)];
    phone.tick('films', 'jaws');
    phone.note('films', 'alien', 'From the phone');
    pad.tick('films', 'brazil');
    pad.note('films', 'alien', 'From the pad');
    pad.edit('films', (tracker) => ({ ...tracker, customItems: [{ id: 'typed', title: 'Typed' }] }));
    await all(phone, pad);
    agree(phone, pad);
    expect(await me.value('select count(*)::int from trackers where owner_id = $1', [me.id])).toBe(1);
    expect(phone.done('films')).toEqual(['brazil', 'jaws']);
    expect(phone.entry('films', 'alien')!.note).toBe('From the phone\n\nFrom the pad');
    expect(phone.items('films').map(({ id }) => id)).toEqual(['heat', 'ran', 'alien', 'jaws', 'brazil', 'typed']);
  });

  test('an untouched example that is let go is not wanted elsewhere, but never takes a used one with it', async () => {
    const me = await person();
    const phone = new Phone(db, me.id, 0, true);
    phone.tick('films', 'jaws');
    await all(phone);
    const pad = new Phone(db, me.id, 0, true);
    await pad.engine.start(me.id);
    pad.drop('films');
    pad.drop('peaks');
    await all(pad);
    expect(Object.keys(pad.lists.lists)).toEqual(['films']);
    expect(pad.done('films')).toEqual(['jaws']);
    await all(phone);
    expect(Object.keys(phone.lists.lists)).toEqual(['films']);
    pad.open();
    await all(pad);
    expect(Object.keys(pad.lists.lists)).toEqual(['films']);
  });

  test('lists in one account are never sent to another', async () => {
    const [me, other] = [await person(), await person()];
    const phone = new Phone(db, me.id);
    phone.make(listOf('l', ['a']));
    await all(phone);
    phone.note('l', 'a', 'Not sent yet');
    phone.engine.stop();
    expect(await phone.engine.start(other.id)).toBe(false);
    expect(phone.engine.isRunning()).toBe(false);
    expect(await db.admin.value('select count(*)::int from trackers where owner_id = $1', [other.id])).toBe(0);
    expect(await phone.engine.start(me.id)).toBe(true);
    await all(phone);
    expect(await me.value('select body from entry_notes')).toBe('Not sent yet');
  });
});

// The shapes are those of the branch lists-easier: `art` and `looked` among the facts, `fillIn` and `renameItem`.
describe('what was looked up', () => {
  const ART = 'wiki:1:en/a/ab/Heat~jpg';
  const HEAT = { subtitle: 'Michael Mann', facts: { year: 1995, art: ART } };
  let phone: Phone;
  let pad: Phone;
  let me: Actor;
  const of = (one: Phone, id = 'a') => { const { title, subtitle, facts } = one.items('l').find((item) => item.id === id)!; return { title, subtitle, facts }; };
  beforeEach(async () => {
    me = await person();
    [phone, pad] = [new Phone(db, me.id), new Phone(db, me.id, 90_000)];
    phone.make({ ...listOf('l', []), items: [{ id: 'a', title: 'Heat' }, { id: 'b', title: 'Ran' }] });
    await all(phone, pad);
  });

  test('goes up and comes back, within the limits, and with the second line', async () => {
    phone.fillIn('l', 'a', HEAT);
    // As long as each may be.
    const long = Object.fromEntries(Array.from({ length: 12 }, (_, at) => [`fact${at}`, 'é'.repeat(120)]));
    phone.fillIn('l', 'b', { facts: { ...long, art: `wiki:1:en/a/ab/${'x'.repeat(105)}` } });
    await all(phone, pad);
    agree(phone, pad);
    expect(of(pad)).toEqual({ title: 'Heat', subtitle: 'Michael Mann', facts: { year: 1995, art: ART, looked: 'art subtitle year' } });
    expect(of(pad, 'b').facts).toMatchObject(long);
    // More than there is room for stays on the device that has it, and holds nothing up.
    phone.fillIn('l', 'b', { facts: Object.fromEntries(Array.from({ length: 30 }, (_, at) => [`more${at}`, 'é'.repeat(120)])) });
    phone.tick('l', 'b');
    await all(phone, pad);
    agree(phone, pad);
    expect(pad.done('l')).toEqual(['b']);
    expect(of(pad, 'b').facts).toMatchObject(long);
  });

  test('is on one of the app’s own lists too', async () => {
    const mine = await person();
    const [one, two] = [new Phone(db, mine.id, 0, true), new Phone(db, mine.id, 0, true)];
    one.tick('films', 'jaws');
    await all(one, two);
    one.fillIn('films', 'alien', { subtitle: 'Ridley Scott', facts: { art: ART } });
    await all(one, two);
    agree(one, two);
    expect(two.items('films').find(({ id }) => id === 'alien')).toMatchObject({ subtitle: 'Ridley Scott', facts: { art: ART, looked: 'art subtitle' } });
  });

  test('looked up before the list was first sent, it is on the other device too', async () => {
    const mine = await person();
    const [one, two] = [new Phone(db, mine.id, 0, true), new Phone(db, mine.id, 0, true)];
    one.fillIn('films', 'alien', HEAT);
    one.fillIn('films', 'alien', { facts: { year: 1995 } }, true);
    await all(one, two);
    agree(one, two);
    expect(two.items('films').find(({ id }) => id === 'alien')).toMatchObject({ subtitle: 'Michael Mann', facts: { art: ART, looked: expect.stringMatching(/^(art subtitle|subtitle art)$/) } });
    // And it gives way to what somebody wrote before that on another one, which had not heard of it.
    const theirs = await person();
    const [three, four] = [new Phone(db, theirs.id, 0, true), new Phone(db, theirs.id, 0, true)];
    three.subtitle('films', 'alien', 'My own words');
    await all(three);
    await wait();
    four.fillIn('films', 'alien', HEAT);
    await all(four, three);
    agree(three, four);
    expect(three.items('films').find(({ id }) => id === 'alien')!.subtitle).toBe('My own words');
  });

  test('stays off after a rename, whichever of the two is told of last', async () => {
    for (const lookupFirst of [true, false]) {
      const id = lookupFirst ? 'a' : 'b';
      pad.fillIn('l', id, HEAT);
      await all(pad, phone);
      phone.rename('l', id, 'Kitchen heating');
      await all(phone, pad);
      agree(phone, pad);
      expect(of(pad, id)).toEqual({ title: 'Kitchen heating', subtitle: undefined, facts: undefined });
      // One device looks the old name up while the other gives it a new one, and neither knows of it.
      if (lookupFirst) phone.rename('l', id, 'Boiler');
      await wait();
      pad.fillIn('l', id, HEAT);
      if (!lookupFirst) { await wait(); phone.rename('l', id, 'Boiler'); }
      if (lookupFirst) await all(pad, phone);
      else await all(phone, pad);
      agree(phone, pad);
      expect(of(pad, id)).toEqual({ title: 'Boiler', subtitle: undefined, facts: undefined });
      // Looked up for the name that it has now, it is there.
      phone.fillIn('l', id, { facts: { art: 'none-yet' } });
      await all(phone, pad);
      expect(of(pad, id).facts).toEqual({ art: 'none-yet', looked: 'art' });
    }
  });

  test('a name that is only spelt otherwise keeps it', async () => {
    pad.fillIn('l', 'a', HEAT);
    phone.rename('l', 'a', 'The heat!');
    await all(pad, phone);
    agree(phone, pad);
    expect(of(phone)).toEqual({ title: 'The heat!', subtitle: 'Michael Mann', facts: { ...HEAT.facts, looked: 'art subtitle year' } });
    for (const [a, b] of [['Amélie', 'Amelie'], ['The Favourite', 'favorite'], ['Fast & Furious', 'Fast and Furious'], ['M*A*S*H', 'mash'], ['Ocean’s 11', 'Oceans 11'], ['Heat', 'Heat 2'], ['Straße', 'Strasse'], ['Łódź', 'Lodz'], ['!!!', '???'], ['東京', '京都']] as const) {
      expect([a, await db.admin.value('select private.sync_plain($1)', [a])]).toEqual([a, plain(a)]);
      expect([a, b, await db.admin.value('select private.sync_same_name($1, $2)', [a, b])]).toEqual([a, b, sameName(a, b)]);
    }
  });

  test('what somebody wrote is never taken for looked up, nor written over by it', async () => {
    phone.subtitle('l', 'a', 'My own words');
    phone.editItem('l', 'a', { facts: { area: 'Soho' } });
    await wait();
    pad.fillIn('l', 'a', { subtitle: 'Michael Mann', facts: { ...HEAT.facts, area: 'Elsewhere' } });
    await all(pad, phone);
    agree(phone, pad);
    expect(of(pad)).toMatchObject({ subtitle: 'My own words', facts: { area: 'Soho' } });
    expect(String(of(pad).facts!.looked ?? '')).not.toMatch(/subtitle|area/);
    // The other way round, and then renamed: theirs stays, and all of the rest goes.
    await wait();
    pad.fillIn('l', 'a', HEAT);
    phone.fillIn('l', 'b', HEAT);
    await all(pad, phone);
    phone.subtitle('l', 'b', 'Mine as well');
    await all(phone, pad);
    for (const id of ['a', 'b']) pad.rename('l', id, `Something else ${id}`);
    await all(pad, phone);
    agree(phone, pad);
    expect(of(phone)).toEqual({ title: 'Something else a', subtitle: 'My own words', facts: { area: 'Soho' } });
    expect(of(phone, 'b')).toEqual({ title: 'Something else b', subtitle: 'Mine as well', facts: undefined });
  });

  test('two devices that look the same thing up at once agree, and then say no more', async () => {
    phone.fillIn('l', 'a', HEAT);
    pad.fillIn('l', 'a', { subtitle: 'M. Mann', facts: { art: 'tvmaze:1:1/2~jpg', country: 'US' } });
    await all(phone, pad);
    agree(phone, pad);
    expect(of(pad)).toEqual({ title: 'Heat', subtitle: 'Michael Mann', facts: { year: 1995, art: ART, country: 'US', looked: 'art country subtitle year' } });
    const [asked, version] = [[phone, pad].map((one) => one.asked.length), await db.admin.value('select version from private.sync_heads where tracker_id = $1', [phone.trackerOf('l')])];
    for (let time = 0; time < 5; time += 1) {
      // Opening it looks it up again, only where there is nothing.
      for (const one of [phone, pad]) one.fillIn('l', 'a', { facts: { art: 'another' } });
      await all(phone, pad);
    }
    expect([phone, pad].flatMap((one, n) => one.asked.slice(asked[n]).map(({ name }) => name)).filter((name) => name !== 'sync_look')).toEqual([]);
    expect(await db.admin.value('select version from private.sync_heads where tracker_id = $1', [phone.trackerOf('l')])).toBe(version);
  });

  test('the second line of the old name does not stay when the new name comes with its own facts', async () => {
    pad.fillIn('l', 'a', HEAT);
    await all(pad, phone);
    phone.rename('l', 'a', 'Boiler');
    phone.fillIn('l', 'a', { subtitle: 'Vaillant', facts: { art: 'boiler' } });
    await all(phone, pad);
    agree(phone, pad);
    expect(of(pad)).toEqual({ title: 'Boiler', subtitle: 'Vaillant', facts: { art: 'boiler', looked: 'art subtitle' } });
  });

  test('a second line of their own is not refused because the facts were changed just after it', async () => {
    pad.fillIn('l', 'a', HEAT);
    phone.subtitle('l', 'a', 'My own words');
    phone.fillIn('l', 'a', { facts: { art: 'x' } });
    phone.fillIn('l', 'a', { facts: { art: 'x' } }, true);
    await all(pad, phone);
    agree(phone, pad);
    expect(of(pad)).toEqual({ title: 'Heat', subtitle: 'My own words', facts: { art: 'none' } });
  });

  test('taken off by the person, it is not put back by a device that had not heard', async () => {
    const put = phone.fillIn('l', 'a', HEAT);
    await all(phone);
    pad.offline = true;
    pad.fillIn('l', 'a', HEAT);
    await wait();
    phone.fillIn('l', 'a', put, true);
    await all(phone);
    pad.offline = false;
    await all(pad, phone);
    agree(phone, pad);
    expect(of(pad)).toEqual({ title: 'Heat', subtitle: undefined, facts: { art: 'none' } });
  });
});

describe('two people and a group', () => {
  let olive: Actor;
  let gemma: Actor;
  let group: string;
  let shared: string;
  let hers: Phone;
  let phone: Phone;
  let pad: Phone;
  beforeEach(async () => {
    [olive, gemma] = [await person(), await person()];
    await befriend(olive, gemma);
    group = await olive.value(`select create_group('Us')`);
    await olive.run('select invite_to_group($1, $2)', [group, gemma.id]);
    await gemma.run('select accept_group_invite($1)', [group]);
    hers = new Phone(db, olive.id);
    [phone, pad] = [new Phone(db, gemma.id), new Phone(db, gemma.id, 60_000)];
    hers.make(listOf('trip', ['a', 'b', 'c', 'd']));
    await all(hers);
    shared = await olive.value('select share_list_with_group($1, $2)', [hers.trackerOf('trip'), group]);
    await all(hers, phone);
  });
  const ownOf = () => Object.keys(phone.lists.lists).find((id) => id !== shared)!;
  /** What somebody is credited with, over all their lists. */
  const credited = (one: Phone) => Object.values(ownTrackers(one.lists.trackers)).flatMap(({ entries }) => Object.values(entries).filter(({ status }) => status === 'done').map(({ itemId }) => itemId)).sort();

  test('a tick on the group’s list is on their own as well, is counted once, and is there for the other', async () => {
    await gemma.value('select keep_personal_copy($1)', [shared]);
    await all(phone, pad, hers);
    expect(phone.engine.listIdOf(shared)).toBe(shared);
    expect(phone.lists.meta[shared]).toMatchObject({ visibility: 'group', groupId: group, personalId: ownOf() });
    phone.tick(shared, 'a', new Date('2026-12-31T12:00:00.000Z'));
    phone.note(shared, 'a', 'Rained');
    phone.rate(shared, 'a', 'liked');
    expect(credited(phone)).toEqual(['a']);
    await all(phone, pad, hers);
    agree(phone, pad);
    expect(credited(phone)).toEqual(['a']);
    expect(credited(pad)).toEqual(['a']);
    expect(pad.done(ownOf())).toEqual(['a']);
    expect(pad.entry(ownOf(), 'a')).toMatchObject({ note: 'Rained', sentiment: 'liked' });
    expect(hers.done(shared)).toEqual(['a']);
    // Hers is linked as well, and what somebody else did is not credited to her, nor are their words on it.
    expect(credited(hers)).toEqual([]);
    expect(hers.entry(shared, 'a')).not.toHaveProperty('note');
    // Taken off her own only, it stays on the group's.
    phone.untick(ownOf(), 'a');
    await all(phone, pad, hers);
    agree(phone, pad);
    expect(pad.done(ownOf())).toEqual([]);
    expect(hers.done(shared)).toEqual(['a']);
  });

  test('the same tick from two people offline is one tick, and each keeps their own words', async () => {
    phone.tick(shared, 'b');
    phone.note(shared, 'b', 'Gemma’s');
    hers.tick(shared, 'b');
    hers.note(shared, 'b', 'Olive’s');
    await all(hers, phone, pad);
    agree(phone, pad);
    expect(hers.done(shared)).toEqual(['b']);
    expect(phone.entry(shared, 'b')!.note).toBe('Gemma’s');
    expect(hers.entry(shared, 'b')!.note).toBe('Olive’s');
    expect(credited(phone)).toEqual(['b']);
    expect(credited(hers)).toEqual(['b']);
  });

  test('what was not sent when they left goes on their own list', async () => {
    await all(phone, pad);
    const picture = { id: 'e'.repeat(32), width: 10, height: 10, crop: { x: 0, y: 0, size: 10 }, addedAt: '2026-12-31T00:00:00.000Z' } as never;
    phone.tick(shared, 'a');
    phone.edit(shared, (tracker) => ({ ...tracker, entries: { ...tracker.entries, a: { ...tracker.entries.a!, pictures: [picture] } } }));
    await all(phone);
    phone.offline = true;
    phone.tick(shared, 'c');
    phone.note(shared, 'c', 'Never sent');
    phone.edit(shared, (tracker) => ({ ...tracker, customItems: [{ id: 'typed', title: 'Typed on the way out' }], queue: [...tracker.queue, 'typed'] }));
    await gemma.run('select leave_group($1)', [group]);
    phone.offline = false;
    await all(phone, pad);
    agree(phone, pad);
    const ids = Object.keys(pad.lists.lists);
    expect(ids).toHaveLength(1);
    expect(pad.done(ids[0]!)).toEqual(['a', 'c']);
    expect(pad.entry(ids[0]!, 'c')!.note).toBe('Never sent');
    expect(pad.entry(ids[0]!, 'a')!.pictures).toHaveLength(1);
    expect(pad.items(ids[0]!).map(({ title }) => title)).toContain('Typed on the way out');
    // And the group is not told of it.
    await all(hers);
    expect(hers.done(shared)).toEqual(['a']);
  });

  // Seed 1050 of the random runs: the older note was sent again with the time of leaving on it, and won.
  test('an older note that one device thinks was not sent does not undo a newer one when they leave', async () => {
    await all(phone, pad);
    phone.note(shared, 'a', 'Older');
    phone.fault = () => 'answer-lost';
    await phone.sync();
    phone.fault = () => null;
    expect(phone.waiting().length).toBeGreaterThan(0);
    await all(pad);
    pad.note(shared, 'a', 'Newer');
    await all(pad);
    await gemma.run('select leave_group($1)', [group]);
    await all(phone, pad);
    agree(phone, pad);
    const [kept] = Object.keys(pad.lists.lists);
    expect(pad.entry(kept!, 'a')!.note).toBe('Newer');
  });

  // Seed 30260 of the random runs.
  test('a note that was not sent when they left does not give way to an older one on their own list', async () => {
    await gemma.value('select keep_personal_copy($1)', [shared]);
    await all(phone, pad, hers);
    pad.offline = true;
    pad.note(ownOf(), 'a', 'Older');
    await new Promise((done) => setTimeout(done, 20));
    phone.offline = true;
    phone.clock.last = Math.max(phone.clock.last, pad.clock.last + 10);
    phone.note(shared, 'a', 'Newer');
    await gemma.run('select leave_group($1)', [group]);
    phone.offline = false;
    await phone.sync();
    pad.offline = false;
    await all(pad, phone, pad);
    agree(phone, pad);
    expect(pad.entry(ownOf(), 'a')!.note).toBe('Newer');
  });

  // Seed 60535 of the random runs: put together, the two notes had the time of leaving, and won over a later one.
  test('two notes that are put together when they leave do not undo a later one', async () => {
    await gemma.value('select keep_personal_copy($1)', [shared]);
    await all(phone, pad, hers);
    pad.note(ownOf(), 'a', 'First');
    phone.offline = true;
    phone.note(shared, 'a', 'Second');
    await all(pad);
    await gemma.run('select leave_group($1)', [group]);
    await new Promise((done) => setTimeout(done, 20));
    pad.offline = true;
    pad.note(ownOf(), 'a', 'Third');
    pad.note(ownOf(), 'b', 'Another');
    await new Promise((done) => setTimeout(done, 20));
    phone.offline = false;
    await phone.sync();
    // Nothing is taken away as long as nobody said anything later.
    expect(phone.entry(ownOf(), 'a')!.note).toBe('First\n\nSecond');
    pad.offline = false;
    await all(pad, phone, pad);
    agree(phone, pad);
    expect(pad.entry(ownOf(), 'a')!.note).toBe('Third');
    expect(phone.entry(ownOf(), 'b')!.note).toBe('Another');
  });

  // Seed 90272 of the random runs.
  test('a copy of a note goes with the note when that is changed, and nothing else does', async () => {
    await gemma.value('select keep_personal_copy($1)', [shared]);
    await all(phone, pad, hers);
    const [own, s] = [phone.trackerOf(ownOf()), Date.now()];
    const send = (tracker: string, stamp: number, t: string | null, c?: true) =>
      gemma.value('select sync_list($1, 0, $2)', [tracker, JSON.stringify([{ k: 'note', i: 'a', s: stamp, f: { note: { t, c } } }])]);
    const there = async () => (await db.admin.rows('select tracker_id, body from entry_notes where author_id = $1 and item_id = $2', [gemma.id, 'a']))
      .map((row) => `${row.tracker_id === own ? 'own' : 'group'}: ${row.body}`).sort();
    await send(own, s - 900, 'One');
    await send(shared, 890 - s, 'One', true);
    await send(own, s - 800, 'Two');
    expect(await there()).toEqual(['group: Two', 'own: Two']);
    // What she wrote for the group is hers to change there.
    await send(shared, s - 700, 'For them');
    await send(own, s - 600, 'Three');
    expect(await there()).toEqual(['group: For them', 'own: Three']);
    await all(phone, pad);
    agree(phone, pad);
  });

  // Seed 120730 of the random runs.
  test('once they have left, a note from the group’s list does not give way to an older one that is sent late', async () => {
    await gemma.value('select keep_personal_copy($1)', [shared]);
    await all(phone, pad, hers);
    pad.offline = true;
    pad.note(ownOf(), 'a', 'Older');
    await new Promise((done) => setTimeout(done, 20));
    phone.note(shared, 'a', 'Newer');
    await all(phone);
    expect(phone.entry(ownOf(), 'a')).toMatchObject({ note: 'Newer', copied: ['note'] });
    await gemma.run('select leave_group($1)', [group]);
    pad.offline = false;
    await all(pad, phone, pad);
    agree(phone, pad);
    expect(pad.entry(ownOf(), 'a')!.note).toBe('Newer');
  });

  // Seeds 50757 and 61044: it still had the tick down as hers.
  test('a device that missed an untick does not take somebody else’s later tick for theirs', async () => {
    phone.tick(shared, 'b');
    await all(phone, pad);
    await all(hers);
    hers.untick(shared, 'b');
    await all(hers, phone);
    hers.tick(shared, 'b', new Date('2026-05-01T10:00:00.000Z'));
    await all(hers, phone, pad);
    agree(phone, pad);
    expect(pad.entry(shared, 'b')).toMatchObject({ status: 'done', from: 'shared' });
  });

  // Seeds 36, 59 and 115: each device said something else about whose doing it was.
  test('whose doing a tick was is the same on every device after the group’s list has gone', async () => {
    hers.tick(shared, 'a', new Date('2026-05-01T10:00:00.000Z'));
    await all(hers, phone, pad);
    phone.tick(shared, 'b');
    // Done since she joined, on a list to look back on: that is hers as well.
    hers.tick(shared, 'c', new Date(Date.now() + 60_000));
    await all(hers, phone, pad);
    expect(['a', 'b', 'c'].map((item) => phone.entry(shared, item)!.from)).toEqual(['shared', undefined, undefined]);
    await gemma.run('select leave_group($1)', [group]);
    const fresh = new Phone(db, gemma.id);
    await all(phone, pad, fresh);
    agree(phone, pad, fresh);
    const [kept] = Object.keys(fresh.lists.lists);
    expect(['a', 'b', 'c'].map((item) => fresh.entry(kept!, item)!.from)).toEqual(['shared', undefined, undefined]);
  });

  test('a private list is in the account, and nobody else can read anything of it', async () => {
    phone.make(listOf('secret', ['a', 'b']), { visibility: 'private', originId: 'trip' });
    phone.tick('secret', 'a');
    phone.rate('secret', 'a', 'meh');
    phone.note('secret', 'a', 'Told nobody');
    await all(phone);
    const id = phone.trackerOf('secret');
    expect(await gemma.value('select visibility from trackers where id = $1', [id])).toBe('private');
    const nothing = async () => {
      for (const one of [olive, await person()]) {
        expect(await one.value('select sync_list($1, 0, $2)', [id, '[]'])).toMatchObject({ off: true });
        for (const table of ['trackers', 'entries', 'entry_notes', 'entry_visits', 'items', 'collections']) {
          expect(JSON.stringify(await one.rows(`select * from ${table}`))).not.toMatch(new RegExp(`${id}|Told nobody|List secret`));
        }
      }
      expect(JSON.stringify(await olive.value('select person_profile($1)', [gemma.id]))).not.toContain('List secret');
      await refused(db.anon.run('select sync_list($1, 0, $2)', [id, '[]']), 'permission denied');
    };
    await nothing();
    // Shown to friends, and then closed again on the other device.
    phone.editMeta('secret', { visibility: 'friends' });
    await all(phone, pad);
    expect(JSON.stringify(await olive.value('select person_profile($1)', [gemma.id]))).toContain('List secret');
    pad.editMeta('secret', { visibility: 'private' });
    await all(pad);
    await nothing();
  });
});

describe('what the server will not take', () => {
  let me: Actor;
  let other: Actor;
  let phone: Phone;
  let id: string;
  const send = (who: Actor, tracker: string, ...changes: unknown[]) => who.value('select sync_list($1, 0, $2)', [tracker, JSON.stringify(changes)]) as Promise<any>;
  const now = () => Date.now();
  beforeEach(async () => {
    [me, other] = [await person(), await person()];
    phone = new Phone(db, me.id);
    phone.make(listOf('l', ['a', 'b']));
    phone.note('l', 'a', 'Mine');
    await all(phone);
    id = phone.trackerOf('l');
  });

  test('anything about somebody else’s list', async () => {
    const before = await db.admin.rows('select * from private.sync_things where tracker_id = $1 order by kind, id', [id]);
    expect(await send(other, id, { k: 'list', i: '', s: now(), f: { title: 'Taken' } }, { k: 'item', i: 'a', s: now(), f: { gone: true } })).toMatchObject({ off: true });
    await other.run('select sync_drop_list($1, $2)', ['l', now()]);
    await other.run('select sync_drop_list($1, $2)', [id, now()]);
    // A name is only a name: theirs is another list.
    const made = await other.value('select sync_make_list($1, $2, $3)', [id, now() + 1000, JSON.stringify({ title: 'T', kind: 'queue', form: 'plain', words: { done: 'a', todo: 'b', noun: 'c' } })]) as { t: string };
    expect(made.t).not.toBe(id);
    expect(await db.admin.rows('select * from private.sync_things where tracker_id = $1 order by kind, id', [id])).toEqual(before);
    expect((await other.value('select sync_look(null, $1)', [JSON.stringify({ [id]: 0 })]) as any).shelf.lists.map((row: any) => row.t)).toEqual([made.t]);
  });

  test('a member changing whose a group’s list is, or deleting it as one of their own', async () => {
    const group = await me.value(`select create_group('Us')`);
    const shared = await me.value('select share_list_with_group($1, $2)', [id, group]) as string;
    await send(me, shared, { k: 'list', i: '', s: now(), f: { see: 'public' } });
    expect(await me.value('select visibility from trackers where id = $1', [shared])).toBe('group');
    await me.value('select sync_look(null, $1)', ['{}']);
    await refused(me.run('select sync_drop_list($1, $2)', [shared, now()]), 'list_not_found');
    expect((await send(me, id, { k: 'list', i: '', s: now(), f: { see: 'group' } })).no).toHaveLength(1);
  });

  test('nonsense, which is refused by itself and holds nothing up', async () => {
    const reply = await send(me, id,
      { k: 'nonsense', i: 'a', s: now(), f: {} }, { k: 'entry', i: 'a', s: now() }, { k: 'entry', i: 'nowhere', s: now(), f: { done: '2026-01-01T00:00:00Z' } },
      { k: 'entry', i: 'a', s: now(), f: { done: 'not a day' } }, { k: 'item', i: 'a b', s: now(), f: { new: true, title: 'x' } }, { k: 'item', i: 'big', s: now(), f: { new: true, title: 'x'.repeat(5000) } },
      { k: 'own', i: 'a', s: now(), f: { pics: ['x'.repeat(7000)] } }, { k: 'note', i: 'a', s: now(), f: { note: { t: 'y'.repeat(5000) } } },
      { k: 'entry', i: 'b', s: now(), f: { done: '2026-01-01T00:00:00Z' } });
    expect(reply.no.map((one: any) => `${one.k} ${one.i} ${one.why}`)).toEqual([
      'item a b not_valid', 'item big not_valid', 'nonsense a not_valid', 'entry a not_valid', 'entry nowhere no_item', 'entry a not_valid', 'own a not_valid', 'note a not_valid']);
    expect(await me.rows('select item_id from entries where status = $1', ['done'])).toEqual([{ item_id: 'b' }]);
    expect(await me.value('select body from entry_notes')).toBe('Mine');
    await refused(send(me, id, ...Array.from({ length: 1001 }, () => ({ k: 'entry', i: 'b', s: 1, f: {} }))), 'too_much_at_once');
  });

  // Seed 40132 of the random runs: an example said later, or first, by a device that knew nothing of the note hid it.
  test('an example over what somebody wrote', async () => {
    const t = now() - 60_000;
    const example = async (i: string) => (await db.admin.value('select data from private.sync_own where tracker_id = $1 and id = $2', [id, i])) ?? {};
    await send(me, id, { k: 'own', i: 'a', s: t, f: { ex: true } });
    expect(await example('a')).not.toHaveProperty('ex');
    await send(me, id, { k: 'own', i: 'b', s: t, f: { ex: true } });
    expect(await example('b')).toHaveProperty('ex');
    await send(me, id, { k: 'note', i: 'b', s: t - 10, f: { note: { t: 'Mine too' } } });
    expect(await example('b')).not.toHaveProperty('ex');
    await all(phone);
    expect(phone.entry('l', 'b')).toMatchObject({ status: 'todo', note: 'Mine too' });
    // Taken back in one go, it is the example that it was.
    await send(me, id, { k: 'own', i: 'b', s: t + 20, f: { ex: true } }, { k: 'note', i: 'b', s: t + 20, f: { note: null } });
    expect(await example('b')).toHaveProperty('ex');
  });

  // Seed 10341 of the random runs: a copy of an old rating, put in a blank by the app, won over one just given.
  test('a copy the app put in a blank, over anything that somebody said there', async () => {
    const t = now() - 60_000;
    const note = (s: number, text: string | null) => ({ k: 'note', i: 'b', s, f: { note: text && { t: text, c: s < 0 } } });
    const rate = (s: number, band: string) => ({ k: 'rated', i: 'b', s, f: { rated: { s: band, a: null, c: s < 0 } } });
    const there = async () => [await me.value(`select body from entry_notes where item_id = 'b'`), await me.value(`select sentiment from entries where item_id = 'b'`)];
    await send(me, id, { k: 'entry', i: 'b', s: t, f: { done: '2026-01-01T00:00:00Z' } });
    // Where there is nothing it is taken, and not twice.
    await send(me, id, note(-t - 50, 'Copied'), rate(-t - 50, 'meh'));
    await send(me, id, note(-t - 60, 'Copied again'), rate(-t - 60, 'liked'));
    expect(await there()).toEqual(['Copied', 'meh']);
    // What was said before the copy was made, and arrives after it, stands. So it does the other way round.
    await send(me, id, note(t + 10, 'Said'), rate(t + 10, 'loved'));
    await send(me, id, note(-t - 90, 'Copied'), rate(-t - 90, 'meh'));
    expect(await there()).toEqual(['Said', 'loved']);
    // One that was made before the note was deleted does not bring it back.
    await send(me, id, note(t + 200, null));
    await send(me, id, note(-t - 100, 'Copied'));
    expect((await there())[0] ?? null).toBeNull();
  });

  test('a stamp from the future, to be the last word for good', async () => {
    await send(me, id, { k: 'list', i: '', s: 9e15, f: { title: 'For ever' } });
    await new Promise((done) => setTimeout(done, 5));
    phone.editList('l', { title: 'After it' });
    phone.clock.last = 0;
    await all(phone);
    expect(await me.value('select c.title from collections c join trackers t on t.collection_id = c.id where t.id = $1', [id])).toBe('After it');
  });

  test('somebody who is not signed in, or has not finished signing up', async () => {
    for (const [name, args] of [['sync_look(null, $1)', ['{}']], ['sync_home(1, $1)', ['[]']], ['sync_drop_list($1, 1)', ['l']]] as const) {
      await refused(db.anon.run(`select ${name}`, [...args]), 'permission denied');
      await refused(w.newt.run(`select ${name}`, [...args]), 'not_signed_in');
    }
    await refused(me.run('select * from private.sync_things'), 'permission denied');
    await refused(me.run('select private.sync_mark($1, $2, $3, $4)', [id, me.id, 'list', '']), 'permission denied');
    await refused(me.run('select private.sync_name($1, $2)', [me.id, id]), 'permission denied');
  });

  test('anything kept of an account that is gone', async () => {
    await db.admin.run('delete from auth.users where id = $1', [me.id]);
    for (const table of ['sync_shelf', 'sync_own', 'sync_homes']) expect(await db.admin.rows(`select * from private.${table} where user_id = $1`, [me.id])).toEqual([]);
    expect(await db.admin.rows('select * from private.sync_things where tracker_id = $1 or person = $2', [id, me.id])).toEqual([]);
  });
});
