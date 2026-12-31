/**
 * How the demo people react. Everything they do by themselves is in this file.
 *
 * Reactions are planned with a due time and carried out the next time anything
 * is asked of the backend after that (or at once, while a screen is listening).
 * They survive the app being closed.
 */
import { ASK_AGAIN_MS, stepFriendship } from '@/core';

import type { ChangeTopic, CommentTarget } from '../types';
import { RACHEL_FILM_REPLIES, RACHEL_REPLIES, VISITOR_REPLIES } from './demoComments';
import { choose } from './hash';
import { DEXTER, demoPerson, MINA, PEOPLE, RACHEL } from './people';
import type { Account, PlannedEvent } from './state';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

const DELAYS = {
  /** How long people take to say yes. Those who answer "never" leave it. */
  soon: 12 * SECOND,
  later: 30 * MINUTE,
  reply: 20 * SECOND,
} as const;

/** Who asks to be friends after sign-up, and when. */
const INCOMING = [
  { personId: MINA, after: 15 * SECOND },
  { personId: DEXTER, after: 2 * MINUTE },
];

// `Omit` on its own would flatten the union.
type Plan = PlannedEvent extends infer E ? (E extends PlannedEvent ? Omit<E, 'id' | 'dueAt'> : never) : never;

function plan(account: Account, now: number, after: number, event: Plan): void {
  const dueAt = now + after;
  account.planned.push({ ...event, dueAt, id: `${event.does}-${event.personId}-${dueAt}` } as PlannedEvent);
}

/** After the username step: a couple of people say hello. */
export function onJoined(account: Account, now: number): void {
  for (const { personId, after } of INCOMING) {
    plan(account, now, after, { does: 'send-request', personId });
  }
}

export function onRequestSent(account: Account, personId: string, now: number): void {
  const answers = demoPerson(personId)?.answers ?? 'never';
  if (answers !== 'never') plan(account, now, DELAYS[answers], { does: 'accept-request', personId });
}

export function onInvited(account: Account, groupId: string, personId: string, now: number): void {
  const answers = demoPerson(personId)?.answers ?? 'never';
  if (answers !== 'never') {
    plan(account, now, DELAYS[answers], { does: 'accept-invite', personId, groupId });
  }
}

/** Someone answers the first thing written in each visitors' book. */
function onVisited(account: Account, target: CommentTarget & { on: 'community-list' }, about: string, now: number): void {
  const sameBook = (other: CommentTarget) => other.on === 'community-list' && other.listId === target.listId;
  const answered =
    account.planned.some((event) => event.does === 'reply' && sameBook(event.target)) ||
    account.comments.some((comment) => comment.authorId !== account.id && sameBook(comment.target));
  if (answered) return;
  const around = PEOPLE.filter((person) => account.friendships[person.id]?.status !== 'blocked');
  if (around.length === 0) return;
  plan(account, now, DELAYS.reply, {
    does: 'reply',
    personId: choose(around, `${target.listId}#visitor`).id,
    target,
    about,
    body: choose(VISITOR_REPLIES, `${target.listId}#reply`),
  });
}

/** Rachel answers the first comment on each of the films she shares, and a visitor in a visitors' book. */
export function onCommented(account: Account, target: CommentTarget, about: string, now: number): void {
  if (target.on === 'community-list') return onVisited(account, target, about, now);
  if (target.on !== 'item' || !('groupId' in target)) return;
  const group = account.groups.find((one) => one.id === target.groupId);
  if (!group?.members.some((member) => member.userId === RACHEL)) return;
  const sameItem = (other: CommentTarget) =>
    other.on === 'item' && 'groupId' in other &&
    other.groupId === target.groupId && other.listId === target.listId && other.itemId === target.itemId;
  const answered =
    account.planned.some((event) => event.does === 'reply' && sameItem(event.target)) ||
    account.comments.some((comment) => comment.authorId === RACHEL && sameItem(comment.target));
  if (answered) return;
  plan(account, now, DELAYS.reply, {
    does: 'reply',
    personId: RACHEL,
    target,
    about,
    body: choose(target.listId === 'films' ? RACHEL_FILM_REPLIES : RACHEL_REPLIES, `${target.listId}:${target.itemId}`),
  });
}

/** Carry out everything that is due. Returns what changed. */
export function settle(account: Account, now: number): ChangeTopic[] {
  const due = account.planned
    .filter((event) => event.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt);
  if (due.length === 0) return [];
  account.planned = account.planned.filter((event) => event.dueAt > now);

  const topics = new Set<ChangeTopic>();
  for (const event of due) {
    for (const topic of happen(account, event)) topics.add(topic);
  }
  return [...topics];
}

/** Asking the same person again has to wait a while. The person who said no may ask whenever they like. */
export const wasTurnedDown = (account: Account, requesterId: string, addresseeId: string, now: number): boolean =>
  (account.turnedDown ?? []).some((one) =>
    one.requesterId === requesterId && one.addresseeId === addresseeId && Date.parse(one.at) > now - ASK_AGAIN_MS);

/** Things may have changed since it was planned: then nothing happens. */
function happen(account: Account, event: PlannedEvent): ChangeTopic[] {
  const { personId } = event;
  const at = new Date(event.dueAt);
  const link = account.friendships[personId] ?? null;

  switch (event.does) {
    case 'send-request':
    case 'accept-request': {
      if (event.does === 'send-request' && (link || wasTurnedDown(account, personId, account.id, event.dueAt))) return [];
      const action = event.does === 'send-request' ? 'send' : 'accept';
      const step = stepFriendship(link, action, personId, account.id, at);
      if (!step.ok || !step.link) return [];
      account.friendships[personId] = step.link;
      if (action === 'send') {
        // They have asked, so I need not wait to.
        account.turnedDown = account.turnedDown?.filter((one) => one.requesterId !== account.id || one.addresseeId !== personId);
        account.tookBack = account.tookBack?.filter((one) => one.addresseeId !== personId);
      }
      return action === 'accept' ? ['friends', 'activity'] : ['friends'];
    }
    case 'accept-invite': {
      const group = account.groups.find((one) => one.id === event.groupId);
      const invite = group?.invites.find((one) => one.userId === personId);
      // Asked by somebody who has left the group since, it is worth nothing.
      const stands = invite && group?.members.some((member) => member.userId === invite.invitedBy);
      if (!group || !stands || link?.status === 'blocked') return [];
      group.invites = group.invites.filter((invite) => invite.userId !== personId);
      group.members.push({ userId: personId, joinedAt: at.toISOString() });
      return ['groups'];
    }
    case 'reply': {
      const { target } = event;
      if (link?.status === 'blocked') return [];
      const groupId = target.on === 'item' && 'groupId' in target ? target.groupId : null;
      const group = account.groups.find((one) => one.id === groupId);
      const stillThere =
        target.on === 'community-list'
          ? !target.listId.startsWith('mine-') || account.published.some((list) => list.id === target.listId)
          : group?.members.some((member) => member.userId === personId);
      if (!stillThere) return [];
      account.comments.push({
        id: `reply-${event.id}`,
        target,
        about: event.about,
        authorId: personId,
        body: event.body,
        at: at.toISOString(),
      });
      return ['comments'];
    }
  }
}
