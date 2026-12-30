/**
 * A browser's second store for lists, for what is too long for `localStorage`:
 * its own database on this device. Only `port.ts` uses it.
 */
const NAME = 'bucket-list-lists';
const STORE = 'values';

let opening: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => {
        opening = null;
      };
      db.onclose = forget;
      db.onversionchange = () => {
        db.close();
        forget();
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('The store for long lists is busy'));
  }).catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
}

/** One transaction, answered once it is on the disk: nothing may point to what is not there yet. */
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>[]): Promise<T[]> {
  const db = await open();
  return new Promise<T[]>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode, { durability: 'strict' });
    const requests = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(requests.map((request) => request.result));
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

export const farKeys = async (): Promise<string[]> =>
  ((await run('readonly', (store) => [store.getAllKeys()]))[0] ?? []).map(String);

export const farRead = async (keys: readonly string[]): Promise<(string | null)[]> =>
  (await run<unknown>('readonly', (store) => keys.map((key) => store.get(key)))).map((value) =>
    typeof value === 'string' ? value : null,
  );

export async function farWrite(key: string, value: string): Promise<void> {
  await run('readwrite', (store) => [store.put(value, key)]);
}

export async function farRemove(keys: readonly string[]): Promise<void> {
  await run<undefined>('readwrite', (store) => keys.map((key) => store.delete(key)));
}

export async function farClear(): Promise<void> {
  await run<undefined>('readwrite', (store) => [store.clear()]);
}
