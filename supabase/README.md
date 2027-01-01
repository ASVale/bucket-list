# The database

The real accounts-and-sharing database for Bucket List: tables, security rules and functions as SQL, plus tests that attack them. It is written for Supabase. No Supabase project exists yet, so none of this has run on Supabase itself.

## Run the tests

```
npm run test:db
```

This starts a real Postgres inside Node (PGlite, no Docker), applies `migrations/` and attacks the result as several different people. It takes a minute or two. `adapter.dbtest.ts` and `sync.dbtest.ts` run the app's own code (`src/services/backend/supabase`, `src/services/sync`) against it; `client.ts` stands in for supabase-js there. `device.ts` is a phone with both on it, so the two are tested together; what it leaves out is the app's own list store and the timing in `src/services/sync/index.ts`. The files are called `*.dbtest.ts` so that the app's own `npm test` does not pick them up.

## What each migration holds

| File | Holds |
|---|---|
| `0001_foundation.sql` | The private schema, and "no access unless granted" defaults |
| `0002_people.sql` | Profiles, private account data, interests, friendships, blocks, reserved names |
| `0003_groups_and_lists.sql` | Groups, invitations, lists, items, ticks, notes |
| `0004_social_and_rewards.sql` | Saved community lists, comments, activity, reports, rewards |
| `0005_row_level_security.sql` | Who can read and write every table |
| `0006_functions.sql` | The functions the app calls, and rate limits |
| `0007_privacy_rights.sql` | Export, account deletion, retention, function permissions |
| `0008_interests.sql` | The 24 interests, the same as `src/core/social/interests.ts` |
| `0009_privacy_notice.sql` | Recording that a changed privacy notice has been seen |
| `0010_recipe_details.sql` | What is written under an item for its topic (recipes), its limits, and what a published copy leaves out |
| `0011_shortlist_and_visits.sql` | The shortlist of a ready-made set, later visits to something done, and the export with those in it |
| `0012_security_review.sql` | What the review of 30 December 2026 found: what viewers see of a shared list, caps on size, invitations, friend requests turned down or taken back, checks on public lists |
| `0013_security_recheck.sql` | A list over its size can be made smaller, and web addresses are found exactly as in the app |
| `0014_look_back.sql` | Each person's own choice of whether a list is one to look back on, and the export with those in it |
| `0015_group_lists.sql` | A group's lists and their members' own: which are linked, what a tick on the group's ticks as well, members' own ratings, putting lists in and taking them out, and what people keep when they go |
| `0016_group_words.sql` | Members' notes and ratings for each other, what is held back from them, and lists that are Private, My groups, Friends or Everyone |
| `0017_invitations.sql` | No account without an invitation, and nothing at all for whoever has signed in without one |
| `0018_what_the_screens_ask.sql` | One question for each screen: a group with its lists, a person with theirs, the feed, a page of comments. Comments on and reports of the app's own ready-made lists. The level and badges a profile shows. How often each may be asked. Friend suggestions that do not say whose friend somebody is when that is for their friends only |
| `0019_keeping_in_step.sql` | What a device needs to keep its lists the same as the account's: when each part was changed, what was taken off, and what only a person's own devices need. The names of every part, all the caps on size, and how often it may be asked. How it works: `docs/syncing.md` |

## Set up Supabase

The steps are in [docs/server-setup.md](../docs/server-setup.md): the project in London, the migrations, signing in with Google, the nightly clean-up, and closing the doors. Beyond what it says:

- The SQL editor runs what is pasted as one piece. Should it ever be done file by file, keep to the order of the numbers and stop at the first error. We have not checked whether the Supabase CLI accepts names that begin `0001_`.
- "Automatically expose new tables" can be off: the migrations grant what is needed, table by table.
- Leave the access token (JWT) expiry at one hour or shorten it, to no less than five minutes.
- **The secret (`service_role`) key ignores every rule here: never put it in the app or in git.** The app has only the publishable one.

