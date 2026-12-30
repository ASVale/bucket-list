import { Platform } from 'react-native';

/**
 * A browser has no splash screen, so `public/index.html` draws one: a card on
 * the paper of the page being opened, there before any of the app has arrived.
 * This takes it away, once there is something to see in its place.
 */
export function clearFirstPaint(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const card = document.getElementById('first-paint');
  if (!card) return;
  card.style.opacity = '0';
  setTimeout(() => card.remove(), 160);
}
