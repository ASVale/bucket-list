/** Profiles, friends, blocking and reporting. */
import { INTERESTS, normaliseUsername, validateReportDetails, validateUsername } from '@/core';

import { bestBadges } from '../local/badges';
import { invalid, need, notAllowed, notFound, Refusal } from '../local/refusal';
import { checkProfile } from '../profileChanges';
import type {
  FriendsArea, InterestsArea, ModerationArea, MyProfile, NotAllowedReason, PersonCard, PersonProfile, ProfilesArea, ReportReason, Standing,
} from '../types';
import { AlreadyThere, run } from './ask';
import type { Here } from './here';
import { byName, card, cardOf, iso, sharedList, type PersonRow, type RawCard, type RawSharedList } from './shapes';

type RawProfile = RawCard & Pick<PersonProfile, 'standing' | 'access' | 'bio' | 'interests' | 'createdAt'> & {
  mutualFriends: RawCard[];
  lists: RawSharedList[];
  level?: number | null;
  badges?: { badgeId: string; tier: number; at?: string }[];
};

export function createProfiles(here: Here): ProfilesArea {
  const { ask } = here;
  const { draft, filterRules, invitation, rewards } = here.needs;

  /** As others see it, but with everything on it. */
  function mine({ id, username, displayName, avatarId, titleId, bio, interests, createdAt }: MyProfile & { username: string }): PersonProfile {
    const { level, badges } = rewards();
    return {
      id, username, displayName, avatarId, titleId, bio, interests, createdAt,
      standing: 'you', access: 'full', mutualFriends: [], lists: [], level, badges: bestBadges(badges),
    };
  }

  async function view(id: string): Promise<PersonProfile> {
    const me = await here.member();
    if (id === me.id) return mine(me);
    const { mutualFriends, lists, level, badges, createdAt, standing, access, bio, interests, ...person } =
      await ask.call<RawProfile>('person_profile', { p_user: id });
    return {
      ...card(person), standing, access, bio, interests,
      createdAt: createdAt && iso(createdAt),
      mutualFriends: mutualFriends.map(card),
      lists: lists.map((list) => sharedList(list, here.idOf(list))),
      ...(level && { level }),
      ...(badges && { badges: bestBadges(badges.map(({ at, ...badge }) => ({ ...badge, ...(at && { at: iso(at) }) }))) }),
    };
  }

  const isFree = async (username: string) =>
    ask.call<boolean>('username_available', { p_username: username, p_invitation: await invitation() });

  return {
    mine: () => run(() => here.profile()),
    byId: (id) => run(() => view(id)),

    byUsername: (input) =>
      run(async () => {
        const me = await here.member();
        const username = normaliseUsername(input);
        if (username === me.username) return mine(me);
        const isIt = (one: PersonRow) => one.username === username;
        const found = (await ask.call<PersonRow[]>('search_people', { p_query: username })).find(isIt)
          // Somebody I blocked is not found by searching, and can still be unblocked.
          ?? (await ask.call<PersonRow[]>('my_blocked_people')).find(isIt);
        if (!found) throw notFound();
        return view(found.id);
      }),

    update: (changes) =>
      run(async () => {
        const { id } = await here.account();
        const { next, fields } = checkProfile(changes, filterRules);
        if (await here.finished()) {
          if (Object.keys(fields).length > 0) throw new Refusal({ kind: 'invalid', fields });
          if (await ask.call<string>('update_profile', { p_changes: next }) !== 'ok') throw invalid('username', 'taken');
          return here.profile();
        }
        // Part way through signing up. It goes to the database all at once, at the end.
        if (next.username !== undefined && !(await isFree(next.username))) fields.username = 'taken';
        if (Object.keys(fields).length > 0) throw new Refusal({ kind: 'invalid', fields });
        draft.add(id, next);
        return here.profile();
      }),

    isUsernameAvailable: (input) =>
      run(async () => {
        await here.account();
        const username = need('username', validateUsername(input, filterRules));
        // My own is not taken by anybody else.
        return username === (await here.profile()).username || isFree(username);
      }),

    search: (input) =>
      run(async () => {
        await here.member();
        const prefix = normaliseUsername(input);
        if (prefix.length < 2) return [];
        return (await ask.call<PersonRow[]>('search_people', { p_query: prefix })).map(cardOf);
      }),
  };
}

type Connection = PersonRow & { standing: 'friend' | 'request-sent' | 'request-received'; since: string };

