import { useEffect, type RefObject } from 'react';
import type { ViewInstance } from 'react-native';

/**
 * Keeps a drag to itself in a browser. It can end in a click on what it began
 * on, which must not get there; a keyboard's click has no `detail`. And the
 * browser takes a flick for a scroll of its own, even where nothing scrolls,
 * and the next tap for stopping that, unless it is told that it was dealt with.
 */
export function useSwallow(ref: RefObject<ViewInstance | null>, dragged: RefObject<boolean>): void {
  useEffect(() => {
    const page = ref.current as unknown as HTMLElement | null;
    const onClick = (event: MouseEvent) => {
      if (!dragged.current || event.detail === 0) return;
      event.stopPropagation();
      event.preventDefault();
    };
    const onMove = (event: TouchEvent) => {
      if (dragged.current && event.cancelable) event.preventDefault();
    };
    page?.addEventListener('click', onClick, true);
    page?.addEventListener('touchmove', onMove, { passive: false });
    return () => {
      page?.removeEventListener('click', onClick, true);
      page?.removeEventListener('touchmove', onMove);
    };
  }, [ref, dragged]);
}
