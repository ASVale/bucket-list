/** Accounts, profiles, friendships and blocks, attacked from every side. */
import { normaliseLine } from '../../src/core/social/text';
import { addPerson, befriend, buildWorld, NOBODY, refused, startDatabase, uuid, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  w = await buildWorld(db);
});
afterAll(() => db.close());

const profileOf = (id: string): [string, unknown[]] => ['select bio from profiles where id = $1', [id]];
const setProfile = (visibility: string) =>
  w.olive.run('update profiles set profile_visibility = $1 where id = $2', [visibility, w.olive.id]);

describe('signing up', () => {
  const finish = (who = w.newt, name = 'newt', age: boolean | null = true, display = 'Newt') =>
    who.value(`select complete_sign_up($1, $2, null, $3, 'terms-1', 'privacy-1', '${w.invitation}')`, [name, display, age]);

  test('needs a yes to the age question, and stores nothing on a no', async () => {
    await refused(finish(w.newt, 'newt', false), 'age_not_confirmed');
    await refused(finish(w.newt, 'newt', null), 'age_not_confirmed');
    expect(await db.admin.rows('select 1 from profiles where id = $1', [w.newt.id])).toEqual([]);
    await finish();
    expect(
      (await w.newt.rows('select age_confirmed, age_confirmed_at, share_activity from account_private'))[0],
    ).toMatchObject({ age_confirmed: true, age_confirmed_at: expect.any(Date), share_activity: false });
    expect(await w.newt.value('select profile_visibility from profiles where id = $1', [w.newt.id])).toBe('private');
  });

  test('records which terms and privacy notice were accepted, and when, for good', async () => {
    await finish();
    expect(
      await w.newt.rows('select terms_version, terms_accepted_at, privacy_version, privacy_accepted_at from account_private'),
    ).toEqual([
      { terms_version: 'terms-1', terms_accepted_at: expect.any(Date), privacy_version: 'privacy-1', privacy_accepted_at: expect.any(Date) },
    ]);
    // A newer privacy notice can be recorded later: see privacy-notice.dbtest.ts.
    await refused(w.newt.run(`update account_private set terms_version = 'other'`));
    await refused(w.newt.run('update account_private set terms_accepted_at = now()'));
    await refused(w.newt.run('update account_private set privacy_accepted_at = now()'));
  });

  test('needs a confirmed email address, and works once', async () => {
    const unconfirmed = db.user(uuid(20));
    await db.admin.run(`insert into auth.users (id, email) values ($1, 'late@example.test')`, [unconfirmed.id]);
    await refused(finish(unconfirmed, 'late'), 'not_signed_in');
    await refused(finish(db.user(NOBODY), 'ghost'), 'not_signed_in');
    await refused(finish(w.olive, 'olive2'), 'already_signed_up');
  });

  test.each(['ab', 'a'.repeat(21), 'Olive', 'has space', 'semi;colon', "o'brien", '12345', 'ollie\n', 'ünal', ''])(
    'refuses the username %j',
    async (name) => expect(await finish(w.newt, name)).toBe('username_unavailable'),
  );

  test.each(['admin', 'supp0rt', 'adm1n_dan', 'bucket_list', 'bucketl1st_uk', 'moderat0r', 'pr1vacy'])(
    'refuses %j, which pretends to be the app',
    async (name) => expect(await finish(w.newt, name)).toBe('username_unavailable'),
  );

  test('allows innocent names that only contain a reserved word', async () => {
    expect(await w.newt.value(`select username_available('badminton_fan', '${w.invitation}')`)).toBe(true);
    await finish(w.newt, 'badminton_fan');
  });

  test('refuses display names that are blank, too long, disguised or official', async () => {
    for (const bad of ['', '   ', 'x'.repeat(41), 'Oli\u202Eve', 'Oli\u200Bve', 'a\nb']) {
      await refused(finish(w.newt, 'newt', true, bad), /violates check constraint/);
    }
    // The second has a Cyrillic "a".
    for (const bad of ['Official Dan', '\u0430dmin', 'Bucket List']) {
      await refused(finish(w.newt, 'newt', true, bad), 'name_looks_official');
    }
    await refused(w.olive.run(`update profiles set display_name = 'Support team'`), 'name_looks_official');
  });

  test('refuses names with nothing to see, or with something hidden in them', async () => {
    const hidden = [0x3164, 0x1160, 0xffa0, 0x2800, 0xad, 0x61c, 0x180e, 0x34f, 0xfe0f, 0x200c, 0x200d, 0xe0041, 0x206a];
    for (const char of hidden.map((code) => String.fromCodePoint(code))) {
      for (const bad of [char, ` ${char}`, `Oli${char}ve`, `Olive${char}`]) {
        await refused(finish(w.newt, 'newt', true, bad), /violates check constraint/);
      }
      await refused(w.olive.run('select create_group($1)', [`Club${char}`]), /violates check constraint/);
    }
    await refused(finish(w.newt, 'newt', true, `x${'\u0336'.repeat(29)}`), /violates check constraint/);
    await refused(finish(w.newt, 'newt', true, '\u0336'), /violates check constraint/);
    await refused(finish(w.newt, 'newt', true, '🏴\u{e0068}\u{e0069}'), /violates check constraint/);
  });

  test('accepts every kind of name the app does', async () => {
    const names = [
      'Zoë', 'Ngữ', "O'Neil 3", '👩\u200d👧', '👨🏽\u200d⚕\ufe0f', '❤\ufe0f\u200d🔥', '1\ufe0f\u20e3', 'Jo ❤\ufe0f',
      '\u{1f3f4}\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}', 'می\u200cخواهم', 'क्\u200dष', 'กี่', 'שָׁלוֹם', '李 小龙',
    ];
    for (const name of names) {
      expect([name, normaliseLine(name)]).toEqual([name, name.normalize('NFC')]);
      await w.olive.run('select update_profile($1)', [{ displayName: normaliseLine(name) }]);
      await w.olive.run('select create_group($1)', [normaliseLine(name)]);
    }
  });

  test('asking for usernames is limited together with searching, before signing up is finished too', async () => {
    const uses = (who: string, count: number) =>
      db.admin.run(`insert into private.rate_events (user_id, action) select $1, 'search' from generate_series(1, $2::int)`, [who, count]);
    await uses(w.newt.id, 59);
    expect(await w.newt.value(`select username_available('olive', '${w.invitation}')`)).toBe(false);
    await refused(w.newt.run(`select username_available('olive', '${w.invitation}')`), 'too_many_requests');
    // Signing up asked once as well.
    await uses(w.sid.id, 58);
    await w.sid.run(`select username_available('olive')`);
    await refused(w.sid.run(`select * from search_people('ol')`), 'too_many_requests');
    expect(await w.gemma.value(`select username_available('brand_new')`)).toBe(true);
  });

  test('usernames are unique, and a taken one is reported as such', async () => {
    expect(await w.newt.value(`select username_available('olive', '${w.invitation}')`)).toBe(false);
    expect(await finish(w.newt, 'olive')).toBe('username_unavailable');
  });

  test('without finishing, a person can write nothing', async () => {
    await refused(w.newt.run(`select create_list('x', 'set', 'plain')`), 'not_signed_in');
    await refused(w.newt.run('select send_friend_request($1)', [w.olive.id]), 'not_signed_in');
    await refused(w.newt.run(`select * from search_people('oli')`), 'not_signed_in');
    await refused(
      w.newt.run('insert into comments (community_list_id, body) values ($1, $2)', [w.community, 'hi']),
      /row-level security/,
    );
  });
});

