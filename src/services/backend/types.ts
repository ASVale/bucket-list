/**
 * The one interface the app uses for accounts and everything between people.
 *
 * Rules for every method:
 * - It never throws. It resolves to a `Result`: check `ok` first.
 * - It enforces who may see and do what. Screens show what they are given and
 *   never filter private data themselves.
 * - Something you may not know about (a private list, a person who has blocked
 *   you) is `not-found`, the same as something that does not exist.
 * - Lists come back in pages: pass `nextCursor` back to get more.
 *
 * Who may call what: browsing community lists, reading comments on them,
 * saving a copy, export and delete work for guests. Everything that involves
 * another person needs an account with a username and the age confirmation;
 * until then those methods return `not-signed-in` (no account) or
 * `not-allowed` / `finish-sign-up` (account not finished).
 */
import type {
  Collection,
  CollectionId,
  FormId,
  FriendRefusal,
  Interest,
  InvalidReason,
  Item,
  ItemId,
  ListKind,
  ListVisibility,
  Overlap,
  Page,
  PageRequest,
  PrivacyChoices,
  RecipeDetails,
  Sentiment,
  Wording,
} from '@/core';

export type { Page, PageRequest };

export type UserId = string;
export type GroupId = string;
export type CommentId = string;
export type CommunityListId = string;

// --- Results -------------------------------------------------------------

export type Result<T> = { ok: true; value: T } | { ok: false; error: BackendError };

/** Fields that can be wrong in an `invalid` error. */
export type Field =
  | 'email'
  | 'code'
  | 'username'
  | 'displayName'
  | 'bio'
  | 'avatarId'
  | 'titleId'
  | 'badgeId'
  | 'interests'
  | 'name'
  | 'title'
  | 'description'
  | 'items'
  | 'body'
  | 'details'
  | 'groupId'
  | 'formId'
  /** The list's own words: "watched", "to watch", "film". */
  | 'wording'
  | 'profileVisibility'
  | 'shareActivity'
  | 'visibility'
  | 'reason'
  | 'cursor'
  | 'privacyVersion';

export type FieldReason =
  | InvalidReason
  /** Username: someone has it. */
  | 'taken'
  /** Code: not the one that was sent. */
  | 'wrong-code'
  /** Code: older than ten minutes, used, or never asked for. Ask for a new one. */
  | 'expired-code'
  /** Code: five wrong tries. Ask for a new one. */
  | 'too-many-tries'
  /** `groupId` is needed when, and only when, visibility is `group`. */
  | 'group-needed';

export type NotAllowedReason =
  | FriendRefusal
  /** Choose a username and confirm your age first. */
  | 'finish-sign-up'
  /** Comments need a list that is shared. */
  | 'not-shared'
  /** Kept with a group: other people's additions are not yours to publish. */
  | 'group-list'
  /** Only friends can be invited to a group. */
  | 'friends-only'
  /** Only the group's owner can do this. */
  | 'owner-only'
  | 'already-a-member'
  | 'already-invited'
  | 'group-full'
  /** Sign-up is finished: use `deleteAccount`. */
  | 'already-signed-up'
  /** You cannot report yourself or your own things. */
  | 'your-own'
  /** They turned down a request from you in the last 30 days, or you took one back in the last 7. */
  | 'asked-recently'
  /** As many as one person may have, or may put into groups. */
  | 'too-many-lists';

export type BackendError =
  | { kind: 'not-signed-in' }
  | { kind: 'not-found' }
  | { kind: 'not-allowed'; reason: NotAllowedReason }
  | { kind: 'rate-limited'; retryAfterMs: number }
  | { kind: 'invalid'; fields: Partial<Record<Field, FieldReason>>; triesLeft?: number }
  | { kind: 'offline' }
  /** Something unexpected, such as storage being full. Offer to try again. */
  | { kind: 'failed' };

// --- People --------------------------------------------------------------

/** The label for a person anywhere they appear. */
export interface PersonCard {
  id: UserId;
  username: string;
  displayName: string;
  /** Ids from the avatar and title catalogues; null means none chosen. */
  avatarId: string | null;
  titleId: string | null;
}

