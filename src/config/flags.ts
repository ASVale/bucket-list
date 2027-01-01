/**
 * Build-time switches. Change a value here and rebuild; nothing in this file
 * is read from the network or from the user. `demoHistory` and `letterboxdFeed`
 * can also be set from outside, by a variable given to the build.
 */
import { server } from './server';

export const flags = {
  /**
   * Advertising. OFF by decision of the owner (28 Dec 2026): "the ability to
   * turn on ads… but keep them off for now". While this is false no ad code
   * runs, no ad slot takes up space and no advertising consent is asked for.
   * Turning it on also needs a real ad provider and a consent flow: see
   * `src/services/ads/README.md` and `docs/monetisation.md`.
   */
  ads: false,
  /**
   * Purchases. There is no payment code yet: the premium screen explains the
   * membership and records interest only. See `docs/monetisation.md`.
   */
  purchases: false,
  /**
   * Demo backend. True while the app runs against the on-device stand-in
   * (`LocalBackend`): sign-in codes are shown in a "demo inbox" strip because
   * no email can be sent, and the people in the app are fictional. Off as soon as
   * there is a server: see `server.ts`.
   */
  demoBackend: server === null,
  /**
   * Demo history. The example lists arrive with things already ticked, and none
   * of it counts as the person's own doing. While this is on it does, so that
   * the cabinet, the year book and "On this day" are full enough to review and
   * to film. Never ship it on: a new person would start at level 10.
   *
   * Build with `EXPO_PUBLIC_DEMO_HISTORY=1` to turn it on. Expo puts the value
   * in place of the words `process.env.EXPO_PUBLIC_…`, so they must stay
   * written out in full. In development there is a switch as well, in Settings,
   * then Developer.
   */
  demoHistory: process.env.EXPO_PUBLIC_DEMO_HISTORY === '1',
  /**
   * Keeping up with Letterboxd. OFF until the owner decides: with it on, the app
   * asks letterboxd.com for a member's public diary, its only call to anybody
   * else's server. `docs/letterboxd.md` lists what has to be true first. While
   * this is false no request can be made and the card in a films list's settings
   * is not there. Bringing in an export is separate, and always works.
   *
   * Build with `EXPO_PUBLIC_LETTERBOXD_FEED=1` to turn it on. In development
   * there is a switch as well, in Settings, then Developer.
   */
  letterboxdFeed: process.env.EXPO_PUBLIC_LETTERBOXD_FEED === '1',
  /**
   * Due dates and finish-by dates. OFF by decision of the owner (31 Dec 2026):
   * "Remove due dates from all lists for now… I don't want it nagging me. It's a
   * fun list app of things generally people want to do."
   * While this is false no list shows, asks for, sorts by, rewards or reminds
   * about a date to do something by. Dates saved before are kept as they were,
   * unseen, and come back if it is turned on. The day a thing was done is not a
   * due date and is not touched by this.
   */
  dueDates: false,
  /**
   * Real artwork and looking things up. ON by the owner's decision (31 Dec 2026),
   * while the app is not published or sold: posters, covers, club badges and pub
   * fronts are shown straight from the service that has them, and on a films, TV
   * or books list what is typed is looked up. No image is kept in the app. With
   * this off there are no lookups and no artwork anywhere: see
   * `src/services/lookup/`. Turn it off before any commercial release.
   */
  realArtwork: true,
} as const satisfies Record<string, boolean>;

export type FlagName = keyof typeof flags;
