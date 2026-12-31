/** Profiles, friends, blocking and reporting. */
import {
  ASK_AGAIN_AFTER_TAKING_BACK_MS,
  ASK_AGAIN_MS,
  canBeDiscovered,
  canSeeProfile,
  INTERESTS,
  isProfileVisibility,
  normaliseUsername,
  rankSuggestions,
  stepFriendship,
  validateBio,
  validateDisplayName,
  validateInterests,
  validatePlainId,
  validateReportDetails,
  validateUsername,
  type FriendAction,
} from '@/core';

import type {
  Field,
  FieldReason,
  FriendsArea,
  InterestsArea,
  ModerationArea,
  PersonProfile,
  ProfilesArea,
  ReportReason,
  ReportSubject,
  Standing,
} from '../types';
import { bestBadges } from './badges';
import { onRequestSent, wasTurnedDown } from './behaviour';
import { invalid, need, notAllowed, notFound, Refusal, type Engine } from './engine';
import { demoFriendsOf, demoPerson, PEOPLE, type DemoPerson } from './people';
import { myProfile, ownValue, type Account, type StoredProfile } from './state';
import { byName, cardOf, type World } from './world';

const SEARCH_RESULTS = 20;

/** The type makes sure that none is missing. */
const REPORT_REASONS: Record<ReportReason, true> = {
  spam: true, unkind: true, hateful: true, sexual: true, dangerous: true, impersonation: true,
  'private-information': true, 'something-else': true,
};

export function createProfiles(
  engine: Engine,
  world: World,
  onChanged: (account: Account) => void,
): ProfilesArea {
  function isTaken(username: string, me: Account): boolean {
    return (
      PEOPLE.some((person) => person.username === username) ||
      engine.data.accounts.some((one) => one.id !== me.id && one.profile.username === username)
    );
  }

  /**
   * Searching, looking up a username and asking whether one is free all answer
   * "does this person exist?", so together they share one limit.
   */
  const countLookUp = (me: Account) => engine.limit('peopleSearch', me.id);

  async function view(me: Account, id: string): Promise<PersonProfile> {
    if (id === me.id) {
      const { bio, interests, createdAt } = me.profile;
      const { level, badges } = engine.options.rewards();
      return {
        ...world.myCard(me), standing: 'you', access: 'full',
        bio, interests, createdAt, mutualFriends: [], lists: [],
        level, badges: bestBadges(badges),
      };
    }
    const person = demoPerson(id);
    const standing = world.standing(me, id);
    const card = world.card(me, id);
    const empty = { bio: '', interests: [], createdAt: null, mutualFriends: [], lists: [] };
    // Someone I blocked keeps their card for me, so that I can unblock them.
    if (person && standing === 'blocked-by-you') {
      return { ...cardOf(person), standing, access: 'card', ...empty };
    }
    if (!person || !card) throw notFound();

    const lists = await Promise.all(world.visibleLists(me, person).map((list) => world.summary(list)));
    if (!canSeeProfile(world.viewerOf(me, id), person)) {
      return { ...card, standing, access: 'card', ...empty, lists };
    }
    return {
      ...card,
      standing,
      access: 'full',
      bio: person.bio,
      interests: [...person.interests],
      createdAt: new Date(engine.data.demoEpoch - 400 * 86_400_000).toISOString(),
      mutualFriends: world.mutualFriends(me, id).map(cardOf),
      lists,
      level: person.level,
      badges: bestBadges(world.badgesOf(person)),
    };
  }

  return {
    mine: () => engine.run(async () => myProfile(await engine.anyone())),

    byId: (id) => engine.run(async () => view(await engine.member(), id)),

    byUsername: (input) =>
      engine.run(async () => {
        const me = await engine.member();
        const username = normaliseUsername(input);
        if (username === me.profile.username) return view(me, me.id);
        countLookUp(me);
        const person = PEOPLE.find((one) => one.username === username);
        if (!person) throw notFound();
        return view(me, person.id);
      }),

    update: (changes) =>
      engine.run(async () => {
        const me = await engine.anyone();
        const next: StoredProfile = { ...me.profile };
        const fields: Partial<Record<Field, FieldReason>> = {};
        const check = <T>(
          field: Field,
          checked: { ok: true; value: T } | { ok: false; reason: FieldReason },
          apply: (value: T) => void,
        ) => {
          if (checked.ok) apply(checked.value);
          else fields[field] = checked.reason;
        };

        const rules = engine.options.filterRules;
        if (changes.username !== undefined) {
          if (me.kind === 'guest') throw new Refusal({ kind: 'not-signed-in' });
          check('username', validateUsername(changes.username, rules), (username) => {
            // Being told that a name is taken is an answer too.
            if (username !== me.profile.username) engine.checkLimit('peopleSearch', me.id);
            if (isTaken(username, me)) {
              engine.countUse('peopleSearch', me.id);
              fields.username = 'taken';
            } else next.username = username;
          });
        }
        if (changes.displayName !== undefined) {
          check('displayName', validateDisplayName(changes.displayName, rules), (value) => {
            next.displayName = value;
          });
        }
        if (changes.bio !== undefined) {
          check('bio', validateBio(changes.bio, rules), (value) => {
            next.bio = value;
          });
        }
        if (changes.interests !== undefined) {
          check('interests', validateInterests(changes.interests), (value) => {
            next.interests = value;
          });
        }
        for (const field of ['avatarId', 'titleId'] as const) {
          const id = changes[field];
          if (id === null) next[field] = null;
          else if (id !== undefined) {
            check(field, validatePlainId(id), (value) => {
              next[field] = value;
            });
          }
        }
        if (changes.profileVisibility !== undefined) {
          if (isProfileVisibility(changes.profileVisibility)) next.profileVisibility = changes.profileVisibility;
          else fields.profileVisibility = 'malformed';
        }
        if (changes.shareActivity !== undefined) {
          if (typeof changes.shareActivity === 'boolean') next.shareActivity = changes.shareActivity;
          else fields.shareActivity = 'malformed';
        }
        if (Object.keys(fields).length > 0) throw new Refusal({ kind: 'invalid', fields });

        me.profile = next;
        onChanged(me);
        engine.touch();
        return myProfile(me);
      }),

    isUsernameAvailable: (input) =>
      engine.run(async () => {
        const me = await engine.anyone();
        const username = need('username', validateUsername(input, engine.options.filterRules));
        countLookUp(me);
        return !isTaken(username, me);
      }),

    search: (input) =>
      engine.run(async () => {
        const me = await engine.member();
        const prefix = normaliseUsername(input);
        if (prefix.length < 2) return [];
        countLookUp(me);
        return PEOPLE.filter(
          (person) =>
            world.card(me, person.id) !== null &&
            (person.username === prefix ||
              (person.username.startsWith(prefix) &&
                canBeDiscovered(world.viewerOf(me, person.id), person))),
        )
          .sort((a, b) => (a.username === prefix ? -1 : b.username === prefix ? 1 : a.username < b.username ? -1 : 1))
          .slice(0, SEARCH_RESULTS)
          .map(cardOf);
      }),
  };
}

