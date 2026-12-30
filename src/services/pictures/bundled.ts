import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

/** The bytes of a file that came with the app. */
export async function readBundled(file: number): Promise<Uint8Array> {
  const asset = await Asset.fromModule(file).downloadAsync();
  return new File(asset.localUri ?? asset.uri).bytes();
}