describe('profiles', () => {
  test('a private profile is hidden from everybody else, friends included', async () => {
    await setProfile('private');
    for (const viewer of [w.fern, w.sid, w.blake, w.gemma, w.newt]) {
      expect(await viewer.rows(...profileOf(w.olive.id))).toEqual([]);
    }
    expect(await w.olive.rows(...profileOf(w.olive.id))).toEqual([{ bio: 'OLIVE-BIO' }]);
  });

  test('a friends-only profile is for accepted friends, and stops at unfriending', async () => {
    expect(await w.fern.rows(...profileOf(w.olive.id))).toHaveLength(1);
    for (const viewer of [w.sid, w.blake, w.gemma, w.newt]) {
      expect(await viewer.rows(...profileOf(w.olive.id))).toEqual([]);
    }
    await w.sid.run('select send_friend_request($1)', [w.olive.id]);
    expect(await w.sid.rows(...profileOf(w.olive.id))).toEqual([]);
    await w.olive.run('select accept_friend_request($1)', [w.sid.id]);
    expect(await w.sid.rows(...profileOf(w.olive.id))).toHaveLength(1);
    await w.sid.run('delete from friendships where addressee_id = $1', [w.olive.id]);
    expect(await w.sid.rows(...profileOf(w.olive.id))).toEqual([]);
  });

  test('a public profile is for anyone signed in, but not across a block', async () => {
    await setProfile('public');
    expect(await w.sid.rows(...profileOf(w.olive.id))).toHaveLength(1);
    expect(await w.blake.rows(...profileOf(w.olive.id))).toEqual([]);
    await refused(db.anon.rows(...profileOf(w.olive.id)));
  });

  test('interests follow the profile', async () => {
    const q = 'select interest_id from profile_interests where user_id = $1';
    expect(await w.fern.rows(q, [w.olive.id])).toHaveLength(1);
    expect(await w.sid.rows(q, [w.olive.id])).toEqual([]);
    await setProfile('private');
    expect(await w.fern.rows(q, [w.olive.id])).toEqual([]);
  });

  test('name cards show who somebody is and no more, and nothing across a block', async () => {
    const card = (viewer: typeof w.sid) =>
      viewer.rows('select * from get_profile_cards($1)', [[w.olive.id]]);
    expect(await card(w.sid)).toEqual([
      { id: w.olive.id, username: 'olive', display_name: 'Olive', avatar_id: 'fox', title_id: null },
    ]);
    expect(await card(w.blake)).toEqual([]);
  });

  test('nobody can edit or delete another profile, or their own fixed fields', async () => {
    expect((await w.fern.run(`update profiles set bio = 'x' where id = $1`, [w.olive.id])).count).toBe(0);
    await refused(w.olive.run(`update profiles set username = 'other'`));
    await refused(w.olive.run(`update profiles set id = $1`, [NOBODY]));
    await refused(w.olive.run('delete from profiles'));
    await refused(w.newt.run(`insert into profiles (id, username, display_name) values ($1, 'x_y_z', 'x')`, [w.newt.id]));
  });

  test('update_profile saves everything or nothing, for the caller only', async () => {
    await refused(
      w.fern.run(`select update_profile('{"displayName":"New","bio":"${'x'.repeat(161)}"}')`),
      /check constraint/,
    );
    await refused(w.fern.run(`select update_profile('{"displayName":"New","interests":["made-up"]}')`), /foreign key/);
    expect(await w.fern.value('select display_name from profiles where id = $1', [w.fern.id])).toBe('Fern');
    await w.fern.run(`select update_profile($1)`, [
      { displayName: 'Fern B', username: 'fern_b', shareActivity: true, interests: ['films'], id: w.olive.id },
    ]);
    expect(
      (await w.fern.rows('select username, display_name from profiles where id = $1', [w.fern.id]))[0],
    ).toEqual({ username: 'fern_b', display_name: 'Fern B' });
    expect(await w.olive.value('select display_name from profiles where id = $1', [w.olive.id])).toBe('Olive');
    await refused(w.newt.run(`select update_profile('{"bio":"x"}')`), 'not_signed_in');
  });
});

