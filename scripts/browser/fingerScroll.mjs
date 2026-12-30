// Can a finger scroll each list when it starts on an item row? A real touch
// swipe (not a wheel) on the third row in view, on every tab, straight up and
// then on a slant; a swipe along the same row, to see whether it ticks; and the
// same again on the first row that has a gesture of its own, which may be
// another one (the top book of the pile, the dish on the chalkboard).
//
//   node scripts/browser/fingerScroll.mjs [formId ...]
//
// Needs the dev server on http://localhost:8081. Exits with 1 if a swipe on a
// row does not scroll. `none:` lists what sits inside a vertical scroller with
// `touch-action: none` (a knob or a scrubber may mean to).
import { chromium } from 'playwright-core';

const HOME = 'http://localhost:8081';
const FORMS = [
  'end-credits', 'bedside-books', 'the-hob', 'tape-shelf', 'chalkboard-menu', 'water-vials',
  'cinema-tickets', 'sticker-album', 'departure-board', 'plain', 'scarf-rail',
];
const forms = process.argv.slice(2).length ? process.argv.slice(2) : FORMS;
let failed = 0;

/** Mark the biggest vertical scroller in view, put it in the middle of its run, and say where it is. */
const findScroller = () => {
  let best = null;
  let area = 0;
  for (const el of document.querySelectorAll('*')) {
    if (!/auto|scroll/.test(getComputedStyle(el).overflowY) || el.scrollHeight <= el.clientHeight + 40) continue;
    const box = el.getBoundingClientRect();
    const seen = Math.max(0, Math.min(box.right, innerWidth) - Math.max(box.left, 0)) * Math.max(0, Math.min(box.bottom, innerHeight) - Math.max(box.top, 0));
    const onTop = el.contains(document.elementFromPoint(box.left + box.width / 2, Math.min(innerHeight - 1, box.top + box.height / 2)));
    if (seen > area && onTop) [best, area] = [el, seen];
  }
  document.querySelectorAll('[data-finger]').forEach((el) => el.removeAttribute('data-finger'));
  if (!best) return false;
  best.setAttribute('data-finger', '');
  best.scrollTop = Math.round((best.scrollHeight - best.clientHeight) / 2);
  return true;
};

/** The middle of the third row in view, what is under it, and every `none` in the scroller. */
const findRow = () => {
  const scroller = document.querySelector('[data-finger]');
  const rows = [];
  for (const el of scroller.querySelectorAll('[role="button"], [role="checkbox"], button')) {
    const box = el.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    if (box.width < innerWidth * 0.2 || y < 0 || y > innerHeight - 4 || !el.contains(document.elementFromPoint(x, y))) continue;
    if (!rows.some((row) => Math.abs(row.y - y) < 20)) rows.push({ x, y, label: el.getAttribute('aria-label') ?? el.textContent });
  }
  rows.sort((a, b) => a.y - b.y);
  const row = rows[Math.min(2, rows.length - 1)];
  const name = (el) => (el.getAttribute('aria-label') ?? el.querySelector('[aria-label]')?.getAttribute('aria-label') ?? el.tagName).slice(0, 30);
  const none = [...scroller.querySelectorAll('*')].filter((el) => el.offsetWidth && getComputedStyle(el).touchAction === 'none').map(name);
  if (!row) return { none };
  const chain = [];
  for (let el = document.elementFromPoint(row.x, row.y); el && el !== scroller; el = el.parentElement) {
    if (getComputedStyle(el).touchAction === 'none') chain.push(name(el));
  }
  return { row, chain, none, rows: rows.length };
};

/**
 * Bring the first row with a gesture of its own into view (`none` or `pan-y` is
 * what Gesture Handler writes on one) and say where it is.
 */
const findGestureRow = () => {
  const scroller = document.querySelector('[data-finger]');
  for (const el of scroller.querySelectorAll('*')) {
    if (!['none', 'pan-y'].includes(el.style.touchAction)) continue;
    el.scrollIntoView({ block: 'center' });
    const box = el.getBoundingClientRect();
    // A display:contents wrapper has no box of its own; a knob or a bookmark is narrow.
    if (box.width < innerWidth * 0.4) continue;
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    if (!el.contains(document.elementFromPoint(x, y))) continue;
    // Where along it a finger first lands on it: a book lies short of the edges of its row.
    let left = Math.max(8, box.left + 8);
    while (left < x && !el.contains(document.elementFromPoint(left, y))) left += 8;
    return { x, y, left, right: innerWidth - 8 };
  }
  return null;
};

const top = (page) => page.evaluate(() => document.querySelector('[data-finger]')?.scrollTop);
/** What a tick changes: the counts on the tabs, or the line the /dev page writes. */
const state = (page) => page.evaluate(() =>
  [...[...document.querySelectorAll('[role="tab"]')].map((tab) => tab.getAttribute('aria-label')), /dev: [^\n]*/.exec(document.body.innerText)?.[0]].join(' | '));

