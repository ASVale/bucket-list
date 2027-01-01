import { mustBeOnDevice } from './onDevice.mjs';

// Shared helper: take a fresh headless browser through the whole sign-up
// (welcome → age → email → code from the demo inbox → username → avatar →
// interests → starter lists) and leave it signed in on the Lists tab.
// The account is a throwaway that exists only in that browser's storage.
// `shot(name)` is called at every step if given.
export async function signUp(page, { email = 'jo.test@example.com', user = 'jo_tests_things', name = 'Jo Tester', shot } = {}) {
  mustBeOnDevice(page);
  const btn = (n) => page.getByRole('button', { name: n }).first();
  const snap = async (n) => shot && (await shot(n));
  await snap('welcome');
  await btn('Get started').click();
  await page.waitForTimeout(1500);
  for (let i = 0; i < 16; i++) {
    const at = new URL(page.url()).pathname;
    if (at.startsWith('/age')) { await snap('age'); await btn('Yes, 16 or over').click(); }
    else if (at.startsWith('/email')) {
      await page.getByLabel('Email address').first().fill(email);
      await snap('email');
      await btn('Get my code').click();
    } else if (at.startsWith('/code')) {
      await page.waitForTimeout(800);
      await snap('code');
      await page.getByRole('button', { name: /Demo inbox/ }).first().click();
    } else if (at.startsWith('/username')) {
      await page.getByLabel('Your name').first().fill(name);
      await page.getByLabel('Username').first().fill(user);
      await page.waitForTimeout(1500);
      for (const c of await page.getByRole('checkbox').all())
        if ((await c.getAttribute('aria-checked')) !== 'true') await c.click();
      await snap('username');
      await btn('That’s me').click();
    } else if (at.startsWith('/avatar')) {
      await page.waitForTimeout(1200);
      const pick = page.getByRole('button', { name: /Fox in wellies/ }).first();
      if (await pick.count()) await pick.click().catch(() => {});
      await page.waitForTimeout(900);
      await snap('avatar');
      const go = page.getByRole('button', { name: /^(Next|That one|Use this one|Carry on|Stamp it)/ }).first();
      if (await go.count()) await go.click(); else await btn('Leave it blank for now').click();
    } else if (at.startsWith('/interests')) {
      for (const label of ['Films', 'Football', 'Pubs', 'Travel', 'Food'])
        await page.getByRole('button', { name: new RegExp('^' + label, 'i') }).first().click({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(900);
      await snap('interests');
      const go = page.getByRole('button', { name: /^(Next|Carry on|Use these|These|That’s enough|Done)/ }).first();
      if (await go.count()) await go.click(); else await btn('None for now').click();
    } else if (at.startsWith('/starter')) {
      await page.waitForTimeout(2000);
      await snap('starter');
      const all = await page.getByRole('button').all();
      await all.at(-1).click();
    } else break;
    await page.waitForTimeout(2200);
  }
  return new URL(page.url()).pathname;
}
