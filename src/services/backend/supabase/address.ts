/** The app's own addresses, as somebody outside it has to write them. */
import { Platform } from 'react-native';

import { SITE } from '@/config/server';

/** The folder the website is in: "/bucket-list" where it is published, nothing while developing. */
const BASE = process.env.EXPO_BASE_URL ?? '';

const onWeb = () => Platform.OS === 'web' && typeof window !== 'undefined';

export const SIGNED_IN = '/signed-in';

/** A page of the app as a whole address. From a phone it is the website's: a friend may not have the app. */
export const webAddress = (path: string): string => (onWeb() ? `${window.location.origin}${BASE}${path}` : `${SITE}${path}`);

/** Where Google sends somebody back to. Each has to be on the list in Supabase's dashboard (`docs/server-setup.md`). */
export const returnAddress = (): string => (onWeb() ? webAddress(SIGNED_IN) : `bucketlist:/${SIGNED_IN}`);

/** The code goes after a "#": a browser keeps that part to itself, so no server or its records ever has it. */
export const invitationLink = (code: string): string => webAddress(`/join#${code}`);

/** The code in whatever was pasted: a link, a message with one in it, or the code by itself. */
export function codeIn(text: string): string | null {
  // Some apps write the "#" as "%23" when they pass a link on.
  return text.replace(/%23/g, '#').match(/(?:^|[^0-9a-z])([0-9a-f]{40})(?![0-9a-z])/i)?.[1]?.toLowerCase() ?? null;
}

/** What came back with somebody from Google. */
export interface Returned {
  code: string | null;
  /** `access_denied` and the like; null when all went well. */
  error: string | null;
  /** The rest of what was said about it, to be read by the app and never shown. */
  about: string;
}

/** Supabase puts what went wrong after a "?" or after a "#", by the kind of thing it was. */
export function readReturn(address: string): Returned {
  const [before = '', hash = ''] = address.split('#');
  const query = new URLSearchParams(before.split('?')[1] ?? '');
  const fragment = new URLSearchParams(hash);
  const read = (name: string) => query.get(name) ?? fragment.get(name);
  return {
    code: read('code'),
    error: read('error') ?? read('error_code'),
    about: [read('error_code'), read('error_description')].filter(Boolean).join(' '),
  };
}

/**
 * Take the code, or what went wrong, out of the address at once: it is not to stay in the
 * history, be copied with the address, or be tried again when the page is loaded again.
 */
export function cleanAddress(): void {
  if (onWeb()) window.history.replaceState(window.history.state, '', window.location.pathname);
}
