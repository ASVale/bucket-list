/** The answers given so far while signing up, kept on the device so that a reload does not lose them. */
import type { KeyValueStorage } from '../local/ports';
import type { ProfileUpdate, UserId } from '../types';
import type { SignUpDraft } from './contract';

const DRAFT_KEY = 'bucket-list/sign-up';

export interface KeptDraft extends SignUpDraft {
  /** Resolves when what was saved has been read. */
  ready(): Promise<void>;
}

interface Kept {
  of: UserId;
  answers: ProfileUpdate;
}

export function createDraft(storage: Pick<KeyValueStorage, 'getItem' | 'setItem' | 'removeItem'>): KeptDraft {
  let kept: Kept | null = null;
  let changed = false;
  const read = storage.getItem(DRAFT_KEY).then((saved) => {
    const found = JSON.parse(saved ?? 'null') as Kept | null;
    if (!changed && typeof found?.of === 'string' && found.answers) kept = found;
  }).catch(() => {});
  /** In the order they were made. Not being able to save them only matters after a reload. */
  let saving: Promise<unknown> = read;
  const save = () => {
    changed = true;
    const now = kept && JSON.stringify(kept);
    saving = saving.then(() => (now ? storage.setItem(DRAFT_KEY, now) : storage.removeItem(DRAFT_KEY))).catch(() => {});
  };
  const get = (userId: UserId) => (kept?.of === userId ? kept.answers : {});
  return {
    ready: () => read,
    get,
    add: (userId, changes) => { kept = { of: userId, answers: { ...get(userId), ...changes } }; save(); },
    clear: () => { kept = null; save(); },
  };
}
