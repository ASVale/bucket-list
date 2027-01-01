/** What somebody may say about themselves: the checks before any of it is saved. */
import {
  isProfileVisibility, validateBio, validateDisplayName, validateInterests, validatePlainId, validateUsername,
  type TextFilterRules,
} from '@/core';

import type { Field, FieldReason, ProfileUpdate } from './types';

/** The changes, cleaned, and what is wrong with the others. Whether a username is free is for whoever knows. */
export function checkProfile(changes: ProfileUpdate, rules: TextFilterRules) {
  const next: ProfileUpdate = {};
  const fields: Partial<Record<Field, FieldReason>> = {};
  const check = <T>(
    field: Field,
    checked: { ok: true; value: T } | { ok: false; reason: FieldReason },
    apply: (value: T) => void,
  ) => {
    if (checked.ok) apply(checked.value);
    else fields[field] = checked.reason;
  };

  if (changes.username !== undefined) {
    check('username', validateUsername(changes.username, rules), (value) => { next.username = value; });
  }
  if (changes.displayName !== undefined) {
    check('displayName', validateDisplayName(changes.displayName, rules), (value) => { next.displayName = value; });
  }
  if (changes.bio !== undefined) check('bio', validateBio(changes.bio, rules), (value) => { next.bio = value; });
  if (changes.interests !== undefined) {
    check('interests', validateInterests(changes.interests), (value) => { next.interests = value; });
  }
  for (const field of ['avatarId', 'titleId'] as const) {
    const id = changes[field];
    if (id === null) next[field] = null;
    else if (id !== undefined) check(field, validatePlainId(id), (value) => { next[field] = value; });
  }
  if (changes.profileVisibility !== undefined) {
    if (isProfileVisibility(changes.profileVisibility)) next.profileVisibility = changes.profileVisibility;
    else fields.profileVisibility = 'malformed';
  }
  if (changes.shareActivity !== undefined) {
    if (typeof changes.shareActivity === 'boolean') next.shareActivity = changes.shareActivity;
    else fields.shareActivity = 'malformed';
  }
  return { next, fields };
}
