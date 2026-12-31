import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

import { oldYearAddress } from '@/ui/wrapped/entry/entry';

/** The year in review that was here is Wrapped now. Old addresses land on the same year's story. */
export default function YearRoute() {
  const { year } = useLocalSearchParams<{ year?: string }>();
  return <Redirect href={oldYearAddress(year) as Href} />;
}
