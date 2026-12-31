// Development only: the picture of the year, on made-up people.
//   /dev/wrapped-picture                  the rich year
//   /dev/wrapped-picture?who=thinYear     emptyYear, oneTick, thinYear, richYear or anotherPerson
//   /dev/wrapped-picture?who=thinYear&name=Alex   with a first name on it
//   /dev/wrapped-picture?show=story       the finale as the last card of a real story, to try its buttons on the stage
//   /dev/wrapped-picture?show=png         the PNG alone, at its own size
//   /dev/wrapped-picture?case=long        an awkward year: long, many, greek, kanji or title
//   /dev/wrapped-picture?outcome=refused  both buttons end that way and hand nothing over: saved, shared, saved-instead, put-away, refused or failed
import { Redirect, useLocalSearchParams } from 'expo-router';
import { lazy, Suspense } from 'react';

// Asked for only in a development build, so neither this page nor the made-up people are in what ships.
const PictureProof = __DEV__ ? lazy(() => import('@/ui/wrapped/dev/PictureProof').then((page) => ({ default: page.PictureProof }))) : null;

export default function WrappedPicture() {
  const { who, name, show, case: bend, outcome } = useLocalSearchParams<{ who?: string; name?: string; show?: string; case?: string; outcome?: string }>();
  return PictureProof ? <Suspense fallback={null}><PictureProof who={who} name={name} show={show} bend={bend} outcome={outcome} /></Suspense> : <Redirect href="/" />;
}