/** Your own profile. Your email address is on the `Session`, never here. */
export interface MyProfile extends PrivacyChoices {
  id: UserId;
  /** Null until chosen during sign-up, and always null for a guest. */
  username: string | null;
  displayName: string;
  avatarId: string | null;
  titleId: string | null;
  bio: string;
  interests: string[];
  createdAt: string;
  /** When "I am 16 or over" was confirmed. No date of birth. */
  ageConfirmedAt: string | null;
  /** The last version of the privacy notice accepted or seen; null if none is recorded. */
  privacyVersion: string | null;
}

/** How another person stands to you. */
export type Standing =
  | 'you'
  | 'friend'
  | 'request-sent'
  | 'request-received'
  | 'none'
  | 'blocked-by-you';

/** A badge as shown on a profile. */
export interface ProfileBadge {
  /** From `BADGES` in `@/core/rewards/catalogue`. */
  badgeId: string;
  /** Best tier earned, counting from 1. */
  tier: number;
  /** When, if known and theirs to show. */
  at?: string;
}

/** Someone's profile as you are allowed to see it. */
export interface PersonProfile extends PersonCard {
  standing: Standing;
  /**
   * `card`: only the name card is visible (private, or friends only and you
   * are not one); the fields below are then empty or missing.
   */
  access: 'card' | 'full';
  bio: string;
  interests: string[];
  createdAt: string | null;
  /** Friends you both have. */
  mutualFriends: PersonCard[];
  /**
   * Lists they share with you. Filled in even when `access` is `card`, because
   * sharing a list is a separate choice.
   */
  lists: SharedListSummary[];
  /** Only when `access` is `full`. Its name is in `LEVELS` in `@/core/rewards`. */
  level?: number;
  /** Their best few, rarest first; never a hidden one. Only when `access` is `full`. */
  badges?: ProfileBadge[];
}

export interface ProfileUpdate {
  username?: string;
  displayName?: string;
  /** An empty string removes it. */
  bio?: string;
  avatarId?: string | null;
  titleId?: string | null;
  interests?: string[];
  profileVisibility?: PrivacyChoices['profileVisibility'];
  shareActivity?: boolean;
}

// --- Signing in ------------------------------------------------------------

export interface Session {
  userId: UserId;
  kind: 'account' | 'guest';
  /** Only you ever see this. Null for a guest. */
  email: string | null;
  startedAt: string;
}

export interface CodeRequest {
  /**
   * `demo-inbox`: no email was sent; the code is in the demo inbox on this
   * device (see `demoInboxOf`). Never tell the user to check their email.
   */
  delivery: 'email' | 'demo-inbox';
  expiresAt: string;
  /** Not before this can another code be asked for. */
  resendAt: string;
}

export interface SignedIn {
  session: Session;
  profile: MyProfile;
  /** True the first time: carry on with onboarding. */
  isNew: boolean;
}

/** Which wording of the terms and privacy notice was accepted, and when. */
export interface Agreement {
  /** Null when nothing was recorded at sign-up and only a privacy notice was seen since. */
  termsVersion: string | null;
  privacyVersion: string;
  at: string;
  /** When the person said they had seen this privacy notice, if that was after `at`. */
  privacySeenAt?: string;
}

/**
 * Everything held about you, for reading as much as for machines. Whatever is
 * left out is named in `omitted`, so a screen can say so.
 */
