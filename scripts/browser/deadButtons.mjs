// Finds dead buttons: controls that are on the screen but cannot be pressed,
// because something else (usually a see-through layer) lies on top of them.
//
//   MSYS_NO_PATHCONV=1 node scripts/browser/deadButtons.mjs [options] [<address> ...]
//
//   --size 393x852,1180x820   window sizes (these two if left out)
//   --as guest,member         who is looking: a guest, someone signed up (both if left out)
//   --verbose                 also list controls whose middle is covered but whose edge is not
//
// With no addresses it goes round the whole app: the way in (welcome, age,
// email, code…), every page, all fourteen sample lists and the plain side of
// each. It needs the dev server on http://localhost:8081 and takes about
// 45 minutes; name a few addresses when you have only changed a few screens.
//
// An address may be followed by things to press, by the start of their label:
//   "/list/films > Turn over to the plain list"     "/friends > Open Rachel"
//
// How it decides. For every visible button, link, tab, switch, checkbox, radio,
// text box and pressable, it asks the browser which element is on top at the
// control's middle. If that is the control or something inside it, it works. If
// not, it tries a grid of points over the rest of the control. Then it scrolls
// everything that scrolls by most of a screen and looks again, a few times. A
// control is DEAD if it was in view and no point of it could be pressed in any
// position, even after being scrolled to the
// middle. Left out: disabled controls, hidden ones, and whatever is under an
// open sheet. It exits with 1 if anything is dead or an address fails to open.
import { chromium } from 'playwright-core';

import { onDevice } from './onDevice.mjs';
import { signUp } from './signup.mjs';

const HOME = 'http://localhost:8081';
const SCROLLS = 4;
const FLIP = ' > Turn over to the plain list';
/** The way to the other side where it is not that button at both widths. */
const OTHER_WAY = { restaurants: ' > More > The plain list' };

const LISTS = ['films', 'recipes', 'countries', 'grounds', 'pubs', 'swims', 'books', 'shopping', 'diy', 'restaurants', 'tv', 'parks', 'fells', 'gifts'];
/** Any that come as plain lists, so have no other side to turn to. None does: every sample list has a style of its own. */
const PLAIN = [];
const EVERYWHERE = [
  '/', '/discover', '/friends', '/me', '/new', '/memories', '/premium', '/no-such-page',
  ...LISTS.flatMap((id) => (PLAIN.includes(id) ? [`/list/${id}`] : [`/list/${id}`, `/list/${id}${OTHER_WAY[id] ?? FLIP}`])),
  ...LISTS.flatMap((id) => ['timeline', 'stats', 'settings'].map((view) => `/list/${id}/${view}`)),
  ...['countries', 'grounds', 'pubs', 'swims', 'restaurants', 'parks', 'fells'].map((id) => `/list/${id}/map`),
  '/import', '/import?to=films', '/import?to=grounds', '/letterboxd', '/letterboxd?to=films',
  '/list/films/edit', '/list/shopping/edit', '/list/films/together', '/list/restaurants/together',
  '/list/films/item/aftersun', '/list/films/item/arrival', '/list/films/rate/arrival', '/list/countries/item/japan',
  '/me/avatar', '/me/book', '/me/edit', '/me/quests', '/me/titles', '/me/trophies',
  '/me/trophies/three-for-three', '/me/trophies/level-3', '/me/year',
  '/friends/add', '/friends/blocked', '/group/new', '/community/publish', '/community/publish/films',
  '/community/shelf/new', '/community/shelf/for-you', '/community/shelf/yours',
  '/discover > Forty London pubs',
  '/settings', ...['about', 'account', 'delete-account', 'developer', 'export', 'licences', 'lists', 'notifications', 'privacy-policy', 'privacy', 'sources', 'terms'].map((page) => `/settings/${page}`),
  ...['cinema-tickets', 'water-vials'].map((form) => `/dev/${form}?fixture=empty`), '/dev/avatars',
];
/** People and their pages, which a guest has none of. */
const MEMBERS_ONLY = ['/friends > Open Rachel', '/friends > Open Tomasz', '/friends > Groups > Join Sunday pub walk', '/user/demo-rachel-m/compare/countries', '/group/group-pub-walk/list/pubs'];

