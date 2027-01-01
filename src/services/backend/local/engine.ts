/**
 * The machinery under every method of `LocalBackend`: one operation at a time,
 * load, check, change, save, and turn refusals into a typed `Result`.
 */
import { RATE_LIMITS, recordUse, waitFor, type RateLimitedAction, type TextFilterRules } from '@/core';

import type { ChangeTopic, Result, Session } from '../types';
import { settle } from './behaviour';
import type { CommunityIndexEntry } from './community';
import type { ListSource } from './lists';
import type { OwnRewards } from './otherStores';
import { randomId, STATE_KEY, type CryptoPort, type KeyValueStorage, type SecretSlot } from './ports';
import { invalid, need, notAllowed, notFound, Refusal } from './refusal';
import { parseState, type Account, type LocalState } from './state';

export interface LocalOptions {
  storage: KeyValueStorage;
  session: SecretSlot;
  crypto: CryptoPort;
  lists: ListSource;
  community: readonly CommunityIndexEntry[];
  now: () => number;
  /** Pretend network delay for every call, in milliseconds. */
  latencyMs: number;
  /** While true every call fails with `offline`, to try those states out. */
  isOffline: () => boolean;
  filterRules: TextFilterRules;
  /** What the person using the app has earned so far. */
  rewards: () => OwnRewards;
  /** Reset everything else in the app that holds personal data. */
  resetOtherStores: () => Promise<void>;
  /** Switch reminders off and cancel those planned with the phone. */
  stopReminders: () => Promise<void>;
  /**
   * Whether there are invented people. False where a server has the real ones, and this is
   * only for using the app without an account: there are guests then and nobody else.
   */
  company: boolean;
}

export { invalid, need, notAllowed, notFound, Refusal };

/** What is kept in secure storage. The only place the email address exists. */
interface SessionRecord extends Session {
  token: string;
}

const SESSION_LIFETIME = 90 * 86_400_000;

export class Engine {
  private state: LocalState | null = null;
  private record: SessionRecord | null | undefined;
  private queue: Promise<unknown> = Promise.resolve();
  private dirty = false;
  private listeners = new Set<(topics: ChangeTopic[]) => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(readonly options: LocalOptions) {}

