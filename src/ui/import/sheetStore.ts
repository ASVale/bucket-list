import { create } from 'zustand';

import type { Item } from '@/core';
import {
  assign, headingOf, planFor, suggestName, targetById, type Plan, type ProblemWords, type Scale, type Sheet, type Workbook,
} from '@/core/import';
import { TEXT_LIMITS } from '@/state/store';

import { ANY_TOPIC, readTopic, settle, topicById, type Choices, type Settled } from '../newlist/topics';

export type ImportStep = 'sheet' | 'columns' | 'check' | 'list';

export interface Source {
  /** The file's name; empty for cells that were pasted. */
  fileName: string;
  book: Workbook;
}

interface SheetState {
  step: ImportStep;
  source: Source | null;
  /** Which of the workbook's sheets. */
  at: number;
  plan: Plan | null;
  /** The column whose choices are open. */
  column: number | null;
  choices: Choices;
  /** The name last put forward, to tell it from one the person has written. */
  offered: string;
  /** Things already written down on the new-list page, which go on first. */
  first: Item[];
  /** Why the last file could not be read. */
  problem: ProblemWords | null;
  take(source: Source): void;
  refuse(problem: ProblemWords | null): void;
  useSheet(at: number): void;
  setHeadings(headings: number | null): void;
  setTarget(column: number, target: string): void;
  setScale(column: number, scale: Scale): void;
  setMonthFirst(column: number, monthFirst: boolean): void;
  openColumn(column: number | null): void;
  goTo(step: ImportStep): void;
  choose(choices: Partial<Choices>): void;
  /** Carry on from a list half made on the new-list page. */
  carryOn(choices: Choices, first: Item[]): void;
  putBack(): void;
  clear(): void;
}

const NO_CHOICES: Choices = { title: '', topicId: null, kind: null, ranked: null, wording: null, formId: null };
const NO_SHEET = { step: 'sheet' as const, source: null, at: 0, plan: null, column: null, problem: null };

/**
 * The spreadsheet being brought in. In memory only, and forgotten as soon as
 * the page is left: nothing of a file is ever written to the device's storage
 * except what ends up on a list.
 */
export const useSheet = create<SheetState>()((set, get) => {
  const name = (source: Source, at: number) => {
    const { choices, offered } = get();
    if (choices.title && choices.title !== offered) return {};
    const { sheets } = source.book;
    const title = suggestName(source.fileName, sheets[at].name, sheets.length > 1, TEXT_LIMITS.listTitle);
    return { choices: { ...choices, title }, offered: title };
  };
  const change = (column: number, to: Partial<Plan['columns'][number]>) => {
    const { plan } = get();
    if (plan) set({ plan: { ...plan, columns: plan.columns.map((one, index) => (index === column ? { ...one, ...to } : one)) } });
  };
  return {
    ...NO_SHEET,
    choices: NO_CHOICES,
    offered: '',
    first: [],
    take: (source) => set({ ...NO_SHEET, source, plan: planFor(source.book.sheets[0]), ...name(source, 0) }),
    refuse: (problem) => set({ problem }),
    useSheet: (at) => {
      const { source } = get();
      if (source?.book.sheets[at]) set({ at, column: null, plan: planFor(source.book.sheets[at]), ...name(source, at) });
    },
    setHeadings: (headings) => {
      const { source, at } = get();
      if (source) set({ column: null, plan: planFor(source.book.sheets[at], headings) });
    },
    setTarget: (column, target) => {
      const { plan } = get();
      if (plan) set({ plan: assign(plan, column, target) });
    },
    setScale: (column, scale) => change(column, { scale }),
    setMonthFirst: (column, monthFirst) => change(column, { monthFirst }),
    openColumn: (column) => set({ column }),
    goTo: (step) => set({ step }),
    choose: (choices) => set({ choices: { ...get().choices, ...choices } }),
    carryOn: (choices, first) => set({ choices, first, offered: '' }),
    putBack: () => set({ ...NO_SHEET }),
    clear: () => set({ ...NO_SHEET, choices: NO_CHOICES, offered: '', first: [] }),
  };
});

export const NO_TOPIC = ANY_TOPIC.id;

export interface SettledImport extends Settled {
  /** The words that gave the subject away, for `styleReason`. */
  soundsLike: string;
}

/**
 * What the choices amount to. As on the new-list page the name decides, but
 * when it says nothing ("Copy of stuff") the heading over the names may: a
 * column called "Film" is a list of films.
 */
export function settleImport(choices: Choices, sheet: Sheet | null, plan: Plan | null): SettledImport {
  const has = (target: string) => plan?.columns.some((column) => column.target === target) ?? false;
  const over = sheet && plan ? headingOf(sheet, plan.headings, plan.columns.findIndex(({ target }) => target === 'title')) : '';
  const chosen = topicById(choices.topicId);
  const soundsLike = chosen
    ? chosen.words[0]
    : choices.topicId === NO_TOPIC
      ? ''
      : ([choices.title, over, has('ingredients') || has('method') ? 'recipe' : ''].find((words) => readTopic(words) !== ANY_TOPIC) ?? choices.title);
  const settled = settle({ ...choices, topicId: chosen ? choices.topicId : null, title: soundsLike });
  return {
    ...settled,
    title: settle(choices).title,
    ranked: choices.ranked ?? (has('order') || settled.ranked),
    soundsLike,
  };
}

/** What is stuck on a column: "Name", or "Left out". */
export const labelOf = (target: string): string => targetById(target)?.label ?? 'Left out';
