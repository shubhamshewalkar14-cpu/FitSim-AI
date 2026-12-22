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
async function change(owner: string, action: (store: IDBObjectStore, rows: Photo[]) => void, write = false) {
  const db = await open();
  try {
    return await new Promise<Photo[]>((resolve, reject) => {
      const tx = db.transaction('photos', write ? 'readwrite' : 'readonly');
      const store = tx.objectStore('photos');
      const request = store.index('owner').getAll(owner);
      request.onsuccess = () => action(store, request.result);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export const listPhotos = (owner: string) => change(owner, () => {});
export const addPhoto = (item: Photo) => change(item.owner, (store) => store.add(item), true);
export const deletePhotos = (owner: string, id?: string) =>
  change(
    owner,
    (store, rows) => {
      for (const row of rows) if (!id || row.id === id) store.delete(row.id);
    },
    true,
  );
