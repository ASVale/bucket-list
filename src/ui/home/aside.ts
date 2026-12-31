import { useEffect, useRef } from 'react';
import { Platform, type ViewInstance } from 'react-native';

/** For a part of the page that is there but out of sight: nothing in it is read out, and the Tab key passes it by. */
export function useAside(aside: boolean) {
  const ref = useRef<ViewInstance>(null);
  useEffect(() => {
    if (Platform.OS === 'web') (ref.current as unknown as HTMLElement | null)?.toggleAttribute?.('inert', aside);
  }, [aside]);
  return {
    ref,
    'aria-hidden': aside,
    accessibilityElementsHidden: aside,
    importantForAccessibility: aside ? 'no-hide-descendants' : 'auto',
  } as const;
}
