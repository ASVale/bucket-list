import { Asset } from 'expo-asset';

/** The bytes of a file that came with the app, from the same place as the app. */
export async function readBundled(file: number): Promise<Uint8Array> {
  return new Uint8Array(await (await fetch(Asset.fromModule(file).uri)).arrayBuffer());
}
