import { Platform } from 'react-native';

/** Nobody is kept behind the card for longer than this: the page has the same logo under it. */
const LONGEST_MS = 10_000;

let onTheirWay = 0;

/** A page's code is being fetched. Returns what to call when that is over. */
export function pageOnItsWay(): () => void {
  onTheirWay += 1;
  return () => {
    onTheirWay -= 1;
  };
}

/**
 * A browser has no splash screen, so `public/index.html` draws one: a card on
 * the paper of the page being opened, there before any of the app has arrived.
 * This takes it away, once there is something to see in its place: not while
 * the first page itself is still being fetched.
 */
export function clearFirstPaint(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const card = document.getElementById('first-paint');
  if (!card) return;
  const began = performance.now();
  let clear = 0;
  const look = () => {
    clear = onTheirWay > 0 ? 0 : clear + 1;
    // Twice running, as one page may be the frame of another that is yet to be asked for.
    if (clear < 2 && performance.now() - began < LONGEST_MS) {
      requestAnimationFrame(look);
      return;
    }
    card.style.opacity = '0';
    setTimeout(() => card.remove(), 160);
  };
  look();
}
