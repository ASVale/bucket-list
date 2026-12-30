// Checks that a plain list can be searched after it has been scrolled: what is
// typed arrives, the field keeps the focus, the results start at their top, and
// ending the search goes back to where it was begun.
//
//   MSYS_NO_PATHCONV=1 node scripts/browser/plainSearch.mjs [<folder for screenshots>]
//
// Needs the dev server on http://localhost:8081. Exits with 1 if any check fails.
import { chromium } from 'playwright-core';

const [out] = process.argv.slice(2);
const HOME = 'http://localhost:8081';
let failed = 0;

for (const [width, height] of [[393, 852], [1180, 820]]) {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({ viewport: { width, height } });
  const check = (what, ok, saw) => {
    if (!ok) failed += 1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${width}: ${what}${ok ? '' : `, saw ${JSON.stringify(saw)}`}`);
  };
  await page.goto(HOME, { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(2000);
  const guest = page.getByText('Have a look round first');
  if (await guest.count()) {
    await guest.first().click();
    await page.waitForTimeout(2500);
  }
  await page.goto(`${HOME}/list/tv`, { waitUntil: 'networkidle', timeout: 120000 });
  const open = page.getByRole('button', { name: 'Search this list' });
  await open.waitFor({ timeout: 60000 });

  /** How far down the page is, and the first row to be seen under the toolbar. */
  const place = () => page.evaluate(() => {
    const bar = [...document.querySelectorAll('[role=tablist]')].pop();
    let page = bar;
    while (page && !(/auto|scroll/.test(getComputedStyle(page).overflowY) && page.scrollHeight > page.clientHeight)) page = page.parentElement;
    return page ? Math.round(page.scrollTop) : -1;
  });
  const field = page.getByLabel(/by name, detail or note/);
  const focused = () => field.evaluate((el) => el === document.activeElement);

  await page.mouse.move(width * 0.7, height * 0.6);
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(700);
  const start = await place();
  check('the page scrolled', start > 300, start);
  await open.click();
  await page.waitForTimeout(400);
  const begun = await place();
  await page.keyboard.type('wire', { delay: 90 });
  await page.waitForTimeout(500);
  check('what was typed is in the field', (await field.inputValue()) === 'wire', await field.inputValue());
  check('the field keeps the focus', await focused(), false);
  check('the results are at their top', (await place()) < 200, await place());
  if (out) await page.screenshot({ path: `${out}/plain_search_${width}.png` });

  await page.getByRole('button', { name: 'Clear the search', exact: true }).click();
  await page.waitForTimeout(700);
  check('clearing goes back to where it was', Math.abs((await place()) - begun) < 3, [begun, await place()]);
  check('and leaves the field ready', await focused(), false);
  await page.keyboard.type('wire', { delay: 90 });
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Close search' }).click();
  await page.waitForTimeout(700);
  check('closing the search does too', Math.abs((await place()) - start) < 60, [start, await place()]);
  if (out) await page.screenshot({ path: `${out}/plain_search_closed_${width}.png` });
  await browser.close();
}
process.exit(failed ? 1 : 0);
