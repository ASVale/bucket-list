# The database

The real accounts-and-sharing database for Bucket List: tables, security rules and functions as SQL, plus tests that attack them. It is written for Supabase. No Supabase project exists yet, so none of this has run on Supabase itself.

## Run the tests

```
npm run test:db
```

This starts a real Postgres inside Node (PGlite, no Docker), applies `migrations/` and attacks the result as several different people. It takes about half a minute. The files are called `*.dbtest.ts` so that the app's own `npm test` does not pick them up.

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

## Set up Supabase, step by step

Menu names are from the Supabase documentation on 28 December 2026 and may move.

1. **Create the project.** Choose the specific region **West Europe (London), `eu-west-2`**, not the general "Europe" region, which may put the data in any of several countries. The region cannot be changed later. If you would rather be inside the EU, choose Ireland (`eu-west-1`) or Frankfurt (`eu-central-1`).
2. **Apply the migrations.** In the SQL editor, paste and run each file in `migrations/` in number order. Stop if one shows an error. (With the Supabase CLI: `supabase login`, `supabase link --project-ref <id>`, `supabase db push --dry-run`, then `supabase db push`. The CLI's documentation expects names that start with a timestamp. We have not checked that it accepts `0001_`, so read the dry run's output.)
3. **Check what is exposed.** In the Data API settings, "Exposed schemas" must not include `private`. Turn off "Automatically expose new tables".
4. **Run the Security Advisor** in the dashboard. Expect no errors. Anything it lists should be looked at before launch.
5. **Sign-in settings** (Authentication):
   - Email provider on; "Confirm email" on. Every other provider off, including anonymous sign-ins, phone and Web3.
   - Email OTP expiration: **600 seconds** (the app says ten minutes). The default is an hour.
   - Put `{{ .Token }}` in **both** the "Magic link or OTP" and "Confirm sign up" templates and remove the links, so that people get a six-digit code.
   - Leave the access token (JWT) expiry at one hour or shorten it, to no less than five minutes.
   - Leaked-password protection does not apply, because there are no passwords. If you ever add them, turn it on (Pro plan).
6. **Email sending.** Supabase's built-in sender allows 2 emails an hour, which is for trying things out only. Before anyone else uses the app, set up your own SMTP provider, turn off its link tracking, and sign a data processing agreement with it: it handles email addresses.
7. **Rate limits** (Authentication > Rate limits). The defaults are 30 code requests and 30 code checks per 5 minutes per IP address, and 60 seconds between emails to one person. They are reasonable to start with.
8. **CAPTCHA** (Bot and Abuse Protection). Supabase supports hCaptcha and Cloudflare Turnstile. Turn it on if you see sign-up abuse. It needs work in the app and adds another company to the privacy notice.
9. **Audit logs** (Authentication > Audit Logs). Turn off "Write audit logs to the database". Those records sit outside our tables, so account deletion does not clear them.
10. **Schedule the clean-up.** Enable the Cron integration, then run:
    ```sql
    select cron.schedule('bucket-list-retention', '15 3 * * *', 'select private.run_retention()');
    ```
11. **Lock the doors.** Turn on SSL enforcement and two-factor sign-in on your Supabase account. The app uses only the publishable (`anon`) key. **The secret (`service_role`) key ignores every rule here: never put it in the app or in git.**
12. **Prove the parts we could not.** With two test accounts on the hosted project: sign up, become friends, share a list, block, export, then delete one account and check that it has gone from Authentication > Users. Do this before launch.

Free projects may be paused after a week of low activity, and their backups cannot be downloaded.

## Who can do what

"Signed in" means signed in with a confirmed email address. Somebody who is not signed in can read and do **nothing**. A block removes both people from each other's view everywhere, except where noted under "Known limits".

| Thing | Who can read it | Who can change it |
|---|---|---|
| Name card (username, display name, avatar, title) | Anyone signed in who has the person's id, or searches for their username | The person |
| Rest of a profile (bio, interests, friends in common) | Nobody (`private`, the default), friends, or anyone who has finished signing up, as the person chooses | The person |
| Email address | The person, in their own export. It exists only in Supabase's sign-in system | The person, through sign-in |
| Age confirmation, privacy and notification choices | The person | The person. The age record cannot be changed |
| Friend requests and friendships | The two people | The sender asks, only the other person accepts, either ends it |
| Blocks | Only the person who blocked | The person who blocked |
| Private list | The owner | The owner |
| Friends list | The owner and accepted friends | The owner |
| Public list | Anyone who has finished signing up. Where a recipe came from: friends only | The owner |
| Group list | Members | Members tick and edit; whoever put it there and the group's owner can take it out |
| What a member has done on their own list, if it is linked to a group's: which things and when | Members, except across a block | The member, by linking and unlinking |
| How a member rates what is on a group's list, and which list of theirs it is linked to | The member | The member |
| What is still to do, due dates, finish-by date, past rounds, order and the shortlist | The owner, or the group's members | The same people |
| Notes, and later visits with their comments | The writer, nobody else, however the list is shared | The writer |
| Who ticked an item | Whoever can see the tick | Nobody: the database records it |
| Community lists | Anyone signed in. Newest first, A to Z or by topic, never by popularity | The author, by publishing again. Official ones: nobody through the app |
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