export interface DataExport {
  app: 'Bucket List';
  schemaVersion: 1;
  exportedAt: string;
  about: string;
  /** What is held but not here, and why. Written to be shown as it is. */
  omitted: { what: string; why: string }[];
  account: {
    kind: 'account' | 'guest';
    email: string | null;
    createdAt: string;
    ageConfirmedAt: string | null;
    /** Null for a guest, and before sign-up is finished. */
    agreed: Agreement | null;
    signedInSince: string;
    /** A sign-in code asked for and not used yet. */
    pendingCode: { expiresAt: string; triesLeft: number } | null;
  };
  profile: Omit<MyProfile, 'ageConfirmedAt' | 'createdAt' | 'privacyVersion'>;
  lists: ExportedList[];
  friends: { username: string; displayName: string; since: string }[];
  friendRequests: { direction: 'sent' | 'received'; username: string; at: string }[];
  /** Requests you said no to in the last 30 days, kept so that they are not sent straight back. */
  friendRequestsTurnedDown: { username: string; at: string }[];
  friendRequestsTakenBack: { username: string; at: string }[];
  blocked: { username: string; since: string }[];
  groups: {
    name: string;
    role: 'owner' | 'member' | 'invited';
    /** When you joined; null if you have not. */
    joinedAt: string | null;
    members: string[];
    /** To you, or sent by you, and not answered yet. */
    invitations: { to: string; from: string; at: string }[];
    lists: {
      title: string;
      addedBy: string;
      items: string[];
      ticks: { item: string; by: string; at: string }[];
    }[];
  }[];
  comments: { on: string; body: string; at: string }[];
  /** `what` is a username, a list's title, or whose comment it was. */
  reports: { about: string; what: string; id: string; reason: ReportReason; details: string; at: string }[];
  savedCommunityLists: { title: string; savedAt: string }[];
  /** Lists and comments kept out of your sight because you reported them. */
  hiddenFromYou: { what: string; id: string }[];
  publishedLists: {
    title: string;
    description: string;
    interests: string[];
    publishedAt: string;
    items: Item[];
  }[];
  badgesShared: { badgeId: string; at: string }[];
  /** Where you stand now. What it is worked out from is in `otherStoredData`. */
  rewards: { level: number; badges: ProfileBadge[] };
  /** Times of things that may be done only so often. */
  limitedActions: { action: string; countedFor: 'you' | 'this device'; at: string[] }[];
  /**
   * Whatever else the app keeps on this device (settings, rewards, the saved
   * lists as stored), by storage key.
   */
  otherStoredData: Record<string, unknown>;
}

export interface ExportedList {
  title: string;
  visibility: ListVisibility;
  /** Your own choice of whether it is on your calendar and in your Wrapped, if you made one. */
  onYourCalendar?: boolean;
  items: {
    title: string;
    status: 'done' | 'to do';
    doneAt?: string;
    howWasIt?: Sentiment;
    note?: string;
    /** Your own picture of it: a file beside this one, when the copy is a folder. */
    picture?: { file: string; addedAt: string };
    /** Times you went back since, oldest first. */
    visits?: { at: string; comment?: string; picture?: { file: string; addedAt: string } }[];
    /** You had put it on the shortlist of a ready-made set. */
    onShortlist?: true;
    /** When you put it there. Kept after it is done; missing where the app did not know. */
    shortlistedAt?: string;
    /** What goes into it and how it is made, if that was written down. */
    recipe?: Omit<RecipeDetails, 'kind'>;
    addedByYou?: true;
    /** It came already done with an example list. */
    fromExample?: true;
  }[];
}

