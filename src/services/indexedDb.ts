const DB_NAME = 'pratibha_assets_v1';
const DB_VERSION = 1;
const STORE_NAME = 'assets';

export interface StoredAsset {
  id: string;
  dataUrl: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

const memoryFallback = new Map<string, StoredAsset>();

function openAssetDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveAsset(asset: StoredAsset): Promise<void> {
  memoryFallback.set(asset.id, asset);
  try {
    const db = await openAssetDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(asset);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Kept in memoryFallback for restricted environments
  }
}

export async function getAsset(assetId: string): Promise<StoredAsset | null> {
  const mem = memoryFallback.get(assetId);
  if (mem) return mem;
  try {
    const db = await openAssetDb();
    const asset = await new Promise<StoredAsset | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(assetId);
      req.onsuccess = () => resolve((req.result as StoredAsset | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (asset) memoryFallback.set(assetId, asset);
    return asset;
  } catch {
    return null;
  }
}

export async function deleteAsset(assetId: string): Promise<void> {
  memoryFallback.delete(assetId);
  try {
    const db = await openAssetDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(assetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function clearAllAssets(): Promise<void> {
  memoryFallback.clear();
  try {
    const db = await openAssetDb();
    await new Promise<void>((resolve, reject) => {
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
