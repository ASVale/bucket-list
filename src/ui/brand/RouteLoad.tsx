import { useLayoutEffect } from 'react';

import { pageOnItsWay } from '../shell/firstPaint';
import { BucketScreen } from './BucketLoad';

/** Pages on a colour of their own, so that it does not change when they come. The rest show what is behind them. */
const DARK: Record<string, string> = {
  './wrapped.tsx': '#1B302B',
  './group/[id]/wrapped.tsx': '#1B302B',
  './me/sample.tsx': '#1B302B',
  './me/calendar.tsx': '#2E4C42',
};

/**
 * What the router shows in a browser while a page's code is fetched. It is put
 * in the place of the router's own, by name, in `metro.config.js`.
 */
export function SuspenseFallback({ route }: { route: string }) {
  useLayoutEffect(pageOnItsWay, []);
  const dark = DARK[route];
  return <BucketScreen label="Opening the page" quiet dark={dark !== undefined} backdrop={dark ?? 'transparent'} />;
}