export interface AuthArea {
  /**
   * Send a six-digit sign-in code, valid for ten minutes. A new code replaces
   * the last one. The answer is the same whether or not there is an account.
   *
   * Limits: 30 seconds between codes and 5 an hour per address; 15 an hour per
   * device. Errors: `invalid` (email), `rate-limited`.
   */
  requestEmailCode(email: string): Promise<Result<CodeRequest>>;
  /**
   * Sign in with the code, creating the account the first time. Spaces in the
   * code are ignored. Signing in from guest mode keeps the guest's lists,
   * avatar and interests.
   *
   * Five tries per code (`triesLeft` counts down) and 15 wrong an hour per
   * address. Errors: `invalid` (email, code), `rate-limited`.
   */
  verifyEmailCode(email: string, code: string): Promise<Result<SignedIn>>;
  /** Who is signed in on this device; null when nobody is. */
  currentSession(): Promise<Result<Session | null>>;
  /** Use the app without an account. Works offline. */
  continueAsGuest(): Promise<Result<SignedIn>>;
  /**
   * Record "I am 16 or over", and which versions of the terms and privacy
   * notice were accepted (`TERMS_VERSION`, `PRIVACY_NOTICE_VERSION` in
   * `@/core`). Call only when the person has said yes to both. If they say they
   * are under 16, call `abandonSignUp`.
   */
  confirmAgeAndTerms(): Promise<Result<MyProfile>>;
  /**
   * Record that someone with a finished account has seen this version of the
   * privacy notice, and when. The terms they accepted are left alone. Does
   * nothing the second time, or when a later version is already recorded.
   * Errors: `not-signed-in`, `not-allowed` (`finish-sign-up`), `invalid`
   * (privacyVersion).
   */
  acknowledgePrivacyNotice(version: string): Promise<Result<MyProfile>>;
  /**
   * Stop part way through signing up: the unfinished account goes at once, with
   * its email address and everything entered so far, and nobody is signed in.
   * The lists on the device stay. Does nothing for a guest, or when nobody is
   * signed in. Errors: `not-allowed` (`already-signed-up`).
   */
  abandonSignUp(): Promise<Result<null>>;
  /**
   * Forget the session on this device. The account and the lists stay.
   * Reminders are switched off, as they would show list titles to whoever has
   * the device next.
   */
  signOut(): Promise<Result<null>>;
  /**
   * Erase the account and everything held about the person, on this device
   * too: lists, notes, settings, session. Cannot be undone, so ask first. The
   * app is then as it was when first installed.
   */
  deleteAccount(): Promise<Result<null>>;
  /**
   * The same erasure for when nobody is signed in, or what is saved is too
   * damaged to say who is. Needs no account and no connection. Ask first.
   */
  eraseDevice(): Promise<Result<null>>;
  /** Everything held about the person; `omitted` names what is not, and why. */
  exportMyData(): Promise<Result<DataExport>>;
}

export interface ProfilesArea {
  mine(): Promise<Result<MyProfile>>;
  byId(id: UserId): Promise<Result<PersonProfile>>;
  /** Exact username, with or without "@". Also finds private profiles. */
  byUsername(username: string): Promise<Result<PersonProfile>>;
  /** All fields are checked before any is saved. Guests cannot set a username. */
  update(changes: ProfileUpdate): Promise<Result<MyProfile>>;
  /**
   * For checking as someone types. `invalid` (username) says what is wrong
   * with its shape; otherwise true or false. Your own name counts as available.
   */
  isUsernameAvailable(username: string): Promise<Result<boolean>>;
  /**
   * People whose username starts with this (at least 2 characters; fewer finds
   * nobody). An exact match comes first and is found even if private.
   * Limit: 60 a minute.
   */
  search(usernamePrefix: string): Promise<Result<PersonCard[]>>;
}

// --- Friends ---------------------------------------------------------------

export interface FriendRequest {
  person: PersonCard;
  sentAt: string;
}

export interface FriendSuggestion {
  person: PersonCard;
  /** Why: at least one of these is not empty. */
  mutualFriends: PersonCard[];
  sharedInterests: string[];
}

export interface FriendsArea {
  /** By display name. */
  list(): Promise<Result<PersonCard[]>>;
  requests(): Promise<Result<{ received: FriendRequest[]; sent: FriendRequest[] }>>;
  /**
   * Ask someone to be friends. If they had already asked you, you become
   * friends at once: the result is the new standing. Limit: 20 a day.
   */
  sendRequest(id: UserId): Promise<Result<Standing>>;
  accept(id: UserId): Promise<Result<Standing>>;
  /** The other person is not told. */
  decline(id: UserId): Promise<Result<Standing>>;
  cancelRequest(id: UserId): Promise<Result<Standing>>;
  remove(id: UserId): Promise<Result<Standing>>;
  /**
   * Ends any friendship or request, and hides each of you, your comments and
   * your activity from the other. They are not told.
   */
  block(id: UserId): Promise<Result<Standing>>;
  /** Does not bring the friendship back. */
  unblock(id: UserId): Promise<Result<Standing>>;
  blocked(): Promise<Result<PersonCard[]>>;
  /** People with friends or interests in common, best first. */
  suggestions(): Promise<Result<FriendSuggestion[]>>;
}

// --- Groups and sharing ------------------------------------------------------

export const MAX_GROUP_MEMBERS = 20;

