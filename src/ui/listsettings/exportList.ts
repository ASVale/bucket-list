import { Platform, Share } from 'react-native';

import type { Collection, ItemView, ListKind, RecipeDetails, Wording } from '@/core';

/** Bump if the shape of an exported list changes. */
export const EXPORT_VERSION = 1;

export interface ExportedList {
  app: 'Bucket List';
  version: number;
  exportedAt: string;
  title: string;
  kind: ListKind;
  ranked: boolean;
  style: string;
  wording: Wording;
  items: {
    title: string;
    detail?: string;
    section?: string;
    tags?: string[];
    done: boolean;
    doneAt?: string;
    due?: string;
    rating?: string;
    score?: number;
    note?: string;
    /** What goes into it and how it is made. */
    recipe?: Omit<RecipeDetails, 'kind'>;
  }[];
}

/** Everything recorded on a list, notes included: this copy is for its owner. */
export function toExport(collection: Collection, items: readonly ItemView[], now: Date): ExportedList {
  return {
    app: 'Bucket List',
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    title: collection.title,
    kind: collection.kind,
    ranked: collection.ranked,
    style: collection.formId,
    wording: collection.wording,
    // `undefined` values disappear when this is written out as JSON.
    items: items.map((item) => ({
      title: item.title,
      detail: item.subtitle,
      section: item.group,
      tags: item.tags,
      done: item.status === 'done',
      doneAt: item.doneAt,
      due: item.dueOn ? [item.dueOn, item.dueAt].filter(Boolean).join(' ') : undefined,
      rating: item.sentiment,
      score: item.score,
      note: item.note,
      // `kind` is for the app: here the name says it.
      recipe: item.details && { ...item.details, kind: undefined },
    })),
  };
}

/** A list anyone can read, or paste back in. Leaves out notes: it gets passed on. */
export function toChecklist(collection: Collection, items: readonly ItemView[]): string {
  const done = items.filter((item) => item.status === 'done').length;
  const sections = new Map<string, ItemView[]>();
  for (const item of items) {
    const name = item.group ?? '';
    sections.set(name, [...(sections.get(name) ?? []), item]);
  }
  const line = (item: ItemView) =>
    `[${item.status === 'done' ? 'x' : ' '}] ${item.title}${item.subtitle ? `, ${item.subtitle}` : ''}`;
  const blocks = [...sections].map(([name, rows]) =>
    [...(name && sections.size > 1 ? [name] : []), ...rows.map(line)].join('\n'),
  );
  return [`${collection.title}\n${done} of ${items.length} ${collection.wording.done}`, ...blocks].join('\n\n');
}

export type Handed = 'shared' | 'copied' | 'cancelled' | 'failed';

/**
 * Pass text to the share sheet. Browsers without one get it on the clipboard
 * instead, so say which happened.
 */
export async function handOver(title: string, text: string): Promise<Handed> {
  if (Platform.OS !== 'web' || typeof navigator.share === 'function') {
    try {
      const result = await Share.share({ title, message: text }, { subject: title });
      return Platform.OS !== 'web' && result.action === Share.dismissedAction ? 'cancelled' : 'shared';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled';
      if (Platform.OS !== 'web') return 'failed';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
