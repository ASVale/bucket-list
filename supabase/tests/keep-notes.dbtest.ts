/** What people wrote about a thing that is taken off a group's list: kept on their own, for them alone. */
import { addItem } from '@/core';

import { addPerson, befriend, refused, startDatabase, type Actor, type TestDatabase } from './harness';
import { listOf, Phone } from './sync.device';

let db: TestDatabase;
let people = 700;
/** Olive, who takes things off, and Gemma, who wrote about them. */
let olive: Actor;
let gemma: Actor;
let group: string;
let shared: string;
/** Olive's device, and Gemma's two. */
let hers: Phone;
let phone: Phone;
let pad: Phone;

const person = () => addPerson(db, ++people, `person${people}`);
/** Until nobody has anything left to say. */
async function all(...phones: Phone[]) {
  for (let time = 0; time < 3; time += 1) for (const one of phones) expect(await one.sync()).toBe(true);
  for (const one of phones) expect(one.waiting()).toEqual([]);
}
const wait = () => new Promise((done) => setTimeout(done, 20));

beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  [olive, gemma] = [await person(), await person()];
  await befriend(olive, gemma);
  group = await olive.value(`select create_group('Us')`);
  await olive.run('select invite_to_group($1, $2)', [group, gemma.id]);
  await gemma.run('select accept_group_invite($1)', [group]);
  hers = new Phone(db, olive.id);
  [phone, pad] = [new Phone(db, gemma.id), new Phone(db, gemma.id, 60_000)];
  hers.make(listOf('trip', ['a', 'b', 'c']));
  await all(hers);
  shared = await olive.value('select share_list_with_group($1, $2)', [hers.trackerOf('trip'), group]);
}, 30000);
afterAll(() => db.close());

/** Gemma has a list of her own that is linked to the group's. */
async function linked() {
  await gemma.value('select keep_personal_copy($1)', [shared]);
  await all(hers, phone, pad);
}
const ownOf = (one = phone) => Object.keys(one.lists.lists).find((id) => id !== shared)!;
const onOwn = (one: Phone) => one.items(ownOf(one)).map(({ id }) => id);
/** Olive puts a thing on the group's list that is on nobody's own. */
async function put(id = 'extra') {
  hers.edit(shared, (tracker) => addItem(tracker, { id, title: `The ${id}` }));
  await all(hers, phone, pad);
  expect(onOwn(phone)).not.toContain(id);
}
async function takeOff(id: string) {
  hers.takeOff(shared, id);
  await all(hers);
}

