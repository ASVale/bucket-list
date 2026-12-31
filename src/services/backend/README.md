# Backend

Accounts, friends, groups, sharing, community lists, comments and activity, behind one interface. Today it runs entirely on the device with invented people in it. Nothing leaves the phone and no email is sent.

| File | Holds |
|---|---|
| `types.ts` | The `Backend` interface and everything it returns. Start here |
| `index.ts` | `getBackend()`, `demoInboxOf()`, `onErase()` |
| `targets.ts` | What a comment is about |
| `cache.ts` | The cache behind the hooks |
| `testing.ts` | A backend in memory with a clock to move, for tests |
| `local/` | `LocalBackend`, the on-device demo |

Screens use the hooks in `src/state/session.ts` and `src/state/social.ts`, not the backend directly.

## Inside `local/`

| File | Holds |
|---|---|
| `engine.ts` | One operation at a time, saving, the session, rate limits |
| `auth.ts`, `peopleAreas.ts`, `groupAreas.ts`, `contentAreas.ts` | The methods |
| `world.ts` | What one person may see of everyone else |
| `people.ts`, `demoComments.ts`, `demoLists.ts` | The invented people and what they have said and published |
| `badges.ts` | Which badges a profile shows: the best four, never a hidden one |
| `demoSeed.ts` | **Demo only.** The friends, groups and shared lists a new account is given |
| `behaviour.ts` | What the invented people do by themselves, and when |
| `community.ts` | Where community lists come from |
| `lists.ts`, `otherStores.ts` | The only two files that know about the app's other stores, rewards included |
| `personalData.ts` | Export and delete |
| `ports.ts` | Storage, secure storage and random numbers |

Who may see what is decided by `src/core/social/visibility.ts` alone. The database rules in `supabase/` must give the same answers.

A new store that holds anything personal must be added to `otherStores.ts`, and its key must start with `bucket-list`, or deleting an account will miss it. A test in `local/__tests__/storedKeys.test.ts` fails when a new storage key appears, until it is listed there.

Lookups by an id from outside go through `ownValue` in `state.ts`: on a plain object, an id such as `constructor` finds something that was never put there.

Saved state is checked and repaired account by account when it is read (`parseState`). A new field on `Account` needs a line in `repairAccount`, or it is lost at the next start. `auth.eraseDevice()` erases everything without reading any of it first, for when nobody is signed in or the saved data is damaged.

Signing out switches reminders off and cancels them (`stopReminders` in `otherStores.ts`).

Anything kept about the person must be in the export (`personalData.ts`) or named in its `omitted` list with the reason.

## Moving to Supabase

1. Set up the project (`supabase/README.md`).
2. Write `supabase/SupabaseBackend.ts` here, implementing `Backend`.
3. Change the marked line in `index.ts`. `demoInboxOf()` then returns null and the demo inbox disappears.

How the areas map to the functions in `supabase/migrations/0006_functions.sql` and `0007_privacy_rights.sql`:

| Here | There |
|---|---|
| `auth.requestEmailCode` | `supabase.auth.signInWithOtp({ email })`; return `delivery: 'email'` |
| `auth.verifyEmailCode` | `supabase.auth.verifyOtp({ email, token, type: 'email' })` |
| `auth.confirmAgeAndTerms`, first username | `complete_sign_up` (username, name and age go in one call, so hold the username until the age step). Pass `TERMS_VERSION` and `PRIVACY_NOTICE_VERSION` from `@/core`: both are recorded, with the time, in `account_private` |
| `auth.acknowledgePrivacyNotice` | `acknowledge_privacy_notice` |
| `auth.abandonSignUp` | **Missing.** `delete_my_account` needs a profile, which an unfinished account does not have. It needs a function that deletes the caller's `auth.users` row when there is no profile |
| `auth.exportMyData`, `deleteAccount` | `export_my_data`, `delete_my_account`, then the same clean-up on the device as `personalData.ts` |
| `profiles` | `update_profile`, `username_available`, `get_profile_cards`, `search_people` |
| `friends` | `send_friend_request`, `accept_friend_request`, `block_user`, `my_blocked_people`, `friend_suggestions` |
| `groups` | `create_group`, `invite_to_group`, `accept_group_invite`, `leave_group`, `remove_group_member`, `my_groups` |
| `sharing` | Tables read under row-level security. `groupProgress`: the group's `entries`, `group_done_themselves`, and `group_list_links` for `personalId` |
| `groupLists` | `share_list_with_group`, `add_ready_made_to_group`, `create_list` with `p_group`, `keep_personal_copy`, `link_group_list`; `takeOut` deletes the group's `trackers` row. `comments.counts` is `group_list_comments` |
| `community` | `browse_community` (always with `p_sort => 'new'`), `save_community_list`, `publish_list`, `unpublish_list`. Never pass on `save_count`, except as `takenCount` on the caller's own lists |
| `subscribe` | Broadcast with authorisation; see "Live updates" in `supabase/README.md` |

Things that need work beyond mapping:

