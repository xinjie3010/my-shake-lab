import { ShakeLabDatabaseState } from '../types';

const DB_NAME = 'my_shake_lab_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const PRIMARY_KEY = 'shake_lab_v1';
const FALLBACK_LS_KEY = 'my_shake_lab_fallback_v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadLocalDatabaseState(): Promise<ShakeLabDatabaseState | null> {
  if (typeof window === 'undefined') return null;

  try {
    const db = await openDatabase();
    return await new Promise<ShakeLabDatabaseState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(PRIMARY_KEY);
      req.onsuccess = () => resolve((req.result as ShakeLabDatabaseState) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = window.localStorage.getItem(FALLBACK_LS_KEY);
      return raw ? (JSON.parse(raw) as ShakeLabDatabaseState) : null;
    } catch {
      return null;
    }
  }
}

export async function saveLocalDatabaseState(state: ShakeLabDatabaseState): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, PRIMARY_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to persist state in fallback localStorage:', err);
    }
  }
}

export async function clearLocalDatabaseState(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(PRIMARY_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore
  }
  try {
    window.localStorage.removeItem(FALLBACK_LS_KEY);
  } catch {
    // ignore
  }
}
