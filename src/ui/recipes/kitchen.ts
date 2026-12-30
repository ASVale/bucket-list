/**
 * What is going on in the kitchen: how many it is being cooked for, what has
 * been got out, which step it is at, and the timers that are running. Kept in
 * memory only: it is about this evening, so none of it is saved or sent.
 */
import { useEffect, useState } from 'react';
import { create } from 'zustand';

import type { CollectionId, ItemId } from '@/core';
import { cancelTimer, scheduleTimer } from '@/services/notifications/device';
import { useSettings } from '@/state/settings';

import { readyAlarm, soundAlarm } from './alarm';

export interface Cooking {
  /** How many it is for this time; missing while it is what the recipe says. */
  serves?: number;
  /** Which ingredients have been got out, by their place in the recipe. */
  got: readonly number[];
  /** Which page cooking is at: 0 is getting things out. Missing until begun. */
  page?: number;
}

export interface KitchenTimer {
  id: string;
  listId: CollectionId;
  itemId: ItemId;
  /** The dish. */
  title: string;
  /** Which step it was set from, counting from 1, and what the step called it. */
  step: number;
  text: string;
  /** How long it was set for. */
  seconds: number;
  /** When it goes off, in milliseconds; null while it is held. */
  endsAt: number | null;
  /** Seconds left when it was held. */
  left: number;
  rung: boolean;
}

interface KitchenState {
  cooking: Record<string, Cooking>;
  timers: KitchenTimer[];
}

const NOT_BEGUN: Cooking = { got: [] };
const keyOf = (listId: CollectionId, itemId: ItemId) => `${listId}/${itemId}`;

export const useKitchen = create<KitchenState>(() => ({ cooking: {}, timers: [] }));

export const useCooking = (listId: CollectionId, itemId: ItemId): Cooking =>
  useKitchen((state) => state.cooking[keyOf(listId, itemId)] ?? NOT_BEGUN);

export function setCooking(listId: CollectionId, itemId: ItemId, change: Partial<Cooking>): void {
  const key = keyOf(listId, itemId);
  useKitchen.setState(({ cooking }) => ({ cooking: { ...cooking, [key]: { ...NOT_BEGUN, ...cooking[key], ...change } } }));
}

/** Cooked, given up on, or written differently: start from the beginning next time. */
export function clearCooking(listId: CollectionId, itemId: ItemId): void {
  const key = keyOf(listId, itemId);
  useKitchen.setState(({ cooking }) => {
    const { [key]: _done, ...rest } = cooking;
    return { cooking: rest };
  });
  for (const timer of useKitchen.getState().timers) {
    if (timer.listId === listId && timer.itemId === itemId) stopTimer(timer.id);
  }
}

/** Everything off the stove: for signing out, erasing and deleting the account. */
export function clearKitchen(): void {
  for (const { id } of useKitchen.getState().timers) callOff(id);
  useKitchen.setState({ cooking: {}, timers: [] });
}

// --- Timers ---------------------------------------------------------------------

const alarms = new Map<string, ReturnType<typeof setTimeout>>();
let serial = 0;

const change = (id: string, to: Partial<KitchenTimer>) =>
  useKitchen.setState(({ timers }) => ({ timers: timers.map((timer) => (timer.id === id ? { ...timer, ...to } : timer)) }));

function callOff(id: string) {
  clearTimeout(alarms.get(id));
  alarms.delete(id);
  void cancelTimer(id);
}

function arrange({ id, title, step }: KitchenTimer, seconds: number): number {
  const endsAt = Date.now() + seconds * 1000;
  alarms.set(
    id,
    setTimeout(() => {
      alarms.delete(id);
      change(id, { rung: true, left: 0, endsAt: null });
      soundAlarm();
    }, seconds * 1000),
  );
  const { hideDetails } = useSettings.getState().reminders;
  void scheduleTimer(id, new Date(endsAt), 'Your kitchen timer is up', hideDetails ? '' : `${title}, step ${step}`);
  return endsAt;
}

/** Start one from a step. Setting the same one again gives the one already running. */
export function startTimer(timer: Pick<KitchenTimer, 'listId' | 'itemId' | 'title' | 'step' | 'text' | 'seconds'>): void {
  readyAlarm();
  if (timerFor(useKitchen.getState().timers, timer.listId, timer.itemId, timer.step, timer.seconds)) return;
  const made: KitchenTimer = { ...timer, id: `t${Date.now().toString(36)}${serial++}`, endsAt: null, left: timer.seconds, rung: false };
  useKitchen.setState(({ timers }) => ({ timers: [...timers, { ...made, endsAt: arrange(made, made.seconds) }] }));
}

export const timerFor = (timers: readonly KitchenTimer[], listId: string, itemId: string, step: number, seconds: number) =>
  timers.find((one) => one.listId === listId && one.itemId === itemId && one.step === step && one.seconds === seconds);

export const secondsLeft = (timer: KitchenTimer, now: number): number =>
  timer.endsAt === null ? timer.left : Math.max(0, (timer.endsAt - now) / 1000);

export function holdTimer(id: string): void {
  const timer = useKitchen.getState().timers.find((one) => one.id === id);
  if (!timer || timer.endsAt === null) return;
  callOff(id);
  change(id, { left: secondsLeft(timer, Date.now()), endsAt: null });
}

export function resumeTimer(id: string): void {
  const timer = useKitchen.getState().timers.find((one) => one.id === id);
  if (!timer || timer.endsAt !== null || timer.rung) return;
  readyAlarm();
  change(id, { endsAt: arrange(timer, timer.left) });
}

/** A few more minutes, whether or not it has rung. */
export function addToTimer(id: string, seconds: number): void {
  const timer = useKitchen.getState().timers.find((one) => one.id === id);
  if (!timer) return;
  const left = secondsLeft(timer, Date.now()) + seconds;
  callOff(id);
  const held = timer.endsAt === null && !timer.rung;
  change(id, { rung: false, left, endsAt: held ? null : arrange(timer, left) });
}

/** Take it off the rail. */
export function stopTimer(id: string): void {
  callOff(id);
  useKitchen.setState(({ timers }) => ({ timers: timers.filter((timer) => timer.id !== id) }));
}

/** The time, four times a second while `running`: enough for a clock face. */
export function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 250);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [running]);
  return now;
}