export function createFriends(here: Here): FriendsArea {
  const { ask } = here;
  const connections = async () => {
    await here.member();
    return ask.call<Connection[]>('my_connections');
  };

  /** End something between us by deleting its row: none deleted means that there was none. */
  const end = (id: string, status: 'pending' | 'accepted', from: 'me' | 'them' | 'either', otherwise: NotAllowedReason) =>
    run(async (): Promise<Standing> => {
      const me = (await here.member()).id;
      if (id === me) throw notAllowed('yourself');
      const gone = await ask.rows((table) => table('friendships').delete().eq('status', status)
        .in('requester_id', from === 'me' ? [me] : from === 'them' ? [id] : [me, id])
        .in('addressee_id', from === 'me' ? [id] : from === 'them' ? [me] : [me, id])
        .select('id'));
      if (gone.length === 0) throw notAllowed(otherwise);
      return 'none';
    });

  return {
    list: () => run(async () => (await connections()).filter((one) => one.standing === 'friend').map(cardOf).sort(byName)),

    requests: () =>
      run(async () => {
        const all = await connections();
        const pick = (standing: Connection['standing']) =>
          all.filter((one) => one.standing === standing).map((one) => ({ person: cardOf(one), sentAt: iso(one.since) }));
        return { received: pick('request-received'), sent: pick('request-sent') };
      }),

    sendRequest: (id) =>
      run(async (): Promise<Standing> => {
        await here.member();
        return await ask.call<string>('send_friend_request', { p_user: id }) === 'accepted' ? 'friend' : 'request-sent';
      }),
    accept: (id) =>
      run(async (): Promise<Standing> => {
        await here.member();
        await ask.call('accept_friend_request', { p_requester: id });
        return 'friend';
      }),
    decline: (id) => end(id, 'pending', 'them', 'no-request'),
    cancelRequest: (id) => end(id, 'pending', 'me', 'no-request'),
    remove: (id) => end(id, 'accepted', 'either', 'not-friends'),
    block: (id) =>
      run(async (): Promise<Standing> => {
        await here.member();
        await ask.call('block_user', { p_user: id });
        return 'blocked-by-you';
      }),
    unblock: (id) =>
      run(async (): Promise<Standing> => {
        const me = await here.member();
        const gone = await ask.rows((table) => table('blocks').delete().eq('blocker_id', me.id).eq('blocked_id', id).select('blocked_id'));
        if (gone.length === 0) throw notAllowed('not-blocked');
        return 'none';
      }),

    blocked: () =>
      run(async () => {
        await here.member();
        return (await ask.call<PersonRow[]>('my_blocked_people')).map(cardOf).sort(byName);
      }),

    suggestions: () =>
      run(async () => {
        await here.member();
        const rows = await ask.call<(PersonRow & { mutual_friend_ids: string[]; mutual_unnamed: boolean; shared_interests: string[] })[]>('friend_suggestions');
        const ids = [...new Set(rows.flatMap((row) => row.mutual_friend_ids))];
        const people = new Map<string, PersonCard>(ids.length === 0 ? []
          : (await ask.call<PersonRow[]>('get_profile_cards', { p_ids: ids })).map((one) => [one.id, cardOf(one)]));
        return rows.map((row) => ({
          person: cardOf(row),
          mutualFriends: row.mutual_friend_ids.flatMap((id) => people.get(id) ?? []),
          mutualUnnamed: row.mutual_unnamed,
          sharedInterests: row.shared_interests,
        }));
      }),
  };
}

/** The type makes sure that none is missing. */
const REASONS: Record<ReportReason, true> = {
  spam: true, unkind: true, hateful: true, sexual: true, dangerous: true, impersonation: true,
  'private-information': true, 'something-else': true,
};

/** @param onHidden a ready-made list was reported, and is to be seen no more */
export function createModeration(here: Here, onHidden: () => void): ModerationArea {
  return {
    report: (subject, reason, details = '') =>
      run(async () => {
        if (typeof reason !== 'string' || !Object.hasOwn(REASONS, reason)) throw invalid('reason', 'malformed');
        const me = await here.member();
        const text = need('details', validateReportDetails(details));
        if (subject.type === 'user' && subject.id === me.id) throw notAllowed('your-own');
        const readyMade = subject.type === 'community-list' && here.entry(subject.id);
        const about = subject.type === 'user' ? { reported_user_id: subject.id }
          : subject.type === 'comment' ? { comment_id: subject.id }
          : readyMade ? { ready_made_id: subject.id } : { community_list_id: subject.id };
        if (subject.type !== 'user') {
          const table = subject.type === 'comment' ? 'comments' : 'collections';
          const mine = readyMade ? []
            : await here.ask.rows((from) => from(table).select('id').eq('id', subject.id).eq('author_id', me.id));
          if (mine.length > 0) throw notAllowed('your-own');
        }
        try {
          await here.ask.rows((from) => from('reports').insert({ ...about, reason, details: text || null }));
        } catch (error) {
          // Reported before: accepted, and there is nothing more to do. What I reported is hidden
          // from me, so the database may say that there is no such thing.
          const [column, id] = Object.entries(about)[0]!;
          const before = error instanceof AlreadyThere
            || (await here.ask.rows((from) => from('reports').select('id').eq(column, id!).eq('reporter_id', me.id))).length > 0;
          if (!before) throw error;
        }
        if (readyMade) onHidden();
        return null;
      }),
  };
}

export const interests: InterestsArea = { list: () => run(() => INTERESTS) };
