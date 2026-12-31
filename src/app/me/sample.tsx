// The sample Wrapped: a made-up year, offered on the Me tab until there is one of your own to open.
import { Redirect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useStore } from '@/state/store';
import { useFontsReady } from '@/theme/loading';
import { storyAddress } from '@/ui/wrapped/entry/entry';
import { useEntry } from '@/ui/wrapped/entry/useEntry';
import { lapFonts } from '@/ui/wrapped/lap/tokens';
import { SampleStory } from '@/ui/wrapped/SampleStory';
import { BucketScreen } from '@/ui/brand/BucketLoad';

export default function SampleRoute() {
  const router = useRouter();
  const ready = useFontsReady(lapFonts);
  const hydrated = useStore((state) => state.hydrated);
  // The one thing asked about whoever is here: whether Me would offer it.
  const { sample } = useEntry();
  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/me');
  }, [router]);
  const begin = useCallback(() => router.dismissTo('/'), [router]);
  if (!ready || !hydrated) return <BucketScreen label="Opening the sample year" quiet dark backdrop="#1B302B" />;
  if (!sample) return <Redirect href={storyAddress() as '/wrapped'} />;
  return <SampleStory year={sample.year} onLeave={leave} onBegin={begin} />;
}
