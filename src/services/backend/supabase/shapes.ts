/** What the database answers (migration 0018), and the same as the interface has it. */
import type { FormId, Item, ListKind, Sentiment, Wording } from '@/core';

import type { PersonCard, SharedListSummary } from '../types';

/** A row of a function that returns people. */
export interface PersonRow {
  id: string;
  username: string;
  display_name: string;
  avatar_id: string | null;
  title_id: string | null;
}
export const cardOf = ({ id, username, display_name, avatar_id, title_id }: PersonRow): PersonCard =>
  ({ id, username, displayName: display_name, avatarId: avatar_id, titleId: title_id });

/** A card inside jsonb. Where nulls are left out, these two are missing. */
export type RawCard = Omit<PersonCard, 'avatarId' | 'titleId'> & Partial<Pick<PersonCard, 'avatarId' | 'titleId'>>;
export const card = ({ id, username, displayName, avatarId = null, titleId = null }: RawCard): PersonCard =>
  ({ id, username, displayName, avatarId, titleId });

export const byName = (a: PersonCard, b: PersonCard) => a.displayName.localeCompare(b.displayName);

/** Postgres writes a time to the microsecond and with +00:00; the app has them as `toISOString` does. */
export const iso = (at: string): string => new Date(at).toISOString();

/** The ways to name a list that is not on this device: `private.names_of`. */
export interface Names {
  origin?: string;
  readyMade?: string | null;
  community?: string | null;
  /** A list of my own, or a group's of mine, from the same beginnings: its tracker. */
  mine?: string | null;
}

export interface RawSharedList extends Names {
  title: string;
  kind: ListKind;
  formId: FormId;
  wording: Wording;
  done: number;
  things: number;
}

export interface RawItem {
  id: string;
  title: string;
  subtitle?: string | null;
  section?: string | null;
  tags?: string[] | null;
  facts?: Item['facts'] | null;
  details?: Item['details'] | null;
  lat?: number | null;
  lng?: number | null;
}
export function itemOf({ id, title, subtitle, section, tags, facts, details, lat, lng }: RawItem): Item {
  return {
    id, title,
    ...(subtitle && { subtitle }),
    ...(section && { group: section }),
    ...(tags?.length && { tags }),
    ...(facts && Object.keys(facts).length > 0 && { facts }),
    ...(details && { details }),
    ...(typeof lat === 'number' && typeof lng === 'number' && { lat, lng }),
  };
}

export const sharedList = (raw: RawSharedList, listId: string): SharedListSummary => ({
  listId, title: raw.title, kind: raw.kind, formId: raw.formId, wording: raw.wording,
  doneCount: raw.done, itemCount: raw.things, inCommon: Boolean(raw.mine),
});

export interface RawEntry {
  status: 'done';
  doneAt?: string;
  sentiment?: Sentiment;
}
