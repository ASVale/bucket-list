import { useLayoutEffect, useState } from 'react';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

/**
 * Something large made by hand in Skia (a picture, a set of pictures) that has
 * to be given back by hand too. In a browser it lives in CanvasKit's own
 * memory, which JavaScript's garbage collector cannot see and so hardly ever
 * tidies. It counts who is using it, and is freed when nobody is.
 */
export interface Owned<T> {
  readonly value: T;
  /** Say you are using it. Returns the way to say you have finished. */
  hold(): () => void;
}

/** To the UI thread and back, so after everything already asked of it. */
const soon = (then: () => void) =>
  scheduleOnUI(() => {
    'worklet';
    scheduleOnRN(then);
  });

export function own<T>(value: T, free: (value: T) => void): Owned<T> {
  let users = 0;
  let freed = false;
  const check = () => {
    if (users > 0 || freed) return;
    freed = true;
    free(value);
  };
  return {
    value,
    hold() {
      users++;
      let holding = true;
      return () => {
        if (!holding) return;
        holding = false;
        users--;
        // Never at once: an animation may have a frame of it still to draw, and
        // the order to stop is only just on its way. Twice there and back,
        // because a canvas gives that order a moment after its contents change.
        if (users === 0) soon(() => soon(check));
      };
    },
  };
}

/**
 * Make one for as long as the component is mounted, and a new one whenever
 * `make` changes (so wrap it in `useCallback`). It is made in an effect and not
 * in `useMemo`, because React may run a memo and throw the answer away, and
 * nobody would then free it. When effects are run twice, the second run makes a
 * new one: what was let go is never handed out again.
 */
export function useOwned<T>(make: () => Owned<T> | null): Owned<T> | null {
  const [owned, setOwned] = useState<Owned<T> | null>(null);
  // Before the screen is painted, so nothing is seen without it.
  useLayoutEffect(() => {
    const made = make();
    const done = made?.hold();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- making it anywhere earlier would leak it
    setOwned(made);
    return () => {
      setOwned(null);
      done?.();
    };
  }, [make]);
  return owned;
}

/**
 * Put this inside a `Canvas`, beside whatever draws with `of`. A canvas keeps a
 * React tree of its own that is updated a little after the page's, so only
 * something in that tree knows when the last drawing with the old one is gone.
 */
export function InUse({ of }: { of: Owned<unknown> }) {
  useLayoutEffect(() => of.hold(), [of]);
  return null;
}
