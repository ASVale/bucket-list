/**
 * The friend request state machine. One `Friendship` describes the link between
 * two people; no link at all is `null`. The same transitions will be enforced
 * by the database.
 */
export interface Friendship {
  requesterId: string;
  addresseeId: string;
  status: 'pending' | 'accepted' | 'blocked';
  /** ISO 8601. */
  createdAt: string;
  /** When the request was accepted. */
  acceptedAt?: string;
  /** Who has blocked the other. Both may have. Only set when blocked. */
  blockedBy?: string[];
}

export type FriendAction =
  | 'send'
  | 'accept'
  | 'decline'
  | 'cancel'
  | 'remove'
  | 'block'
  | 'unblock';

export type FriendRefusal =
  | 'yourself'
  | 'already-sent'
  | 'already-friends'
  /** You blocked them: unblock first. */
  | 'you-blocked-them'
  /** They blocked you. Show this as "not found"; never reveal a block. */
  | 'hidden'
  | 'no-request'
  | 'not-friends'
  | 'not-blocked';

export type FriendStep =
  | { ok: true; link: Friendship | null }
  | { ok: false; reason: FriendRefusal };

const no = (reason: FriendRefusal): FriendStep => ({ ok: false, reason });
const to = (link: Friendship | null): FriendStep => ({ ok: true, link });

/** What happens when `actorId` does `action` to `otherId`. Never mutates. */
export function stepFriendship(
  link: Friendship | null,
  action: FriendAction,
  actorId: string,
  otherId: string,
  at: Date,
): FriendStep {
  if (actorId === otherId) return no('yourself');
  const iso = at.toISOString();
  const blockers = link?.status === 'blocked' ? (link.blockedBy ?? []) : [];
  const iBlocked = blockers.includes(actorId);

  if (action === 'block') {
    if (iBlocked) return to(link);
    return to({
      requesterId: actorId,
      addresseeId: otherId,
      status: 'blocked',
      createdAt: iso,
      blockedBy: [...blockers, actorId],
    });
  }
  if (action === 'unblock') {
    if (!link || !iBlocked) return no('not-blocked');
    const rest = blockers.filter((id) => id !== actorId);
    return to(rest.length > 0 ? { ...link, blockedBy: rest } : null);
  }
  if (iBlocked) return no('you-blocked-them');
  if (blockers.length > 0) return no('hidden');

  const incoming = link?.status === 'pending' && link.addresseeId === actorId;
  const outgoing = link?.status === 'pending' && link.requesterId === actorId;
  const accepted = (): FriendStep => to({ ...link!, status: 'accepted', acceptedAt: iso });

  switch (action) {
    case 'send':
      if (link?.status === 'accepted') return no('already-friends');
      if (outgoing) return no('already-sent');
      // They had already asked: asking back is a yes.
      if (incoming) return accepted();
      return to({ requesterId: actorId, addresseeId: otherId, status: 'pending', createdAt: iso });
    case 'accept':
      return incoming ? accepted() : no('no-request');
    case 'decline':
      return incoming ? to(null) : no('no-request');
    case 'cancel':
      return outgoing ? to(null) : no('no-request');
    case 'remove':
      return link?.status === 'accepted' ? to(null) : no('not-friends');
  }
}
