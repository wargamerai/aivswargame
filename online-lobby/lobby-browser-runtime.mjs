// Keep the Up Front save key in the browser that hosts the match.
export function createBrowserUpFrontSaveKey({
  indexedDB = globalThis.indexedDB,
  crypto = globalThis.crypto,
} = {}) {
  let database;
  function openDatabase() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        const request = indexedDB.open('was-online-host', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('keys');
        request.onsuccess = () => {
          const opened = request.result;
          opened.onversionchange = () => {
            opened.close();
            database = null;
          };
          resolve(opened);
        };
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('Browser save storage is locked by another tab.'));
      }).catch(error => {
        database = null;
        throw error;
      });
    }
    return database;
  }

  return async function browserUpFrontSaveKey(create) {
    const opened = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = opened.transaction('keys', create ? 'readwrite' : 'readonly');
      const keys = transaction.objectStore('keys');
      const request = keys.get('up-front-save');
      let key;
      transaction.oncomplete = () => resolve(key);
      transaction.onabort = () => reject(transaction.error);
      request.onsuccess = () => {
        key = request.result;
        if (key === undefined && create) {
          key = crypto.getRandomValues(new Uint8Array(32));
          keys.add(key, 'up-front-save');
        }
      };
    });
  };
}
