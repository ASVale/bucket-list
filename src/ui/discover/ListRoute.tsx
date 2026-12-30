import type { Href } from 'expo-router';

import { useLayout } from '../layout';
import { useBack } from '../social/bits';
import { ListPage } from './ListPage';

/** A list opened from its address, or on a phone: a page of its own. */
export function ListRoute({ id }: { id: string }) {
  const { width } = useLayout();
  return <ListPage key={id} id={id} width={width} onBack={useBack('/discover' as Href)} backLabel="Back" />;
}
