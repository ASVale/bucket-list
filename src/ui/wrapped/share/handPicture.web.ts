/**
 * Handing the year's picture over in a browser. Nothing is sent anywhere: the
 * picture is made on this device, and it goes only where the person puts it.
 */
import type { Handed } from './handPicture';

const asFile = (png: Uint8Array<ArrayBuffer>, name: string) => new File([png], name, { type: 'image/png' });

/** A browser has no photo library to add to: the picture is saved as a file. */
export async function savePicture(png: Uint8Array<ArrayBuffer>, name: string): Promise<Handed> {
  try {
    const address = URL.createObjectURL(asFile(png, name));
    const link = document.createElement('a');
    link.href = address;
    link.download = name;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Long enough for the browser to have begun reading it.
    setTimeout(() => URL.revokeObjectURL(address), 30_000);
    return 'saved';
  } catch {
    return 'failed';
  }
}

/** The browser's own share sheet where it has one that takes pictures; otherwise the file is saved. */
export async function sharePicture(png: Uint8Array<ArrayBuffer>, name: string): Promise<Handed> {
  const file = asFile(png, name);
  try {
    if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return 'shared';
    }
  } catch (error) {
    // Closing the sheet is a change of mind, not a failure.
    if (error instanceof Error && error.name === 'AbortError') return 'put-away';
    return 'failed';
  }
  return (await savePicture(png, name)) === 'saved' ? 'saved-instead' : 'failed';
}

export const canSaveToPhotos = false;
