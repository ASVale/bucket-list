# Backend

Accounts, friends, groups, sharing, community lists, comments and activity, behind one interface. There are two of them, and `src/config/server.ts` says which is used:

- **No address there** (as it is now): `LocalBackend`. It all runs on the device, with invented people in it.
- **An address there**: `SupabaseBackend`. Real people, and nobody invented. Whoever has no account is still answered on the device, by a `LocalBackend` with `company: false`.

| File | Holds |
|---|---|
| `types.ts` | The `Backend` interface and everything it returns. Start here |
| `index.ts` | `getBackend()`, which chooses; `demoInboxOf()`, `onErase()` |
| `targets.ts` | What a comment is about |
| `cache.ts` | The cache behind the hooks |
| `testing.ts` | A backend in memory with a clock to move, for tests |
| `profileChanges.ts`, `ownActivity.ts` | Rules that both have |
| `local/` | `LocalBackend`, on the device |
| `supabase/` | `SupabaseBackend`, with a server |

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

## Inside `supabase/`

| File | Holds |
|---|---|
| `SupabaseBackend.ts` | Puts the areas together, sends guests to the device, starts and stops the lists' sync, tells others of a new level or badge |
| `create.ts` | The real things it stands on. The tests hand it others |
| `contract.ts` | What the three parts (areas, way in, sync) expect of each other |
| `ask.ts` | Every question to the database: the time limit (15 seconds), no retries, and which of its refusals is which `BackendError`. A new `raise exception` in the SQL needs a line here |
| `here.ts` | Who is asking, and what a list is called here and there. `whole()` is for a change to whole lists |
| `shapes.ts` | From the database's rows to the interface's types |
| `people.ts`, `groups.ts`, `content.ts` | The methods |
| `draft.ts` | The answers to signing up, until `complete_sign_up` takes them all at once |
| `auth.ts`, `client.ts`, `address.ts`, `invitation.ts`, `device.ts`, `exported.ts` | Signing in with Google, by invitation; the end of an account; the copy of everything |

Rules that are easy to break:

- **Only `src/services/sync` writes lists, items, ticks, notes and ratings.** The adapter changes the list on the device and lets it be sent.
- **A change the database makes to whole lists goes through `Here.whole()`**: leaving a group, taking a list out, linking, publishing, who can see a list. It sends what is waiting first, and does nothing if that fails. Otherwise a tick made a moment ago could be missing from the copy somebody keeps. Nobody waits longer than the time limit for the lists: `Here.inStep()` then counts as no connection, and the sending carries on behind it.
- **A list has two names.** The device has its own ids (`films`), the database a `trackers` id. `sync.trackerIdOf` and `listIdOf` go between them. Somebody else's list is called by one's own id for it if there is one, so that the two can be compared.
- **The app's ready-made lists are not in the database.** `collections.ready_made_id` says which one a copy is of, and all copies of the same one share an origin. Comments on them and reports of them go by that id.
- **Nothing is logged.** An error from the database can quote somebody.

Nothing is pushed to the app. `Backend.refresh()` sends and fetches the lists, then has what is on the screen asked for again. `src/state/live.ts` calls it when a page is come to, and every 20 seconds while a group's page or list is in front and the app can be seen.

Without a connection whatever needs the server gives `offline`. Discover still shows the app's own lists, and saving one of them works.

`supabase/tests/adapter.dbtest.ts` runs all of this against the real migrations, as several people at once. `supabase/tests/client.ts` stands in for supabase-js there, and has only what the app uses.

### Where the two differ

- A profile's level and badges are what that person's own device last said, so they are decoration, not proof. Dates go with them only if the person shares activity. **Who may see them is still Alex's to decide** (L7 in `docs/privacy/gaps.md`). As it stands it is whoever sees the full profile, as in the demo.
- The database also lets the owner of a shared list, or of a group, delete comments on it. `canRemove` does not offer that, as the interface says it is for one's own comments and those on a list one published.

## Limits of the demo

- The person holding the phone controls everything on it. Hashes, rate limits and attempt limits are here so that the screens and messages are real; only a server can enforce them.
- A six-digit code has a million possibilities, so its stored hash could be worked out by anyone who can read the app's storage. It lasts ten minutes and opens nothing but this device.
- Reports are stored and read by nobody.
- Lists belong to the device, not the account. Two people signing in on one device see the same lists.
- On the web the session, with the email address, sits in the browser's `localStorage`. Signing in needs `https` or `localhost`: over plain `http` the browser refuses to hash.
- The word filter ships with an empty list.

### A group's lists and a person's own

They are two lists, linked. The rules are in `src/core/social/groupLists.ts` (pure, with the reasons), the device follows them in the list store, and `0015_group_lists.sql` and `0016_group_words.sql` have the same ones for the server.

- A tick on the group's ticks every member's linked list, once. Taken off there it stays off. A tick on a person's own never ticks the group's: the group sees who has done it themselves and when (`GroupProgress.doneThemselves`), and how they rated it and what they wrote (`GroupProgress.words`). Never pictures or later visits.
- Who can see a list is `meta.visibility`. `private` tells a group nothing, though a tick for the group still reaches it. `groups` is the default. Friends and the public never read a note.
- `Entry.copied` marks a rating or note that came from the other of the two lists, and `Entry.held` one from before groups could see them (`unasked`, or `kept` when its writer said no). Neither is told to a group from there: `src/core/social/told.ts`. `answerOlderWords` is the one question about them.
- On the device the person's own lists and their groups' lists are all in the list store (`meta.visibility === 'group'` with `groupId`, `originId` and `personalId`), so every screen works on both. `world.syncGroup` keeps a group's list there in step with the group.
- `Entry.viaGroup` is `entries.via_group`. `Entry.passedOn` (this tick is counted on the other list) stays on the device and has no column.
- A rating of something on a group's list goes in `group_ratings`, never on `entries`, which the whole group reads. The database clears one sent there.
- Whether somebody else's tick counts for a member depends on `looksBack` for their list, which only the app knows.

### Later visits and the shortlist

`entries.shortlisted` is `Tracker.shortlist` (ready-made sets only), and `entry_visits` is `Entry.visits`: day and comment. Both belong to the person alone, and unlike notes no group sees them either: no friend, group or public query may read them, and `publish`, `friendProgress` and `groupProgress` never carry them. A visit's picture stays on the device, so there is no column for one.

`Tracker.shortlistedAt`, when each thing was put on the shortlist, stays on the device too and has no column. If it is ever given one, it must not be on `entries`: the date outlives the tick, and friends may read the rows of what is done. Keep it apart, as visits are.