export interface GroupSummary {
  id: GroupId;
  name: string;
  /** `invited`: accept or leave it before you can see inside. */
  myRole: 'owner' | 'member' | 'invited';
  memberCount: number;
  /** Who invited you; null unless `myRole` is `invited`. */
  invitedBy: PersonCard | null;
  /** Empty while you are only invited. */
  lists: { listId: CollectionId; title: string; doneCount: number; itemCount: number }[];
}

export interface GroupMember {
  person: PersonCard;
  role: 'owner' | 'member' | 'invited';
  joinedAt: string | null;
}

export interface GroupsArea {
  create(name: string): Promise<Result<GroupSummary>>;
  /** Owner only. */
  rename(groupId: GroupId, name: string): Promise<Result<GroupSummary>>;
  /** Any member can invite their own friends. Limit: 30 a day. */
  invite(groupId: GroupId, friendId: UserId): Promise<Result<GroupMember[]>>;
  /** Join a group you were invited to. */
  accept(groupId: GroupId): Promise<Result<GroupSummary>>;
  /**
   * Leave, or turn down an invitation. If the owner leaves, the longest-standing
   * member takes over; an empty group disappears. Your own copy of its lists stays.
   */
  leave(groupId: GroupId): Promise<Result<null>>;
  /** Owner only. Also withdraws an invitation. */
  removeMember(groupId: GroupId, userId: UserId): Promise<Result<GroupMember[]>>;
  /** Groups you are in or invited to. */
  mine(): Promise<Result<GroupSummary[]>>;
  /** Members, then people invited. Anyone you have blocked is left out. */
  members(groupId: GroupId): Promise<Result<GroupMember[]>>;
}

export interface ListSharing {
  listId: CollectionId;
  visibility: ListVisibility;
  /** Set only when visibility is `group`. */
  groupId: GroupId | null;
}

export interface SharedListSummary {
  listId: CollectionId;
  title: string;
  kind: ListKind;
  formId: FormId;
  wording: Wording;
  doneCount: number;
  itemCount: number;
  /** You have this list too, so progress can be compared. */
  inCommon: boolean;
}

/**
 * A friend's progress. Never contains their notes, later visits or shortlist. Works directly with
 * `overlap()` and `overlapLines()` from `@/core`.
 */
export interface SharedProgress {
  person: PersonCard;
  list: SharedListSummary;
  items: Item[];
  /** Done items only. */
  entries: Record<ItemId, { status: 'done'; doneAt?: string; sentiment?: Sentiment }>;
  /** You are A and they are B. Null when you do not have the list. */
  overlap: Overlap | null;
}

export interface GroupProgress {
  groupId: GroupId;
  list: Pick<Collection, 'id' | 'title' | 'kind' | 'formId' | 'wording' | 'items'>;
  /**
   * One tick per item for the whole group. `by` is null when it was someone
   * who has left or whom you have blocked: show "someone".
   */
  ticks: Record<ItemId, { by: PersonCard | null; at: string }>;
  /** How many each member has ticked, by name: never a league table. */
  tally: { person: PersonCard; count: number }[];
}

export interface FriendWithList {
  person: PersonCard;
  doneCount: number;
  itemCount: number;
}

export interface FriendWhoHasDone {
  person: PersonCard;
  doneAt?: string;
  sentiment?: Sentiment;
}

export interface SharingArea {
  /** How one of your lists is shared. Lists start private. */
  get(listId: CollectionId): Promise<Result<ListSharing>>;
  /**
   * Choose who sees a list. `group` needs a `groupId` of a group you are in and
   * adds the list to it, combining what you have done with what the group has.
   */
  setVisibility(
    listId: CollectionId,
    visibility: ListVisibility,
    groupId?: GroupId,
  ): Promise<Result<ListSharing>>;
  /**
   * The group's progress on a shared list. Ticks made on your own copy of the
   * list (the ordinary list screen) and ticks by other members are brought into
   * step each time this is called, so call it when a group list is opened and
   * after a tick.
   */
  groupProgress(groupId: GroupId, listId: CollectionId): Promise<Result<GroupProgress>>;
  /**
   * Tick or un-tick for the whole group, recorded as done by you. Any member can
   * undo any tick. If your own copy is shared with this group it changes too.
   */
  setGroupTick(
    groupId: GroupId,
    listId: CollectionId,
    itemId: ItemId,
    done: boolean,
  ): Promise<Result<GroupProgress>>;
  /** Someone's progress on a list they share with you, for comparing. */
  friendProgress(friendId: UserId, listId: CollectionId): Promise<Result<SharedProgress>>;
  /** Friends who have this list and share it with you, by name. */
  friendsWithList(listId: CollectionId): Promise<Result<FriendWithList[]>>;
  /** Friends who have done one item, most recent first. */
  friendsWhoHaveDone(listId: CollectionId, itemId: ItemId): Promise<Result<FriendWhoHasDone[]>>;
}

