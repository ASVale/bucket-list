/** The files of the pictures the example lists come with. They are part of the app: see `src/data/sample/pictures.ts`. */
import { Asset } from 'expo-asset';

import type { PictureId } from '@/core';
import { DRAWN, examplePictureId, type Drawn } from '@/data/sample/pictures';

const FILES: Record<Drawn, number> = {
  shutters: require('../../../assets/examples/shutters.jpg'),
  harbour: require('../../../assets/examples/harbour.jpg'),
  square: require('../../../assets/examples/square.jpg'),
  fjord: require('../../../assets/examples/fjord.jpg'),
  tarts: require('../../../assets/examples/tarts.jpg'),
  'pub-window': require('../../../assets/examples/pub-window.jpg'),
  'pub-table': require('../../../assets/examples/pub-table.jpg'),
  dal: require('../../../assets/examples/dal.jpg'),
  stand: require('../../../assets/examples/stand.jpg'),
  beach: require('../../../assets/examples/beach.jpg'),
  tarn: require('../../../assets/examples/tarn.jpg'),
  book: require('../../../assets/examples/book.jpg'),
};
const byId = new Map<PictureId, number>(DRAWN.map((drawn) => [examplePictureId(drawn), FILES[drawn]]));

export const exampleFile = (id: PictureId): number | undefined => byId.get(id);

/** Its address, once it is known to be somewhere that can be read. A phone may have to unpack it from the app first. */
export function peekExample(file: number): string | undefined {
  const asset = Asset.fromModule(file);
  return process.env.EXPO_OS === 'web' ? asset.uri : (asset.localUri ?? undefined);
}

export async function findExample(file: number): Promise<string | null> {
  const known = peekExample(file);
  if (known) return known;
  return (await Asset.fromModule(file).downloadAsync()).localUri;
}
