// Checks that a field can be typed in after its page has been scrolled, and
// again after a scroll in the middle of typing: Discover's search, the desk's
// search, the name of a new list and the word that deletes an account.
//
//   MSYS_NO_PATHCONV=1 node scripts/browser/fieldsAfterScroll.mjs [<folder for screenshots>]
//
// Needs the dev server on http://localhost:8081. Exits with 1 if any check fails.
import { chromium } from 'playwright-core';

import { onDevice } from './onDevice.mjs';
import { signUp } from './signup.mjs';

const [out] = process.argv.slice(2);
const HOME = 'http://localhost:8081';
/** The height for a page that fits on the screen whole. */
const SHORT = 480;
const PAGES = [
  ['discover', '/discover', 'Search the lists by name or topic'],
  ['desk', '/', 'Search your lists and what’s on them'],
  ['new-list', '/new', 'Name of the list'],
  ['delete-account', '/settings/delete-account', null],
];
let failed = 0;

for (const [width, height] of [[393, 852], [1180, 820]]) {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width, height } });
await onDevice(page);
    const check = (what, ok, saw) => {
      if (!ok) failed += 1;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${width}: ${what}${ok ? '' : `, saw ${JSON.stringify(saw)}`}`);
    };
    await page.goto(HOME, { waitUntil: 'networkidle', timeout: 120000 });
    await signUp(page);
    for (const [name, path, label] of PAGES) {
      await page.goto(HOME + path, { waitUntil: 'networkidle', timeout: 120000 });
      const field = (label ? page.getByLabel(label, { exact: true }) : page.locator('input, textarea')).filter({ visible: true }).first();
      await field.waitFor({ timeout: 60000 });
      await page.waitForTimeout(1000);
      /** Scroll the page the field is on, as a wheel would. True if it moved. */
      const scroll = (by) => field.evaluate(async (el, distance) => {
        let box = el.parentElement;
        while (box && !(/auto|scroll/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight + 1)) box = box.parentElement;
        if (!box) return false;
        const before = box.scrollTop;
        box.scrollTop += distance;
        await new Promise((resolve) => setTimeout(resolve, 300));
        return box.scrollTop !== before;
      }, by);
      let moved = await scroll(60);
      if (!moved) {
        // All of it fits, so there is nothing to scroll until the window is shorter.
        await page.setViewportSize({ width, height: SHORT });
        await page.waitForTimeout(600);
        moved = await scroll(60);
        console.log(`     ${width}: ${name} fits at ${height} high, so checked at ${SHORT}`);
      }
      await field.click();
      await page.keyboard.type('p', { delay: 80 });
      await page.waitForTimeout(500);
      const again = (await scroll(40)) || (await scroll(-40));
      await page.keyboard.type('arks', { delay: 80 });
      await page.waitForTimeout(300);
      check(`${name}: the page scrolled before and during`, moved && again, [moved, again]);
      check(`${name}: all that was typed is there`, (await field.inputValue()).toLowerCase() === 'parks', await field.inputValue());
      check(`${name}: the field keeps the focus`, await field.evaluate((el) => el === document.activeElement), false);
      if (out) await page.screenshot({ path: `${out}/field_${name}_${width}.png` });
      await page.setViewportSize({ width, height });
    }
  } finally {
    await browser.close();
  }
}
process.exit(failed ? 1 : 0);
