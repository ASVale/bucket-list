import { useMemo } from 'react';

import type { PersonCard } from '@/services/backend/types';
import { useMyAvatar } from '@/state/myLook';
import { useSession } from '@/state/session';
import { useGroupMembers } from '@/state/social';

import type { Company } from '../../home/Faces';
import { firstName } from '../words';
import { whoIsIn } from './words';

export interface People {
  myId: string;
  /** How many have joined, you among them. 1 until it is known. */
  count: number;
  /** The others who have joined, by first name. */
  others: string[];
  /** "You and Rachel" */
  line: string;
  /** For `Faces`: you first. Null until it is known who is in. */
  company: Company | null;
}

/** Who has joined a group, as its screens say it. */
export function usePeople(groupId: string | undefined): People {
  const myId = useSession((state) => state.session?.userId) ?? '';
  const mine = useMyAvatar();
  const { data } = useGroupMembers(groupId);
  return useMemo(() => {
    const joined = (data ?? []).filter(({ role }) => role !== 'invited').map(({ person }) => person);
    const rest = joined.filter(({ id }) => id !== myId);
    const others = rest.map(({ displayName }) => firstName(displayName));
    const face = ({ id, avatarId }: PersonCard) => ({ id, avatarId: id === myId ? mine : avatarId });
    const faces = [...joined.filter(({ id }) => id === myId), ...rest].slice(0, 3).map(face);
    return {
      myId, count: Math.max(1, joined.length), others, line: whoIsIn(others),
      company: joined.length ? { faces, names: others, words: '' } : null,
    };
  }, [data, myId, mine]);
}

/** Somebody's picture: your own is kept on this device, and is newer there. */
export function useFace(person: PersonCard | null): string | null {
  const myId = useSession((state) => state.session?.userId);
  const mine = useMyAvatar();
  return person && person.id === myId ? mine : (person?.avatarId ?? null);
}
