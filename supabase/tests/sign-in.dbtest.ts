/**
 * Signing in with Google, by invitation: the app's own code (`supabase/auth.ts`) against
 * the real migrations, with Google and Supabase's sign-in service played by the test.
 */
import { Refusal } from '@/services/backend/local/refusal';
import { SupabaseAuth } from '@/services/backend/supabase/auth';
import { heldInvitation, holdInvitation } from '@/services/backend/supabase/invitation';
import type { Device as Lists } from '@/services/backend/supabase/device';
import type { MyProfile, ProfileUpdate, UserId } from '@/services/backend/types';

import { standIn } from './client';
import { good, no } from './device';
import { buildWorld, foundersCode, startDatabase, uuid, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
beforeAll(async () => { db = await startDatabase(); });
afterAll(() => db.close());
let stored: Map<string, string>;
beforeEach(async () => {
  w = await buildWorld(db);
  stored = new Map();
});

// None of the app that needs a phone or a browser to run in: this is about who gets in.
jest.mock('react-native', () => ({ Platform: { OS: 'ios' }, AppState: {}, Linking: {} }));
jest.mock('expo-crypto', () => ({}));
jest.mock('expo-secure-store', () => ({}));
jest.mock('@/services/backend/supabase/device', () => ({}));
jest.mock('@/services/backend/supabase/exported', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map<string, string>();
  return { __esModule: true, default: {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => void data.set(key, value),
    removeItem: async (key: string) => void data.delete(key),
    getAllKeys: async () => [...data.keys()],
  } };
});

const PIP = uuid(501);
const BACK = 'https://a.test/signed-in?code=from-google';

/** One browser. `google` is whoever is chosen there. */
function browser(google: UserId | null, { demo = false, others = null as { lists: number; saved: boolean } | null } = {}) {
  let who: UserId | null = null;
  let server = standIn(db, null);
  let listener: ((event: string, session: unknown) => void) | null = null;
  const net = { cut: false, gone: false, slow: false };
  const log: string[] = [];
  const session = () => (who ? { user: { id: who, email: `${who}@example.test`, created_at: '2027-01-01T09:00:00Z', user_metadata: { full_name: 'Pip Example' } } } : null);
  const offline = { name: 'AuthRetryableFetchError', __isAuthError: true, message: 'fetch failed', status: 0 };
  const set = (next: UserId | null) => {
    who = next;
    const { cut } = server;
    server = standIn(db, next);
    server.cut = cut;
  };
  const client = {
    rpc: (...args: Parameters<typeof server.client.rpc>) => { server.cut = net.cut; return server.client.rpc(...args); },
    from: (table: string) => { server.cut = net.cut; return server.client.from(table); },
    auth: {
      getSession: async () => ({ data: { session: session() }, error: null }),
      getUser: async () => (net.cut ? { data: { user: null }, error: offline } : { data: { user: net.gone ? null : session()?.user ?? null }, error: null }),
      onAuthStateChange: (told: typeof listener) => { listener = told; },
      signInWithOAuth: async (asked: { options: { scopes: string; redirectTo: string } }) => {
        log.push(`asked for ${asked.options.scopes}`);
        return { data: { url: 'https://accounts.test/' }, error: null };
      },
      exchangeCodeForSession: async (code: string) => {
        if (net.cut) return { error: offline };
        if (code !== 'from-google') return { error: { status: 400, message: 'invalid' } };
        await db.admin.run(`insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), '{"full_name": "Pip Example"}') on conflict do nothing`, [google, `${google}@example.test`]);
        set(google);
        return { error: null };
      },
      signOut: async () => { set(null); return { error: null }; },
    },
  };
  let answers: ProfileUpdate = {};
  let inTheWay = others;
  let claimed = false;
  const leave = (saved: boolean) => { claimed = false; log.push(`left, ${saved ? 'saved' : 'not saved'}`); };
  const lists: Lists = {
    claim: async (id) => { claimed = true; log.push(`lists are ${id === PIP ? 'Pip’s' : id}`); },
    leave: async (_id, saved) => leave(saved),
    settleAbsence: async () => { if (claimed) leave(false); },
    others: async () => inTheWay,
    takeOffOthers: async () => { inTheWay = null; log.push('took off the others'); },
    keepProfile: async (profile) => void (profile ? stored.set('profile', JSON.stringify(profile)) : stored.delete('profile')),
    profile: async (id) => { const kept = JSON.parse(stored.get('profile') ?? 'null') as MyProfile | null; return kept?.id === id ? kept : null; },
    stopReminders: async () => {},
    exported: async () => ({ lists: [], rewards: {} as never, otherStoredData: {} }),
    leaveFor: async (address) => void log.push(`left for ${address}`),
  };
  const ok = async () => ({ ok: true as const, value: null });
  const auth = new SupabaseAuth({
    client: client as never,
    draft: { get: () => answers, add: (_id, more) => { answers = { ...answers, ...more }; }, clear: () => { answers = {}; } },
    myProfile: async () => {
      if (net.slow) await new Promise((resolve) => { setTimeout(resolve, 60); });
      const { data, error } = await client.rpc('my_profile');
      if (error) throw new Refusal({ kind: 'offline' });
      const [row] = [data].flat() as Record<string, any>[];
      return {
        id: who!, username: row?.username ?? null, displayName: row?.displayName ?? '', avatarId: row?.avatarId ?? null, bio: '', interests: [],
        ageConfirmedAt: row?.username ? '2027-01-01T09:00:00Z' : null, ...(!row?.username && answers),
      } as unknown as MyProfile;
    },
    guest: {
      currentSession: ok, continueAsGuest: ok, signOut: ok,
      eraseDevice: async () => { log.push('erased the device'); return ok(); },
    } as never,
    sync: { syncNow: async () => !net.cut },
    putAwayDemo: async () => { log.push('put the demo away'); return ok(); },
    demoLeft: async () => demo,
  }, lists, { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} });
  auth.onMember((id) => void log.push(id ? 'lists go to the account' : 'lists stop'));
  return {
    auth, log, net,
    /** Something the sign-in service says of its own accord. */
    say: async (event: string, id: UserId | null) => {
      if (event === 'SIGNED_OUT') set(null);
      listener?.(event, id ? { user: { id } } : null);
      await new Promise((resolve) => { setTimeout(resolve, 20); });
    },
    answer: (more: ProfileUpdate) => { answers = { ...answers, ...more }; },
  };
}

