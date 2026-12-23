// Keep user-selected files out of account JSON, the sync queue and network requests.
export interface Photo {
  id: string;
  owner: string;
  day: string;
  file: Blob;
}
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('fitsim-local-progress', 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('photos', { keyPath: 'id' }).createIndex('owner', 'owner');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// WebKit can decode File objects but refuse to commit them in IndexedDB.
// Keep v1 Blob rows readable in place; new rows preserve the original bytes and type.
type StoredPhoto = Photo | (Omit<Photo, 'file'> & { bytes: ArrayBuffer; mime: string });

async function transaction<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('photos', mode);
      const request = run(tx.objectStore('photos'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function listPhotos(owner: string): Promise<Photo[]> {
  const rows: StoredPhoto[] = await transaction('readonly', (store) => store.index('owner').getAll(owner));
  return rows.map((row) => {
    if ('file' in row) return row;
    const { bytes, mime, ...metadata } = row;
    return { ...metadata, file: new Blob([bytes], { type: mime }) };
  });
}
export async function addPhoto({ file, ...metadata }: Photo) {
  const bytes = await file.arrayBuffer();
  const row: StoredPhoto = { ...metadata, bytes, mime: file.type };
  await transaction('readwrite', (store) => store.add(row));
}
export async function deletePhotos(owner: string, id?: string) {
  await transaction('readwrite', (store) => {
    const keys = store.index('owner').getAllKeys(owner);
    keys.onsuccess = () => {
      for (const key of keys.result) if (id === undefined || key === id) store.delete(key);
    };
    return keys;
  });
}