/**
 * Runs in the page: looks at every control in view and remembers what it found.
 * `again` only looks at those it has met before.
 */
function look(again = false) {
  const CONTROLS = 'button,a[href],input,textarea,select,[role=button],[role=link],[role=tab],[role=switch],[role=checkbox],[role=radio],[role=textbox],[role=searchbox],[role=menuitem],[role=slider],[tabindex="0"]';
  const memory = (window.__controls ??= new Map());
  const modal = [...document.querySelectorAll('[aria-modal="true"]')].filter((el) => el.getClientRects().length).pop();
  const room = modal ? (modal.parentElement ?? modal) : document.body;

  const scrolls = (el) => {
    const { overflowX, overflowY } = getComputedStyle(el);
    return (/auto|scroll/.test(overflowY) && el.scrollHeight > el.clientHeight + 4) || (/auto|scroll/.test(overflowX) && el.scrollWidth > el.clientWidth + 4);
  };
  /** The part of the control that is really on show, or null. */
  const onShow = (el) => {
    if (el.closest('[aria-hidden="true"],[inert]')) return null;
    if (el.disabled || el.closest('[aria-disabled="true"]')) return null;
    let { left, top, right, bottom } = el.getBoundingClientRect();
    [left, top, right, bottom] = [Math.max(left, 0), Math.max(top, 0), Math.min(right, innerWidth), Math.min(bottom, innerHeight)];
    for (let up = el; up; up = up.parentElement) {
      const style = getComputedStyle(up);
      if (style.visibility === 'hidden' || Number(style.opacity) < 0.02) return null;
      if (up !== el && (style.overflowX !== 'visible' || style.overflowY !== 'visible')) {
        const box = up.getBoundingClientRect();
        [left, top, right, bottom] = [Math.max(left, box.left), Math.max(top, box.top), Math.min(right, box.right), Math.min(bottom, box.bottom)];
      }
    }
    return right - left >= 4 && bottom - top >= 4 ? { left, top, right, bottom } : null;
  };
  const describe = (el) => {
    if (!el) return 'nothing';
    const box = el.getBoundingClientRect();
    const named = el.closest('[data-testid],[aria-label]');
    const name = named ? ` in "${(named.getAttribute('data-testid') ?? named.getAttribute('aria-label')).slice(0, 50)}"` : '';
    const text = el.children.length ? '' : ` "${(el.textContent ?? '').slice(0, 30)}"`;
    return `<${el.tagName.toLowerCase()}>${text}${name} ${Math.round(box.width)}x${Math.round(box.height)} at ${Math.round(box.left)},${Math.round(box.top)} .${(el.getAttribute('class') ?? '').replace(/css-\S+ ?/g, '').slice(0, 60)} [${(el.getAttribute('style') ?? '').slice(0, 90)}]`;
  };

  for (const el of room.querySelectorAll(CONTROLS)) {
    const role = el.getAttribute('role');
    // A scrolling area can be focused with the keyboard; that does not make it a control.
    if (!role && el.tagName === 'DIV' && (scrolls(el) || getComputedStyle(el).cursor !== 'pointer')) continue;
    if (again && !memory.has(el)) continue;
    const seen = onShow(el);
    if (!seen) continue;
    const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 80) || el.getAttribute('placeholder') || `(no label) ${describe(el)}`;
    const known = memory.get(el);
    const record = known?.label === label ? known : { label, role: role ?? el.tagName.toLowerCase(), state: 'dead', cover: '' };
    memory.set(el, record);
    if (known !== record && known) memory.set({}, known);
    if (record.state === 'ok') continue;

    const at = (fx, fy) => document.elementFromPoint(seen.left + (seen.right - seen.left) * fx, seen.top + (seen.bottom - seen.top) * fy);
    const mine = (top) => top && (el.contains(top) || top.closest('label')?.contains(el));
    const middle = at(0.5, 0.5);
    if (mine(middle)) record.state = 'ok';
    else {
      record.cover ||= describe(middle) + (getComputedStyle(el).pointerEvents === 'none' ? ' (the control itself ignores the pointer)' : '');
      const steps = [0.04, 0.2, 0.35, 0.5, 0.65, 0.8, 0.96];
      if (steps.some((fy) => steps.some((fx) => mine(at(fx, fy))))) record.state = 'edge';
    }
  }
}

