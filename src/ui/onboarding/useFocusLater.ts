import { useEffect, type RefObject } from 'react';
import type { TextInputInstance } from 'react-native';

/** Long enough for the page to have slid in: a keyboard rising meanwhile judders. */
const AFTER_MS = 420;

/** Put the cursor in a field once its page has arrived. */
export function useFocusLater(field: RefObject<TextInputInstance | null>, wanted = true): void {
  useEffect(() => {
    if (!wanted) return;
    const timer = setTimeout(() => field.current?.focus(), AFTER_MS);
    return () => clearTimeout(timer);
  }, [field, wanted]);
}
