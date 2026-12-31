/** Long enough for a screen reader to have picked it up, and then it is cleared away. */
const KEEP_MS = 4000;

let region: HTMLElement | null = null;

/** Out of sight but not `display: none`, which would silence it. */
function regionOnPage(): HTMLElement {
  if (region?.isConnected) return region;
  region = document.createElement('div');
  region.setAttribute('aria-live', 'polite');
  region.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  document.body.appendChild(region);
  return region;
}

/** The browser has nothing to be told directly: words are put in a polite live region. See `announce.ts`. */
export function announce(words: string): void {
  const text = words.trim();
  if (!text || typeof document === 'undefined') return;
  const page = regionOnPage();
  // A turn later, or a region that has only just been made is not being listened to yet.
  setTimeout(() => {
    // Each in a line of its own, so that two said together, or the same thing twice, are all heard.
    const line = document.createElement('div');
    line.textContent = text;
    page.appendChild(line);
    setTimeout(() => line.remove(), KEEP_MS);
  }, 60);
}