describe('another member', () => {
  beforeEach(linked);

  test('keeps a note and a rating on their own list, which has the thing already', async () => {
    phone.tick(shared, 'a');
    phone.note(shared, 'a', 'Go early');
    phone.rate(shared, 'a', 'loved');
    await all(phone);
    await takeOff('a');
    await all(phone, pad);
    for (const one of [phone, pad]) {
      expect(one.items(shared).map(({ id }) => id)).toEqual(['b', 'c']);
      expect(one.entry(ownOf(one), 'a')).toMatchObject({ status: 'done', note: 'Go early', sentiment: 'loved' });
      expect(onOwn(one)).toEqual(['a', 'b', 'c']);
    }
  });

  test('is given the thing with what they said of it and its tick, if their own list does not have it', async () => {
    await put();
    phone.tick(shared, 'extra', new Date('2026-12-30T12:00:00.000Z'));
    phone.note(shared, 'extra', 'Go early');
    phone.rate(shared, 'extra', 'loved');
    await all(phone);
    await put('silent');
    await takeOff('extra');
    await takeOff('silent');
    await all(phone, pad);
    for (const one of [phone, pad]) {
      expect(onOwn(one)).toEqual(['a', 'b', 'c', 'extra']);
      expect(one.items(ownOf(one)).at(-1)!.title).toBe('The extra');
      expect(one.entry(ownOf(one), 'extra')).toMatchObject({ status: 'done', doneAt: '2026-12-30T12:00:00.000Z', note: 'Go early', sentiment: 'loved' });
    }
  });

  test('does not get back what they took off their own list themselves', async () => {
    phone.note(shared, 'b', 'Too loud');
    await all(phone, pad);
    phone.takeOff(ownOf(), 'b');
    await all(phone, pad);
    await takeOff('b');
    await all(phone, pad);
    for (const one of [phone, pad]) expect(onOwn(one)).toEqual(['a', 'c']);
    // And not from the other device, where a note had not been sent.
    pad.offline = true;
    pad.note(shared, 'c', 'Never sent');
    phone.takeOff(ownOf(), 'c');
    await all(phone);
    await takeOff('c');
    pad.offline = false;
    await all(pad, phone, pad);
    for (const one of [phone, pad]) expect(onOwn(one)).toEqual(['a']);
  });

  test('keeps what is newer on their own list', async () => {
    const own = ownOf();
    phone.link(shared, null);
    phone.tick(shared, 'a');
    phone.note(shared, 'a', 'Old, for the group');
    phone.rate(shared, 'a', 'meh');
    await all(phone);
    await wait();
    phone.tick(own, 'a');
    phone.note(own, 'a', 'New, for me');
    phone.rate(own, 'a', 'loved');
    await all(phone);
    phone.link(shared, own);
    await all(phone, pad);
    await takeOff('a');
    await all(phone, pad);
    for (const one of [phone, pad]) expect(one.entry(ownOf(one), 'a')).toMatchObject({ note: 'New, for me', sentiment: 'loved' });
  });

  // Seed 2040114.
  test('keeps what they gave it on their own list, though they gave it something else on the group’s later', async () => {
    phone.tick(ownOf(), 'a', new Date('2026-12-30T12:00:00.000Z'));
    phone.rate(ownOf(), 'a', 'loved');
    pad.offline = true;
    await wait();
    pad.tick(shared, 'a', new Date('2026-12-30T12:00:00.000Z'));
    pad.rate(shared, 'a', 'meh');
    await all(phone);
    pad.offline = false;
    await all(pad, phone);
    await takeOff('a');
    await all(phone, pad);
    for (const one of [phone, pad]) expect(one.entry(ownOf(one), 'a')!.sentiment).toBe('loved');
  });

  // Seed 2010114 of the random runs: their own list had only a copy of what the first device gave it, and kept that.
  test('keeps the last of two ratings that they gave it on the group’s, from two devices', async () => {
    await put();
    phone.tick(shared, 'a', new Date('2026-12-30T12:00:00.000Z'));
    phone.rate(shared, 'a', 'liked');
    pad.offline = true;
    await wait();
    pad.tick(shared, 'a', new Date('2026-12-30T12:00:00.000Z'));
    pad.rate(shared, 'a', 'loved');
    await all(phone);
    pad.offline = false;
    await all(pad, phone);
    await takeOff('a');
    await all(phone, pad);
    for (const one of [phone, pad]) expect(one.entry(ownOf(one), 'a')!.sentiment).toBe('loved');
  });

  test('keeps what was written offline, and sent only after the thing had gone', async () => {
    await put();
    phone.offline = true;
    phone.tick(shared, 'extra');
    phone.note(shared, 'extra', 'Never sent');
    phone.rate(shared, 'extra', 'liked');
    phone.note(shared, 'a', 'Nor this');
    await takeOff('extra');
    await takeOff('a');
    phone.offline = false;
    await all(phone, pad);
    for (const one of [phone, pad]) {
      expect(one.items(shared).map(({ id }) => id)).toEqual(['b', 'c']);
      expect(one.entry(ownOf(one), 'extra')).toMatchObject({ status: 'done', note: 'Never sent', sentiment: 'liked' });
      expect(one.entry(ownOf(one), 'a')!.note).toBe('Nor this');
    }
    // The group is told none of it.
    await all(hers);
    expect(JSON.stringify([hers.view(), await olive.rows('select * from entry_notes')])).not.toMatch(/Never sent|Nor this/);
  });

  test('on a Private list keeps them there, where nobody else can see that they are', async () => {
    phone.editMeta(ownOf(), { visibility: 'private' });
    await put();
    phone.note(shared, 'extra', 'Go early');
    await all(phone);
    await takeOff('extra');
    await all(phone, pad);
    expect(pad.entry(ownOf(pad), 'extra')!.note).toBe('Go early');
    expect(pad.lists.meta[ownOf(pad)]!.visibility).toBe('private');
    for (const one of [olive, await person()]) {
      for (const table of ['trackers', 'entries', 'entry_notes', 'items', 'collections']) {
        expect(JSON.stringify(await one.rows(`select * from ${table}`))).not.toMatch(new RegExp(`${phone.trackerOf(ownOf())}|Go early|The extra`));
      }
    }
  });

  test('whose own list is full does not stop it, and that list is left as it was', async () => {
    await put();
    phone.note(shared, 'extra', 'Go early');
    await all(phone);
    const own = phone.trackerOf(ownOf());
    await db.admin.run(
      `insert into items (collection_id, id, title, is_custom) select collection_id, 'n' || n, 'N' || n, true from trackers, generate_series(1, 1997) n where trackers.id = $1`, [own]);
    await takeOff('extra');
    expect(await olive.rows(`select i.id from items i join trackers t on t.collection_id = i.collection_id where t.id = $1 and i.id = 'extra'`, [shared])).toEqual([]);
    expect(await db.admin.value('select count(*)::int from items i join trackers t on t.collection_id = i.collection_id where t.id = $1', [own])).toBe(2000);
  });
});

