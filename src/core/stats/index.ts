/**
 * What a list's own data can honestly say about it. Every function here is
 * pure, takes the views a screen already has, and returns null (or an empty
 * list) when there is too little to say anything, so that a screen never has
 * to draw an empty axis.
 *
 * All dates are days on the user's calendar. `tz` as in `../schedule/calendar`.
 */
export * from './facts';
export * from './history';
export * from './parts';
export * from './ratings';
