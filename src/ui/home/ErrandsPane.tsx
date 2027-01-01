import { memo, useCallback, useMemo } from 'react';
import Animated, { FadeInDown, useAnimatedRef, useReducedMotion } from 'react-native-reanimated';

import { useLarger } from '../shell/larger';
import { space } from '../tokens';
import type { PaneProps } from './BucketPane';
import { EmptyTab } from './EmptyTab';
import { ErrandBlock } from './ErrandBlock';
import { useHome } from './homeStore';
import { FEW } from './look';
import { MovePage, type DrawList } from './MovePage';
import { PaneFoot } from './PaneFoot';
import { inColumns } from './places';
import { groupsOf } from './sections';
import type { SlipWords } from './Slip';

const BETWEEN = 20;
/** As wide as one is on a phone or a little over: rows of a few words, any wider, are mostly gap. */
const WIDEST = 460;
/** About how tall one is, with a few things on it. */
const TALL = 245;

/** Your errands: each list on its own paper, its next few things ready to be ticked. They are put in order by their names. */
export const ErrandsPane = memo(function ErrandsPane({ lists, archived, width, margin, foot, arrived, onMenu, onArrange, onLifted, onSlip }: PaneProps & {
  onSlip: (slip: SlipWords) => void;
}) {
  const pinned = useHome((state) => state.pinned);
  const reduced = useReducedMotion();
  const { k } = useLarger();
  const page = useAnimatedRef<Animated.ScrollView>();
  // Pinned ones are moved among themselves, as where they are put in order, but there are no headings here.
  const groups = useMemo(() => groupsOf('errands', lists, pinned).map((group) => ({ ...group, title: null })), [lists, pinned]);
  const columns = width >= 620 && lists.length > 1 ? 2 : 1;
  const lay = useMemo(
    () =>
      inColumns({
        columns,
        width: columns === 2 ? (width - space.xl) / 2 : Math.min(width, WIDEST),
        gap: space.xl,
        down: BETWEEN,
        guess: TALL * k,
      }),
    [columns, width, k],
  );
  const draw = useCallback<DrawList>(
    (collection, carry, onStep) => (
      <Animated.View entering={arrived.includes(collection.id) && !reduced ? FadeInDown.duration(320) : undefined}>
        <ErrandBlock collection={collection} few={FEW} onMenu={onMenu} onSlip={onSlip} carry={carry} onStep={onStep} />
      </Animated.View>
    ),
    [arrived, reduced, onMenu, onSlip],
  );

  return (
    <MovePage
      groups={groups}
      lay={lay}
      measured
      draw={draw}
      larger={0.03}
      width={width}
      margin={margin}
      top={space.lg + 4}
      foot={foot}
      scroller={page}
      onLifted={onLifted}
      footer={
        <>
          {lists.length === 0 ? <EmptyTab tab="errands" width={width} allArchived={archived.length > 0} /> : null}
          <PaneFoot
            lists={lists}
            archived={archived}
            width={width}
            errands
            onArrange={onArrange}
            onOpened={() => page.current?.scrollToEnd({ animated: true })}
          />
        </>
      }
    />
  );
});
