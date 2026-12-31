// Development only: Wrapped's proof sheet, on made-up people.
//   /dev/wrapped                    the rich year
//   /dev/wrapped?who=thinYear       emptyYear, oneTick, thinYear, richYear or anotherPerson
// One card of the lap of honour by itself, at the size of the window:
//   /dev/wrapped?card=opening&who=richYear             as it rests (also card=cover, card=finale)
//   /dev/wrapped?card=opening&who=richYear&motion=1    arriving
//   /dev/wrapped?card=opening&who=richYear&buttons=1   laid out for when Back and Next are showing
//   /dev/wrapped?card=notyet                           the screen for a year that is not ready (try=12 for the days left)
//   /dev/wrapped?card=streak&who=richYear&try=45       the stat bent to an awkward shape (names in ui/wrapped/dev/stress.ts)
//   /dev/wrapped?group=richGroup                       the same for a made-up group: emptyGroup, groupOfOne, oneDidItAll, thinGroup, richGroup
//   /dev/wrapped?group=richGroup&card=tally            one of its cards, with motion, buttons and try as above (names in ui/wrapped/dev/stressGroup.ts)
import { Redirect, useLocalSearchParams } from 'expo-router';
import { lazy, Suspense } from 'react';

// Asked for only in a development build, so neither these pages nor the made-up people are in what ships.
const pages = __DEV__
  ? {
      CardProof: lazy(() => import('@/ui/wrapped/dev/CardProof').then((page) => ({ default: page.CardProof }))),
      GroupProof: lazy(() => import('@/ui/wrapped/dev/GroupProof').then((page) => ({ default: page.GroupProof }))),
      GroupProofs: lazy(() => import('@/ui/wrapped/dev/GroupProofs').then((page) => ({ default: page.GroupProofs }))),
      Proofs: lazy(() => import('@/ui/wrapped/dev/Proofs').then((page) => ({ default: page.Proofs }))),
    }
  : null;

export default function WrappedProofs() {
  const { who, group, name, card, motion, buttons, try: how } = useLocalSearchParams<{ who?: string; group?: string; name?: string; card?: string; motion?: string; buttons?: string; try?: string }>();
  if (!pages) return <Redirect href="/" />;
  const { CardProof, GroupProof, GroupProofs, Proofs } = pages;
  return (
    <Suspense fallback={null}>
      {typeof group === 'string' && typeof card === 'string' ? (
        <GroupProof group={group} card={card} motion={motion === '1'} buttons={buttons === '1'} how={how} name={name} />
      ) : typeof group === 'string' ? (
        <GroupProofs group={group} />
      ) : typeof card === 'string' ? (
        <CardProof who={who} card={card} motion={motion === '1'} buttons={buttons === '1'} how={how} />
      ) : (
        <Proofs who={who} />
      )}
    </Suspense>
  );
}