describe('guessing usernames by trying to take them', () => {
  const counted = (who: string) =>
    db.admin.value(`select count(*)::int from private.rate_events where user_id = $1 and action = 'search'`, [who]);

  test('is counted when refused, while signing up and afterwards', async () => {
    const signUp = (name: string, display = 'Newt') =>
      w.newt.value(`select complete_sign_up($1, $2, null, true, 'terms-1', 'privacy-1', '${w.invitation}')`, [name, display]);
    for (let n = 1; n <= 3; n += 1) {
      expect(await signUp('olive')).toBe('username_unavailable');
      expect(await counted(w.newt.id)).toBe(n);
    }
    // Nothing is kept of a refused sign-up.
    expect(await db.admin.rows('select 1 from profiles where id = $1', [w.newt.id])).toEqual([]);

    const before = await counted(w.sid.id);
    expect(await w.sid.value(`select update_profile('{"username":"olive","bio":"new"}')`)).toBe('username_unavailable');
    expect(await counted(w.sid.id)).toBe(before + 1);
    expect(await w.sid.rows('select username, bio from profiles where id = $1', [w.sid.id])).toEqual([
      { username: 'sid', bio: null },
    ]);

    await db.admin.run(`insert into private.rate_events (user_id, action) select id, 'search' from auth.users, generate_series(1, 60)`);
    for (const name of ['olive', 'nobody_has_this']) {
      await refused(signUp(name), 'too_many_requests');
      await refused(w.sid.run('select update_profile($1)', [{ username: name }]), 'too_many_requests');
    }
  });

  test('an error never says whether the name was taken', async () => {
    // Otherwise a deliberate mistake would undo the count and still answer.
    for (const username of ['olive', 'nobody_has_this']) {
      await refused(w.newt.run(`select complete_sign_up($1, '', null, true, 'x', 'x', '${w.invitation}')`, [username]), /check constraint/);
      await refused(w.newt.run(`select complete_sign_up($1, 'Newt', null, true, null, 'x', '${w.invitation}')`, [username]), /not-null constraint/);
      await refused(w.newt.run(`select complete_sign_up($1, 'Newt', null, true, 'x', null, '${w.invitation}')`, [username]), /not-null constraint/);
      await refused(w.sid.run('select update_profile($1)', [{ username, bio: 'x'.repeat(161) }]), /check constraint/);
      await refused(w.sid.run('select update_profile($1)', [{ username, interests: ['made-up'] }]), /foreign key/);
      await refused(w.sid.run('select update_profile($1)', [{ username, shareActivity: 'maybe' }]), /invalid input syntax/);
    }
    // The same once the three changes in 30 days are used up.
    await db.admin.run(`insert into private.rate_events (user_id, action) select $1, 'username' from generate_series(1, 3)`, [w.sid.id]);
    for (const username of ['olive', 'nobody_has_this']) {
      await refused(w.sid.run('select update_profile($1)', [{ username }]), 'too_many_requests');
    }
  });
});

