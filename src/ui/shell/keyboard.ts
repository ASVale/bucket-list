import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

import { isTyping } from '../rewards/ceremony/when';

/** No keyboard on a phone is shorter than this, and no browser's own bars are taller. */
const KEYBOARD = 140;

/** Whether the keyboard on the screen is up. */
export function useKeyboardUp(): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return watchWindow(setUp);
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setUp(true));
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setUp(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return up;
}

/**
 * A browser does not say. Some lay the keyboard over the page, and the bar with
 * it, which is as it should be; others make the page shorter, and then the bar
 * would stand on the keyboard. That is what this looks for.
 */
function watchWindow(tell: (up: boolean) => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia?.('(pointer: coarse)').matches) return () => {};
  let full = { width: window.innerWidth, height: window.innerHeight };
  const look = () => {
    const { innerWidth: width, innerHeight: height } = window;
    // Turned round, or taller than it was: this is the whole of it.
    if (width !== full.width || height > full.height) full = { width, height };
    tell(full.height - height > KEYBOARD && isTyping());
  };
  window.addEventListener('resize', look);
  return () => window.removeEventListener('resize', look);
}
