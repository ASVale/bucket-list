// The app under test, kept on the demo that runs on the device.
//
// `src/config/server.ts` names the real server, so a made-up sign-up in a checking script
// would make a real account on it. This takes the address out of the code as the page loads
// it, and turns away anything still sent there. Call it before the first `goto`:
//
//   const page = await browser.newPage(); await onDevice(page);
const SERVER = /server = \{\s*url: '[^']*',\s*publishableKey: '[^']*',?\s*\}/;
const marked = new WeakSet();

export async function onDevice(page) {
  await page.route(/supabase\.co/, (route) => route.abort());
  await page.route(/\.bundle\?|\/_expo\/static\/js\//, async (route) => {
    try {
      const response = await route.fetch({ timeout: 180000 });
      await route.fulfill({ response, body: (await response.text()).replace(SERVER, 'server = null') });
    } catch (error) {
      // The browser was closed while something was still loading.
      if (!page.isClosed() && !/closed|disposed/.test(String(error))) throw error;
    }
  });
  marked.add(page);
}

/** For `signUp`: nobody is made up on the real server. */
export function mustBeOnDevice(page) {
  if (!marked.has(page)) throw new Error('Call onDevice(page) from scripts/browser/onDevice.mjs before the page is opened: this would sign up on the real server.');
}
