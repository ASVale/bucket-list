/* eslint-disable @typescript-eslint/no-require-imports -- each piece is loaded by the mock that asks for it */
/**
 * For tests that render whole forms: the drawing and motion libraries standing
 * still, and what can be read off the page. Not part of the app. In a test:
 *
 *   jest.mock('react-native-reanimated', () => require('../testing').standingStill());
 *
 * (`foreignWords.test.tsx` has the full set.)
 */
import type { ComponentType } from 'react';

import { nextUp, statsOf, toViews, type Collection, type FormId, type Tracker } from '@/core';

import type { ListFormProps } from './contract';

/**
 * Gesture Handler with nothing to touch: every gesture hook and builder answers
 * and does nothing, and what a detector wraps is drawn as it is.
 */
export function noGestures() {
  const RN = require('react-native');
  const each = <T,>(names: string, value: T) => Object.fromEntries(names.split(' ').map((name) => [name, value]));
  const through = ({ children }: { children: unknown }) => children;
  // The older builder, `Gesture.Pan().onEnd(…)`: every call answers with more of the same.
  const chain: any = new Proxy(function () {}, { get: (_, key) => (key === 'then' ? undefined : chain), apply: () => chain });
  const hooks = 'Pan Pinch Tap LongPress Fling Rotation Hover Manual Native'.split(' ').map((name) => `use${name}Gesture`);
  return {
    ...each([...hooks, 'useSimultaneousGestures', 'useCompetingGestures', 'useExclusiveGestures'].join(' '), () => ({})),
    ...each('GestureDetector InterceptingGestureDetector VirtualGestureDetector', through),
    ...each('GestureHandlerRootView BaseButton RawButton RectButton BorderlessButton', RN.View),
    Pressable: RN.Pressable, Touchable: RN.Pressable, ScrollView: RN.ScrollView, FlatList: RN.FlatList, TextInput: RN.TextInput, Switch: RN.Switch, RefreshControl: RN.RefreshControl,
    Gesture: chain, GestureStateManager: chain, State: {}, Directions: {},
  };
}

/** Reanimated standing still: every value is where it was going, and no style is worked out. */
export function standingStill() {
  const { useRef } = require('react');
  const RN = require('react-native');
  const chain: any = new Proxy(function () {}, { get: (_, key) => (key === 'then' ? undefined : chain), apply: () => chain, construct: () => chain });
  const shared = (first: unknown) => {
    const box = { value: first, get: () => box.value, set: (to: unknown) => void (box.value = typeof to === 'function' ? to(box.value) : to), modify: () => {} };
    return box;
  };
  const useSharedValue = (first: unknown) => {
    const ref = useRef(null);
    return (ref.current ??= shared(first));
  };
  const createAnimatedComponent = (one: unknown) => one;
  const parts = { View: RN.View, Text: RN.Text, Image: RN.Image, ScrollView: RN.ScrollView, FlatList: RN.FlatList, createAnimatedComponent };
  const to = (value: unknown) => value;
  const own: Record<string, unknown> = {
    __esModule: true, default: parts, ...parts, useSharedValue, makeMutable: shared,
    useDerivedValue: (work: () => unknown) => useSharedValue(work()),
    useAnimatedStyle: () => ({}), useAnimatedProps: () => ({}), useAnimatedReaction: () => {}, useFrameCallback: () => ({ setActive: () => {} }),
    useAnimatedRef: () => useRef(null), useAnimatedScrollHandler: () => () => {}, useReducedMotion: () => true,
    withTiming: to, withSpring: to, withDecay: () => 0, withRepeat: to, withDelay: (_: number, value: unknown) => value,
    withSequence: (...values: unknown[]) => values[values.length - 1],
    interpolate: () => 0, interpolateColor: () => '#000000', clamp: (at: number, low: number, high: number) => Math.min(high, Math.max(low, at)),
    cancelAnimation: () => {}, scrollTo: () => {}, measure: () => null, runOnJS: to, runOnUI: to,
  };
  return new Proxy(own, { get: (_, key: string) => (key in own ? own[key] : chain) });
}

