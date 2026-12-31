# Rewards

Points, thirty named levels, a weekly streak, badges, awards, titles, avatars and three weekly suggestions. Pure TypeScript here; what is stored on the device, and the hooks, are in `src/state/rewards.ts`.

**The idea.** Nothing earned is stored. `evaluate()` works it all out from the lists every time, so it cannot drift. Only what the lists cannot tell us is kept: a short event log (ids and numbers only), what the user has been shown, what they are wearing, and this week's quests.

## For the integrator

### 1. Connect once, at start-up

In the root layout, outside any list screen:

```tsx
import { AppState } from 'react-native';
import { connectRewards, refreshRewards } from '@/state/rewards';
import { useStore } from '@/state/store';

useEffect(() => {
  const disconnect = connectRewards(useStore);
  // A new day or week may have begun while the app was away.
  const app = AppState.addEventListener('change', (state) => {
    if (state === 'active') refreshRewards();
  });
  return () => {
    disconnect();
    app.remove();
  };
}, []);
```

`connectRewards` subscribes to the lists store itself and waits for both stores to load. On the very first run it counts whatever the person had already done and sets it aside **unannounced**. After that it compares trackers on each change with `rewardsFromTrackerChange(before, after, collection, at)` and records what it finds. If you ever need to do that by hand:

```ts
useStore.subscribe((now, before) => {
  for (const [id, tracker] of Object.entries(now.trackers)) {
    if (tracker === before.trackers[id] || !now.lists[id]) continue;
    rewardsFromTrackerChange(myTracker(before.trackers[id]), myTracker(tracker), now.lists[id], new Date())
      .forEach(useRewardsStore.getState().record);
  }
});
```

Do not do both: things would be recorded twice.

### 2. What is noticed, and what you must say

| Noticed by itself | Needs a call |
|---|---|
| ticked, unticked, rated, noted, item added | **Randomiser pick taken** |
| due date or target set, due date met | **Friend made**, **comment left** |
| list finished, checklist cleared or restarted | Numbers from the backend (`setSocial`) |
| list made (`createList`), community list saved (`addList`) | |

```ts
const { record, setSocial } = useRewardsStore.getState();

// When the user ACCEPTS the pick ("Go with this one"), not when it is spun.
record({ type: 'took-randomiser-pick', at: Date.now(), collectionId, itemId });

record({ type: 'made-friend', at: Date.now() });
record({ type: 'commented', at: Date.now(), collectionId });

// Whenever friends, groups or your published lists have been loaded. This is
// what the badges count; the two events above are only a record.
setSocial({ friends: 4, groupLists: 1, comments: 12, savedByOthers: 3 });
```

### 3. Sweeping changes

- Putting the samples back, or restoring a backup: `withoutRewards(() => useStore.getState().resetSample())`. Otherwise the change is recorded as done just now.
- Deleting the account: erase the lists **first**, then `useRewardsStore.getState().reset()`.

### 4. Things to know

- Working it out takes about 5 ms for 20 lists of 200 on a desktop and is done after the tap has been handled, never during it. It has not been timed on a phone.
- Unticking takes the points and any unlock not yet seen away again. Once an unlock has been acknowledged, or worn, it is kept for good.
- Deleting a list keeps what was done on it since rewards began. Progress that was there before goes with the list.
- Checklists (shopping, packing) keep the streak alive and have their own badge, but their items are not "things done" and score nothing; clearing one is worth 10, once a day.

## For the designer

| You are drawing | Use |
|---|---|
| The moment after a tick | `usePendingUnlocks()`: in the order to show. Show one, then `acknowledge([unlock.id])`. `covers` lists tiers and levels it stands for. |
| Profile | `useRewards()`: `level` (name, `fraction`, `next`), `streak`, `counts` |
| Trophy page | `BADGES` and `AWARDS` for the catalogue, `useRewards((s) => s.badges)` for progress. Match by id; the order is the same. |
| Nearly there | `nextUp(state, 3)` and `remainingText(step)`: "3 more to go" |
| Titles, avatars | `TITLES`, `AVATARS`; allowed ids in `state.titles`, `state.avatars`; `ruleText(rule)` for a locked one's caption; `chooseTitle`, `chooseAvatar` return false if locked |
| This week | `useWeeklyQuests()`: `text`, `progress` |

- **Selectors.** `useRewards((state) => state.level)` re-renders on each recalculation; pick a number or string (`state.level.name`) for anything that should stay still.
- **Surprises.** If `badge.hidden` and nothing is earned, do not show its name or how to earn it. An empty album space with "a surprise" is right.
- **Shapes.** `shape` says which object it is: `stamp`, `rosette`, `ribbon` or `enamel-pin`. Awards are certificates or cups. `family` groups them into album pages.
- **Tiers** are one object that gets richer, not three medals. `label` is I, II, III.
- **`art`** is a direction for whoever draws it, not text to display. Levels are objects too: draw the biscuit tin, not the number 12.
- **`earnedAt`** can be missing (then show no date) and can be years before the app was installed, because it is when the thing was done.
- **Streak.** `streak.recent` is twelve weeks for a strip. A `rest` week was forgiven: show it as rest, not as a gap, and never write "you missed".

## Whose doing counts

Only what the person did themselves. `src/core/mine.ts` has the rule.

- A tick on a group's list means everybody did it, so on a list to look back on it counts for each member, whoever pressed. On one of errands it counts only for whoever ticked. A thing on a group's list and on the person's own is counted once, on their own: the group's entry has `passedOn` and `ownProgress` leaves it out (`src/core/social/groupLists.ts`).
- What came with an example list carries `from: 'example'`, and what somebody else ticked in a group and does not count for the person `from: 'shared'`. Neither counts towards anything: points, badges, titles, streaks, quests, the year, memories, the profile or friends' news. The list's own pages still show it, labelled as an example.
- **Any change the person makes to such an entry makes the whole of it theirs, for good**: un-ticking and ticking again, a rating (even the same one), a different note, a different date. It then counts on the date it shows. Saving a note without changing it does not.
- Read lists through `myTrackers` or `useMyTrackers` (`src/state/rewards.ts`) for anything that credits the person with something. The evaluator itself takes whatever it is given.
- The friends and shared lists the demo gives every new account do not count (`demoCompanyOf`), nor do lists put on the desk during sign-up (`setSettingUp`).
- `flags.demoHistory`, or the developer switch, counts the examples again. Whenever what counts changes, and on the first launch after an upgrade from before this rule, everything is worked out afresh without ceremony (`recount`), and badges, titles and avatars that only the examples had earned are taken back. So is anything that had been earned, kept and then undone.

## Rules in brief

| | Points |
|---|---|
| A thing ticked off | 10; from the 11th recorded in one day, 3 |
| Rated / noted (done things only) | 4 / 5 |
| List finished (3 items or more) | 25 + 2 for each item, 300 at most |
| Randomiser pick taken / due date met | 5 each, three of each a day |
| Checklist cleared | 10, once a day for each |
| Quest finished | 10 |

Level *n* starts at 25 × (*n* − 1)² points. A week with any tick counts towards the streak; one empty week per calendar month is forgiven (a week belongs to the month its Thursday is in).

## Adding to it

- A **badge** is an entry in `catalogue/badges.ts`. Say what it counts with `measure`: a running `total`, a `count` of things with certain traits, a `spread` over different sections or facts, or whole `sections` finished. No code changes unless you need a new total.
- A **subject** is an entry in `topics.ts`. Lists are recognised by their noun, then title, then form; never by id.
- Never change an id that has shipped: they are saved on people's devices, and `src/services/backend/local/people.ts` uses some.
