import type { Pretend, pretendSource } from './pretend';
import { publicFeed } from './publicFeed';
import type { FilmSource } from './source';

export type { Pretend } from './pretend';
export type { FilmSource, Latest, Trouble } from './source';

/** The one place that decides where films come from. `pretend` counts in development only. */
export function filmSource(pretend: Pretend | null): FilmSource {
  if (__DEV__ && pretend) {
    // Asked for here so that a release does not carry it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('./pretend') as { pretendSource: typeof pretendSource }).pretendSource(pretend);
  }
  return publicFeed;
}
