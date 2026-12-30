import { ImageFormat, type SkImage } from '@shopify/react-native-skia';

/** Something an `<Image>` can show. */
export interface Picture {
  uri: string;
  /** Roughly what keeping it costs. */
  bytes: number;
  /** When it can be shown without a blank moment first. */
  ready?: Promise<unknown>;
  /** In a browser: the file itself and its size in pixels, for keeping until next time (`saved.web.ts`). */
  blob?: Blob;
  width?: number;
  height?: number;
  /** Only when nothing shows it any more. */
  free(): void;
}

/** On phones, a data address. The web has a cheaper way: see `picture.web.ts`. */
export function toPicture(image: SkImage, opaque: boolean): Picture {
  const uri = opaque
    ? `data:image/jpeg;base64,${image.encodeToBase64(ImageFormat.JPEG, 90)}`
    : `data:image/png;base64,${image.encodeToBase64()}`;
  return { uri, bytes: uri.length, free: () => {} };
}