const hold = (code: string) => holdInvitation(code);
const users = async (id: string) => (await db.admin.rows('select 1 from auth.users where id = $1', [id])).length;

async function join(b: ReturnType<typeof browser>, username = 'pip') {
  const came = await good(b.auth.google.finish(BACK));
  expect(came).toMatchObject({ how: 'signed-in', signedIn: { isNew: true } });
  b.answer({ username, displayName: 'Pip' });
  return b.auth.confirmAgeAndTerms();
}

describe('with an invitation', () => {
  test('Google, then age and terms, then an account and a friend; the invitation is used up', async () => {
    const b = browser(PIP, { demo: true });
    const [{ code }] = (await db.user(w.olive.id).rows('select code from make_invitation(null)')) as [{ code: string }];
    await hold(code);
    expect(await good(b.auth.invitations.look(code))).toEqual({ invitedBy: 'Olive', toGroup: false, yours: false });
    expect(await b.auth.google.before()).toEqual({ demo: true, others: false });
    await good(b.auth.google.begin());
    expect(b.log).toEqual(['asked for openid email profile', 'left for https://accounts.test/']);
    const came = await good(b.auth.google.finish(BACK));
    expect(came).toMatchObject({ how: 'signed-in', signedIn: { isNew: true, profile: { username: null, displayName: 'Pip Example' } } });
    // Nothing of the device's goes anywhere before there is an account.
    expect(b.log).not.toContain('lists go to the account');
    b.answer({ username: 'pip', displayName: 'Pip' });
    expect(await good(b.auth.confirmAgeAndTerms())).toMatchObject({ username: 'pip', displayName: 'Pip' });
    expect(b.log.slice(2)).toEqual(['put the demo away', 'lists are Pip’s', 'lists go to the account']);
    expect(await heldInvitation()).toBeNull();
    expect(await db.admin.rows('select 1 from friendships f where f::text like $1 and f::text like $2', [`%${PIP}%`, `%${w.olive.id}%`])).toHaveLength(1);
    expect(await no(browser(null).auth.invitations.look(code))).toEqual({ kind: 'not-found' });
    // And the next time it is one press.
    expect(await good(browser(PIP).auth.google.finish(BACK))).toMatchObject({ how: 'signed-in', signedIn: { isNew: false } });
  });

  test('a username that is taken is said, and the account waits', async () => {
    const b = browser(PIP);
    await hold(w.invitation);
    expect(await no(join(b, 'olive') as never)).toEqual({ kind: 'invalid', fields: { username: 'taken' } });
    b.answer({ username: 'pip' });
    expect(await good(b.auth.confirmAgeAndTerms())).toMatchObject({ username: 'pip' });
  });

  test('one that is used by somebody else in the meantime makes no account', async () => {
    const [b, c] = [browser(PIP), browser(uuid(502))];
    await hold(w.invitation);
    await good(b.auth.google.finish(BACK));
    await good(await join(c, 'quick') as never);
    await hold(w.invitation);
    b.answer({ username: 'pip', displayName: 'Pip' });
    expect(await no(b.auth.confirmAgeAndTerms())).toEqual({ kind: 'not-allowed', reason: 'needs-invitation' });
    expect(await db.admin.rows('select 1 from profiles where id = $1', [PIP])).toEqual([]);
  });

  test('somebody too young leaves nothing behind', async () => {
    const b = browser(PIP);
    await hold(w.invitation);
    await good(b.auth.google.finish(BACK));
    await good(b.auth.abandonSignUp());
    expect(await users(PIP)).toBe(0);
    expect(await heldInvitation()).toBeNull();
    expect(await good(browser(null).auth.invitations.look(w.invitation))).toBeTruthy();
  });
});