describe('the rest of it', () => {
  test('whoever takes it off keeps their own list as it was, with what they wrote for the group', async () => {
    await linked();
    hers.note('trip', 'a', 'Mine from before');
    hers.note(shared, 'b', 'Said to the group');
    await put();
    hers.note(shared, 'extra', 'Said of this');
    await all(hers);
    for (const id of ['a', 'b', 'extra']) hers.takeOff(shared, id);
    await all(hers);
    const fresh = new Phone(db, olive.id);
    await all(fresh);
    const own = Object.keys(fresh.lists.lists).find((id) => id !== shared)!;
    expect(fresh.items(own).map(({ id }) => id)).toEqual(['a', 'b', 'c', 'extra']);
    expect(['a', 'b', 'extra'].map((id) => fresh.entry(own, id)!.note)).toEqual(['Mine from before', 'Said to the group', 'Said of this']);
    expect(hers.view().trip).toBeDefined();
    expect(['a', 'b', 'extra'].map((id) => hers.entry('trip', id)!.note)).toEqual(['Mine from before', 'Said to the group', 'Said of this']);
  });

  test('somebody with no list of their own linked to it is not given one', async () => {
    await all(hers, phone);
    phone.note(shared, 'a', 'Go early');
    await all(phone);
    await takeOff('a');
    await all(phone, pad);
    for (const one of [phone, pad]) expect(Object.keys(one.lists.lists)).toEqual([shared]);
    expect(await db.admin.rows('select id from trackers where owner_id = $1', [gemma.id])).toEqual([]);
  });

  test('its comments go with it', async () => {
    await linked();
    const say = (item: string) => gemma.run('insert into comments (tracker_id, item_id, body) values ($1, $2, $3)', [shared, item, `On ${item}`]);
    await say('a');
    await say('b');
    await takeOff('a');
    expect(await db.admin.rows('select body from comments where tracker_id = $1', [shared])).toEqual([{ body: 'On b' }]);
  });

  test('so it is when the whole list is taken out, somebody is shown out, or the group goes', async () => {
    for (const end of [
      () => olive.run('delete from trackers where id = $1', [shared]),
      () => olive.run('select remove_group_member($1, $2)', [group, gemma.id]),
      () => olive.run('delete from groups where id = $1', [group]),
    ]) {
      await linked();
      await put();
      phone.note(shared, 'extra', 'Go early');
      await all(phone);
      await end();
      await all(phone, pad);
      for (const one of [phone, pad]) {
        const ids = Object.keys(one.lists.lists).filter((id) => one.entry(id, 'extra')?.note === 'Go early');
        expect(ids).toHaveLength(1);
        expect(one.lists.meta[ids[0]!]!.visibility).not.toBe('group');
      }
      // The same again, with a new group and nothing of Gemma's.
      [gemma] = [await person()];
      await befriend(olive, gemma);
      group = await olive.value(`select create_group('Again')`);
      await olive.run('select invite_to_group($1, $2)', [group, gemma.id]);
      await gemma.run('select accept_group_invite($1)', [group]);
      [phone, pad] = [new Phone(db, gemma.id), new Phone(db, gemma.id, 60_000)];
      await all(hers);
      shared = await olive.value('select share_list_with_group($1, $2)', [hers.trackerOf('trip'), group]);
    }
  });
});

