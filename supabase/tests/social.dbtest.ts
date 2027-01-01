/** Community lists, comments, activity, reports and rewards. */
import { buildWorld, createList, NOBODY, refused, startDatabase, type Actor, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  w = await buildWorld(db);
});
afterAll(() => db.close());

const browse = async (who: Actor, args = '', params: unknown[] = []) =>
  (await who.rows(`select title from browse_community(${args})`, params)).map((r) => r.title).sort();

describe('community lists', () => {
  test('are readable by anyone with an account, except across a block', async () => {
    for (const who of [w.olive, w.fern, w.sid, w.gemma]) {
      expect(await browse(who)).toEqual(['OLIVE-PUBLIC', 'Official peaks']);
    }
    expect(await browse(w.newt)).toEqual([]);
    expect(await browse(w.blake)).toEqual(['Official peaks']);
    expect(await w.blake.rows('select 1 from items where collection_id = $1', [w.community])).toEqual([]);
    expect(await w.sid.rows('select * from collection_interests')).toHaveLength(1);
    expect(await w.blake.rows('select * from collection_interests')).toEqual([]);
    await refused(w.blake.run('select save_community_list($1)', [w.community]), 'list_not_found');
    await refused(db.anon.run('select * from browse_community()'));
    await refused(db.anon.run('select * from collections'));
  });

  test('publishing sends items only: no ticks, notes, dates or names', async () => {
    const row = (await w.sid.rows('select * from collections where id = $1', [w.community]))[0]!;
    expect(row).toMatchObject({ title: 'OLIVE-PUBLIC', description: 'Olive made this', is_official: false });
    const items = await w.sid.rows('select * from items where collection_id = $1', [w.community]);
    expect(items).toHaveLength(3);
    expect(items.every((item) => item.added_by === null)).toBe(true);
    expect(JSON.stringify([row, items])).not.toMatch(/OLIVE-NOTE|2027-03-01/);
  });

  test('only the owner can publish a list, and never a group list', async () => {
    for (const who of [w.fern, w.sid, w.gemma]) {
      await refused(who.run('select publish_list($1)', [w.lists.public]), 'list_not_found');
      await refused(who.run('select unpublish_list($1)', [w.community]), 'list_not_found');
    }
    await refused(w.olive.run('select publish_list($1)', [w.lists.group]), 'list_not_found');
    await refused(w.olive.run('select unpublish_list($1)', [w.official]), 'list_not_found');
    await refused(w.olive.run('select unpublish_list(collection_id) from trackers where id = $1', [w.lists.private]), 'list_not_found');
  });

  test('a list shared with a group cannot be published from the group, even by whoever shared it', async () => {
    const shared = await w.olive.value('select share_list_with_group($1, $2)', [w.lists.private, w.group]);
    await refused(w.olive.run('select publish_list($1)', [shared]), 'list_not_found');
    await refused(w.gemma.run('select publish_list($1)', [shared]), 'list_not_found');
  });

  test('nothing goes out with reversed text, or with a web address in its small print', async () => {
    const make = (item: object, wording: object = {}) =>
      w.sid.value(`select create_list('Mine', 'set', 'plain', p_wording => $1, p_items => $2)`, [
        wording, JSON.stringify([{ id: 'a', title: 'A', ...item }]),
      ]);
    for (const item of [
      { title: 'a\u202eb' }, { subtitle: 'a\u2067b' }, { subtitle: 'https://evil.example' }, { group: 'www.evil.example' },
      { tags: ['ok', 'HTTP://evil.example'] }, { facts: { more: 'https://evil.example' } }, { facts: { more: 'a\u202eb' } },
    ]) await refused(w.sid.run('select publish_list($1)', [await make(item)]), 'unsafe_text');
    const wording = { done: 'done', todo: 'to do', noun: 'www.evil.example' };
    await refused(w.sid.run('select publish_list($1)', [await make({}, wording)]), 'unsafe_text');
    const fine = await make({ subtitle: 'Ten a.m.', facts: { year: 1999 } });
    await refused(w.sid.run('select publish_list($1, p_title => $2)', [fine, 'a\u202eb']), 'unsafe_text');
    await w.sid.run('select publish_list($1, p_description => $2)', [fine, 'From https://example.test']);
  });

  test('a published or official list cannot be edited directly by anyone', async () => {
    for (const who of [w.olive, w.sid]) {
      for (const id of [w.community, w.official]) {
        expect((await who.run(`update collections set title = 'x' where id = $1`, [id])).count).toBe(0);
        expect((await who.run('delete from items where collection_id = $1', [id])).count).toBe(0);
        await refused(who.run(`insert into items (collection_id, id, title) values ($1, 'z', 'z')`, [id]));
      }
    }
    expect((await w.sid.run('delete from collections where id = $1', [w.community])).count).toBe(0);
    await refused(w.sid.run('insert into collection_interests values ($1, $2)', [w.community, 'walking']));
  });

  test('unpublishing hides it, publishing again refreshes the same one', async () => {
    await w.olive.run('select unpublish_list($1)', [w.community]);
    expect(await browse(w.sid)).toEqual(['Official peaks']);
    expect(await w.sid.rows('select 1 from items where collection_id = $1', [w.community])).toEqual([]);
    expect(await w.sid.rows('select * from collection_interests')).toEqual([]);
    await refused(w.sid.run('select save_community_list($1)', [w.community]), 'list_not_found');
    expect(await w.olive.value(`select publish_list($1, p_title => 'Fresh')`, [w.lists.public])).toBe(w.community);
    expect(await browse(w.sid)).toEqual(['Fresh', 'Official peaks']);
  });

  test('a list a moderator hid cannot be brought back or swept away by its author', async () => {
    await db.service.run('update collections set hidden_at = now() where id = $1', [w.community]);
    expect(await browse(w.sid)).toEqual(['Official peaks']);
    await refused(w.olive.run('select publish_list($1)', [w.lists.public]), 'list_was_removed');
    expect((await w.olive.run('delete from collections where id = $1', [w.community])).count).toBe(0);
  });

  test('saving makes a private copy of my own, once', async () => {
    const copy = await w.sid.value('select save_community_list($1)', [w.community]);
    expect(await w.sid.value('select save_community_list($1)', [w.community])).toBe(copy);
    expect(await w.sid.rows('select visibility, owner_id from trackers where id = $1', [copy])).toEqual([
      { visibility: 'groups', owner_id: w.sid.id },
    ]);
    expect(await w.olive.rows('select 1 from trackers where id = $1', [copy])).toEqual([]);
    // Editing the copy leaves the original alone.
    await w.sid.run(`update items set title = 'Mine now' where collection_id = (select collection_id from trackers where id = $1)`, [copy]);
    expect(await w.fern.rows(`select 1 from items where collection_id = $1 and title = 'Mine now'`, [w.community])).toEqual([]);
    await w.sid.run('delete from trackers where id = $1', [copy]);
  });

  test('somebody else’s private list cannot be saved or guessed at', async () => {
    const hidden = await db.admin.value('select collection_id from trackers where id = $1', [w.lists.private]);
    await refused(w.sid.run('select save_community_list($1)', [hidden]), 'list_not_found');
    await refused(w.sid.run('select save_community_list($1)', [NOBODY]), 'list_not_found');
  });

  test('who saved a list shows only through copies they share with me', async () => {
    const copy = await w.fern.value('select save_community_list($1)', [w.community]);
    const savers = () => w.olive.rows('select user_id from community_saves where collection_id = $1', [w.community]);
    expect(await savers()).toEqual([]);
    await w.fern.run(`update trackers set visibility = 'friends' where id = $1`, [copy]);
    expect(await savers()).toEqual([{ user_id: w.fern.id }]);
    expect(await w.sid.rows('select * from community_saves')).toEqual([]);
    await refused(w.sid.run('insert into community_saves (user_id, collection_id, tracker_id) values ($1, $2, $3)', [w.sid.id, w.community, w.lists.public]));
  });

  test('copies share an origin, so friends can compare the same list', async () => {
    const copy = await w.fern.value('select save_community_list($1)', [w.community]);
    const origin = (who: Actor, tracker: string) =>
      who.value('select c.origin_id from collections c join shared_lists($2) t on t.collection_id = c.id where t.id = $1', [tracker, w.olive.id]);
    const mine = await w.fern.value('select c.origin_id from collections c join trackers t on t.collection_id = c.id where t.id = $1', [copy]);
    expect(mine).toEqual(expect.any(String));
    expect(await origin(w.fern, w.lists.public)).toBe(mine);
  });

  test('only the author learns how many have taken a list', async () => {
    const mine = (who: Actor) => who.rows('select * from my_published_lists()');
    expect(await mine(w.olive)).toEqual([{ collection_id: w.community, tracker_id: w.lists.public, taken_count: 0 }]);
    const copy = await w.sid.value('select save_community_list($1)', [w.community]);
    await w.sid.run(`update trackers set visibility = 'public' where id = $1`, [copy]);
    await w.fern.run('select save_community_list($1)', [w.community]);
    await w.olive.run('select save_community_list($1)', [w.community]); // Her own copy is not counted.
    expect((await mine(w.olive))[0]!.taken_count).toBe(2);

    for (const who of [w.fern, w.sid, w.blake, w.gemma, w.newt]) {
      expect(await mine(who)).toEqual([]);
      // Nobody can count the saves either, even of copies made public.
      expect(await who.rows('select 1 from community_saves where user_id <> $1', [who.id])).toEqual([]);
    }
    await refused(db.anon.rows('select * from my_published_lists()'));
    await w.sid.run('delete from trackers where id = $1', [copy]);
    expect((await mine(w.olive))[0]!.taken_count).toBe(1);
  });

  test('come newest first, or A to Z, or by topic, and never by popularity', async () => {
    const add = async (title: string, interests: string, age: string) => {
      const list = await createList(w.gemma, title);
      const id = await w.gemma.value('select publish_list($1, p_interests => $2)', [list, interests]);
      await db.admin.run('update collections set published_at = now() - $2::interval where id = $1', [id, age]);
      return id;
    };
    await db.admin.run(`update interests set sort_order = case id when 'walking' then 1 else 2 end`);
    const old = await add('apples', '{films}', '3 days');
    await add('Bananas', '{walking}', '2 days');
    await db.admin.run(`update collections set published_at = now() - interval '1 day' where id = $1`, [w.community]);
    for (const who of [w.fern, w.sid]) await who.run('select save_community_list($1)', [old]);
    const order = async (sort: string) =>
      (await w.sid.rows('select title from browse_community(p_sort => $1)', [sort])).map((r) => r.title);
    const newest = ['Official peaks', 'OLIVE-PUBLIC', 'Bananas', 'apples'];
    expect((await w.sid.rows('select title from browse_community()')).map((r) => r.title)).toEqual(newest);
    for (const sort of ['new', 'popular', 'save_count']) expect(await order(sort)).toEqual(newest);
    expect(await order('a-z')).toEqual(['apples', 'Bananas', 'Official peaks', 'OLIVE-PUBLIC']);
    expect(await order('topic')).toEqual(['Bananas', 'apples', 'OLIVE-PUBLIC', 'Official peaks']);
  });

  test('the licence and source travel with every copy', async () => {
    const copy = await w.sid.value('select save_community_list($1)', [w.official]);
    expect(
      await w.sid.rows('select source_name, licence, is_official from collections where id = (select collection_id from trackers where id = $1)', [copy]),
    ).toEqual([{ source_name: 'Wikidata', licence: 'CC0', is_official: false }]);
  });

  test('search and filters', async () => {
    await w.olive.run(`select publish_list($1, p_title => 'Le Fabuleux Destin d''Amélie', p_interests => '{films}')`, [w.lists.public]);
    expect(await browse(w.sid, `'amelie'`)).toHaveLength(1);
    expect(await browse(w.sid, `'dest fab'`)).toHaveLength(1);
    expect(await browse(w.sid, `'film'`)).toHaveLength(1);
    expect(await browse(w.sid, `null, '{walking}'`)).toEqual([]);
    expect(await browse(w.sid, `null, '{films,walking}'`)).toHaveLength(1);
    expect(await browse(w.sid, 'null, null, $1, $2', ['new', w.olive.id])).toHaveLength(1);
  });

  test('search text is only ever text', async () => {
    for (const q of [`' or 1=1 --`, `'); drop table collections; --`, ':* | !', '((((', '<-> &', `x' & 'y`, '%', '\\', '🙂']) {
      expect(await browse(w.sid, '$1', [q])).toEqual([]);
    }
    expect(await browse(w.sid, `null, null, $1`, [`new; drop table items`])).toHaveLength(2);
  });
});