/** Blocking someone ends the invitations between you, whoever sent them. */
function dropInvitations(me: Account, id: string): void {
  me.groups = me.groups.filter(
    (group) => !group.invites.some((one) => one.userId === me.id && one.invitedBy === id),
  );
  for (const group of me.groups) {
    group.invites = group.invites.filter((one) => one.userId !== id || one.invitedBy !== me.id);
  }
}

export function createFriends(engine: Engine, world: World): FriendsArea {
  const act = (action: FriendAction) => (id: string) =>
    engine.run(async (): Promise<Standing> => {
      const me = await engine.member();
      if (id !== me.id && !demoPerson(id)) throw notFound();
      const step = stepFriendship(ownValue(me.friendships, id) ?? null, action, me.id, id, new Date(engine.now()));
      if (!step.ok) throw step.reason === 'hidden' ? notFound() : notAllowed(step.reason);
      const now = engine.now();
      const lately = (me.tookBack ?? []).filter((one) => Date.parse(one.at) > now - ASK_AGAIN_AFTER_TAKING_BACK_MS);
      const tooSoon = wasTurnedDown(me, me.id, id, now) || lately.some((one) => one.addresseeId === id);
      if (action === 'send' && step.link?.status === 'pending' && tooSoon) throw notAllowed('asked-recently');
      if (action === 'send') engine.limit('friendRequest', me.id);
      // Kept only for as long as it counts. Asking somebody oneself ends their wait.
      me.turnedDown = (me.turnedDown ?? []).filter((one) =>
        Date.parse(one.at) > now - ASK_AGAIN_MS && !(action === 'send' && one.requesterId === id));
      me.tookBack = lately;
      // A request that ends without a yes, by blocking them too: mine was taken back, theirs turned down.
      const asked = ownValue(me.friendships, id);
      if (asked?.status === 'pending' && (!step.link || action === 'block')) {
        if (asked.requesterId === me.id) me.tookBack.push({ addresseeId: id, at: engine.iso() });
        else me.turnedDown.push({ requesterId: id, addresseeId: me.id, at: engine.iso() });
      }
      if (step.link) me.friendships[id] = step.link;
      else delete me.friendships[id];
      if (action === 'block') dropInvitations(me, id);
      if (action === 'send' && step.link?.status === 'pending') onRequestSent(me, id, engine.now());
      engine.touch();
      return world.standing(me, id);
    });

  return {
    list: () => engine.run(async () => world.friendsOf(await engine.member()).map(cardOf).sort(byName)),

    requests: () =>
      engine.run(async () => {
        const me = await engine.member();
        const pending = Object.entries(me.friendships)
          .filter(([, link]) => link.status === 'pending')
          .sort(([, a], [, b]) => (a.createdAt < b.createdAt ? 1 : -1))
          .flatMap(([id, link]) => {
            const person = world.card(me, id);
            return person ? [{ mine: link.requesterId === me.id, person, sentAt: link.createdAt }] : [];
          });
        const pick = (mine: boolean) =>
          pending.filter((one) => one.mine === mine).map(({ person, sentAt }) => ({ person, sentAt }));
        return { received: pick(false), sent: pick(true) };
      }),

    sendRequest: act('send'),
    accept: act('accept'),
    decline: act('decline'),
    cancelRequest: act('cancel'),
    remove: act('remove'),
    block: act('block'),
    unblock: act('unblock'),

    blocked: () =>
      engine.run(async () => {
        const me = await engine.member();
        return PEOPLE.filter((person) => me.friendships[person.id]?.blockedBy?.includes(me.id))
          .map(cardOf)
          .sort(byName);
      }),

    suggestions: () =>
      engine.run(async () => {
        const me = await engine.member();
        const candidates = PEOPLE.filter(
          (person) =>
            !me.friendships[person.id] && canBeDiscovered(world.viewerOf(me, person.id), person),
        );
        const cards = (ids: string[]) => ids.map((id) => cardOf(demoPerson(id) as DemoPerson));
        return rankSuggestions(
          { friendIds: world.friendsOf(me).map((friend) => friend.id), interests: me.profile.interests },
          candidates.map((person) => ({
            ...person,
            friendIds: demoFriendsOf(person.id),
            // Only what a stranger may see: naming an interest gives it away.
            interests: canSeeProfile(world.viewerOf(me, person.id), person) ? person.interests : [],
          })),
        ).map(({ id, mutualFriendIds, sharedInterests }) => ({
          person: cards([id])[0]!,
          mutualFriends: cards(mutualFriendIds),
          sharedInterests,
        }));
      }),
  };
}