/** Swipe along from a point and say whether that ticked anything. */
async function alongRow(page, cdp, from, dx) {
  const before = await state(page);
  const start = await top(page);
  await swipe(page, cdp, from, dx, 0);
  await page.waitForTimeout(1500);
  const after = await state(page);
  // What the page says it did (`tick`, or `openItem` if the swipe passed for a tap).
  const did = after === before ? 'nothing' : /dev: (\w+)/.exec(after)?.[1] ?? 'counts changed';
  return `${did}${(await top(page)) === start ? '' : ' (list moved)'}`;
}

async function swipe(page, cdp, from, dx, dy) {
  const at = (share) => [{ x: from.x + dx * share, y: from.y + dy * share }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let i = 1; i <= 15; i++) {
    await page.waitForTimeout(16);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 15) });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(700);
}

async function run(browser, form, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
  const lines = [];
  let bad = 0;
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const open = async () => {
      await page.goto(`${HOME}/dev/${form}?fixture=long`, { waitUntil: 'networkidle', timeout: 120000 });
      // The list itself, which a slow first load has not drawn yet. A form that does not scroll waits this out.
      await page.waitForFunction(() => [...document.querySelectorAll('*')].some((el) => el.scrollHeight > el.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(el).overflowY)), null, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(2500);
    };
    await open();
    const tabs = await page.getByRole('tab').count();
    for (let tab = 0; tab < Math.max(1, tabs); tab++) {
      let label = 'no tabs';
      // Afresh: a swipe on the tab before may have opened something over the list.
      if (tab) await open();
      if (tabs) {
        const one = page.getByRole('tab').nth(tab);
        await one.click({ timeout: 10000 });
        label = await one.getAttribute('aria-label');
        await page.waitForTimeout(1500);
      }
      const say = (what) => lines.push(`${form} ${width}x${height} [${label}] ${what}`);
      const moved = [];
      let seen;
      for (const dx of [0, 90]) {
        if (!(await page.evaluate(findScroller))) break;
        await page.waitForTimeout(800);
        const found = await page.evaluate(findRow);
        seen ??= found;
        if (!found.row) break;
        const before = await top(page);
        await swipe(page, cdp, found.row, dx, -Math.min(300, found.row.y - 2));
        const after = await top(page);
        moved.push(after !== undefined && Math.abs(after - before) > 20);
      }
      if (!seen?.row) {
        say(`no row in a vertical scroller${seen?.none.length ? `; none: ${[...new Set(seen.none)].slice(0, 4).join(', ')}` : ''}`);
        continue;
      }
      if (!moved[0] || !moved[1]) bad += 1;
      // Along the row, once: does the swipe still tick it?
      let along = '';
      if (await page.evaluate(findScroller)) {
        await page.waitForTimeout(800);
        const { row } = await page.evaluate(findRow);
        if (row) along = `, along the row: ${await alongRow(page, cdp, { x: 24, y: row.y }, width - 48)}`;
      }
      // And a row with a gesture of its own, up or down, whichever way the list can go; then along it.
      let own = '';
      await open();
      if (tabs) await page.getByRole('tab').nth(tab).click({ timeout: 10000 });
      await page.waitForTimeout(1500);
      if (await page.evaluate(findScroller)) {
        await page.waitForTimeout(800);
        const at = await page.evaluate(findGestureRow);
        if (at) {
          await page.waitForTimeout(800);
          const before = await top(page);
          const up = await page.evaluate(() => {
            const list = document.querySelector('[data-finger]');
            return list.scrollTop < (list.scrollHeight - list.clientHeight) / 2;
          });
          await swipe(page, cdp, at, 0, up ? -Math.min(300, at.y - 2) : Math.min(300, height - at.y - 2));
          const scrolled = Math.abs((await top(page)) - before) > 20;
          if (!scrolled) bad += 1;
          await page.waitForTimeout(500);
          const again = await page.evaluate(findGestureRow);
          await page.waitForTimeout(800);
          own = `, gesture row scrolls: ${scrolled ? 'yes' : 'NO'}${again ? `, along it: ${await alongRow(page, cdp, { x: again.left, y: again.y }, again.right - again.left)}` : ''}`;
        }
      }
      const none = [...new Set(seen.none)];
      say(`up: ${moved[0] ? 'yes' : 'NO'}, slant: ${moved[1] ? 'yes' : 'NO'}${along}${own}; row "${seen.row.label.slice(0, 30)}"; under finger none: ${seen.chain.length}; none: ${seen.none.length}${none.length ? ` (${none.slice(0, 4).join(', ')})` : ''}`);
    }
  } finally {
    await context.close();
  }
  return { lines, bad };
}

// Without the flag a swipe to the right on a plain row is Chrome's "back", which looks like a change to the list.
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-features=OverscrollHistoryNavigation'] });
try {
  for (const form of forms) {
    for (const [width, height] of [[320, 568], [393, 852]]) {
      let result;
      // A hot reload can blank a page mid-run, so one failure is tried again.
      for (let go = 0; go < 2; go++) {
        try {
          result = await run(browser, form, width, height);
        } catch (error) {
          result = { lines: [`${form} ${width}x${height} ERROR ${error.message.split('\n')[0]}`], bad: 1 };
        }
        if (!result.bad) break;
      }
      failed += result.bad;
      console.log(result.lines.join('\n'));
    }
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