describe('comments', () => {
  const onItem = (who: Actor, list: string, body = 'Nice', item = 'one') =>
    who.run('insert into comments (tracker_id, item_id, body) values ($1, $2, $3)', [list, item, body]);
  const onCommunity = (who: Actor, body = 'Nice', id = w.community) =>
    who.run('insert into comments (community_list_id, body) values ($1, $2)', [id, body]);
  const seen = async (who: Actor) => (await who.rows('select body from comments order by body')).map((r) => r.body);

  test('can be left only on what the person can see', async () => {
    await onItem(w.fern, w.lists.friends);
    await onItem(w.sid, w.lists.public);
    await onItem(w.gemma, w.lists.group);
    await refused(onItem(w.fern, w.lists.private));
    await refused(onItem(w.sid, w.lists.friends));
    await refused(onItem(w.sid, w.lists.group));
    await refused(onItem(w.blake, w.lists.public));
    await refused(onCommunity(w.blake));
    await refused(onItem(w.sid, NOBODY));
    await refused(onItem(w.sid, w.lists.public, 'x', 'no-such-item'), /foreign key/);
    await refused(db.anon.run('insert into comments (community_list_id, body) values ($1, $2)', [w.community, 'x']));
  });

  test('cannot be signed as somebody else, edited, or aimed at two things', async () => {
    await refused(w.sid.run('insert into comments (author_id, community_list_id, body) values ($1, $2, $3)', [w.fern.id, w.community, 'x']));
    await onCommunity(w.sid);
    await refused(w.sid.run(`update comments set body = 'changed'`));
    await refused(
      w.sid.run(`insert into comments (community_list_id, tracker_id, item_id, body) values ($1, $2, 'one', 'x')`, [w.community, w.lists.public]),
      /check constraint/,
    );
    await refused(onCommunity(w.sid, 'x'.repeat(501)), /check constraint/);
    await refused(onCommunity(w.sid, '   '), /check constraint/);
  });

  test('disappear with the thing they are on, and across a block both ways', async () => {
    await onCommunity(w.sid, 'from sid');
    await onCommunity(w.fern, 'from fern');
    expect(await seen(w.gemma)).toEqual(['from fern', 'from sid']);
    await w.fern.run('select block_user($1)', [w.sid.id]);
    expect(await seen(w.fern)).toEqual(['from fern']);
    expect(await seen(w.sid)).toEqual(['from sid']);
    expect(await seen(w.blake)).toEqual([]);
    await w.olive.run('select unpublish_list($1)', [w.community]);
    expect(await seen(w.gemma)).toEqual([]);
  });

  test('on a friends list are seen by friends, not strangers', async () => {
    await onItem(w.fern, w.lists.friends, 'between friends');
    expect(await seen(w.olive)).toEqual(['between friends']);
    expect(await seen(w.sid)).toEqual([]);
  });

  test('can be deleted by the writer or the list’s owner, and nobody else', async () => {
    await onCommunity(w.sid, 'a');
    await onItem(w.fern, w.lists.friends, 'b');
    expect((await w.gemma.run('delete from comments')).count).toBe(0);
    expect((await w.fern.run(`delete from comments where body = 'a'`)).count).toBe(0);
    expect((await w.sid.run(`delete from comments where body = 'a'`)).count).toBe(1);
    expect((await w.olive.run(`delete from comments where body = 'b'`)).count).toBe(1);
  });

  test('on a published list can be removed by its author, whoever wrote them, and by no other reader', async () => {
    await onCommunity(w.sid, 'from sid');
    await onCommunity(w.gemma, 'from gemma');
    await onCommunity(w.sid, 'on the official list', w.official);
    for (const who of [w.fern, w.blake, w.newt]) expect((await who.run('delete from comments')).count).toBe(0);
    expect((await w.gemma.run(`delete from comments where body = 'from sid'`)).count).toBe(0);
    // Olive's are only those on her own list.
    expect((await w.olive.run('delete from comments')).count).toBe(2);
    expect(await seen(w.fern)).toEqual(['on the official list']);
  });

  test('five a minute, sixty an hour, even if each is deleted', async () => {
    for (let n = 0; n < 5; n += 1) {
      await onCommunity(w.sid, `c${n}`);
      await w.sid.run('delete from comments');
    }
    await refused(onCommunity(w.sid, 'sixth'), 'too_many_requests');
    await db.admin.run(`update private.rate_events set created_at = created_at - interval '2 minutes'`);
    await onCommunity(w.sid, 'later');
    await db.admin.run(`insert into private.rate_events (user_id, action) select $1, 'comment_hour' from generate_series(1, 60)`, [w.fern.id]);
    await refused(onCommunity(w.fern), 'too_many_requests');
  });

  test('hidden by a moderator: gone for all but the writer', async () => {
    await onCommunity(w.sid, 'rude');
    await db.service.run('update comments set hidden_at = now()');
    expect(await seen(w.fern)).toEqual([]);
    expect(await seen(w.sid)).toEqual(['rude']);
    await refused(w.sid.run('update comments set hidden_at = null'));
  });
});

