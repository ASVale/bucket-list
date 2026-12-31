import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform, type ViewInstance } from 'react-native';

type Place = ViewInstance & { focus?(options?: object): void };

let pressed: Place | null = null;
/** On its way back to what opened the one that has just gone. */
let returning: { to: Place; timer: ReturnType<typeof setTimeout> } | null = null;

/**
 * Remembers what is being pressed, so that whatever it opens can hand the focus
 * back to it. Give it the event, first thing: `onPress={(event) => { opens(event); setOpen(true); }}`.
 * Not needed in a browser, which knows where the focus was, and harmless there.
 */
export function opens(event?: { currentTarget?: unknown } | null): void {
  pressed = (event?.currentTarget as Place | undefined) ?? null;
}

/**
 * For anything laid over the page that has to be dealt with before going on.
 * Spread what it gives on the outermost View of it, and give that its `aria-label`:
 *
 *   const modal = useModal(onClose);
 *   <View {...modal} aria-label="Pick for me" style={…}>
 *
 *  - A screen reader keeps to what is in it, and starts there.
 *  - `onClose` is called by VoiceOver's two-finger scrub, and by Escape in a browser.
 *  - When it goes, the focus is back where it was: on what was given to `opens`.
 *
 * One that is always mounted and only sometimes shown says so with `open`, and one
 * that is still on its way out: nothing is kept to it any more.
 *
 * One with something beside it that goes with it says so with `alone: false`. A screen
 * reader may then leave it, so what is under it has to be hidden by whoever draws both.
 */
export function useModal(onClose: () => void, { open = true, alone = true }: { open?: boolean; alone?: boolean } = {}) {
  const box = useRef<ViewInstance>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    if (Platform.OS !== 'web') {
      // In place of another that went at the same moment: the way back is the first one's,
      // and must not be taken while this one is up.
      const from = returning?.to ?? pressed;
      if (returning) clearTimeout(returning.timer);
      [returning, pressed] = [null, null];
      if (box.current) AccessibilityInfo.sendAccessibilityEvent(box.current, 'focus');
      return () => {
        if (!from) return;
        // After the drawing it goes in, or there is nothing under it to land on yet.
        const timer = setTimeout(() => {
          returning = null;
          AccessibilityInfo.sendAccessibilityEvent(from, 'focus');
        }, 0);
        returning = { to: from, timer };
      };
    }
    const page = box.current as unknown as HTMLElement | null;
    const before = document.activeElement as HTMLElement | null;
    // Unless a field in it has taken the cursor already.
    if (page && !page.contains(before)) {
      page.style.outline = 'none';
      page.focus({ preventScroll: true });
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (before?.isConnected && !page?.contains(before)) before.focus({ preventScroll: true });
    };
  }, [open]);

  return {
    ref: box,
    role: 'dialog',
    tabIndex: -1,
    'aria-modal': open && alone,
    accessibilityViewIsModal: open && alone,
    onAccessibilityEscape: onClose,
  } as const;
}