  /** Run one operation after any already running, so checks cannot race. */
  async run<T>(operation: () => Promise<T> | T): Promise<Result<T>> {
    if (this.options.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.options.latencyMs));
    }
    const result = this.queue.then(() => this.perform(operation));
    this.queue = result;
    return result;
  }

  /**
   * Run something in turn without first reading what is saved, so that it works
   * whatever state that is in. `data` is not available inside. It waits its
   * turn, but not for ever: reading damaged lists can leave an operation hanging.
   */
  async runUnread<T>(operation: () => Promise<T>): Promise<Result<T>> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const patience = new Promise((resolve) => {
      timer = setTimeout(resolve, 2000);
    });
    const result = Promise.race([this.queue, patience]).then(async (): Promise<Result<T>> => {
      clearTimeout(timer);
      try {
        return { ok: true, value: await operation() };
      } catch {
        return { ok: false, error: { kind: 'failed' } };
      }
    });
    this.queue = result;
    return result;
  }

  private async perform<T>(operation: () => Promise<T> | T): Promise<Result<T>> {
    let topics: ChangeTopic[] = [];
    let result: Result<T>;
    try {
      if (this.options.isOffline()) return { ok: false, error: { kind: 'offline' } };
      await this.load();
      if (!this.options.company) await this.leaveCompany();
      const account = await this.account();
      if (account) {
        topics = settle(account, this.now());
        if (topics.length > 0) this.touch();
      }
      result = { ok: true, value: await operation() };
    } catch (error) {
      // Deliberately not logged: an unexpected error could quote personal data.
      result = { ok: false, error: error instanceof Refusal ? error.error : { kind: 'failed' } };
    }
    try {
      if (this.dirty) await this.save();
    } catch {
      // Not saved: forget it, so that memory and storage agree.
      this.state = null;
      this.record = undefined;
      topics = [];
      result = { ok: false, error: { kind: 'failed' } };
    }
    this.dirty = false;
    this.schedule();
    if (topics.length > 0) this.listeners.forEach((listener) => listener(topics));
    return result;
  }

  /** Happens by itself after an operation. Call it only when the order matters. */
  async save(): Promise<void> {
    if (this.state) await this.options.storage.setItem(STATE_KEY, JSON.stringify(this.state));
  }

  private async load(): Promise<void> {
    await this.options.lists.ready();
    if (this.state) return;
    const saved = parseState(await this.options.storage.getItem(STATE_KEY), this.now());
    this.state = saved ?? {
      version: 1,
      deviceSalt: randomId(this.options.crypto),
      demoEpoch: this.now(),
      codes: {},
      uses: {},
      accounts: [],
    };
  }

  now(): number {
    return this.options.now();
  }

  iso(): string {
    return new Date(this.now()).toISOString();
  }

  id(prefix: string): string {
    return `${prefix}-${randomId(this.options.crypto)}`;
  }

  /** The state, inside an operation. Call `touch` after changing it. */
  get data(): LocalState {
    if (!this.state) throw new Error('State is only available inside run()');
    return this.state;
  }

  touch(): void {
    this.dirty = true;
  }

  hash(text: string): Promise<string> {
    return this.options.crypto.sha256(`${this.data.deviceSalt}:${text}`);
  }

  // --- Who is asking ---------------------------------------------------------

  /** The signed-in account or guest, or null. Checks the token once. */
  async account(): Promise<Account | null> {
    if (this.record === undefined) this.record = await this.readSession();
    const { record } = this;
    if (!record) return null;
    const account = this.data.accounts.find((one) => one.id === record.userId) ?? null;
    const started = Date.parse(record.startedAt);
    // A date that cannot be read counts as expired. Guests cannot sign in again, so theirs do not end.
    const expired = !Number.isFinite(started) || this.now() > started + SESSION_LIFETIME;
    if (expired && account?.kind === 'account') {
      await this.endSession();
      return null;
    }
    return account;
  }

  private async readSession(): Promise<SessionRecord | null> {
    const saved = await this.options.session.read();
    if (!saved) return null;
    try {
      const record = JSON.parse(saved) as SessionRecord;
      const account = this.data.accounts.find((one) => one.id === record.userId);
      if (account?.tokenHash && account.tokenHash === (await this.hash(record.token))) return record;
    } catch {
      // Unreadable: treated as no session.
    }
    // Left over from an earlier install (the iOS keychain outlives the app).
    await this.options.session.clear();
    return null;
  }

  async startSession(account: Account, email: string | null): Promise<Session> {
    const token = randomId(this.options.crypto, 32);
    account.tokenHash = await this.hash(token);
    const session: Session = {
      userId: account.id,
      kind: account.kind,
      email,
      startedAt: this.iso(),
    };
    await this.options.session.write(JSON.stringify({ ...session, token }));
    this.record = { ...session, token };
    this.touch();
    return session;
  }

  async endSession(): Promise<void> {
    const account = this.data.accounts.find((one) => one.id === this.record?.userId);
    if (account) account.tokenHash = null;
    this.record = null;
    this.touch();
    await this.options.session.clear();
  }

  get session(): Session | null {
    if (!this.record) return null;
    const { token: _secret, ...session } = this.record;
    return session;
  }

  /** Anyone using the app, guests included. */
  async anyone(): Promise<Account> {
    const account = await this.account();
    if (!account) throw new Refusal({ kind: 'not-signed-in' });
    return account;
  }

  /** Someone with a finished account: needed for anything involving others. */
  async member(): Promise<Account> {
    const account = await this.anyone();
    if (account.kind === 'guest') throw new Refusal({ kind: 'not-signed-in' });
    if (!account.profile.username || !account.profile.ageConfirmedAt) {
      throw notAllowed('finish-sign-up');
    }
    return account;
  }

  /**
   * Somebody signed in to the demo opens the app, and it has a server now: they carry on
   * as a guest, with their name, picture and lists. The groups stay as well until
   * `putAwayDemo`, which they are told about first.
   */
  private async leaveCompany(): Promise<void> {
    const account = await this.account();
    if (account?.kind !== 'account' || !this.record) return;
    Object.assign(account, { kind: 'guest', emailHash: null, agreed: null, friendships: {}, comments: [], published: [], planned: [] });
    Object.assign(account.profile, { username: null, ageConfirmedAt: null });
    this.record = { ...this.record, kind: 'guest', email: null };
    await this.options.session.write(JSON.stringify(this.record));
    this.touch();
  }

  // --- Rate limits -------------------------------------------------------------

  /** Refuse if `subject` has done this too often. Does not count this time. */
  checkLimit(action: RateLimitedAction, subject: string): void {
    const history = this.data.uses[`${action}:${subject}`] ?? [];
    const retryAfterMs = waitFor(history, RATE_LIMITS[action], this.now());
    if (retryAfterMs > 0) throw new Refusal({ kind: 'rate-limited', retryAfterMs });
  }

  countUse(action: RateLimitedAction, subject: string): void {
    const key = `${action}:${subject}`;
    const { uses } = this.data;
    uses[key] = recordUse(uses[key] ?? [], RATE_LIMITS[action], this.now());
    this.touch();
  }

  limit(action: RateLimitedAction, subject: string): void {
    this.checkLimit(action, subject);
    this.countUse(action, subject);
  }

  // --- Things that happen by themselves --------------------------------------------

  subscribe(listener: (topics: ChangeTopic[]) => void): () => void {
    this.listeners.add(listener);
    void this.run(() => null);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.stopTimer();
    };
  }

  private stopTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** While someone is listening, wake up when the next planned event is due. */
  private schedule(): void {
    this.stopTimer();
    if (this.listeners.size === 0) return;
    const account = this.state?.accounts.find((one) => one.id === this.record?.userId);
    const due = (account?.planned ?? []).map((event) => event.dueAt);
    if (due.length === 0) return;
    const wait = Math.max(0, Math.min(...due) - this.now());
    // setTimeout cannot wait longer than about 24 days.
    this.timer = setTimeout(() => void this.run(() => null), Math.min(wait, 2 ** 31 - 1));
  }

  /** Forget everything in memory after storage has been erased. */
  reset(): void {
    this.stopTimer();
    this.state = null;
    this.record = undefined;
    this.dirty = false;
  }
}