describe('without one', () => {
  beforeEach(async () => { await hold('f'.repeat(40)); });

  test('a stranger gets no account, and Google’s word for them is not kept', async () => {
    const b = browser(PIP);
    expect(await good(b.auth.google.finish(BACK))).toEqual({ how: 'not-invited' });
    expect(await users(PIP)).toBe(0);
    expect(await heldInvitation()).toBeNull();
    expect(await good(b.auth.google.here())).toBeNull();
  });

  test('a member needs none', async () => {
    const b = browser(w.olive.id);
    expect(await good(b.auth.google.finish(BACK))).toMatchObject({ how: 'signed-in', signedIn: { isNew: false, profile: { username: 'olive' } } });
  });
});

describe('coming back from Google', () => {
  test('says what happened', async () => {
    const { auth, net } = browser(PIP);
    const back = async (rest: string) => good(auth.google.finish(`https://a.test/signed-in${rest}`));
    expect(await back('?error=access_denied&error_description=x')).toEqual({ how: 'gave-up' });
    expect(await back('?error=server_error&error_description=invitation_needed')).toEqual({ how: 'not-invited' });
    expect(await back('?error=access_denied&error_code=signup_disabled')).toEqual({ how: 'not-invited' });
    expect(await back('?error=invalid_request&error_code=bad_oauth_state')).toEqual({ how: 'lost' });
    expect(await back('')).toEqual({ how: 'lost' });
    expect(await back('?code=old')).toEqual({ how: 'lost' });
    net.cut = true;
    expect(await no(auth.google.finish(BACK))).toEqual({ kind: 'offline' });
  });
});

describe('a device two people use', () => {
  test('the first one’s lists stop the second at the door until they are off it', async () => {
    const b = browser(w.fern.id, { others: { lists: 3, saved: true } });
    expect(await good(b.auth.google.finish(BACK))).toEqual({ how: 'others-lists', lists: 3, saved: true });
    expect(b.log).toEqual([]);
    await good(b.auth.google.takeOffOthersLists());
    expect(await good(b.auth.google.carryOn())).toMatchObject({ how: 'signed-in' });
    expect(b.log).toEqual(['took off the others', 'put the demo away', `lists are ${w.fern.id}`, 'lists go to the account']);
  });

  test('left at that question, nobody is signed in the next time the app opens', async () => {
    const b = browser(w.fern.id, { others: { lists: 3, saved: true } });
    await good(b.auth.google.finish(BACK));
    expect(await good(b.auth.google.here())).toBeNull();
    expect(b.log).toEqual([]);
  });
});

