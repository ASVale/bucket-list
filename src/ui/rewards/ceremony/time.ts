/**
 * One clock for the whole performance, in milliseconds: 0 is when the page has
 * arrived. A surprise begins before that, while its envelope is opened. Every
 * movement is a function of the clock, so finishing early is setting it to the
 * end.
 */
import type { SharedValue } from 'react-native-reanimated';

export type Clock = SharedValue<number>;

export const PRELUDE = -1250;
export const LAND = 620;
export const END = 2100;

/** How far through the stretch from `a` to `b` it is, 0 to 1. */
export function span(t: number, a: number, b: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (t - a) / (b - a)));
}
export function out(x: number): number {
  'worklet';
  return 1 - (1 - x) ** 3;
}
export function into(x: number): number {
  'worklet';
  return x * x * x;
}
/** Goes a little past and comes back. */
export function over(x: number, by = 1.7): number {
  'worklet';
  return 1 + (by + 1) * (x - 1) ** 3 + by * (x - 1) ** 2;
}
/** A knock dying away, from 1 to 0, `beats` there-and-backs. */
export function ring(x: number, beats: number): number {
  'worklet';
  return x <= 0 || x >= 1 ? 0 : Math.cos(x * Math.PI * 2 * beats) * (1 - x) ** 2;
}
export const mix = (from: number, to: number, x: number): number => {
  'worklet';
  return from + (to - from) * x;
};