/**
 * A Skia that draws nothing: whatever is asked of it answers with more of the
 * same, and any words it is given to paint are kept to be read.
 */
export function drawsNothing() {
  const said = new Set<string>();
  const anything: any = new Proxy(function () {}, {
    get: (_, key) => {
      if (key === Symbol.toPrimitive) return () => 1;
      if (key === Symbol.iterator) return function* () { yield* [0.5, 0.5, 0.5, 1]; };
      if (key === 'then' || key === '$$typeof') return undefined;
      return anything;
    },
    apply: (_, __, args) => {
      args.forEach((one) => typeof one === 'string' && !one.includes('uniform ') && said.add(one));
      return anything;
    },
    construct: () => anything,
  });
  const Nothing = () => null;
  return new Proxy({ __esModule: true, said } as Record<string, unknown>, {
    get: (own, key: string) =>
      key in own ? own[key] : key.startsWith('use') || key === 'Skia' || /^[a-z]/.test(key) || /(Mode|Format|Op|Type|Style|Cap|Join)$/.test(key) ? anything : Nothing,
  });
}

export type Node = { type: unknown; props: Record<string, unknown>; children: (Node | string)[] };
const SPOKEN = ['accessibilityLabel', 'accessibilityHint', 'aria-label', 'placeholder'];

/** Everything on the page that is written or read out. */
export function said(root: Node): string[] {
  const own = SPOKEN.flatMap((name) => (typeof root.props?.[name] === 'string' ? [root.props[name] as string] : []));
  const text = (root.children ?? []).filter((child): child is string => typeof child === 'string').join('');
  return [...own, text, ...(root.children ?? []).flatMap((child) => (typeof child === 'string' ? [] : said(child)))].filter(Boolean);
}

/** What the host would give a form, with actions that only remember being called. */
export function propsOf(collection: Collection, tracker: Tracker): ListFormProps {
  const items = toViews(collection, tracker);
  const todo = items.filter(({ status }) => status === 'todo');
  return {
    collection, items, todo,
    shortlist: todo.filter(({ shortlisted }) => shortlisted),
    rest: todo.filter(({ shortlisted }) => !shortlisted),
    done: items.filter(({ status }) => status === 'done'),
    next: nextUp(items),
    stats: statsOf(items),
    actions: {
      tick: jest.fn(), untick: jest.fn(), openItem: jest.fn(), makeNext: jest.fn(), shortlist: jest.fn(), unshortlist: jest.fn(), add: jest.fn(), flip: jest.fn(), back: jest.fn(),
      pick: () => todo[1] ?? items[0] ?? null,
    },
  };
}

/** Every form but the plain one, loaded when it is asked for: after a test's own mocks. */
export const FORMS: Record<Exclude<FormId, 'plain'>, () => { default: ComponentType<ListFormProps> }> = {
  'tape-shelf': () => require('./tape-shelf'),
  'end-credits': () => require('./end-credits'),
  'the-hob': () => require('./the-hob'),
  'world-map': () => require('./world-map'),
  'scarf-rail': () => require('./scarf-rail'),
  'beer-mats': () => require('./beer-mats'),
  'fell-skyline': () => require('./fell-skyline'),
  'water-map': () => require('./water-map'),
  'bedside-books': () => require('./bedside-books'),
  'fridge-pad': () => require('./fridge-pad'),
  'shadow-board': () => require('./shadow-board'),
  'table-map': () => require('./table-map'),
  'contour-map': () => require('./contour-map'),
  'parcel-pile': () => require('./parcel-pile'),
  'cinema-tickets': () => require('./cinema-tickets'),
  'chalkboard-menu': () => require('./chalkboard-menu'),
  'departure-board': () => require('./departure-board'),
  'sticker-album': () => require('./sticker-album'),
  'water-vials': () => require('./water-vials'),
  'date-due-slip': () => require('./date-due-slip'),
};
