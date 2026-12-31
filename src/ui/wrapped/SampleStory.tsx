/**
 * The sample Wrapped, for somebody with no year of their own to open yet: a
 * made-up year on the same stage and the same cards.
 *
 * It is told nothing about whoever is looking and leaves nothing behind: no
 * store is read or written here, and there is nothing to save, send or add a
 * photograph to. Its lists are a file of their own, asked for when this opens.
 */
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import type { Wrapped } from '@/core/wrapped';
import { SAMPLE_NAME } from '@/data/sampleYear/who';

import { LapStory } from './lap/LapStory';
import { Shut } from './lap/NotYet';

export function SampleStory({ year, onLeave, onBegin }: { year: number; onLeave(): void; onBegin(): void }) {
  const [wrapped, setWrapped] = useState<Wrapped | 'lost' | null>(null);
  useEffect(() => {
    let wanted = true;
    import('@/data/sampleYear').then(
      ({ sampleYear }) => wanted && setWrapped(sampleYear(year)),
      // A browser that has gone offline since the app was opened.
      () => wanted && setWrapped('lost'),
    );
    return () => {
      wanted = false;
    };
  }, [year]);
  const sample = useMemo(() => ({ name: SAMPLE_NAME, onBegin }), [onBegin]);

  if (wrapped === null) return <View style={{ flex: 1, backgroundColor: '#1B302B' }} />;
  if (wrapped === 'lost') {
    return <Shut label={String(year)} line="the sample would not load" tag="try again soon" said="The sample would not load. Check the connection and try again." back="Back" onLeave={onLeave} />;
  }
  return <LapStory wrapped={wrapped} sample={sample} onLeave={onLeave} />;
}
