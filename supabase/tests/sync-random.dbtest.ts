/**
 * Many random changes, on two devices each of two people who share a list, while messages
 * are lost, sent twice, held up and overtaken. However it goes, all of them must end the
 * same as each other and as the server, with nothing lost. SEEDS=500 for a longer run, and
 * SEED=17 for one of them again.
 */
import { addItem, setDue } from '@/core';
import { partsOf } from '@/services/sync/fields';
import { oneOf } from '@/services/sync/record';
import type { Key } from '@/services/sync/types';

import { addPerson, befriend, startDatabase, type TestDatabase } from './harness';
import { listOf, plain, Phone, type Fault } from './sync.device';

let db: TestDatabase;
beforeAll(async () => {
  db = await startDatabase();
});
afterAll(() => db.close());

/** The same numbers every time for the same seed. */
function chance(seed: number) {
  let state = seed * 2654435761 + 1;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, upTo: (n: number) => Math.floor(next() * n), pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]! };
}

/** The last thing that was said about each part, whoever said it. */
type Said = Map<string, { stamp: number; value: unknown; isCopy: boolean }[]>;
const WATCHED = /^(note\.note|entry\.done|entry\.due|rated\.rated|item\.title|visit\.new|item\.new|list\.title):/;

const shuffled = <T>(list: readonly T[], next: () => number): T[] => list.map((one) => ({ one, at: next() })).sort((a, b) => a.at - b.at).map(({ one }) => one);
let people = 1000;
/** How often something was found kept, to know that it was looked for. */
const kept = { words: 0 };

