/**
 * The whole `Backend` with a server behind it. Accounts and everything between people are
 * in the database; the lists themselves are on the device, and `src/services/sync` keeps
 * the two the same. Using the app without an account stays on the device: `guest`.
 *
 * Everything it stands on is handed in, so that the tests can run it against the real
 * migrations (`supabase/tests/adapter.dbtest.ts`). `create.ts` has what the app uses.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { DEFAULT_FILTER_RULES, type TextFilterRules } from '@/core';

import { bestBadges, isPublicBadge } from '../local/badges';
import type { CommunityIndexEntry } from '../local/community';
import type { ListSource } from '../local/lists';
import type { OwnRewards } from '../local/otherStores';
import type { Backend, ChangeTopic, UserId } from '../types';
import { Ask, TIME_LIMIT_MS } from './ask';
import { createActivity, createComments, createCommunity } from './content';
import type { AuthNeeds, ListSync } from './contract';
import type { KeptDraft } from './draft';
import { createGroupLists, createGroups, createSharing } from './groups';
import { Here } from './here';
import { createFriends, createModeration, createProfiles, interests } from './people';

/** `SupabaseAuth` from `auth.ts`, as far as this file is concerned. */
export type ServerAuth = Backend['auth'] & {
  /** Told who is a member here with their lists sorted out, or null. Waits for what is returned. */
  onMember(listener: (userId: UserId | null) => Promise<void> | void): unknown;
};

export interface SupabaseOptions {
  client: SupabaseClient;
  auth: (needs: AuthNeeds) => ServerAuth;
  sync: ListSync;
  lists: ListSource;
  community: readonly CommunityIndexEntry[];
  /** The app without an account: a `LocalBackend` with nobody invented in it. */
  guest: Backend & Pick<AuthNeeds, 'putAwayDemo' | 'demoLeft'>;
  draft: KeptDraft;
  rewards: () => OwnRewards;
  invitation: () => Promise<string | null>;
  /** Calls back whenever the app comes to the front. */
  onFront?: (listener: () => void) => void;
  filterRules?: TextFilterRules;
  now?: () => number;
  limitMs?: number;
}

const ALL: ChangeTopic[] = ['friends', 'groups', 'comments', 'activity'];
/** Two pages come to one after the other ask once. */
const JUST_NOW_MS = 3000;

export class SupabaseBackend implements Backend {
  readonly auth: ServerAuth;
  readonly profiles: Backend['profiles'];
  readonly friends: Backend['friends'];
  readonly groups: Backend['groups'];
  readonly groupLists: Backend['groupLists'];
  readonly sharing: Backend['sharing'];
  readonly community: Backend['community'];
  readonly comments: Backend['comments'];
  readonly activity: Backend['activity'];
  readonly moderation: Backend['moderation'];
  readonly interests: Backend['interests'] = interests;

  private readonly listeners = new Set<(topics: ChangeTopic[]) => void>();
  private readonly ask: Ask;
  private readonly rewards: () => OwnRewards;
  private readonly fetchLists: () => Promise<boolean>;
  private readonly now: () => number;
  private refreshing = false;
  private refreshedAt = 0;
  private memberId: UserId | null = null;
  /** What others were last told of what I have earned, and the badges I had then. */
  private told: { of: UserId; shown: string; had: ReadonlySet<string> } | null = null;

  constructor({ client, auth, sync, lists, community, guest, draft, rewards, invitation, onFront, filterRules = DEFAULT_FILTER_RULES, now = Date.now, limitMs = TIME_LIMIT_MS }: SupabaseOptions) {
    this.ask = new Ask(client, limitMs);
    this.rewards = rewards;
    const here: Here = new Here({
      ask: this.ask, sync, lists, community, draft, filterRules, rewards, invitation, now, limitMs,
      auth: { currentSession: () => this.auth.currentSession() },
    });
    this.auth = auth({
      client, draft, sync, guest: guest.auth,
      myProfile: () => here.profile(),
      putAwayDemo: () => guest.putAwayDemo(),
      demoLeft: () => guest.demoLeft(),
    });

    /** The same question, answered on the device for somebody without an account. */
    const orGuest = <A extends object>(mine: A, theirs: A): A =>
      Object.fromEntries(Object.entries(mine).map(([name, method]) => [name, async (...args: unknown[]) => {
        const session = await this.auth.currentSession();
        if (!session.ok) return session;
        if (session.value?.kind === 'account') return method(...args);
        return (theirs as Record<string, (...args: unknown[]) => unknown>)[name]!(...args);
      }])) as A;

    const communityLists = createCommunity(here);
    const moderation = createModeration(here, communityLists.forgetHidden);
    const groupLists = createGroupLists(here);
    this.profiles = orGuest(createProfiles(here), guest.profiles);
    this.friends = orGuest(createFriends(here), guest.friends);
    this.groups = orGuest(createGroups(here), guest.groups);
    this.groupLists = orGuest(groupLists, guest.groupLists);
    this.sharing = orGuest(createSharing(here, groupLists.add), guest.sharing);
    this.community = orGuest(communityLists.area, guest.community);
    this.moderation = orGuest(moderation, guest.moderation);
    this.comments = orGuest(createComments(here, moderation), guest.comments);
    this.activity = orGuest(createActivity(here), guest.activity);

    this.auth.onMember(async (userId) => {
      this.memberId = userId;
      here.forget();
      communityLists.forgetHidden();
      if (userId) {
        this.refreshedAt = 0;
        await sync.startSync(client, userId);
        void this.showRewards();
      } else await sync.stopSync();
    });
    this.fetchLists = () => here.inStep();
    this.now = now;
    onFront?.(() => {
      if (!this.memberId) return;
      void this.showRewards();
      void this.refresh();
    });
  }

  /**
   * Nothing is pushed to the app: what others did is asked for when the app comes to the
   * front, when a page is opened, and now and then while a group's is (`src/state/live.ts`).
   */
  readonly subscribe: Backend['subscribe'] = (listener) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  /** Without a connection the pages still ask, and say so themselves. */
  readonly refresh = async (): Promise<void> => {
    if (!this.memberId || this.refreshing || this.now() - this.refreshedAt < JUST_NOW_MS) return;
    this.refreshing = true;
    try {
      await this.fetchLists().catch(() => false);
    } finally {
      this.refreshing = false;
      this.refreshedAt = this.now();
    }
    if (this.memberId) this.listeners.forEach((listener) => listener(ALL));
  };

  /**
   * Levels and badges are worked out on the device, so a profile shows what it was last
   * told. Only when it has changed. What is new since the app was opened goes in the feed.
   */
  private async showRewards(): Promise<void> {
    const of = this.memberId;
    if (!of) return;
    try {
      const { level, badges } = this.rewards();
      const p_badges = bestBadges(badges).map(({ badgeId, tier, at }) => ({ badgeId, tier, ...(at && { at }) }));
      const shown = JSON.stringify([level, p_badges]);
      const before = this.told?.of === of ? this.told : null;
      if (before?.shown !== shown) await this.ask.call('show_rewards', { p_level: level, p_badges });
      if (this.memberId !== of) return;
      const had = new Set(badges.map((badge) => badge.badgeId));
      this.told = { of, shown, had };
      if (!before) return;
      for (const badgeId of had) if (!before.had.has(badgeId) && isPublicBadge(badgeId)) await this.activity.recordBadge(badgeId);
    } catch {
      // Tried again when the app next comes to the front. Nobody is waiting for it.
    }
  }
}
