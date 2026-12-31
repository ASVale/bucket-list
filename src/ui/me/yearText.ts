/** Which years there are, and which of them may be opened. */
import { myTrackers } from '@/state/rewards';
import { useStore } from '@/state/store';

/** Years in which the person did anything, newest first. */
export function yearsWithSomething(): number[] {
  const { lists, trackers } = useStore.getState();
  const years = new Set<number>();
  for (const [id, tracker] of Object.entries(myTrackers(trackers))) {
    if (!lists[id] || lists[id].kind === 'checklist') continue;
    for (const { status, doneAt } of Object.values(tracker.entries)) {
      const year = status === 'done' && doneAt ? new Date(doneAt).getFullYear() : NaN;
      if (!Number.isNaN(year)) years.add(year);
    }
  }
  return [...years].sort((a, b) => b - a);
}

/** In January the year worth reading is the one that has just closed. */
export function yearToShow(now = new Date()): number {
  const year = now.getFullYear();
  return now.getMonth() === 0 && yearsWithSomething().includes(year - 1) ? year - 1 : year;
}

/** This year and the one just closed are anybody's; the rest are the year book's. */
export function isFreeYear(year: number, now = new Date()): boolean {
  return year === now.getFullYear() || year === yearToShow(now);
}

/**
 * The year an address may open. Addresses are typed and passed around, so this
 * decides, not the button that led here: four digits, no earlier than the
 * first thing done and not in the future, and past years only for those whose
 * membership has them. Anything else is the present one.
 */
export function yearFromAddress(asked: string | string[] | undefined, pastYears: boolean, now = new Date()): number {
  const shown = yearToShow(now);
  if (typeof asked !== 'string' || !/^\d{4}$/.test(asked)) return shown;
  const year = Number(asked);
  if (isFreeYear(year, now)) return year;
  const first = yearsWithSomething().at(-1) ?? shown;
  return pastYears && year >= first && year <= now.getFullYear() ? year : shown;
}
