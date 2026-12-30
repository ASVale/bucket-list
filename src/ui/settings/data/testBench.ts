/** Things only the developer drawer does. */
import type { PlannedReminder } from '@/core';
import { requestPermission, sync, type SyncResult } from '@/services/notifications';
import { refreshRewards, useRewardsStore } from '@/state/rewards';
import { useStore } from '@/state/store';

const TEST_MS = 10_000;

/**
 * Schedule one reminder ten seconds from now beside those already planned.
 * `sync` takes the whole plan, so the plan goes in with it. Call from a tap: it
 * may ask for permission.
 */
export async function sendTestReminder(plan: readonly PlannedReminder[]): Promise<SyncResult['status']> {
  const collectionId = useStore.getState().order[0];
  if (!collectionId) return 'failed';
  const permission = await requestPermission();
  if (permission === 'unsupported') return 'unsupported';
  if (permission !== 'granted') return 'not-allowed';
  const test: PlannedReminder = {
    id: `test:${Date.now()}`,
    fireAt: new Date(Date.now() + TEST_MS),
    title: 'A test reminder',
    body: 'If you can read this, reminders work on this phone',
    data: { collectionId },
  };
  return (await sync([...plan, test])).status;
}

/**
 * Forget that the newest unlock was announced, so it is offered again wherever
 * unlocks are shown. False if nothing has been earned.
 */
export function announceAgain(): boolean {
  const earned = new Set(refreshRewards().unlocks.map(({ id }) => id));
  const { announced } = useRewardsStore.getState();
  const last = announced.findLast((id) => earned.has(id));
  if (!last) return false;
  useRewardsStore.setState({ announced: announced.filter((id) => id !== last) });
  return true;
}
