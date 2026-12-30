/**
 * Where the web view holding Google's map may go. Kept apart from the component so that it can be tested without a web view.
 */

/**
 * The address the page pretends to be at, so that it has an origin at all (a
 * page with none cannot use Google's map). It is what Google sees as the
 * referrer, so a key restricted by website must list it; whether Google
 * honours such a restriction for a page in a web view is undocumented.
 */
export const PAGE_BASE_URL = 'https://bucket-list.localhost/table-map/';

const GOOGLE_HOST = /^https:\/\/([a-z0-9-]+\.)*(google\.com|googleapis\.com|gstatic\.com|googleusercontent\.com|ggpht\.com)(?=[/:?#]|$)/i;

/**
 * Where the web view may go. Its own page, and frames of Google's that the map
 * opens inside it; nothing else. A link pressed on the map (Google's terms,
 * "report a problem") is opened in the browser instead, so it can never take
 * the map's place; anything that is not https is dropped.
 */
export function mayLoad(request: { url: string; isTopFrame?: boolean }): 'load' | 'browser' | 'drop' {
  const { url } = request;
  if (url === 'about:blank' || url === 'about:srcdoc') return 'load';
  if (url === PAGE_BASE_URL || url.startsWith(`${PAGE_BASE_URL}#`)) return 'load';
  if (request.isTopFrame === false && GOOGLE_HOST.test(url)) return 'load';
  return /^https:\/\//i.test(url) ? 'browser' : 'drop';
}