describe('private account data', () => {
  test('nobody else can read or change it, and the age record is fixed', async () => {
    for (const viewer of [w.fern, w.sid, w.blake, w.gemma, w.newt]) {
      expect(await viewer.rows('select * from account_private where user_id = $1', [w.olive.id])).toEqual([]);
      expect(
        (await viewer.run('update account_private set share_activity = true where user_id = $1', [w.olive.id])).count,
      ).toBe(0);
    }
    expect(await w.olive.rows('select * from account_private')).toHaveLength(1);
    await refused(w.olive.run('update account_private set age_confirmed_at = now()'));
    await refused(w.olive.run('delete from account_private'));
    await refused(w.olive.run(`insert into account_private (user_id, age_confirmed, terms_version, privacy_version) values ($1, true, 'x', 'x')`, [w.olive.id]));
  });

  test('email addresses cannot be reached at all', async () => {
    await refused(w.fern.run('select email from auth.users'));
    await refused(w.olive.run('select email from auth.users'));
  });
});

test('a privacy setting can only ever be one of the known values', async () => {
  for (const bad of ['everyone', 'PUBLIC', '', null]) {
    await refused(w.olive.run('update profiles set profile_visibility = $1', [bad]), /constraint/);
    await refused(w.olive.run('select update_profile($1)', [{ profileVisibility: bad }]), /constraint/);
    await refused(w.olive.run('update trackers set visibility = $1', [bad]), /constraint/);
  }
  await refused(w.olive.run('select update_profile($1)', [{ shareActivity: null }]), /constraint/);
  await refused(w.olive.run(`insert into reports (reported_user_id, reason) values ($1, 'boring')`, [w.fern.id]), /constraint/);
});

