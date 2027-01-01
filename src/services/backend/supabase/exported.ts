/** "Give me everything", with an account on the server: what is here, and what is there. */
import { OMITTED } from '../local/personalData';
import type { DataExport, MyProfile, Session } from '../types';
import type { Device } from './device';
import { iso } from './shapes';

type Row = Record<string, unknown>;
/** Under the names `private.export_my_data` gives them (migration 0015). Only what is read here. */
interface Held extends Record<string, unknown> {
  private_settings?: { terms_version?: string; privacy_version?: string; privacy_accepted_at?: string } | null;
  friends?: { username: string; status: string; sent_by_me: boolean; created_at: string; accepted_at: string | null }[];
  blocked_by_me?: { username: string; created_at: string }[];
  friend_requests_i_turned_down_lately?: { username: string; turned_down_at: string }[];
  friend_requests_i_took_back_lately?: { username: string; taken_back_at: string }[];
  groups?: { name: string; joined_at: string; owned_by_me: boolean }[];
  group_invitations?: { group: string; sent_by_me: boolean; created_at: string }[];
  comments?: { body: string; created_at: string }[];
  reports_i_made?: { kind: string; reason: string; details: string | null; created_at: string }[];
  recent_actions_counted_for_rate_limits?: { action: string; created_at: string }[];
}

const DEMO_ONLY = /demo|Scrambled|Other accounts/;

export async function exported(device: Device, held: Held, profile: MyProfile, session: Session): Promise<DataExport> {
  const { ageConfirmedAt, createdAt, privacyVersion: _seen, ...mine } = profile;
  const { lists, rewards, otherStoredData } = await device.exported();
  const settings = held.private_settings;
  const links = held.friends ?? [];
  const actions = new Map<string, string[]>();
  for (const { action, created_at } of held.recent_actions_counted_for_rate_limits ?? []) {
    actions.set(action, [...(actions.get(action) ?? []), iso(created_at)]);
  }
  return {
    app: 'Bucket List',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    about:
      'Everything Bucket List holds about you, apart from what is listed under "omitted" with the reason. What is on our server is under "onTheServer", as it is kept there; the rest is from this device, or the same things set out to be read. Times are in UTC.',
    omitted: [
      ...OMITTED.filter(({ what }) => !DEMO_ONLY.test(what)),
      { what: 'The codes of the invitations you have made', why: 'We do not keep them, only something that recognises one when it is used.' },
      { what: 'Who else is in your groups, and what they have done there', why: 'That is about them, not you. Your own ticks, notes and additions are here.' },
    ],
    account: {
      kind: 'account',
      email: session.email,
      createdAt,
      ageConfirmedAt,
      agreed: settings?.privacy_version
        ? { termsVersion: settings.terms_version ?? null, privacyVersion: settings.privacy_version, at: iso(settings.privacy_accepted_at ?? createdAt) }
        : null,
      signedInSince: session.startedAt,
      pendingCode: null,
    },
    profile: mine,
    lists,
    friends: links.filter(({ status }) => status === 'accepted')
      .map(({ username, created_at, accepted_at }) => ({ username, displayName: '', since: iso(accepted_at ?? created_at) })),
    friendRequests: links.filter(({ status }) => status !== 'accepted')
      .map(({ username, sent_by_me, created_at }) => ({ direction: sent_by_me ? 'sent' : 'received', username, at: iso(created_at) })),
    friendRequestsTurnedDown: (held.friend_requests_i_turned_down_lately ?? []).map(({ username, turned_down_at }) => ({ username, at: iso(turned_down_at) })),
    friendRequestsTakenBack: (held.friend_requests_i_took_back_lately ?? []).map(({ username, taken_back_at }) => ({ username, at: iso(taken_back_at) })),
    blocked: (held.blocked_by_me ?? []).map(({ username, created_at }) => ({ username, since: iso(created_at) })),
    groups: [
      ...(held.groups ?? []).map(({ name, joined_at, owned_by_me }) => ({
        name, role: owned_by_me ? 'owner' as const : 'member' as const, joinedAt: iso(joined_at), members: [], invitations: [], lists: [],
      })),
      ...(held.group_invitations ?? []).filter((one) => !one.sent_by_me).map(({ group }) => ({
        name: group, role: 'invited' as const, joinedAt: null, members: [], invitations: [], lists: [],
      })),
    ],
    comments: (held.comments ?? []).map(({ body, created_at }) => ({ on: '', body, at: iso(created_at) })),
    reports: (held.reports_i_made ?? []).map(({ kind, reason, details, created_at }) => ({
      about: kind, what: '', id: '', reason: reason as DataExport['reports'][number]['reason'], details: details ?? '', at: iso(created_at),
    })),
    savedCommunityLists: ((held.saved_community_lists as Row[] | undefined) ?? []).map((one) => ({ title: '', savedAt: iso(String(one.created_at)) })),
    hiddenFromYou: [],
    publishedLists: ((held.published_lists as { details: Row; items: unknown[] }[] | undefined) ?? []).map(({ details, items }) => ({
      title: String(details.title ?? ''),
      description: String(details.description ?? ''),
      interests: [],
      publishedAt: iso(String(details.published_at ?? details.created_at)),
      items: items as DataExport['publishedLists'][number]['items'],
    })),
    badgesShared: [],
    rewards,
    limitedActions: [...actions].map(([action, at]) => ({ action, countedFor: 'you', at })),
    otherStoredData,
    onTheServer: held,
  };
}