### What only a hosted project can prove

The tests run the real SQL in a real Postgres, but not Supabase's own parts: the web server in front of the database, signing in, and the schedule. Go through this with two real accounts, A and B, before inviting anybody.

- [ ] A question to the database without signing in is refused: open `https://<project>.supabase.co/rest/v1/rpc/community_page?apikey=<publishable key>` in a browser. It should say `permission denied`, and not show lists.
- [ ] A Google account with no invitation gets no account and sees nothing.
- [ ] A invites B from a group. B signs in, becomes A's friend, and accepts the group.
- [ ] A puts a list in the group. B ticks something on it, and A sees the tick within about 20 seconds without touching anything.
- [ ] B writes a note, a rating and a comment; A sees all three. B makes their own list Private, and what they wrote on that one goes from A's screen.
- [ ] A looks at B's page, and compares a list B shares with friends.
- [ ] A publishes a list; B finds it in Discover, takes a copy, comments on it and reports it. The report is in the `reports` table.
- [ ] B leaves the group and still has the list, with everything they ticked on it.
- [ ] A blocks B. Neither finds the other, by name or in a group.
- [ ] Aeroplane mode: lists can still be ticked, Friends says there is no connection within 15 seconds, and the ticks arrive when it is off again.
- [ ] The app left open for more than an hour still works: the session is renewed.
- [ ] A exports everything and finds it there. B deletes their account, and is gone from Authentication > Users.
- [ ] The next morning, `select * from cron.job_run_details` shows that the clean-up ran.
- [ ] Ask for a username that is taken 61 times in a minute: the last is refused (see "Known limits").

## Who can do what

"Signed in" means with a finished account, which takes an invitation. Anybody else, signed in to Google or not, can read and do **nothing**. A block removes both people from each other's view everywhere, except where noted under "Known limits".

| Thing | Who can read it | Who can change it |
|---|---|---|
| Name card (username, display name, avatar, title) | Anyone signed in who has the person's id, or searches for their username | The person |
| Rest of a profile (bio, interests, friends in common) | Nobody (`private`, the default), friends, or anyone who has finished signing up, as the person chooses | The person |
| Email address | The person, in their own export. It exists only in Supabase's sign-in system | The person, through sign-in |
| Age confirmation, privacy and notification choices | The person | The person. The age record cannot be changed |
| Level, and up to four badges, on a profile | Whoever can see the rest of the profile. The dates only if the person shares activity. Still to be decided by Alex: L7 in `docs/privacy/gaps.md` | The person's device says what they are |
| Friend requests and friendships | The two people | The sender asks, only the other person accepts, either ends it |
| Blocks | Only the person who blocked | The person who blocked |
| Private list | The owner. Groups are told nothing of it | The owner |
| A list for "My groups", which every row starts as; the app then asks for "Everyone" on a new list | The owner. Members of a group whose list it is linked to: what is done, notes and ratings, never the list itself | The owner |
| Friends list | The owner and accepted friends | The owner |
| Public list | Anyone who has finished signing up. Where a recipe came from: friends only | The owner |
| Group list | Members | Members tick and edit; whoever put it there and the group's owner can take it out |
| What a member has done on their own list, if it is linked to a group's: which things and when, their rating and note | Members, except across a block, unless their list is Private or a note or rating is held back | The member, by who can see the list |
| How a member rates what is on a group's list | Members, except across a block, unless it is held back (`0016`) | The member |
| Which list of theirs a group's is linked to | The member | The member |
| What is still to do, due dates, finish-by date, past rounds, order and the shortlist | The owner, or the group's members | The same people |
| Notes | The writer, and the members of a group the list is for or linked to, unless held back (`0016`). Never friends or the public | The writer |
| Later visits with their comments | The writer, nobody else, however the list is shared | The writer |
| Who ticked an item | Whoever can see the tick | Nobody: the database records it |
| Community lists, and what is said on the app's own ready-made ones | Anyone signed in. Newest first, A to Z or by topic, never by popularity | The author, by publishing again. Official ones: nobody through the app |
| How many people have taken a community list | Its author only | Nobody: it is counted when asked for |
| Comments | Whoever can see what they are on | The writer posts and deletes; the owner of the list they are on can also delete. Nobody can edit |
| Activity | Friends, if the person shares activity, has a profile friends can see, and the list is visible to them | The database writes it; the person can delete it |
| Reports | The reporter (without the evidence), and moderators | Moderators |
| Rewards | The person | The person adds; nobody edits |
| Group membership | Members. Somebody invited sees the group's name, its size and who asked them | By invitation from a member who is your friend, and only once you accept |

