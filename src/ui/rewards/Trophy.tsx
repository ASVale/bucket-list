import type { UnlockKind } from '@/core/rewards';

import { Avatar } from '../avatars';
import { Award, Badge, LevelObject } from './art';

/** Whatever was earned, or is next, drawn as the thing it is. */
export function Trophy({ kind, refId, tier = 1, size, earned = true }: {
  kind: UnlockKind;
  refId: string;
  tier?: number;
  size: number;
  earned?: boolean;
}) {
  switch (kind) {
    case 'badge':
      return <Badge id={refId} tier={tier} size={size} state={earned ? 'earned' : 'blind'} />;
    case 'award':
      return <Award id={refId} size={size} state={earned ? 'earned' : 'blind'} />;
    case 'level':
      return <LevelObject level={Number(refId)} size={size} inked={earned ? 1 : 0} />;
    case 'avatar':
      return <Avatar id={refId} size={size} ring />;
    case 'title':
      return null;
  }
}
