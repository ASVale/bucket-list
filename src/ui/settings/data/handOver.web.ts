import type { Handed } from './copyOfData';

/** Nothing is kept: the browser saves the file wherever it saves things. */
export function sweepExports(): void {}

export const handOverFile = (name: string, text: string, type = 'application/json'): Promise<Handed> =>
  handOver(name, async () => new Blob([text], { type }));

export const handOverZip = (name: string, fill: (write: (chunk: Uint8Array) => Promise<void>) => Promise<unknown>): Promise<Handed> =>
  handOver(name, async () => {
    const chunks: BlobPart[] = [];
    await fill(async (chunk) => void chunks.push(chunk as Uint8Array<ArrayBuffer>));
    return new Blob(chunks, { type: 'application/zip' });
  });

async function handOver(name: string, make: () => Promise<Blob>): Promise<Handed> {
  try {
    const url = URL.createObjectURL(await make());
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    // Not at once: some browsers read it after the click has finished.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