Moderators work through the Supabase dashboard, which has full access: set `hidden_at` on a comment or community list to take it down, and set `status` and `closed_at` on the report.

## Personal data

- **Export**: `export_my_data()` returns everything held about the person. Friends and blocked people appear by username only. Reports made by others are left out, and so is anything others wrote. If you receive a formal access request, look at those by hand.
- **Giving up on signing up**: `abandon_sign_up()` erases an unfinished account and its email address at once. This is the path for somebody under 16.
- **Deletion**: `delete_my_account(username)` runs at once and cannot be undone.

| Their data | What happens | Why |
|---|---|---|
| Sign-in, email, profile, settings, friends, blocks, rewards, activity | Deleted | It is about them |
| Their lists, ticks, notes, later visits, and others' comments on those lists | Deleted | The lists are theirs |
| Their comments on other people's lists | Deleted, not marked "deleted user" | What people type can identify them |
| Community lists they published | Deleted | They wrote them. Copies others saved carry no link to them and stay |
| Ticks on a group's list, and what they ticked on other members' own lists | Tick stays, name removed | The group's list should still make sense |
| Items added to a group's list, and lists put into a group | They stay, name removed | The same |
| Groups they own | Passed to the longest-standing member, or deleted if empty | Others should not lose their group |
| Reports by or about them | The fact stays; all text and names go | Safety records without personal data |

- **Retention**, once the daily job is scheduled: activity 12 months, closed reports 12 months, rate-limit records 2 days (changes of username 31, as that limit looks back 30), friend requests turned down 30 days and taken back 7, unanswered group invitations 90 days, and email addresses of people who never finished signing up 30 days.
- **Paperwork that is yours to do** (UK GDPR): a privacy notice, checking whether you must pay the ICO's data protection fee, and reading Supabase's Data Processing Addendum. Ask Supabase how it covers UK transfers. This is not legal advice.

## Known limits

- An access token already issued keeps working until it expires (up to an hour), even after the account is deleted. It can neither read nor write anything.
- A blocked person in the same group still sees the shared list and its ticks, but not the other person's name. Either can leave the group.
- Every question about a username counts towards one limit of 60 a minute, shared with searching: asking if it is free, trying to take it, and signing up with it. The count is kept when the answer is "taken". One part is unproven: if Supabase's API turns a request down *after* the function has run, the count for it may be undone. Check this on the hosted project.
- No total of comments is stored or offered, but anyone who can read the comments on a list can count them. Likewise, somebody could count the public lists they can already see.
- An author cannot see, so cannot remove, comments by somebody they have blocked, although others still see them. Unblock, remove, and block again, or ask a moderator.
- Blocking hides people from each other when signed in. It cannot stop someone making a second account.
- Points, badges and titles are recorded by the app, so a determined person could award themselves some. Nobody else is affected.
- Nothing checks text for abusive words. `src/core/social/filter.ts` has a mechanism and no word list. Reporting, blocking and `hidden_at` are the tools.
- **How much one account can hold.** The caps are in `private.cap`. Measured in PGlite on 31 December 2026, indexes included:

  | What | Cap | With ids as the app makes them | With the longest ids there can be |
  |---|---|---|---|
  | Text on lists | 200 lists of one's own and 100 put into groups, 1 MB each | 300 MB | 300 MB |
  | The rows for it: a thing, its tick and its rating | 2,000 things a list, 1.1 to 2.3 kB each before any text | 680 MB | 1,390 MB |
  | Notes, later visits and the like, on whichever lists | 100,000 rows, 0.5 to 1.5 kB each. Their text is in the 1 MB a list | 50 MB | 150 MB |
  | What only the person's own devices need | 1 MB a list, 20 MB in all | 20 MB | 20 MB |
  | What is left of things taken off | 100,000 rows, 0.3 to 0.5 kB each | 30 MB | 50 MB |
  | **Together** | | **1.1 GB** | **1.9 GB** |

  This page used to say 300 MB: that was the text alone. Nobody gets near it by using the app: 50 lists of 100 things, all ticked and rated, come to about 6 MB. But the free plan stops at 500 MB, so one invited person who set out to could fill it. Notes and visits on lists other people put into groups come on top, at most 1 MB for each such list. The caps do not stop somebody making many accounts; invitations do.