- **Retention**, once the daily job is scheduled: activity 12 months, closed reports 12 months, rate-limit records 31 days, friend requests turned down 30 days and taken back 7, unanswered group invitations 90 days, and email addresses of people who never finished signing up 30 days.
- **Paperwork that is yours to do** (UK GDPR): a privacy notice, checking whether you must pay the ICO's data protection fee, and reading Supabase's Data Processing Addendum. Ask Supabase how it covers UK transfers. This is not legal advice.

## Known limits

- An access token already issued keeps working until it expires (up to an hour), even after the account is deleted. It can write nothing, but can still read community lists.
- A blocked person in the same group still sees the shared list and its ticks, but not the other person's name. Either can leave the group.
- Every question about a username counts towards one limit of 60 a minute, shared with searching: asking if it is free, trying to take it, and signing up with it. The count is kept when the answer is "taken". One part is unproven: if Supabase's API turns a request down *after* the function has run, the count for it may be undone. Check this on the hosted project.
- No total of comments is stored or offered, but anyone who can read the comments on a list can count them. Likewise, somebody could count the public lists they can already see.
- An author cannot see, so cannot remove, comments by somebody they have blocked, although others still see them. Unblock, remove, and block again, or ask a moderator.
- Blocking hides people from each other when signed in. It cannot stop someone making a second account.
- Points, badges and titles are recorded by the app, so a determined person could award themselves some. Nobody else is affected.
- Nothing checks text for abusive words. `src/core/social/filter.ts` has a mechanism and no word list. Reporting, blocking and `hidden_at` are the tools.
- The caps in `private.cap` stop one account at about 300 MB of text on lists (200 of its own and 100 it has put into groups, at 1 MB each), and nobody gets near that by using the app. Notes and visits on lists other people put into groups come on top, at most 1 MB for each such list. They do not stop somebody making many accounts.
- Deleted data stays in Supabase's backups until they expire. Say so in the privacy notice.
- **Live updates**: no table is switched on for Realtime. If you add it, Supabase cannot apply these rules to deletions, so use Broadcast with authorisation for anything sensitive.
- If the app ever stores files (profile photos, say), Supabase will refuse to delete a user who owns any. `delete_my_account` would need to remove them first.

## Gaps against the app's `Backend` interface

Checked against `src/services/backend/types.ts` on 29 December 2026. This is for whoever writes `SupabaseBackend`.

**Needs a decision or more SQL**

| The interface | The database |
|---|---|
| Guests can browse, read comments on and save community lists | Refused: everything needs a sign-in. Bundled official lists would avoid opening the database |
| A profile shows a level and best badges | Not offered. Reward events are private to their owner |
| Five tries per sign-in code, 30 seconds between codes | Supabase documents limits per IP address and 60 seconds between emails |
| Ticks on your own copy and on a group's list keep in step | `share_list_with_group` adds your ticks to the group's list. Un-ticks do not carry across. Open the group's list itself, or keep using `reconcileShared` |
| `subscribe` | No live updates are switched on: poll, or use Broadcast |

There are no tables for "pick together" votes, membership or push notifications either.

**Only needs care in the adapter**

- **`complete_sign_up` and `update_profile` return `'ok'` or `'username_unavailable'`.** The second is not an error, so check the answer. Nothing was saved.
- `complete_sign_up` takes everything at once, including the terms and privacy notice versions. Hold the avatar and age answer until the username step.
- `abandonSignUp` is `abandon_sign_up()`, then sign out on the device. It refuses a finished account with `already_signed_up`, and must be called if somebody says they are under 16.
- `Agreement` is `terms_version`, `privacy_version` and `privacy_accepted_at` in `account_private`. `acknowledge_privacy_notice(version)` records a newer privacy notice later, and nothing else. It never goes back to an earlier version, and refuses a badly shaped one with `invalid_version`. `MyProfile.privacyVersion` is `privacy_version`. The app's `privacySeenAt` is `privacy_accepted_at`, because here the terms have a time of their own. Newer *terms* still have no function.
- `takenCount` and `listId` come from `my_published_lists()`. Leave them out on everybody else's lists.
- `canRemove` is true for your own comments and those on a list you published. The database also lets you remove comments on your own shared lists, and a group's owner on the group's lists.
- `browse_community` pages by offset, not cursor. Its default order is `new`; `a-z` and `topic` also exist.
- `saveCopy` with a `formId`: save, then update `form_id` on the copy, but only if the copy is new.
- `publish` refuses unsafe text (`unsafe_text`); it does not clean or shorten it. Clean it in the app first.
- Read somebody else's lists through `shared_lists(owner)`, `shared_progress(lists)` (200 at a time) and `shared_items(list)`. Their `trackers` and `entries` rows are not readable. A list's title and look are in `collections`.
- Errors from `0012`: `too_many_lists` and `asked_recently` are `too-many-lists` and `asked-recently` (its detail is the seconds left). `list_too_big` and the check constraints `items_details_size` and `items_facts_size` are `invalid`, `items`, `too-long`. `unsafe_text` can now also come from changing an item, a title or the visibility of a public list. `item_cannot_move` is a mistake in the adapter.
- On the device a private list may be longer than the caps. Decide what to do with one before syncing it.
- App list ids are text and database ids are UUIDs. `origin_id` links copies of the same list.
- A repeated report gives error `23505`: treat it as done. A badge is stored as activity of kind `earned`. `activity.mine` should read ticks, because activity is recorded only while sharing is on.
- The export has a different shape, and leaves out other members' names and ticks.
