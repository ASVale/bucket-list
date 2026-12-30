import { stepFriendship, type FriendAction, type Friendship } from '../friendship';

const at = new Date('2026-05-01T10:00:00.000Z');
const step = (link: Friendship | null, action: FriendAction, actor = 'me', other = 'sam') =>
  stepFriendship(link, action, actor, other, at);

function linkAfter(...steps: [FriendAction, actor: string][]): Friendship | null {
  let link: Friendship | null = null;
  for (const [action, actor] of steps) {
    const result = step(link, action, actor, actor === 'me' ? 'sam' : 'me');
    if (!result.ok) throw new Error(`${action} refused: ${result.reason}`);
    link = result.link && Object.freeze(result.link);
  }
  return link;
}

const sent = linkAfter(['send', 'me']);
const received = linkAfter(['send', 'sam']);
const friends = linkAfter(['send', 'me'], ['accept', 'sam']);
const blockedByMe = linkAfter(['block', 'me']);
const blockedByThem = linkAfter(['block', 'sam']);
const blockedByBoth = linkAfter(['block', 'me'], ['block', 'sam']);

describe('stepFriendship', () => {
  it('sends, then accepts', () => {
    expect(sent).toMatchObject({ requesterId: 'me', addresseeId: 'sam', status: 'pending' });
    expect(friends).toMatchObject({ status: 'accepted', acceptedAt: at.toISOString() });
  });

  it('treats asking someone who already asked as accepting', () => {
    expect(step(received, 'send')).toMatchObject({ ok: true, link: { status: 'accepted' } });
  });

  it.each([
    ['cancel', sent],
    ['decline', received],
    ['remove', friends],
    ['unblock', blockedByMe],
  ] as const)('%s leaves no link', (action, link) => {
    expect(step(link, action)).toEqual({ ok: true, link: null });
  });

  it.each([
    ['send', sent, 'already-sent'],
    ['send', friends, 'already-friends'],
    ['send', blockedByMe, 'you-blocked-them'],
    ['send', blockedByThem, 'hidden'],
    ['accept', null, 'no-request'],
    ['accept', sent, 'no-request'],
    ['accept', friends, 'no-request'],
    ['decline', sent, 'no-request'],
    ['cancel', received, 'no-request'],
    ['remove', null, 'not-friends'],
    ['remove', sent, 'not-friends'],
    ['unblock', null, 'not-blocked'],
    ['unblock', blockedByThem, 'not-blocked'],
    ['accept', blockedByThem, 'hidden'],
  ] as const)('refuses to %s when it makes no sense (%#)', (action, link, reason) => {
    expect(step(link, action)).toEqual({ ok: false, reason });
  });

  it('refuses every action on yourself', () => {
    expect(step(null, 'send', 'me', 'me')).toEqual({ ok: false, reason: 'yourself' });
  });

  it.each([null, sent, received, friends])('can block from any state (%#)', (link) => {
    expect(step(link, 'block')).toMatchObject({ ok: true, link: { status: 'blocked', blockedBy: ['me'] } });
  });

  it('ends the friendship for good when blocked and unblocked', () => {
    expect(linkAfter(['send', 'me'], ['accept', 'sam'], ['block', 'me'], ['unblock', 'me'])).toBeNull();
  });

  it('keeps their block when I lift mine', () => {
    const result = step(blockedByBoth, 'unblock');
    expect(result).toMatchObject({ ok: true, link: { status: 'blocked', blockedBy: ['sam'] } });
  });
});