// --- Community lists -----------------------------------------------------------

/** Where an official list's facts came from. Show it on the list's page. */
export interface DataSource {
  name: string;
  url: string;
  licence: string;
  retrieved: string;
}

export interface CommunityListSummary {
  id: CommunityListId;
  title: string;
  description: string;
  kind: ListKind;
  formId: FormId;
  wording: Wording;
  itemCount: number;
  /** Interest ids. */
  interests: string[];
  /** Published by Bucket List itself; `author` is then null. */
  official: boolean;
  author: PersonCard | null;
  source: DataSource | null;
  publishedAt: string;
  /** You have a copy now. False again once it is deleted. */
  savedByYou: boolean;
  /**
   * How many copies of it people have taken. Only ever on your own published
   * lists, and missing (not zero) on everyone else's: nobody sees how popular
   * another person's list is.
   */
  takenCount?: number;
  /** The list of yours it was made from. Only on your own published lists. */
  listId?: CollectionId;
}

export interface CommunityListDetail extends CommunityListSummary {
  /** Ready to preview in its form. Its id is the community list's id. */
  collection: Collection;
}

export interface CommunityQuery extends PageRequest {
  /** Lists tagged with any of these. Empty or missing means all. */
  interests?: string[];
  /** Matches titles, descriptions and interest names; ignores accents. */
  search?: string;
  /** Newest first is the only order: lists are never ranked by popularity. */
  sort?: 'new';
  /** Only lists by this person ("me" for your own). */
  authorId?: UserId | 'me';
}

export interface SavedCopy {
  /** The person's own list. Everyone's copy has the same id, so friends can compare. */
  listId: CollectionId;
  /** False when they already had it: their progress is as it was. */
  added: boolean;
}

export interface PublishInput {
  /** Defaults to the list's own title. */
  title?: string;
  description: string;
  interests: string[];
}

export interface CommunityArea {
  browse(query?: CommunityQuery): Promise<Result<Page<CommunityListSummary>>>;
  get(id: CommunityListId): Promise<Result<CommunityListDetail>>;
  /**
   * Copy it into the person's own lists, in another style if `formId` is given.
   * Doing it twice changes nothing, the style of the copy included.
   */
  saveCopy(id: CommunityListId, formId?: FormId): Promise<Result<SavedCopy>>;
  /**
   * Publish a list for everyone. Only titles and facts about the items go out,
   * and any recipes without where they came from: never ticks, dates, ratings
   * or notes. Publishing again updates it.
   * Everything is cleaned and cut to length. Web addresses and characters that
   * change the direction of text are refused in an item's small print and in
   * the list's own words. Errors: `not-allowed` (`group-list`), `invalid`.
   * Limit: 10 a day.
   */
  publish(listId: CollectionId, input: PublishInput): Promise<Result<CommunityListSummary>>;
  /** Take down your own list. Copies people saved stay with them. */
  unpublish(id: CommunityListId): Promise<Result<null>>;
  /** Friends doing this list who share it with you. */
  friendsDoing(id: CommunityListId): Promise<Result<FriendWithList[]>>;
}

// --- Comments --------------------------------------------------------------------

/**
 * What a comment is about: a community list, or one item of a list that is
 * shared (by a person, or with a group). See `itemCommentTarget`.
 */