/**
 * A row that came into view underneath a bar or a neighbouring sign is not dead:
 * a person would scroll it clear. Brings each suspect to the middle of its
 * scrolling area, looks again, and puts everything back where it was.
 */
async function lookAgain(page) {
  const suspects = await page.evaluate(() => {
    window.__suspects = [...window.__controls].filter(([el, { state }]) => state !== 'ok' && el.isConnected).map(([el]) => el).slice(0, 40);
    window.__places = [...document.querySelectorAll('*')].filter((el) => el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth).map((el) => [el, el.scrollLeft, el.scrollTop]);
    return window.__suspects.length;
  });
  // Rows on their way out leave a copy on the page for up to a second (Reanimated's
  // exit animations on the web), lying exactly over the row that replaced them.
  if (suspects) await page.waitForTimeout(1200);
  for (let i = 0; i < suspects; i++) {
    // Not `scrollIntoView`: that also moves clipped boxes a person cannot scroll.
    await page.evaluate((at) => {
      const el = window.__suspects[at];
      for (let up = el.parentElement; up; up = up.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(up);
        const [box, own] = [up.getBoundingClientRect(), el.getBoundingClientRect()];
        if (/auto|scroll/.test(overflowY)) up.scrollTop += own.top + own.height / 2 - (box.top + box.height / 2);
        if (/auto|scroll/.test(overflowX)) up.scrollLeft += own.left + own.width / 2 - (box.left + box.width / 2);
      }
    }, i);
    await page.waitForTimeout(150);
    await page.evaluate(look, true);
  }
  if (suspects) await page.evaluate(() => window.__places.forEach(([el, left, top]) => el.scrollTo({ left, top, behavior: 'instant' })));
}

/** Runs in the page: moves everything that scrolls on by most of a screen. */
function scrollOn() {
  let moved = false;
  for (const el of document.querySelectorAll('*')) {
    const { overflowX, overflowY } = getComputedStyle(el);
    const before = el.scrollTop + el.scrollLeft;
    if (/auto|scroll/.test(overflowY) && el.scrollHeight > el.clientHeight + 4) el.scrollTop += el.clientHeight * 0.7;
    if (/auto|scroll/.test(overflowX) && el.scrollWidth > el.clientWidth + 4) el.scrollLeft += el.clientWidth * 0.7;
    moved ||= el.scrollTop + el.scrollLeft !== before;
  }
  return moved;
}

/** Waits until the controls have stopped appearing and moving. */
async function settle(page, longest = 9000) {
  const until = Date.now() + longest;
  let before = '';
  let same = 0;
  while (Date.now() < until && same < 3) {
    await page.waitForTimeout(350);
    const now = await page.evaluate(() =>
      [...document.querySelectorAll('button,[role],input')].map((el) => {
        const box = el.getBoundingClientRect();
        return `${Math.round(box.left)},${Math.round(box.top)},${Math.round(box.width)}`;
      }).join(' '),
    );
    same = now === before && now ? same + 1 : 0;
    before = now;
  }
}

async function putAwayCeremonies(page) {
  for (let i = 0; i < 6; i++) {
    const away = page.getByRole('button', { name: /Skip the rest|^Done$/ }).first();
    if (!(await away.isVisible().catch(() => false))) return;
    await away.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(1200);
  }
}

const totals = { screens: 0, controls: 0, dead: 0, edge: 0, unsure: 0, failed: 0 };

