// Local browser persistence using IndexedDB (for large parsed Instagram data,
// custom font binaries, and background images) + localStorage (for fast UI prefs).
// Unlike cookies (4 KB limit), IndexedDB holds hundreds of MB privately on-device.

const DB_NAME = 'unwrapped_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const PREFS_KEY = 'unwrapped_studio_prefs_v2';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbSet(key, value) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function idbGet(key) {
  try {
    const db = await openDb();
    const result = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function idbDelete(key) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function idbClearAll() {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

// Serialize/deserialize Map inside parsed.threads so IndexedDB preserves every field safely
export function serializeParsedForStorage(rawParsed) {
  if (!rawParsed) return null;
  return {
    ...rawParsed,
    threads: Array.from(rawParsed.threads.entries()),
  };
}

export function deserializeParsedFromStorage(stored) {
  if (!stored || !Array.isArray(stored.threads)) return null;
  return {
    ...stored,
    threads: new Map(stored.threads),
  };
}

export function savePrefsLocal(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
}

export function loadPrefsLocal() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearPrefsLocal() {
  try {
    localStorage.removeItem(PREFS_KEY);
  } catch {
    // ignore
  }
}