describe('friendships', () => {
  const links = (who: typeof w.sid) => who.rows('select status from friendships');

  test('the person who asked cannot accept for the other', async () => {
    await w.sid.run('select send_friend_request($1)', [w.olive.id]);
    await refused(w.sid.run('select accept_friend_request($1)', [w.olive.id]), 'request_not_found');
    await refused(w.sid.run('select accept_friend_request($1)', [w.sid.id]), 'request_not_found');
    await refused(w.sid.run(`update friendships set status = 'accepted'`));
    await refused(
      w.sid.run(`insert into friendships (requester_id, addressee_id, status, accepted_at) values ($1, $2, 'accepted', now())`, [w.olive.id, w.sid.id]),
    );
    expect(await links(w.sid)).toEqual([{ status: 'pending' }]);
    // A third person cannot accept it either.
    await refused(w.fern.run('select accept_friend_request($1)', [w.sid.id]), 'request_not_found');
  });

  test('asking somebody who has already asked you makes you friends', async () => {
    await w.sid.run('select send_friend_request($1)', [w.fern.id]);
    await refused(w.sid.run('select send_friend_request($1)', [w.fern.id]), 'already_sent');
    expect(await w.fern.value('select send_friend_request($1)', [w.sid.id])).toBe('accepted');
    await refused(w.fern.run('select send_friend_request($1)', [w.sid.id]), 'already_friends');
    await refused(w.fern.run('select send_friend_request($1)', [w.fern.id]), 'cannot_befriend_yourself');
  });

  test('nobody can see or delete a friendship they are not in', async () => {
    expect(await links(w.sid)).toEqual([]);
    expect((await w.sid.run('delete from friendships')).count).toBe(0);
    expect(await links(w.fern)).toHaveLength(1);
  });

  test('mutual friends show only with the full profile', async () => {
    await befriend(w.sid, w.fern);
    const mutual = (who: typeof w.sid, other: string) =>
      who.rows('select username from mutual_friends($1)', [other]);
    expect(await mutual(w.sid, w.olive.id)).toEqual([]);
    await setProfile('public');
    expect(await mutual(w.sid, w.olive.id)).toEqual([{ username: 'fern' }]);
    await w.olive.run('select block_user($1)', [w.sid.id]);
    expect(await mutual(w.sid, w.olive.id)).toEqual([]);
  });

  test('suggestions leave out private, blocked and already-known people', async () => {
    await befriend(w.sid, w.fern);
    const suggested = async (who: typeof w.sid) =>
      (await who.rows('select username, shared_interests from friend_suggestions()'));
    expect(await suggested(w.sid)).toEqual([{ username: 'olive', shared_interests: [] }]);
    await w.sid.run(`select update_profile('{"interests":["films"]}')`);
    // Friends-only interests are not revealed to a stranger.
    expect(await suggested(w.sid)).toEqual([{ username: 'olive', shared_interests: [] }]);
    await setProfile('public');
    expect(await suggested(w.sid)).toEqual([{ username: 'olive', shared_interests: ['films'] }]);
    expect(await suggested(w.fern)).toEqual([]);
    await w.blake.run(`select update_profile('{"interests":["films"]}')`);
    expect(await suggested(w.blake)).toEqual([]);
    await setProfile('private');
    expect(await suggested(w.sid)).toEqual([]);
  });
});