describe('leaving', () => {
  test('sends what is waiting, stops, and says whether it all got there', async () => {
    const b = browser(w.olive.id);
    await good(b.auth.google.finish(BACK));
    b.log.length = 0;
    await good(b.auth.signOut());
    expect(b.log).toEqual(['lists stop', 'left, saved']);
    expect(stored.has('profile')).toBe(false);

    const c = browser(w.olive.id);
    await good(c.auth.google.finish(BACK));
    c.log.length = 0;
    c.net.cut = true;
    expect(await c.auth.google.saveAll()).toBe(false);
    await good(c.auth.signOut());
    expect(c.log).toEqual(['lists stop', 'left, not saved']);
  });

  test('for good: the lists stop first, so that erasing the device cannot reach the account', async () => {
    const b = browser(w.olive.id);
    await good(b.auth.google.finish(BACK));
    b.log.length = 0;
    b.net.cut = true;
    expect((await b.auth.deleteAccount()).ok).toBe(false);
    b.net.cut = false;
    expect(await users(w.olive.id)).toBe(1);
    b.log.length = 0;
    await good(b.auth.deleteAccount());
    expect(b.log).toEqual(['lists stop', 'erased the device']);
    expect(await users(w.olive.id)).toBe(0);
  });

  test('erasing the device leaves the account', async () => {
    const b = browser(w.olive.id);
    await good(b.auth.google.finish(BACK));
    b.log.length = 0;
    await good(b.auth.eraseDevice());
    expect(b.log).toEqual(['lists stop', 'erased the device']);
    expect(await users(w.olive.id)).toBe(1);
  });

  test('signed out by the server or in another tab, the app is told, once', async () => {
    const b = browser(w.olive.id);
    await good(b.auth.google.finish(BACK));
    await b.say('TOKEN_REFRESHED', w.olive.id);
    b.log.length = 0;
    let told = 0;
    b.auth.google.onChange(() => { told += 1; });
    await b.say('SIGNED_IN', w.olive.id);
    expect(told).toBe(0);
    await b.say('SIGNED_OUT', null);
    expect(told).toBe(1);
    expect(b.log).toEqual(['lists stop', 'left, not saved']);
    expect(await good(b.auth.google.here())).toBeNull();
  });
});

describe('opening the app', () => {
  test('while signing out in another tab signs nobody in', async () => {
    const b = browser(w.olive.id);
    await good(b.auth.google.finish(BACK));
    await b.say('SIGNED_OUT', null);
    await good(b.auth.google.finish(BACK));
    b.log.length = 0;
    b.net.slow = true;
    const [here] = await Promise.all([good(b.auth.google.here()), b.say('SIGNED_OUT', null)]);
    expect(here).toBeNull();
    expect(stored.has('profile')).toBe(false);
    expect(b.log.at(-1)).not.toBe('lists go to the account');
  });

  test('without a connection a member is still themselves', async () => {
    const b = browser(w.olive.id);
    await good(b.auth.google.finish(BACK));
    b.net.cut = true;
    expect(await good(b.auth.google.here())).toMatchObject({ profile: { username: 'olive' }, isNew: false });
  });

  test('an account deleted on another device is over here too, and the lists stay', async () => {
    const b = browser(w.olive.id);
    await good(b.auth.google.finish(BACK));
    await db.admin.run('delete from auth.users where id = $1', [w.olive.id]);
    b.net.gone = true;
    b.log.length = 0;
    expect(await good(b.auth.google.here())).toBeNull();
    expect(b.log).toEqual(['lists stop', 'left, not saved']);
  });

  test('sign-up left half way is taken up again, with its invitation', async () => {
    const b = browser(PIP);
    await hold(w.invitation);
    await good(b.auth.google.finish(BACK));
    expect(await good(b.auth.google.here())).toMatchObject({ isNew: true, profile: { displayName: 'Pip Example' } });
  });
});

test('an invitation made, listed, withdrawn and answered', async () => {
  const [olive, sid] = [browser(w.olive.id), browser(w.sid.id)];
  await good(olive.auth.google.finish(BACK));
  await good(sid.auth.google.finish(BACK));
  const [first, second] = [await good(olive.auth.invitations.make()), await good(olive.auth.invitations.make(w.group))];
  expect(first.link).toMatch(/\/join#[0-9a-f]{40}$/);
  const codeOf = (link: string) => link.slice(-40);
  const mine = await good(olive.auth.invitations.mine());
  expect(mine.find((one) => one.id === second.id)).toMatchObject({ group: { id: w.group } });
  await good(olive.auth.invitations.withdraw(first.id));
  expect(await no(sid.auth.invitations.accept(codeOf(first.link)))).toEqual({ kind: 'not-found' });
  expect(await no(olive.auth.invitations.accept(codeOf(second.link)))).toEqual({ kind: 'not-allowed', reason: 'own-invitation' });
  expect(await good(sid.auth.invitations.accept(codeOf(second.link)))).toEqual({ friendId: w.olive.id, groupId: w.group });
});

test('the first member of all comes by the founder’s code, and has no friend by it', async () => {
  const b = browser(PIP);
  const code = await foundersCode(db);
  await hold(code);
  expect(await good(b.auth.invitations.look(code))).toEqual({ invitedBy: null, toGroup: false, yours: false });
  await good(await join(b) as never);
});