- **Do not copy `local/demoSeed.ts`.** Finishing sign-up in the demo adds three friends and shares some of the person's lists with a group, without asking. That is only for show. A real account starts with no friends, and every list private until its owner shares it.
- **Lists have to be uploaded.** Today they live only in the list store. A synchronising step is needed, using `ListSource` in `local/lists.ts` as its view of the device.
- **Ids differ.** The database uses its own ids; the app's lists and items use short names. The upload has to keep a table of which is which.
- **Session storage.** Give the Supabase client a storage adapter over secure storage, not AsyncStorage. A session can be larger than the 2,048 bytes some iOS versions accept, so test this on a phone.
- **Guests** have no counterpart. Keep `LocalBackend` for guests, or let them read community lists only.

### Note for the database author: newer fields

Nothing in `supabase/` has been changed for the first three.

1. **`PersonProfile.level` and `badges`: undecided.** The two sides disagree. The demo shows them to anyone who can see the full profile; the database lets only their owner read `reward_events`. **Alex has to decide who sees levels and badges** (L7 in `docs/privacy/gaps.md`): only you, friends, or whoever sees the full profile. Until then leave the policies alone. If the answer is "only you", drop both fields for other people in `peopleAreas.ts`. If they are to be shared, the rest of this item applies.
   - There is no function for a full profile's extras. It needs one like the mutual friends function, returning rows only when the full profile is visible (`canSeeProfile` in `visibility.ts`; nothing across a block), so not `get_profile_cards`, which anyone may call.
   - Return at most four badges, rarest tier first, as `local/badges.ts` does. Return each badge once, with its best tier. `reward_events.ref` therefore has to say which tier was earned; its comment shows only the badge id.
   - Never return a hidden badge. The database does not know which are hidden, so it needs a list of them, kept in step with `hidden: true` in `src/core/rewards/catalogue/badges.ts`. `private.record_reward` has the same gap today: it writes hidden badges into friends' feeds.
   - Return the date only when `account_private.share_activity` is on.
   - The level comes from points (`src/core/rewards/levels.ts`). Return the number only, not the points. Points and badges are sent by the phone, so treat them as decoration, not proof.
2. **`Activity.sentiment` on ticks.** Read it from `entries.sentiment` through `activity (tracker_id, item_id)` when the feed is read. Do not copy it into `activity`: a copy would outlive a changed rating. The tick's own rule decides who sees it, and `entries` must be readable to the same people. Leave it out for ticks on group lists. Never select notes with it.
3. **`SharedListSummary.wording`.** Already stored as `wording_done`, `wording_todo` and `wording_noun` on `collections`; include them wherever a shared list is summarised.

4. **`takenCount`.** Only the author may know how many copies of a list were taken. The database still shows `save_count` to anyone who can read the list, and sorts by it by default. See the comment on the column in `0003_groups_and_lists.sql`.
5. **`publish_list`** refuses with `unsafe_text` what `publish` here refuses as `invalid` (`items`, `wording`): links in small print and direction overrides. It does not clean other invisible characters out of items, as the app does, so clean with `cleanLine` before uploading.
6. **`comments.canRemove`.** The policy already lets a list's author delete comments on it. It also lets the owner of a shared list, or of a group, delete comments on its items, which the app does not offer yet.

## Limits of the demo

- The person holding the phone controls everything on it. Hashes, rate limits and attempt limits are here so that the screens and messages are real; only a server can enforce them.
- A six-digit code has a million possibilities, so its stored hash could be worked out by anyone who can read the app's storage. It lasts ten minutes and opens nothing but this device.
- Reports are stored and read by nobody.
- Lists belong to the device, not the account. Two people signing in on one device see the same lists.
- On the web the session, with the email address, sits in the browser's `localStorage`. Signing in needs `https` or `localhost`: over plain `http` the browser refuses to hash.
- The word filter ships with an empty list.

### A group's lists and a person's own

They are two lists, linked. The rules are in `src/core/social/groupLists.ts` (pure, with the reasons), the device follows them in the list store, and `0015_group_lists.sql` has the same ones for the server.

- A tick on the group's ticks every member's linked list, once. Taken off there it stays off. A tick on a person's own never ticks the group's: the group sees who has done it themselves and when (`GroupProgress.doneThemselves`), and nothing else of it.
- On the device the person's own lists and their groups' lists are all in the list store (`meta.visibility === 'group'` with `groupId`, `originId` and `personalId`), so every screen works on both. `world.syncGroup` keeps a group's list there in step with the group.
- `Entry.viaGroup` is `entries.via_group`. `Entry.passedOn` (this tick is counted on the other list) stays on the device and has no column.
- A rating of something on a group's list goes in `group_ratings`, never on `entries`, which the whole group reads. The database clears one sent there.
- Whether somebody else's tick counts for a member depends on `looksBack` for their list, which only the app knows.

### Later visits and the shortlist

`entries.shortlisted` is `Tracker.shortlist` (ready-made sets only), and `entry_visits` is `Entry.visits`: day and comment. Both belong to the person alone, exactly as `entry_notes` do: no friend, group or public query may read them, and `publish`, `friendProgress` and `groupProgress` never carry them. A visit's picture stays on the device, so there is no column for one.

`Tracker.shortlistedAt`, when each thing was put on the shortlist, stays on the device too and has no column. If it is ever given one, it must not be on `entries`: the date outlives the tick, and friends may read the rows of what is done. Keep it apart, as visits are.