describe('activity', () => {
  const kinds = async (who: Actor) =>
    (await who.rows('select kind, tracker_id from activity where actor_id = $1', [w.olive.id])).map(
      (r) => `${r.kind}:${Object.entries(w.lists).find(([, id]) => id === r.tracker_id)?.[0] ?? '-'}`,
    ).sort();

  test('friends see it only for lists they can see', async () => {
    expect(await kinds(w.fern)).toEqual(['earned:-', 'published:-', 'ticked:friends', 'ticked:public']);
    for (const who of [w.sid, w.blake, w.gemma, w.newt]) expect(await kinds(who)).toEqual([]);
    expect(await kinds(w.olive)).toHaveLength(6);
  });

  test('stops at once when sharing is turned off or the profile is made private', async () => {
    await w.olive.run('update account_private set share_activity = false');
    expect(await kinds(w.fern)).toEqual([]);
    await w.olive.run('update account_private set share_activity = true');
    await w.olive.run(`update profiles set profile_visibility = 'private' where id = $1`, [w.olive.id]);
    expect(await kinds(w.fern)).toEqual([]);
  });

  test('is not recorded while sharing is off, so turning it on reveals no past', async () => {
    const list = await createList(w.fern, 'Fern public');
    await w.fern.run(`update trackers set visibility = 'public' where id = $1`, [list]);
    await w.fern.run(`insert into entries (tracker_id, item_id, status) values ($1, 'one', 'done')`, [list]);
    expect(await db.admin.rows('select 1 from activity where actor_id = $1', [w.fern.id])).toEqual([]);
  });

  test('records finishing a list, and unticking takes both back', async () => {
    const tick = (item: string, status: string) =>
      w.olive.run(`insert into entries (tracker_id, item_id, status) values ($1, $2, $3)
        on conflict (tracker_id, item_id) do update set status = excluded.status`, [w.lists.public, item, status]);
    await tick('two', 'done');
    await tick('three', 'done');
    expect(await kinds(w.fern)).toContain('completed:public');
    await tick('three', 'todo');
    expect(await kinds(w.fern)).not.toContain('completed:public');
    expect((await kinds(w.fern)).filter((k) => k === 'ticked:public')).toHaveLength(2);
  });

  test('cannot be invented or altered', async () => {
    await refused(w.sid.run(`insert into activity (actor_id, kind) values ($1, 'earned')`, [w.olive.id]));
    await refused(w.sid.run(`insert into activity (actor_id, kind) values ($1, 'earned')`, [w.sid.id]));
    await refused(w.olive.run(`update activity set kind = 'earned'`));
    expect((await w.fern.run('delete from activity')).count).toBe(0);
  });
});