export function createModeration(
  engine: Engine,
  world: World,
  /** Who wrote it, or null if there is no such comment. */
  authorOfComment: (me: Account, id: string) => string | null,
): ModerationArea {
  function ownerOf(me: Account, subject: ReportSubject): string | null {
    switch (subject.type) {
      case 'user':
        return subject.id === me.id || demoPerson(subject.id) ? subject.id : null;
      case 'community-list':
        if (me.published.some((list) => list.id === subject.id)) return me.id;
        return world.entry(subject.id) ? 'someone' : null;
      case 'comment':
        return authorOfComment(me, subject.id);
    }
  }

  return {
    report: (subject, reason, details = '') =>
      engine.run(async () => {
        if (typeof reason !== 'string' || !Object.hasOwn(REPORT_REASONS, reason)) {
          throw invalid('reason', 'malformed');
        }
        const me = await engine.anyone();
        const owner = ownerOf(me, subject);
        if (owner === null) throw notFound();
        if (owner === me.id) throw notAllowed('your-own');
        const text = need('details', validateReportDetails(details));
        const already = me.reports.some(
          (one) => one.subject.type === subject.type && one.subject.id === subject.id,
        );
        if (already) return null;
        engine.limit('report', me.id);
        me.reports.push({ subject: { ...subject }, reason, details: text, at: engine.iso() });
        if (subject.type !== 'user') me.hidden.push(subject.id);
        engine.touch();
        return null;
      }),
  };
}

export function createInterests(engine: Engine): InterestsArea {
  return { list: () => engine.run(() => INTERESTS) };
}