describe('finding people', () => {
  const find = async (who: typeof w.sid, q: string) =>
    (await who.rows('select * from search_people($1)', [q])).map((r) => r.username);

  test('finds by the start of a username; private people only by the whole of it', async () => {
    expect(await find(w.sid, 'ol')).toEqual(['olive']);
    expect(await find(w.sid, ' OLI ')).toEqual(['olive']);
    expect(await find(w.sid, 'fe')).toEqual([]);
    expect(await find(w.sid, 'fern')).toEqual(['fern']);
    expect(await find(w.sid, 'o')).toEqual([]);
  });

  test('wildcards and SQL in the search box do nothing', async () => {
    for (const q of ['%', '%%', 'ol%', '__', '_____', "ol' or '1'='1", `ol'; drop table profiles; --`, 'olive@example.test', '\\']) {
      expect(await find(w.sid, q)).toEqual([]);
    }
    expect(await db.admin.value('select count(*)::int from profiles')).toBe(5);
  });

  test('is limited to 60 a minute', async () => {
    await db.admin.run(`insert into private.rate_events (user_id, action) select $1, 'search' from generate_series(1, 60)`, [w.sid.id]);
    await refused(find(w.sid, 'ol'), 'too_many_requests');
    expect(await find(w.gemma, 'ol')).toEqual(['olive']);
  });
});

describe('blocking', () => {
  test('hides each from the other in profile, cards and search, both ways', async () => {
    await setProfile('public');
    await w.blake.run(`select update_profile('{"profileVisibility":"public"}')`);
    for (const [me, them] of [[w.olive, w.blake], [w.blake, w.olive]] as const) {
      expect(await me.rows(...profileOf(them.id))).toEqual([]);
      expect(await me.rows('select * from get_profile_cards($1)', [[them.id]])).toEqual([]);
      expect(await me.rows('select * from search_people($1)', [them === w.olive ? 'olive' : 'blake'])).toEqual([]);
    }
  });

  test('ends the friendship and stops new requests without saying why', async () => {
    expect(await w.blake.rows('select * from friendships')).toEqual([]);
    const blocked = w.blake.run('select send_friend_request($1)', [w.olive.id]);
    const missing = w.blake.run('select send_friend_request($1)', [NOBODY]);
    await refused(blocked, 'user_not_found');
    await refused(missing, 'user_not_found');
    await refused(w.olive.run('select send_friend_request($1)', [w.blake.id]), 'you_blocked_them');
  });

  test('the blocked person cannot see, forge or lift a block', async () => {
    expect(await w.blake.rows('select * from blocks')).toEqual([]);
    expect((await w.blake.run('delete from blocks')).count).toBe(0);
    await refused(w.blake.run('insert into blocks (blocker_id, blocked_id) values ($1, $2)', [w.fern.id, w.olive.id]));
    expect(await w.olive.rows('select username from my_blocked_people()')).toEqual([{ username: 'blake' }]);
    expect(await w.blake.rows('select username from my_blocked_people()')).toEqual([]);
  });

  test('unblocking does not bring the friendship back', async () => {
    await w.olive.run('delete from blocks where blocked_id = $1', [w.blake.id]);
    expect(await w.blake.rows(...profileOf(w.olive.id))).toEqual([]);
    expect(await w.blake.value('select send_friend_request($1)', [w.olive.id])).toBe('pending');
  });

  test('a request sent before the block cannot be accepted after it', async () => {
    await w.sid.run('select send_friend_request($1)', [w.olive.id]);
    await w.sid.run('select block_user($1)', [w.olive.id]);
    await refused(w.olive.run('select accept_friend_request($1)', [w.sid.id]), 'request_not_found');
  });
});

test('friend requests are limited to 20 a day, and say how long to wait', async () => {
  const other = await addPerson(db, 30, 'thirty');
  await db.admin.run(`insert into private.rate_events (user_id, action) select $1, 'friend_request' from generate_series(1, 20)`, [w.sid.id]);
  await expect(w.sid.run('select send_friend_request($1)', [other.id])).rejects.toMatchObject({
    message: 'too_many_requests',
    detail: expect.stringMatching(/^\d+$/),
  });
});
