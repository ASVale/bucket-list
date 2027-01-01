import { create } from 'zustand';

import type { FormId, Item, ListKind, Wording } from '@/core';

import type { OwnVisibility } from '../listsettings/words';
import type { Choices } from './topics';

export const STEPS = ['name', 'sort', 'style', 'items'] as const;
export type Step = (typeof STEPS)[number];

interface DraftState extends Choices {
  step: Step;
  items: Item[];
  /** Half-typed line on the "first things" page. */
  line: string;
  /** Everyone, unless they say otherwise. What comes of it is for `showNewList`. */
  visibility: OwnVisibility;
  setTitle(title: string): void;
  /** Fill the name in from a ready-written label, forgetting earlier choices. */
  startFrom(title: string, topicId: string): void;
  goTo(step: Step): void;
  setKind(kind: ListKind): void;
  setRanked(ranked: boolean): void;
  setWording(wording: Wording): void;
  setForm(formId: FormId): void;
  setVisibility(visibility: OwnVisibility): void;
  setLine(line: string): void;
  addItems(titles: readonly string[]): void;
  removeItem(id: string): void;
  clear(): void;
}

const BLANK: Choices & { step: Step; items: Item[]; line: string; visibility: OwnVisibility } = {
  title: '',
  topicId: null,
  kind: null,
  ranked: null,
  wording: null,
  formId: null,
  step: 'name',
  items: [],
  line: '',
  visibility: 'public',
};

let serial = 0;

/**
 * The list being made. Kept in memory, so leaving half-way and coming back in
 * the same session carries on; never saved, because it is not a list yet.
 */
export const useDraft = create<DraftState>()((set) => ({
  ...BLANK,
  // A label fixes the topic only while its words are still the name.
  setTitle: (title) => set({ title, topicId: null }),
  startFrom: (title, topicId) =>
    set({ title, topicId, kind: null, ranked: null, wording: null, formId: null }),
  goTo: (step) => set({ step }),
  setKind: (kind) => set({ kind }),
  setRanked: (ranked) => set({ ranked }),
  setWording: (wording) => set({ wording }),
  setForm: (formId) => set({ formId }),
  setVisibility: (visibility) => set({ visibility }),
  setLine: (line) => set({ line }),
  addItems: (titles) =>
    set((state) => ({
      items: [...state.items, ...titles.map((title) => ({ id: `draft-${serial++}`, title }))],
    })),
  removeItem: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
  clear: () => set({ ...BLANK }),
}));

/** True when there is something worth coming back to. */
export const hasDraft = (state: DraftState): boolean => state.title.trim() !== '' || state.items.length > 0;
