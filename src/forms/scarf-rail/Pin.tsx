import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ItemView } from '@/core';

import { RealArt } from '../shared/RealArt';
import { useClubhouse } from './clubhouse';
import { C } from './palette';

/**
 * Badges are cut out, so some go missing on a pale ground: white ones, and those
 * with a white or yellow edge. Measured round the edge of all 91: these stand out
 * better on the dark enamel, and the rest (thin red Lincoln, navy Spurs) on cream.
 */
const ON_DARK: Readonly<Record<string, string>> = {
  brentford: 'grv1aw1546453779',
  'crystal-palace': 'ia6i3m1656014992',
  'manchester-united': 'xzqdr11517660252',
  'newcastle-united': 'kwaz8w1793219401',
  'birmingham-city': 'wufs551672950865',
  'blackburn-rovers': 'rvryut1448810814',
  brighton: 'zn0x7h1605371909',
  'leeds-united': 'jcgrml1756649030',
  'coventry-city': 'uxyqys1424033798',
  'derby-county': 'jioo4z1557155744',
  'ipswich-town': 'mdj1ey1634670785',
  'leicester-city': 'xtxwtu1448813356',
  middlesbrough: 'advjg71780068902',
  millwall: '5p1z5k1537208888',
  'queens-park-rangers': 'l4qscx1601721022',
  'sheffield-united': 'w7f8pj1672950689',
  'stoke-city': 'lz89v21781718914',
  'swansea-city': '474rco1686920744',
  blackpool: 'utywru1448754934',
  'doncaster-rovers': 'ssvpvx1424033260',
  'luton-town': 'v977eh1681319466',
  'mansfield-town': 'c1fpes1761709071',
  'peterborough-united': 'p14ltc1779778820',
  'stockport-county': 'jcsz9k1594450753',
  'wigan-athletic': 'wtxwyw1448759640',
  barrow: '6ubn501512067488',
  'cambridge-united': 'ggihm61750279411',
  chesterfield: 'vwwpry1424032525',
  'colchester-united': 'ttvpqt1424033597',
  gillingham: 'sqxvpp1424033506',
  'grimsby-town': 'fbinsr1781739580',
  'milton-keynes-dons': '9hx41b1748524969',
  'swindon-town': 'uwsyup1424033445',
  'tranmere-rovers': 'ao52xt1626199781',
  portsmouth: 'j13pfe1601726274',
  'rotherham-united': 'yfoiyf1779788861',
  stevenage: 'o4m2ci1596480474',
  'fleetwood-town': 'txwuwp1424032712',
};
const dark = new Set(Object.values(ON_DARK));
const backing = (url: string) => (dark.has(url.replace(/^.*\/|\.\w+$/g, '')) ? C.pinDark : C.cream);

/** The club's own badge, on an enamel pin it can be seen against. Until it comes, or if it never does, the pin is in the club's colours. */
export const Pin = memo(function Pin({ item, url, size }: { item: ItemView; url: string; size: number }) {
  const { collection, lookOf } = useClubhouse();
  const { a, b } = lookOf(item);
  const inside = Math.round(size * 0.76);
  const plain = (
    <View style={[styles.plain, { width: inside, height: inside, borderRadius: inside / 2, backgroundColor: a }]}>
      <View style={{ width: inside / 2, height: inside, backgroundColor: b }} />
    </View>
  );
  return (
    <View pointerEvents="none" style={[styles.pin, { width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(1.5, size * 0.035), backgroundColor: backing(url) }]}>
      <RealArt collection={collection} item={item} width={inside} height={inside} fit="contain" fallback={plain} />
    </View>
  );
});

const styles = StyleSheet.create({
  pin: { alignItems: 'center', justifyContent: 'center', borderColor: C.gold, boxShadow: '0px 1.5px 2px rgba(35,18,4,0.5)' },
  plain: { overflow: 'hidden', flexDirection: 'row' },
});
