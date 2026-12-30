# The membership: screens and helpers

The membership is called **The Full Set** (working name). Nothing is on sale: no code here can take money. The rules live in `src/core/entitlements`, the current tier in `src/state/entitlements.ts`, and every sentence about money in `copy.ts`.

## Ask before doing something: `useUpsell()`

```tsx
import { useUpsell } from '@/ui/premium';

const upsell = useUpsell();

<InkButton
  label="Keep this style"
  onPress={() => {
    if (upsell.check('studio.save')) save();
  }}
/>
{upsell.slip}
```

`check` returns `true` for a member, or for anything free. Otherwise it returns `false` and shows a slip about that one thing, with "Not now" and "See membership". Make it specific when you can:

```tsx
upsell.check('styles.all', { title: 'Brown-paper parcels', specimen: 'parcels' });
```

`slip` must be rendered somewhere on the same screen.

## Show something that is in the set: `<MemberOnly>`

```tsx
<MemberOnly capability="stats.trends" name="Every year, side by side">
  <TrendsChart />
</MemberOnly>
```

Members get the children as they are. Everyone else sees them as a still picture with an "In The Full Set" tab; tapping opens the slip. Its children are drawn either way, so pass example data, not something slow to compute.

On a shared list, pass `covered` when anyone on the list is a member. For styles use `listWearsStyle(people, 'extra')`: a list already in a paid style is drawn that way for everybody, and only *choosing* one needs `canChooseStyle`.

## Rules

- Never wrap something that was free. `MemberOnly` ignores free capabilities, but check the table in `src/core/entitlements/capabilities.ts` first.
- Only show a slip after a tap. Never on arrival, never over a tick, never in onboarding.
- Never sell anything that is earned (badges, titles, avatars, levels, streaks).
- Do not hide a preview: people may look at everything.

## Developer switches

`<DeveloperSwitches />` lists the build flags and lets this device try a tier on. Mount it in the developer section of settings. In a development build, `/premium?show=member`, `for-two`, `partner` and `loading` draw states that cannot be reached yet.

## Before anything can be sold

`__tests__/readyToSell.test.ts` fails if `flags.purchases` is turned on while a legal placeholder in `copy.ts` is empty or `PRICES_FINAL` is false. The checklist is in `docs/monetisation.md`, section 5. Payment code must also:

- show the App Store's own price, not `PLANS`;
- replace the "not on sale" slip, "Restore purchases" and `restoreEntitlements` with real answers, including membership that has ended;
- tell the app that *someone* on a shared list is a member without saying who.