async function run(seed: number) {
  const { next, upTo, pick } = chance(seed);
  const olive = await addPerson(db, ++people, `o${people}`);
  const gemma = await addPerson(db, ++people, `g${people}`);
  await befriend(olive, gemma);
  const phones = [new Phone(db, olive.id, upTo(200_000) - 100_000, seed % 2 === 0), new Phone(db, olive.id, upTo(5000)), new Phone(db, gemma.id, -upTo(3_600_000)), new Phone(db, gemma.id)];
  const [a, b, c, d] = phones as [Phone, Phone, Phone, Phone];
  // What a device makes of the server's clock is out by the time an answer takes, which here is longer
  // than the time between two changes. To know which was the later, each is told exactly.
  for (const { clock } of phones) {
    const wrong = clock.now() - Date.now();
    clock.heard = () => { clock.offset = -wrong; clock.last = Math.min(clock.last, Date.now()); };
  }
  const sync = async (phone: Phone) => phone.sync();
  a.make(listOf('home', ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']));
  a.make(listOf('mine', ['m1', 'm2', 'm3', 'm4'], { kind: pick(['queue', 'set', 'checklist'] as const) }));
  await sync(a);
  const group: string = await olive.value(`select create_group('Us')`);
  await olive.run('select invite_to_group($1, $2)', [group, gemma.id]);
  await gemma.run('select accept_group_invite($1)', [group]);
  const G: string = await olive.value('select share_list_with_group($1, $2)', [a.trackerOf('home'), group]);
  if (seed % 3 !== 0) await gemma.run('select keep_personal_copy($1)', [G]);
  for (const phone of phones) expect(await sync(phone)).toBe(true);

  const said: Said = new Map();
  /** Lists made on the way and not deleted since, and whose they are. */
  const lists = new Map<string, string>();
  let made = 0;
  const doing: string[] = [];
  const facts = chance(seed + 7);
  /** Things whose second line somebody wrote, and when. */
  const lines = new Map<string, { at: number; text: string; who: string }>();
  /** What the branch lists-easier does to a thing. What is looked up says which name it was looked up for. */
  const lookup = (phone: Phone) => {
    const id = facts.pick(Object.keys(phone.lists.lists));
    const items = phone.items(id).slice(0, 3);
    if (items.length === 0) return;
    const item = facts.pick(items);
    const what = facts.upTo(10);
    const name = `for:${plain(item.title)}`;
    if (what < 4) {
      const found = { ...(facts.next() < 0.6 && { subtitle: name }), facts: { art: name, ...(facts.next() < 0.6 && { [facts.pick(['year', 'country'])]: name }) } };
      const put = phone.fillIn(id, item.id, found);
      if (facts.next() < 0.15) phone.fillIn(id, item.id, put, true);
    } else if (what < 7) phone.rename(id, item.id, facts.next() < 0.3 ? `The ${item.title}!` : `Name ${made++}`);
    else if (what < 9) {
      const text = `Mine ${made++}`;
      phone.subtitle(id, item.id, text);
      lines.set(`${phone.lists.meta[id]!.sync?.id} ${item.id}`, { at: phone.clock.last, text, who: phone.who });
    } else phone.editItem(id, item.id, { facts: { ...item.facts, area: `Mine ${made++}` } });
  };
  const record = (phone: Phone, id: string, before: Readonly<Record<Key, number>>) => {
    // What was written down of that, to see what becomes of it.
    const after = phone.lists.meta;
    for (const [listId, { sync: now }] of Object.entries(after)) {
      if (!now) continue;
      for (const [key, stamp] of Object.entries(now.dirty)) {
        if ((listId === id && before[key] === stamp) || (!WATCHED.test(key) && !key.startsWith('item.gone') && !key.startsWith('visit.gone'))) continue;
        // An example's rating is nobody's.
        if (key.startsWith('rated.') && phone.entry(listId, partsOf(key).id)?.from === 'example') continue;
        const name = `${now.id} ${/^(note|visit|rated)/.test(key) ? phone.who : ''} ${key}`;
        const list = said.get(name) ?? [];
        const value = valueOf(phone, listId, key);
        // A group's copy of what is written on somebody's own list goes when they make that private.
        const word = key.startsWith('note.') ? 'note' : key.startsWith('rated.') ? 'sentiment' : null;
        const isCopy = word !== null && phone.entry(listId, partsOf(key).item)?.copied?.includes(word) === true;
        if (!list.some((one) => one.stamp === stamp && one.value === value)) said.set(name, [...list, { stamp, value, isCopy }]);
      }
    }
  };
  /** Much writing on the group's list, and much taking off it, often of things that are on nobody's own. */
  const onGroup = (phone: Phone) => {
    const own = phone.lists.meta[G]?.personalId;
    const id = own && facts.next() < 0.2 ? own : G;
    if (!phone.lists.lists[id]) return;
    const items = phone.items(id);
    const typed = items.filter((one) => one.id.startsWith('n'));
    const item = items.length > 0 ? facts.pick(typed.length > 0 && facts.next() < 0.7 ? typed : items).id : null;
    const what = facts.next();
    doing.push(`${phones.indexOf(phone)} on the group's ${what.toFixed(2)} ${id.slice(0, 8)} ${item}`);
    if (what < 0.25) phone.edit(id, (tracker) => addItem(tracker, { id: `n${made}`, title: `New ${made++}` }));
    else if (!item) return;
    else if (what < 0.5) phone.note(id, item, facts.next() < 0.1 ? '' : `Note ${seed}.${made++} by ${phones.indexOf(phone)}`);
    else if (what < 0.6) phone.tick(id, item, new Date(Date.UTC(2026, facts.upTo(11), 1 + facts.upTo(28))));
    else if (what < 0.8) {
      phone.tick(id, item, new Date(Date.UTC(2026, facts.upTo(11), 1 + facts.upTo(28))));
      phone.rate(id, item, facts.pick(['loved', 'liked', 'meh'] as const), facts.upTo(3));
    } else if (id === G || facts.next() < 0.2) phone.takeOff(id, item);
  };
  const act = (phone: Phone) => {
    if (seed >= KEEPS && facts.next() < 0.6) {
      onGroup(phone);
      return record(phone, '', {});
    }
    if (seed >= LOOKUPS && seed < KEEPS && facts.next() < 0.6) {
      lookup(phone);
      return record(phone, '', {});
    }
    const id = pick(Object.keys(phone.lists.lists));
    const one = oneOf(phone.lists, id)!;
    const items = phone.items(id);
    const item = items.length > 0 ? pick(items).id : null;
    const before = one.meta.sync?.dirty ?? {};
    const what = upTo(20);
    const who = phones.indexOf(phone);
    doing.push(`${who} ${what} ${id.slice(0, 8)} ${item}`);
    if (what < 5 && item) phone.tick(id, item, new Date(Date.UTC(2026, upTo(11), 1 + upTo(28))));
    else if (what < 7 && item) phone.untick(id, item);
    else if (what < 9 && item) phone.note(id, item, next() < 0.2 ? '' : `Note ${seed}.${made++} by ${who}`);
    else if (what < 11 && item) phone.rate(id, item, pick(['loved', 'liked', 'meh'] as const), upTo(3));
    else if (what === 11) phone.edit(id, (tracker) => ({ ...tracker, customItems: [...tracker.customItems, { id: `n${made}`, title: `New ${made++}` }], queue: [...tracker.queue, `n${made - 1}`] }));
    else if (what === 12 && item && next() < 0.5) {
      const typed = one.tracker.customItems.some((typed) => typed.id === item);
      if (typed || one.meta.origin === 'own') phone.takeOff(id, item);
    } else if (what === 13 && one.tracker.customItems.length > 0) {
      const { id: typed } = pick(one.tracker.customItems);
      phone.edit(id, (tracker) => ({ ...tracker, customItems: tracker.customItems.map((one) => (one.id === typed ? { ...one, title: `Named ${made++}`, tags: [`t${upTo(3)}`] } : one)) }));
    } else if (what === 14) phone.edit(id, (tracker) => ({ ...tracker, queue: shuffled(tracker.queue, next) }));
    else if (what === 15 && item) {
      phone.edit(id, (tracker) => {
        const entry = tracker.entries[item];
        if (entry?.status !== 'done') return setDue(tracker, item, `2027-01-${10 + upTo(18)}`);
        const visits = next() < 0.3 && entry.visits ? entry.visits.slice(1) : [...(entry.visits ?? []), { id: `v${made}`, at: new Date(Date.UTC(2026, 11, 1, 0, 0, made++)).toISOString(), note: `Again ${made}` }];
        const { visits: _was, ...rest } = entry;
        return { ...tracker, entries: { ...tracker.entries, [item]: { ...rest, ...(visits.length > 0 && { visits }) } } };
      });
    } else if (what === 16 && one.meta.visibility !== 'group') phone.editMeta(id, next() < 0.5 ? { archived: next() < 0.5 } : { visibility: pick(['private', 'groups', 'friends'] as const) });
    else if (what === 17) phone.editList(id, { title: `Called ${made++}` });
    else if (what === 18) {
      if (next() < 0.5) {
        lists.set(`list-${made}`, phone.who);
        phone.make(listOf(`list-${made++}`, ['z1', 'z2']));
      }
      else phone.pins = phone.pins.includes(id) ? phone.pins.filter((one) => one !== id) : [...phone.pins, id];
    } else if (what === 19 && id.startsWith('list-') && next() < 0.5) {
      lists.delete(id);
      phone.drop(id);
    }
    record(phone, id, before);
  };

  const fault = (): Fault => {
    const n = next();
    return n < 0.12 ? 'lost' : n < 0.24 ? 'answer-lost' : n < 0.32 ? 'twice' : n < 0.42 ? 'late' : null;
  };
  phones.forEach((phone) => { phone.fault = fault; });
  // In some runs she leaves the group half-way, with whatever her devices have not sent yet.
  const typed = new Set<string>();
  let linkedThen = false;
  const leavesAt = seed % 5 === 0 ? 15 + upTo(25) : -1;
  for (let step = 0; step < 45; step += 1) {
    if (step === leavesAt) {
      [c, d].forEach((one) => Object.keys(one.lists.meta[G]?.sync?.dirty ?? {}).forEach((key) => { if (key.startsWith('item.new:')) typed.add(key.slice(9)); }));
      linkedThen = [c, d].some((phone) => phone.lists.meta[G]?.personalId);
      await gemma.run('select leave_group($1)', [group]);
    }
    const phone = pick(phones);
    const n = next();
    if (n < 0.7) act(phone);
    else if (n < 0.95) await sync(phone);
    else if (n < 0.97) phone.open();
    // Somebody comes back to it while it is still under way.
    else await Promise.all([sync(phone), Promise.resolve().then(() => act(phone))]);
    const held = pick(phones).late;
    if (held.length > 0 && next() < 0.3) await held.splice(upTo(held.length), 1)[0]!();
  }

  phones.forEach((phone) => { phone.fault = () => null; });
  for (const phone of shuffled(phones, next)) {
    await sync(phone);
    for (const held of shuffled(phone.late, next)) await held();
  }
  for (let time = 0; time < 3; time += 1) for (const phone of phones) expect(await sync(phone)).toBe(true);
  for (const phone of phones) {
    expect(phone.waiting()).toEqual([]);
    expect(phone.engine.refused()).toEqual([]);
  }

  // The same on both, and the same as somebody would have who had nothing.
  expect(b.view(false)).toEqual(a.view(false));
  expect(d.view(false)).toEqual(c.view(false));
  for (const [person, phone] of [[olive, a], [gemma, c]] as const) {
    const fresh = new Phone(db, person.id);
    expect(await sync(fresh)).toBe(true);
    expect(fresh.view(false)).toEqual(phone.view(false));
  }
  for (const phone of [a, c]) {
    for (const id of Object.keys(phone.view(false)).filter((one) => one !== G)) {
      const rows = await db.admin.rows('select i.id, i.title from items i join trackers t on t.collection_id = i.collection_id where t.id = $1', [phone.trackerOf(id)]);
      expect(rows.map((row) => `${row.id} ${row.title}`).sort()).toEqual(phone.items(id).map((one) => `${one.id} ${one.title}`).sort());
      const done = await db.admin.rows(`select item_id from entries where tracker_id = $1 and status = 'done' order by 1`, [phone.trackerOf(id)]);
      expect(done.map((row) => row.item_id).sort()).toEqual(phone.done(id));
    }
  }
  // Nothing is there twice, and no list is missing or has another beside it that no device shows.
  for (const phone of [a, c]) {
    for (const [id, { tracker }] of Object.entries(phone.lists.lists).map(([id]) => [id, oneOf(phone.lists, id)!] as const)) {
      const once = (what: string, ids: string[]) => expect({ seed, id, what, ids }).toEqual({ seed, id, what, ids: [...new Set(ids)] });
      once('things', phone.items(id).map((item) => item.id));
      once('ratings', Object.values(tracker.ratings).flat());
      once('order', tracker.queue);
      for (const entry of Object.values(tracker.entries)) once('visits', (entry.visits ?? []).map((visit) => visit.id));
    }
    const theirs = Object.keys(phone.view(false)).filter((id) => id !== G);
    expect({ seed, lists: Number(await db.admin.value('select count(*) from trackers where owner_id = $1', [phone.who])) }).toEqual({ seed, lists: theirs.length });
    for (const [id, who] of lists) if (who === phone.who) expect(theirs).toContain(id);
  }
  // Something taken off the group's list, by whichever of them: what either of them wrote about it or gave it is on their own.
  for (const phone of [a, c]) {
    const own = phone.lists.meta[G]?.personalId;
    if (!own || (leavesAt >= 0 && phone === c)) continue;
    const there = new Set(phone.items(G).map((one) => one.id));
    const L = phone.trackerOf(own);
    const both = (key: Key) => [`${G} ${phone.who} ${key}`, `${L} ${phone.who} ${key}`].flatMap((name) => said.get(name) ?? []).filter(({ stamp }) => stamp > 1);
    for (const item of new Set([...said.keys()].flatMap((name) => (name.startsWith(`${G} ${phone.who} `) ? [partsOf(name.slice(name.lastIndexOf(' ') + 1)).item] : [])))) {
      // Not if they took it off their own list: that is final.
      if (there.has(item) || said.has(`${L}  item.gone:${item}`)) continue;
      for (const key of [`note.note:${item}`, `rated.rated:${item}`]) {
        const all = both(key);
        const last = Math.max(...all.map(({ stamp }) => stamp));
        const latest = all.filter(({ stamp }) => last - stamp <= 4).map(({ value }) => value);
        // The last that they did was to clear it. And a rating goes with its tick.
        if (latest.length === 0 || latest.includes(undefined)) continue;
        if (key.startsWith('rated') && [G, L].some((list) => (said.get(`${list}  entry.done:${item}`) ?? []).some(({ value }) => value === undefined))) continue;
        // What they gave it on their own list itself is never replaced, if only the group's is later. A copy there is. (Seed 2040114.)
        const given = key.startsWith('rated') ? (said.get(`${L} ${phone.who} ${key}`) ?? []).filter(({ stamp, isCopy }) => stamp > 1 && !isCopy) : [];
        const lastGiven = Math.max(...given.map(({ stamp }) => stamp));
        latest.push(...given.filter(({ stamp, value }) => lastGiven - stamp <= 4 && value !== undefined).map(({ value }) => value));
        kept.words += 1;
        const now = valueOf(phone, own, key) ?? null;
        const isKept = latest.some((value) => (key.startsWith('note') ? String(now).includes(String(value)) : now === value));
        expect({ seed, key, latest, now, isKept }).toEqual({ seed, key, latest, now, isKept: true });
      }
    }
  }
  // What was looked up is for the name that the thing has, and `looked` names that and nothing else.
  if (seed >= LOOKUPS && seed < KEEPS) {
    for (const phone of [a, c]) {
      for (const [id, { sync: of }] of Object.entries(phone.lists.meta)) {
        for (const { id: item, title, subtitle, facts: known } of phone.items(id)) {
          const about = Object.entries({ ...known, ...(subtitle && { subtitle }) }).filter(([key]) => key !== 'looked');
          const found = about.filter(([, value]) => String(value).startsWith('for:'));
          const looked = String(known?.looked ?? '').split(' ').filter(Boolean).sort();
          const text = { seed, id, item, title, about };
          expect({ ...text, looked }).toEqual({ ...text, looked: found.map(([key]) => key).sort() });
          expect({ ...text, names: found.map(([, value]) => value) }).toEqual({ ...text, names: found.map(() => `for:${plain(title)}`) });
          const line = lines.get(`${of?.id} ${item}`);
          // What she had not sent when she left is not the group's any more: then it is on the copy that she kept.
          // Not if somebody took it off, on whichever device: that is final.
          // With a list of her own to go with the group's there is no such copy, and her own things are as she has them.
          const left = leavesAt >= 0 && id === G && line?.who === gemma.id;
          if (left && (linkedThen || [...said.keys()].some((name) => name.endsWith(` item.gone:${item}`)))) continue;
          const there = subtitle?.startsWith('Mine') || (left && Object.keys(c.lists.lists).some((own) => c.items(own).some((one) => one.id === item && one.subtitle?.startsWith('Mine'))));
          if (line) expect({ ...text, line, mine: there }).toEqual({ ...text, line, mine: true });
        }
      }
    }
  }
  // What the group shares, for both.
  const shared = (phone: Phone) => ({ items: phone.items(G).map(({ id, title }) => [id, title]), done: phone.done(G), queue: phone.lists.trackers[G]!.queue, title: phone.lists.lists[G]!.title });
  if (leavesAt < 0) expect(shared(c)).toEqual(shared(a));
  else {
    expect(Object.keys(c.lists.lists)).not.toContain(G);
    // What she wrote on the group's list is on one of her own.
    const hers = JSON.stringify(c.lists);
    const off = new Set([...said.keys()].flatMap((name) => (name.includes(' item.gone:') ? [name.slice(name.indexOf('item.gone:') + 10)] : [])));
    for (const id of typed) if (!off.has(id)) expect({ seed, id, there: Object.keys(c.lists.lists).some((list) => c.items(list).some((one) => one.id === id)) }).toEqual({ seed, id, there: true });
    for (const [name, all] of said) {
      if (!name.startsWith(`${G} ${gemma.id} note.`)) continue;
      // Or what she wrote there instead since, which then has to be.
      const field = name.slice(name.lastIndexOf(' '));
      const each = [...said].flatMap(([other, more]) => (other.endsWith(`${gemma.id}${field}`) ? more : [])).concat(all);
      const { value, stamp } = each.reduce((last, one) => (one.stamp >= last.stamp ? one : last));
      // Which of two was last cannot be told if they were said within a few thousandths of a second.
      if (each.some((one) => stamp - one.stamp <= 4 && one.value && one.value !== value && hers.includes(String(one.value)))) continue;
      const item = name.slice(name.indexOf(':') + 1);
      // Or she took the thing off her own list since, and what was on it with it. A later tick puts the thing back, not the note.
      if (linkedThen && [...said].some(([other, more]) => other.endsWith(` item.gone:${item}`) && !other.startsWith(G) && more.some((one) => one.stamp >= stamp - 4))) continue;
      if (value && c.lists.lists && Object.keys(c.lists.lists).some((id) => c.items(id).some((one) => one.id === item))) expect({ seed, name, value, there: hers.includes(String(value)) }).toEqual({ seed, name, value, there: true });
    }
  }

  // And nothing that was said last is missing.
  // What was on a device before it knew the account is said when it is first sent, as is the day of an example taken over.
  for (const one of phones) {
    for (const { args } of one.asked.filter(({ name }) => name === 'sync_list')) {
      for (const { k, i, s: stamp, f } of args.p_changes) {
        const name = `${args.p_tracker}  entry.done:${i}`;
        if (k === 'entry' && f.done !== undefined) said.set(name, [...(said.get(name) ?? []), { stamp, value: f.done ?? undefined, isCopy: false }]);
      }
    }
  }
  const gone = new Set<string>();
  for (const [name] of said) {
    const [list, , ...key] = name.split(' ');
    if (key.join(' ').startsWith('item.gone:')) gone.add(`${list} ${key.join(' ').slice(10)}`);
  }
  for (const [name, all] of said) {
    const [list, who, ...rest] = name.split(' ');
    const key = rest.join(' ');
    const phone = !who || who === olive.id ? (a.engine.listIdOf(list!) ? a : c) : c;
    const id = phone.engine.listIdOf(list!);
    const { kind, item } = partsOf(key);
    if (!id || (leavesAt >= 0 && (phone === c || id === G)) || key.startsWith('item.gone') || gone.has(`${list} ${item}`)) continue;
    // A group's tick reaches a person's own as well, by rules of its own: that they agree is all that is asked here.
    const reached = kind === 'entry' && id !== G && phone.lists.meta[G]?.personalId === id ? said.get(`${G}  ${key}`) ?? [] : [];
    // But what they said on their own after that stays.
    if (Math.max(...reached.map(({ stamp }) => stamp)) >= Math.max(...all.map(({ stamp }) => stamp)) - 4) continue;
    // A rating goes when its tick is taken back, and a day to do it by is only for what is still to do.
    const isDone = phone.entry(id, item)?.status === 'done';
    const unticked = [list, G].some((where) => (said.get(`${where}  entry.done:${item}`) ?? []).some(({ value }) => value === undefined));
    if (kind === 'rated' && (!isDone || unticked)) continue;
    if (key.startsWith('entry.due') && isDone) continue;
    if (kind === 'visit' && said.has(name.replace('visit.new', 'visit.gone'))) continue;
    if (key.startsWith('visit.gone')) continue;
    if (kind === 'item' && key.startsWith('item.new')) {
      expect({ seed, name, there: phone.items(id).some((one) => one.id === item) }).toEqual({ seed, name, there: true });
      continue;
    }
    const last = Math.max(...all.map(({ stamp }) => stamp));
    // What they said of it on the group's list after that, or at the same moment as near as can be told, came here when the
    // thing was taken off that one. That it did is asked above.
    if ((kind === 'note' || kind === 'rated') && phone.lists.meta[G]?.personalId === id && gone.has(`${G} ${item}`)
      && Math.max(...(said.get(`${G} ${phone.who} ${key}`) ?? []).map(({ stamp }) => stamp)) >= last - 4) continue;
    // Within a few thousandths of a second the devices' clocks cannot say which was first.
    // Copies that the app filled a blank with have no time. Whichever came first is there, if nobody said anything.
    const latest = all.filter(({ stamp }) => last < 0 || last - stamp <= 4);
    const either: unknown[] = latest.map(({ value }) => value ?? null);
    // Where the last thing said was to take it off, a copy that was made after that may have filled the blank.
    // And where nobody said anything but there was a copy, a later one may have taken its place.
    if (last > 0 && (either.includes(null) || latest.every(({ isCopy }) => isCopy))) (either as unknown[]).push(...all.filter(({ stamp }) => -stamp > last).map((one) => one.value ?? null));
    const value = valueOf(phone, id, key) ?? null;
    const own = id === G ? phone.lists.meta[id]?.personalId : phone.lists.meta[G]?.personalId === id ? G : undefined;
    // Cleared on this one only, where the other had it still: a tick puts what is on that one here again, as a copy.
    // That it is right on the other is asked for that one.
    if (own && kind === 'note' && either.includes(null) && value !== null && phone.entry(id, item)?.copied?.includes('note') && valueOf(phone, own, key) === value) continue;
    if (latest.some(({ isCopy }) => isCopy) && !either.includes(value)) {
      // The group's copy of it went when their own list was made private, or became what they said on that one since.
      // Either way their own list has the last thing that they said, on whichever of the two.
      const wrote = own ? said.get(`${phone.lists.meta[own]?.sync?.id} ${phone.who} ${key}`) ?? [] : [];
      // Unless they took the thing itself off their own list, and what they had written on it with it.
      if (own && value === null && gone.has(`${phone.lists.meta[own]?.sync?.id} ${item}`) && !phone.items(own).some((one) => one.id === item)) continue;
      // Or took back the tick there, with which its rating goes.
      if (own && value === null && kind === 'rated' && (said.get(`${phone.lists.meta[own]?.sync?.id}  entry.done:${item}`) ?? []).some((one) => one.value === undefined)) continue;
      const both = [...all, ...wrote];
      const ofLate = Math.max(...both.map((one) => one.stamp));
      const fine = both.filter(({ stamp }) => ofLate - stamp <= 4).map((one) => one.value ?? null);
      const there = own ? valueOf(phone, own, key) ?? null : null;
      expect({ seed, name, own, there, all, wrote }).toEqual({ seed, name, own, all, wrote, there: expect.toBeOneOf(fine) });
      expect({ seed, name, value }).toEqual({ seed, name, value: value === null ? null : there });
      continue;
    }
    expect({ seed, name, value: valueOf(phone, id, key) ?? null, either, all }).toEqual({ seed, name, either, all, value: expect.toBeOneOf(either) });
  }
  return doing;
}

function valueOf(phone: Phone, id: string, key: Key): unknown {
  const { kind, field, item } = partsOf(key);
  const entry = phone.entry(id, item);
  if (kind === 'note') return entry?.note;
  if (kind === 'rated') return entry?.sentiment;
  if (field === 'due') return entry?.due?.on;
  if (field === 'done') return entry?.status === 'done' && entry.from !== 'example' ? entry.doneAt : undefined;
  if (kind === 'visit') return entry?.visits?.some((visit) => key.endsWith(`/${visit.id}`));
  if (kind === 'list') return phone.lists.lists[id]?.title;
  return phone.items(id).find((one) => one.id === item)?.title;
}

expect.extend({
  toBeOneOf(received: unknown, either: unknown[]) {
    return { pass: either.some((one) => this.equals(one, received)), message: () => `${String(received)} is none of ${JSON.stringify(either)}` };
  },
});
declare global {
  namespace jest {
    interface Expect { toBeOneOf(either: unknown[]): any }
    interface Matchers<R> { toBeOneOf(either: unknown[]): R }
  }
}

const only = process.env.SEED ? [Number(process.env.SEED)] : null;
/**
 * Runs that once ended differently, or lost something. Always done again.
 * 1050: a note was lost on leaving a group, because an older one was sent with a new time on it.
 * 26: a group's copy of a note goes when their own list is made private; the note itself is still there.
 * 30, 36, 52, 59, 95, 105, 115, 145, 170: whose doing a tick was, once the group's list had gone.
 * 7246, 7293: a list deleted just after the app was opened came back, because nobody was listening yet.
 * 7798: the test took an example's rating for somebody's.
 * 10341: a copy of an old rating, put in a blank by the app, won over one just given.
 * 30260: a note not sent before she left, whose copy on her own list gave way to an older one.
 * 40132: a note written where the account did not know yet that there was an example, which then hid it.
 * 50757, 61044: a device that missed an untick took somebody else's later tick for the person's own.
 * 60535: two notes put together when she left had the time of leaving, and won over a later one.
 * 90272: a copy on the group's list stayed as the note had been before it was changed.
 * 120730: a note from the group's list, there only as a copy once she had left, gave way to an older one sent late.
 * 130244, 130498: a note that came with an example took the place of the person's own, or was put to it.
 * 170378: the test did not know that a rating goes with its tick, and then its copy.
 * 732065: the test forgot that a tick puts back a thing she had taken off, without what was written on it.
 * 71116: an untouched example took the place of a note, on a list whose first sending had been cut short.
 * 50356, 60485, 71159, 120569, 140426, 160577: the test did not allow a copy made after a note was cleared, nor two notes in the same instant.
 * 40365: words shared with a thing that had just been taken off the group's list.
 * 1000041: a second line somebody wrote was refused, because their change to the facts just after it was sent first.
 * 1000114: a thing of the app's own that had not got there was sent as if said now, and hid a line written before.
 * 1000409: the second line looked up for the old name stayed under the new one.
 * 1010066: facts of which none were left, beside no facts.
 * 1010320, 1010346: a second line looked up before the list was first sent did not get to the other devices.
 * 1020812: a second line looked up before the list was first sent went as if somebody had written it.
 * 1040268: when one change to a thing was refused, the others to it in the same call were passed over, and the device was not told.
 * 1000320, 1000455: the test forgot that she had taken the thing off herself.
 * 1227: a new device put a note on the group's list that the others had not.
 * The rest were mistakes in what this test expected.
 */
/** From this seed on, things are looked up, renamed and written on as well. */
const LOOKUPS = 1_000_000;
/** And from this one on, the group's list is written on a great deal, and things taken off it, in place of that. */
const KEEPS = 2_000_000;
const ONCE_FAILED = [25, 26, 30, 36, 52, 59, 95, 105, 115, 134, 145, 170, 300, 395, 450, 1050, 1227, 5081, 5209, 5422, 7246, 7293, 7798, 10341, 30260, 40132, 40365, 50356, 50757, 60485, 60535, 61044, 71116, 71159, 90272, 120569, 120730, 130244, 130498, 140426, 160577, 170378, 732065, 1000041, 1000114, 1000320, 1000409, 1000455, 1010066, 1010320, 1010346, 1020812, 1040268];
const first = Number(process.env.FROM ?? 0) + 1;
const more = first < LOOKUPS ? [LOOKUPS, KEEPS].flatMap((from) => Array.from({ length: 30 }, (_, at) => from + at)) : [];
const seeds = only ?? [...new Set([...ONCE_FAILED, ...more, ...Array.from({ length: Number(process.env.SEEDS ?? 100) }, (_, at) => first + at)])];
const failed: string[] = [];
test(`${seeds.length} random runs all end the same everywhere`, async () => {
  const began = Date.now();
  for (const seed of seeds) {
    try {
      await run(seed);
    } catch (error) {
      failed.push(`seed ${seed}: ${(error as Error).message.replace(/\x1b\[[0-9;]*m/g, '').slice(0, 1200)}`);
      if (failed.length >= 4) break;
    }
  }
  if (!only) expect(kept.words).toBeGreaterThan(0);
  if (failed.length > 0) throw new Error(`${failed.length} failed in ${Date.now() - began} ms\n\n${failed.join('\n\n')}`);
}, 1_200_000);
