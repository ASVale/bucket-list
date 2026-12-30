import { useEffect, useState } from 'react';

import { buildRows, type Plan, type Reading, type Sheet } from '@/core/import';
import { TEXT_LIMITS } from '@/state/store';

import { inSlices } from './openFile';

interface Asked {
  sheet: Sheet | null;
  plan: Plan | null;
  doneWord: string;
  existing: readonly string[];
}

/**
 * The rows as the plan reads them, worked out a slice at a time. While a change
 * is being dealt with the last answer stays, and `fresh` is false.
 */
export function useReading({ sheet, plan, doneWord, existing }: Asked): { reading: Reading | null; fresh: boolean } {
  const [read, setRead] = useState<{ sheet: Sheet; plan: Plan; existing: readonly string[]; reading: Reading } | null>(null);
  useEffect(() => {
    if (!sheet || !plan) return;
    let stopped = false;
    const job = buildRows(sheet, plan, {
      now: new Date(),
      doneWord,
      existing,
      limits: { title: TEXT_LIMITS.itemTitle, note: TEXT_LIMITS.note },
    });
    void inSlices(job, () => stopped).then((reading) => {
      if (reading && !stopped) setRead({ sheet, plan, existing, reading });
    });
    return () => {
      stopped = true;
    };
  }, [sheet, plan, doneWord, existing]);
  if (!read || read.sheet !== sheet) return { reading: null, fresh: false };
  return { reading: read.reading, fresh: read.plan === plan && read.existing === existing };
}