- **How often one account can ask** (`rate_counts`, `rate_events`). `sync_list` and `sync_look`: 3,000 each in ten minutes, over all of a person's devices. Each question a screen asks (`private.reading` in `0018`): 1,200 in ten minutes. Whoever is over is told how many seconds are left, and the app waits. Not counted: `my_profile`, `sync_home`, the small older questions from `0006` and `0015` (name cards, blocked people, friends in common, open invitations), and rows read straight from a table, which row level security keeps to the person's own. Postgres takes back everything a failed call did, its count included, so a call that is refused for another reason is not counted.
- Deleted data stays in Supabase's backups until they expire. Say so in the privacy notice.
- **Live updates**: the app asks again (`src/state/live.ts`), and no table is switched on for Realtime. If you add it, Supabase cannot apply these rules to deletions, so use Broadcast with authorisation for anything sensitive.
- If the app ever stores files (profile photos, say), Supabase will refuse to delete a user who owns any. `delete_my_account` would need to remove them first.

## Gaps against the app's `Backend` interface

`src/services/backend/supabase` has the whole interface. What is left:

| The interface | With the server |
|---|---|
| Without an account you can browse, take and read comments on community lists | Only the app's own ready-made lists, from the device, with no comments. The database opens to nobody without an account |
| `subscribe` tells of what others did as it happens | When the app comes to the front, on coming to Friends or a group, and every 20 seconds while a group is in front |
| `requestEmailCode`, `verifyEmailCode` | Refused: signing in is with Google |
| The feed's badges | Kept from when they were earned with the app open. One earned with no connection may be missing from it, never from the person's own |
| `exportMyData` | A comment on, or a report of, a ready-made list does not say which list it was |
| `keepCopy`, and leaving a group | Somebody with 300 lists of their own already (the cap is 200) keeps no copy when they leave a group, and what they wrote on its lists goes. Going is never refused (`keep_from_group`, `0015`) |

There are no tables for "pick together" votes, membership or push notifications.

Things to know when changing it:

- `complete_sign_up` and `update_profile` return `'ok'` or `'username_unavailable'`. The second is not an error, so check the answer. Nothing was saved.
- `acknowledge_privacy_notice(version)` never goes back to an earlier version, and refuses a badly shaped one with `invalid_version`. Newer *terms* have no function.
- Somebody else's lists are read through functions only (`their_list`, `person_profile`): their `trackers` and `entries` rows are not readable.
- `publish_list` refuses unsafe text (`unsafe_text`). The app checks first, to say which part it was.
- A repeated report gives error `23505`, or, as what one reports is hidden from one, looks like a thing that is not there. The adapter takes both for done.
- A name after `raise exception` that is new needs a line in `src/services/backend/supabase/ask.ts`, or the app can only say that something failed.
- Every table in `public` has the `members_only` policy (`0017`), and a test fails for one without it.
- The export has a different shape from the app's, and is put whole into it under `onTheServer`.