async function check(page, where, verbose) {
  await page.evaluate(() => void (window.__controls = new Map()));
  await page.evaluate(look);
  await lookAgain(page);
  for (let i = 0; i < SCROLLS && (await page.evaluate(scrollOn)); i++) {
    await page.waitForTimeout(350);
    await page.evaluate(look);
    await lookAgain(page);
  }
  // A long list throws rows away as it scrolls. One that went before it could be
  // looked at again is judged by its replacement, or not at all.
  const all = await page.evaluate(() => [...window.__controls].map(([el, record]) => ({ ...record, gone: !el.isConnected })));
  const found = all.filter(({ state, gone }) => state !== 'dead' || !gone);
  totals.unsure += all.length - found.length;
  const dead = found.filter(({ state }) => state === 'dead');
  const edge = found.filter(({ state }) => state === 'edge');
  if (!found.length) throw new Error('no controls found');
  totals.screens++;
  totals.controls += found.length;
  totals.dead += dead.length;
  totals.edge += edge.length;
  console.log(`${dead.length ? 'DEAD' : 'ok  '} ${where}: ${found.length} controls, ${dead.length} dead, ${edge.length} with the middle covered`);
  for (const { label, role, cover } of dead) console.log(`     DEAD ${role} "${label}"\n          under ${cover}`);
  if (verbose) for (const { label, role, cover } of edge) console.log(`     edge ${role} "${label}"\n          under ${cover}`);
}

async function visit(page, address, who, size, verbose) {
  const where = `${address} (${who}, ${size})`;
  try {
    const [path, ...presses] = address.split(' > ');
    await page.goto(HOME + path, { waitUntil: 'load', timeout: 120000 });
    await settle(page);
    await putAwayCeremonies(page);
    for (const label of presses) {
      if (label.startsWith('Turn over')) await page.getByLabel(label).first().waitFor({ timeout: 30000 }).catch(() => {});
      const named = new RegExp('^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      await page.locator('button,a[href],[role=button],[role=link],[role=tab]').and(page.getByLabel(named).or(page.getByText(named))).filter({ visible: true }).last().click({ timeout: 6000 });
      await settle(page);
      await putAwayCeremonies(page);
    }
    const at = new URL(page.url()).pathname;
    // Every page has a way out, so one with that and no more has not opened yet: a
    // list's style is fetched when it is first wanted, which on a busy machine takes a while.
    const opened = async () => (await page.locator('button,a[href],[role=button],[role=link]').count()) > 2;
    for (let i = 0; i < 10 && !(await opened()); i++) await page.waitForTimeout(3000);
    await settle(page);
    await check(page, at === path.split('?')[0] ? where : `${where} -> ${at}`, verbose);
  } catch (error) {
    totals.failed++;
    console.log(`FAIL ${where}: ${String(error).split('\n').slice(0, 3).join(' ').slice(0, 300)}`);
  }
}

const args = process.argv.slice(2);
const option = (name, otherwise) => {
  const at = args.indexOf(name);
  return at < 0 ? otherwise : args.splice(at, 2)[1];
};
const sizes = option('--size', '393x852,1180x820').split(',');
const people = option('--as', 'guest,member').split(',');
const verbose = args.includes('--verbose');
const asked = args.filter((arg) => arg !== '--verbose');

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    for (const who of people) {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
await onDevice(page);
      await page.goto(HOME + '/', { waitUntil: 'load', timeout: 120000 });
      await settle(page);
      if (who === 'guest') {
        await page.getByText('Have a look round first').first().click();
        await settle(page);
      } else {
        const shot = async (step) => {
          await settle(page, 4000);
          await check(page, `sign-up: ${step} (${size})`, verbose);
          await page.evaluate(() => document.querySelectorAll('*').forEach((el) => el.scrollTop && (el.scrollTop = 0)));
        };
        const ended = await signUp(page, { shot: asked.length ? undefined : shot });
        if (/^\/(welcome|age|email|code|username|avatar|interests|starter)/.test(ended)) throw new Error(`sign-up stopped at ${ended}`);
      }
      const round = asked.length ? asked : who === 'member' ? [...EVERYWHERE, ...MEMBERS_ONLY] : EVERYWHERE;
      for (const address of round) await visit(page, address, who, size, verbose);
      await context.close();
    }
  }
} finally {
  await browser.close();
}
console.log(`\n${totals.screens} screens, ${totals.controls} controls checked: ${totals.dead} dead, ${totals.edge} with only the middle covered, ${totals.unsure} rows scrolled away before they could be judged; ${totals.failed} addresses would not open.`);
process.exitCode = totals.dead || totals.failed ? 1 : 0;
