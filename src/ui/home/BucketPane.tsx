import { memo, useCallback, useMemo } from 'react';
import type Animated from 'react-native-reanimated';
import { useAnimatedRef } from 'react-native-reanimated';

import type { Collection } from '@/core';

import { useLarger } from '../shell/larger';
import { space } from '../tokens';
import { EmptyTab } from './EmptyTab';
import { Grip } from './Grip';
import { useHome } from './homeStore';
import { ListTile } from './ListTile';
import { TILE } from './look';
import type { OpenMenu } from './menu';
import { MovePage, type DrawList } from './MovePage';
import { PaneFoot } from './PaneFoot';
import { inEvenRows } from './places';
import { groupsOf } from './sections';

export interface PaneProps {
  lists: Collection[];
  archived: Collection[];
  width: number;
  margin: number;
  /** To keep clear at the foot. */
  foot: number;
  /** Lists added since the page was last looked at. */
  arrived: readonly string[];
  onMenu: OpenMenu;
  onArrange: () => void;
  /** Whether anything has gone up under the header. */
  onLifted: (lifted: boolean) => void;
}

/** Your bucket lists: every one the same size, in even rows under broad headings, to be picked up and put in order. */
export const BucketPane = memo(function BucketPane({ lists, archived, width, margin, foot, arrived, across, tile, beside, onMenu, onArrange, onLifted }: PaneProps & {
  across: number;
  tile: { width: number; height: number };
  beside: number;
}) {
  const pinned = useHome((state) => state.pinned);
  const { k } = useLarger();
  const page = useAnimatedRef<Animated.ScrollView>();
  const groups = useMemo(() => groupsOf('lookBack', lists, pinned), [lists, pinned]);
  const lay = useMemo(
    () => inEvenRows({ across, cell: { width: tile.width + beside, height: tile.height }, gap: TILE.across, down: TILE.down, k }),
    [across, tile.width, tile.height, beside, k],
  );
  const draw = useCallback<DrawList>(
    (collection, carry, onStep) => (
      <Grip id={collection.id} carry={carry} onHeld={(at) => onMenu(collection, at)}>
        <ListTile
          collection={collection}
          width={tile.width}
          height={tile.height}
          beside={beside}
          arrived={arrived.includes(collection.id)}
          onMenu={onMenu}
          onStep={onStep}
        />
      </Grip>
    ),
    [tile.width, tile.height, beside, arrived, onMenu],
  );

  return (
    <MovePage
      groups={groups}
      lay={lay}
      measured={beside > 0}
      draw={draw}
      larger={0.06}
      width={width}
      margin={margin}
      top={space.lg}
      foot={foot}
      scroller={page}
      arrived={arrived[0]}
      onLifted={onLifted}
      footer={
        <>
          {lists.length === 0 ? <EmptyTab tab="lookBack" width={width} allArchived={archived.length > 0} /> : null}
          <PaneFoot
            lists={lists}
            archived={archived}
            width={width}
            onArrange={onArrange}
            onOpened={() => page.current?.scrollToEnd({ animated: true })}
          />
        </>
      }
    />
  );
});
