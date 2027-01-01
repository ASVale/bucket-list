/** Browsers that live inside another app, by what they call themselves. Google signs nobody in there. */
const INSIDE = /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|Twitter|Snapchat|TikTok|musical_ly|LinkedInApp|Pinterest|; wv\)/i;

export function inAnotherApp(agent: string = typeof navigator === 'undefined' ? '' : (navigator.userAgent ?? '')): boolean {
  return INSIDE.test(agent);
}