export type CommentTarget =
  | { on: 'community-list'; listId: CommunityListId }
  | { on: 'item'; listId: CollectionId; itemId: ItemId; owner: UserId | 'me' }
  | { on: 'item'; listId: CollectionId; itemId: ItemId; groupId: GroupId };

export interface Comment {
  id: CommentId;
  author: PersonCard;
  /** Plain text: show as text, never as markup or a link to open. */
  body: string;
  createdAt: string;
  /** Yours. Otherwise you can report it. */
  mine: boolean;
  /** You may delete it: it is yours, or it is on a list you published. */
  canRemove: boolean;
}

export interface CommentsArea {
  /** Newest first. Leaves out people you have blocked and what you reported. */
  list(target: CommentTarget, page?: PageRequest): Promise<Result<Page<Comment>>>;
  /** Up to 500 characters. Limits: 5 a minute, 60 an hour. */
  add(target: CommentTarget, body: string): Promise<Result<Comment>>;
  /** Those with `canRemove`: your own, and anyone's on a list you published. */
  remove(id: CommentId): Promise<Result<null>>;
  /** Same as `moderation.report` for a comment. It disappears for you at once. */
  report(id: CommentId, reason: ReportReason, details?: string): Promise<Result<null>>;
}

// --- Activity ---------------------------------------------------------------------

interface ActivityBase {
  id: string;
  person: PersonCard;
  at: string;
}

export type Activity = ActivityBase &
  (
    | {
        kind: 'ticked';
        list: ActivityList;
        item: { id: ItemId; title: string };
        /** What they made of it, if they said. Seen by whoever sees the tick. */
        sentiment?: Sentiment;
      }
    | { kind: 'completed'; list: ActivityList }
    | { kind: 'published'; list: { id: CommunityListId; title: string } }
    | { kind: 'badge'; badgeId: string }
  );

export interface ActivityList {
  id: CollectionId;
  title: string;
  wording: Wording;
}

export interface ActivityArea {
  /** What friends have been doing, newest first. */
  friendsFeed(page?: PageRequest): Promise<Result<Page<Activity>>>;
  /** Your own, newest first. Ticks come from your lists, private ones included. */
  mine(page?: PageRequest): Promise<Result<Page<Activity>>>;
  /**
   * Note a badge just earned, for the feed. Call once per badge; repeats are
   * ignored. Friends see it only if the person shares activity.
   */
  recordBadge(badgeId: string): Promise<Result<null>>;
}

// --- Moderation ---------------------------------------------------------------------

export type ReportReason =
  | 'spam'
  | 'unkind'
  | 'hateful'
  | 'sexual'
  | 'dangerous'
  | 'impersonation'
  | 'private-information'
  | 'something-else';

export type ReportSubject =
  | { type: 'user'; id: UserId }
  | { type: 'community-list'; id: CommunityListId }
  | { type: 'comment'; id: CommentId };

export interface ModerationArea {
  /**
   * Report something. Reporting a comment or list also hides it from the
   * reporter. Reporting the same thing again is accepted and ignored.
   * Limit: 20 a day. In the demo, reports stay on this device: nobody reads them.
   */
  report(subject: ReportSubject, reason: ReportReason, details?: string): Promise<Result<null>>;
}

export interface InterestsArea {
  /** The catalogue. The same data is `INTERESTS` in `@/core`. */
  list(): Promise<Result<readonly Interest[]>>;
}

// --- The whole thing -----------------------------------------------------------------

/** Parts of the social data that can change without the person doing anything. */
export type ChangeTopic = 'friends' | 'groups' | 'comments' | 'activity';

export interface Backend {
  readonly auth: AuthArea;
  readonly profiles: ProfilesArea;
  readonly friends: FriendsArea;
  readonly groups: GroupsArea;
  readonly sharing: SharingArea;
  readonly community: CommunityArea;
  readonly comments: CommentsArea;
  readonly activity: ActivityArea;
  readonly moderation: ModerationArea;
  readonly interests: InterestsArea;
  /**
   * Hear about things other people did (a request accepted, say) while the app
   * is open. Returns a function that stops listening.
   */
  subscribe(listener: (topics: ChangeTopic[]) => void): () => void;
}
