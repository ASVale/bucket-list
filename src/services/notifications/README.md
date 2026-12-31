# Reminders

Local notifications only: no server, no push token, no third party.

**Good news only** (owner, 31 Dec 2026). The one thing planned is "Your Wrapped is ready", on 1 December, for a year with something ticked in it. Everything below about due dates applies only while `flags.dueDates` is on; it is off.

| Piece | Where |
|---|---|
| What to remind about, when, and the words | `planReminders` in `src/core/schedule/reminders.ts` (pure, tested) |
| The user's choices | `useSettings` in `src/state/settings.ts` (off until turned on) |
| Making the device match the plan | `sync` / `cancelAll` in `device.ts` |
| A kitchen timer set from a recipe | `scheduleTimer` / `cancelTimer` in `device.ts`: only where reminders are already allowed, and never asks |
| Doing that at the right moments | `useReminderSync` in `useReminderSync.ts` |

## Mounting it

Once, in the root layout (`src/app/_layout.tsx`), inside the navigator's tree so that `router` works:

```tsx
import { router } from 'expo-router';
import { useReminderSync, useTappedReminder } from '@/services/notifications';
import { getCollection, useStore } from '@/state/store';

function Reminders() {
  useReminderSync();
  const [tapped, clear] = useTappedReminder();
  const ready = useStore((state) => state.hydrated);

  useEffect(() => {
    if (!tapped || !ready) return;
    clear();
    if ('to' in tapped) return router.push('/wrapped');
    if (!getCollection(tapped.collectionId)) return; // deleted since
    router.push(`/list/${tapped.collectionId}`);
    if (tapped.itemId) router.push(`/list/${tapped.collectionId}/item/${tapped.itemId}`);
  }, [tapped, ready, clear]);

  return null;
}
```

## Turning reminders on (settings screen, or after setting a first due date)

```ts
const permission = await requestPermission(); // only ever from a tap
if (permission === 'granted' || permission === 'unsupported') {
  useSettings.getState().setReminders({ enabled: true });
}
```

- `denied`: iOS will not ask twice. Say so, and offer `Linking.openSettings()`.
- `unsupported` (web): the choice can still be saved. Show `useReminderPlan()` in the app and say that notifications arrive on the phone app only.

Turning `enabled` off cancels everything at once. Deleting the account must call `cancelAll()`, `useSettings.getState().reset()` and `useStore.getState().eraseAll()`.

## Good to know

- iOS keeps 64 pending notifications per app. The plan holds the soonest 50; the rest are picked up when it is made again, on any change and whenever the app is opened.
- Times are worked out in the device's time zone when the plan is made. After travelling, opening the app moves them to local time.
- Sample lists come with dates nobody asked for, so each starts muted. It rings once the person dates something on it themselves or unmutes it (`dated` and `decided` in `src/state/settings.ts`).
- Two reminders never overlap for one list and day: items due together share one.
- To try it on a phone: set a due date for today with a time a little over an hour ahead and before 9 am, or temporarily change `MORNING` / `EVENING` in `reminders.ts`.