describe('reports', () => {
  const report = (who: Actor, column: string, id: string) =>
    who.run(`insert into reports (${column}, reason, details) values ($1, 'unkind', 'SID-DETAILS')`, [id]);

  test('can be read by the reporter only, without the evidence', async () => {
    await report(w.sid, 'community_list_id', w.community);
    for (const who of [w.olive, w.fern, w.blake, w.gemma]) {
      expect(await who.rows('select id from reports')).toEqual([]);
    }
    expect(await w.sid.rows('select target_kind, details, status from reports')).toEqual([
      { target_kind: 'community_list', details: 'SID-DETAILS', status: 'open' },
    ]);
    await refused(w.sid.rows('select evidence from reports'));
    await refused(w.sid.rows('select reported_user_id from reports'));
    expect(await db.service.rows('select evidence, reported_user_id from reports')).toEqual([
      { evidence: 'OLIVE-PUBLIC\nOlive made this', reported_user_id: w.olive.id },
    ]);
  });

  test('make the thing disappear for the reporter and nobody else', async () => {
    await report(w.sid, 'community_list_id', w.community);
    expect(await browse(w.sid)).toEqual(['Official peaks']);
    expect(await browse(w.fern)).toHaveLength(2);
    await w.gemma.run(`insert into comments (community_list_id, body) values ($1, 'rude')`, [w.community]);
    const comment = await w.fern.value('select id from comments');
    await report(w.fern, 'comment_id', comment);
    expect(await w.fern.rows('select 1 from comments')).toEqual([]);
    expect(await w.olive.rows('select 1 from comments')).toHaveLength(1);
  });

  test('cannot be forged, repeated, changed, or used to peep', async () => {
    await refused(w.sid.run(`insert into reports (reporter_id, reported_user_id, reason) values ($1, $2, 'spam')`, [w.fern.id, w.olive.id]));
    await refused(w.sid.run(`insert into reports (reported_user_id, reason, status) values ($1, 'spam', 'actioned')`, [w.olive.id]));
    await refused(report(w.sid, 'tracker_id', w.lists.private));
    await refused(report(w.sid, 'reported_user_id', w.sid.id));
    await refused(w.sid.run(`insert into reports (reason) values ('spam')`), 'report_needs_one_target');
    await report(w.sid, 'reported_user_id', w.olive.id);
    await refused(report(w.sid, 'reported_user_id', w.olive.id), /duplicate key/);
    await refused(w.sid.run(`update reports set status = 'dismissed'`));
    await refused(w.sid.run('delete from reports'));
  });

  test('still work on somebody already blocked, twenty a day', async () => {
    await report(w.olive, 'reported_user_id', w.blake.id);
    await db.admin.run(`insert into private.rate_events (user_id, action) select $1, 'report' from generate_series(1, 20)`, [w.sid.id]);
    await refused(report(w.sid, 'reported_user_id', w.olive.id), 'too_many_requests');
  });
});

describe('rewards', () => {
  test('are private, append-only, and once each', async () => {
    for (const who of [w.fern, w.sid, w.gemma]) expect(await who.rows('select * from reward_events')).toEqual([]);
    expect(await w.olive.rows('select ref from reward_events')).toEqual([{ ref: 'groundhopper' }]);
    await refused(w.olive.run(`insert into reward_events (kind, ref) values ('badge', 'groundhopper')`), /duplicate key/);
    await refused(w.sid.run(`insert into reward_events (user_id, kind, ref) values ($1, 'badge', 'x')`, [w.olive.id]));
    await refused(w.olive.run(`insert into reward_events (kind, ref, points) values ('points', 'x', 100000)`), /check constraint/);
    await refused(w.olive.run('update reward_events set points = 1000'));
    await refused(w.olive.run('delete from reward_events'));
  });
});