describe('what taking a thing off cannot be used for', () => {
  const ownRows = async (tracker: string) => JSON.stringify(await Promise.all([
    db.admin.rows('select i.* from items i join trackers t on t.collection_id = i.collection_id where t.id = $1 order by i.id', [tracker]),
    ...['entries', 'entry_notes', 'entry_visits', 'private.sync_things', 'private.sync_own'].map((table) =>
      db.admin.rows(`select to_jsonb(x) as x from ${table} x where tracker_id = $1 order by to_jsonb(x)::text`, [tracker])),
  ]));

  test('the two functions behind it cannot be called', async () => {
    await linked();
    const own = phone.trackerOf(ownOf());
    for (const who of [olive, gemma, db.anon]) {
      await refused(who.run('select private.keep_from_thing($1, $2, $3, $4)', [gemma.id, shared, own, 'a']), 'permission denied');
      await refused(who.run(`select private.sync_said($1, $2, 'note', 'a', 'note')`, [own, gemma.id]), 'permission denied');
    }
  });

  test('nothing but the words that person wrote reaches their list, and the one who took it off is told nothing', async () => {
    await linked();
    const own = ownOf();
    phone.note(own, 'b', 'Not for anybody');
    phone.editMeta(own, { visibility: 'private' });
    await all(phone);
    const before = await ownRows(phone.trackerOf(own));
    // Olive's own words on a thing, and things that Gemma said nothing of, are not put on Gemma's list.
    await put('planted');
    await put('left');
    hers.note(shared, 'planted', 'Olive was here');
    hers.tick(shared, 'planted');
    await all(hers);
    await takeOff('planted');
    await takeOff('c');
    expect(await ownRows(phone.trackerOf(own))).toBe(before);

    // The same answer, whether or not somebody has a list that it was kept on.
    const answer = async (item: string) => {
      const at = Date.now();
      const said = await olive.value('select sync_list($1, 0, $2)', [shared, JSON.stringify([{ k: 'item', i: item, s: at, f: { gone: true } }])]);
      expect(JSON.stringify(said)).not.toMatch(new RegExp(`${phone.trackerOf(own)}|Not for anybody|Gemma wrote`));
      return Object.keys(said as object).sort();
    };
    phone.note(shared, 'a', 'Gemma wrote');
    await all(phone);
    const kept = await answer('a');
    const none = await answer('b');
    expect(kept).toEqual(none);
    await all(phone);
    expect(phone.entry(own, 'a')!.note).toBe('Gemma wrote');
    for (const table of ['trackers', 'entries', 'entry_notes', 'items', 'collections']) {
      expect(JSON.stringify(await olive.rows(`select * from ${table}`))).not.toMatch(new RegExp(`${phone.trackerOf(own)}|Gemma wrote|Not for anybody`));
    }
  });

  test('somebody outside the group takes nothing off, and so moves nothing', async () => {
    await linked();
    await put();
    phone.note(shared, 'extra', 'Go early');
    await all(phone);
    const before = await ownRows(phone.trackerOf(ownOf()));
    const outside = await person();
    await outside.run(`delete from items where id = 'extra'`);
    expect(await outside.value('select sync_list($1, 0, $2)', [shared, JSON.stringify([{ k: 'item', i: 'extra', s: Date.now(), f: { gone: true } }])])).toMatchObject({ off: true });
    expect(await ownRows(phone.trackerOf(ownOf()))).toBe(before);
    expect(await olive.rows(`select id from items where id = 'extra'`)).toHaveLength(1);
  });
});
