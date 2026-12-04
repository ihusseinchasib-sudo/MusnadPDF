import { ensurePersistentStorage } from './fileStorage';

/**
 * Secure E2E Local Storage Engine with AES-GCM Encryption and Dual Backup Redundancy.
 * 100% Offline and Local to the user's browser and device.
 */

const KEY_DB_NAME = 'SanadSecureCryptoVault';
const KEY_STORE_NAME = 'deviceKeys';
const CRYPTO_KEY_ALIAS = 'sanad_e2e_master_key_v1';

// Web Crypto API AES-GCM parameters
const AES_GCM_ALGO = 'AES-GCM';
const KEY_LENGTH = 256;

let cachedCryptoKey: CryptoKey | null = null;

/**
 * Gets or creates the local device Web Crypto Key for AES-GCM 256-bit encryption
 */
async function getDeviceEncryptionKey(): Promise<CryptoKey> {
  if (cachedCryptoKey) return cachedCryptoKey;

  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(KEY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(KEY_STORE_NAME)) {
          d.createObjectStore(KEY_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    const existingKeyRaw = await new Promise<ArrayBuffer | null>((resolve) => {
      const tx = db.transaction(KEY_STORE_NAME, 'readonly');
      const store = tx.objectStore(KEY_STORE_NAME);
      const req = store.get(CRYPTO_KEY_ALIAS);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });

    if (existingKeyRaw) {
      cachedCryptoKey = await window.crypto.subtle.importKey(
        'raw',
        existingKeyRaw,
        { name: AES_GCM_ALGO, length: KEY_LENGTH },
        false,
        ['encrypt', 'decrypt']
      );
      return cachedCryptoKey;
    }

    // Generate new AES-GCM key
    const newKey = await window.crypto.subtle.generateKey(
      { name: AES_GCM_ALGO, length: KEY_LENGTH },
      true, // extractable for local IDB storage
      ['encrypt', 'decrypt']
    );

    const exportedKey = await window.crypto.subtle.exportKey('raw', newKey);

    const tx = db.transaction(KEY_STORE_NAME, 'readwrite');
    const store = tx.objectStore(KEY_STORE_NAME);
    store.put(exportedKey, CRYPTO_KEY_ALIAS);

    cachedCryptoKey = newKey;
    return newKey;
  } catch (err) {
    console.warn('Crypto key initialization fallback:', err);
    // Fallback key generation in memory if IndexedDB key store fails
    const fallbackKey = await window.crypto.subtle.generateKey(
      { name: AES_GCM_ALGO, length: KEY_LENGTH },
      false,
      ['encrypt', 'decrypt']
    );
    cachedCryptoKey = fallbackKey;
    return fallbackKey;
  }
}

export interface EncryptedPayload {
  __encrypted: true;
  version: number;
  iv: string; // Base64 IV
  data: string; // Base64 Ciphertext
}

/**
 * Converts ArrayBuffer or string to Base64 in safe chunks to avoid stack overflow
 */
function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const CHUNK_SIZE = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    chunks.push(String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CHUNK_SIZE))));
  }
  return btoa(chunks.join(''));
}

/**
 * Converts Base64 to Uint8Array in safe chunks
 */
function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Encrypts arbitrary JavaScript data or ArrayBuffer locally using Web Crypto API
 */
export async function encryptData<T>(rawData: T | ArrayBuffer): Promise<EncryptedPayload> {
  const key = await getDeviceEncryptionKey();
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  let plainBuffer: Uint8Array;
  if (rawData instanceof ArrayBuffer) {
    plainBuffer = new Uint8Array(rawData);
  } else if (rawData instanceof Uint8Array) {
    plainBuffer = rawData;
  } else {
    const jsonString = JSON.stringify(rawData);
    plainBuffer = new TextEncoder().encode(jsonString);
  }

  const ciphertext = await window.crypto.subtle.encrypt(
    { name: AES_GCM_ALGO, iv },
    key,
    plainBuffer
  );

  return {
    __encrypted: true,
    version: 1,
    iv: bufferToBase64(iv.buffer),
    data: bufferToBase64(ciphertext)
  };
}

/**
 * Decrypts an EncryptedPayload back into plaintext object or ArrayBuffer
 */
export async function decryptData<T>(payload: EncryptedPayload | any, isBufferExpected: boolean = false): Promise<T | ArrayBuffer | null> {
  if (!payload) return null;

  // Check if payload is already unencrypted legacy data
  if (typeof payload === 'object' && !payload.__encrypted) {
    return payload as T;
  }

  try {
    const key = await getDeviceEncryptionKey();
    const iv = base64ToBuffer(payload.iv);
    const ciphertext = base64ToBuffer(payload.data);

    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: AES_GCM_ALGO, iv },
      key,
      ciphertext
    );

    if (isBufferExpected) {
      return decryptedBuffer;
    }

    const decodedText = new TextDecoder().decode(decryptedBuffer);
    return JSON.parse(decodedText) as T;
  } catch (err) {
    console.warn('Failed to decrypt data payload:', err);
    return null;
  }
}

/**
 * Generic Dual Storage Helper for IndexedDB ObjectStores
 * Manages Primary DB Store and Secondary Backup DB Store automatically.
 */
export class DualStorageManager {
  private dbName: string;
  private primaryStore: string;
  private backupStore: string;
  private version: number;

  constructor(dbName: string, primaryStore: string, backupStore: string, version: number = 1) {
    this.dbName = dbName;
    this.primaryStore = primaryStore;
    this.backupStore = backupStore;
    this.version = version;
  }

  private openDb(): Promise<IDBDatabase> {
    ensurePersistentStorage().catch(() => {});
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, this.version);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.primaryStore)) {
          db.createObjectStore(this.primaryStore, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(this.backupStore)) {
          db.createObjectStore(this.backupStore, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Saves item to BOTH Primary and Backup stores with native high-performance binary storage
   */
  async saveItem<T extends { id: string }>(item: T): Promise<void> {
    try {
      const db = await this.openDb();
      const record = { ...item, updatedAt: (item as any).updatedAt || (item as any).createdAt || Date.now() };

      // Primary Store Put
      const pTx = db.transaction(this.primaryStore, 'readwrite');
      const pStore = pTx.objectStore(this.primaryStore);
      await new Promise<void>((res, rej) => {
        const r = pStore.put(record);
        r.onsuccess = () => res();
        r.onerror = () => rej(r.error);
      });

      // Secondary Backup Store Put (quota-safe, non-blocking)
      try {
        const bTx = db.transaction(this.backupStore, 'readwrite');
        const bStore = bTx.objectStore(this.backupStore);
        await new Promise<void>((res, rej) => {
          const r = bStore.put(record);
          r.onsuccess = () => res();
          r.onerror = () => rej(r.error);
        });
      } catch (bErr) {
        console.warn('Backup store save non-critical warning:', bErr);
      }
    } catch (err: any) {
      console.warn('DualStorageManager save error:', err);
      // Quota management: log informative warning if storage is full
      if (err?.name === 'QuotaExceededError') {
        console.warn('IndexedDB storage quota exceeded.');
      }
    }
  }

  /**
   * Fast O(1) count of items without loading any data into RAM
   */
  async getItemCount(): Promise<number> {
    try {
      const db = await this.openDb();
      const tx = db.transaction(this.primaryStore, 'readonly');
      const store = tx.objectStore(this.primaryStore);
      return await new Promise<number>((res) => {
        const r = store.count();
        r.onsuccess = () => res(r.result || 0);
        r.onerror = () => res(0);
      });
    } catch {
      return 0;
    }
  }

  /**
   * Retrieves single item from Primary store. If failed/missing, recovers automatically from Secondary Backup.
   */
  async getItem<T extends { id: string }>(id: string): Promise<T | null> {
    try {
      const db = await this.openDb();

      // 1. Try Primary Store
      let record: any = null;
      try {
        const pTx = db.transaction(this.primaryStore, 'readonly');
        const pStore = pTx.objectStore(this.primaryStore);
        record = await new Promise((res) => {
          const r = pStore.get(id);
          r.onsuccess = () => res(r.result);
          r.onerror = () => res(null);
        });
      } catch {}

      if (record) {
        if (record.payload) {
          const decrypted = await decryptData<T>(record.payload);
          if (decrypted) return decrypted as T;
        } else {
          return record as T;
        }
      }

      // 2. Primary missing or corrupt -> Auto-recover from Backup Store
      let backupRecord: any = null;
      try {
        const bTx = db.transaction(this.backupStore, 'readonly');
        const bStore = bTx.objectStore(this.backupStore);
        backupRecord = await new Promise((res) => {
          const r = bStore.get(id);
          r.onsuccess = () => res(r.result);
          r.onerror = () => res(null);
        });
      } catch {}

      if (backupRecord) {
        if (backupRecord.payload) {
          const restored = await decryptData<T>(backupRecord.payload);
          if (restored) {
            await this.repairPrimary(record?.id || id, backupRecord);
            return restored as T;
          }
        } else {
          await this.repairPrimary(record?.id || id, backupRecord);
          return backupRecord as T;
        }
      }
    } catch (err) {
      console.warn('DualStorageManager getItem error:', err);
    }
    return null;
  }

  /**
   * Retrieves ALL items with optional buffer exclusion for lightning-fast listings
   */
  async getAllItems<T extends { id: string }>(sortField: string = 'updatedAt', includeBuffer: boolean = true): Promise<T[]> {
    try {
      const db = await this.openDb();

      // Get primary records
      let primaryRecords: any[] = [];
      try {
        const pTx = db.transaction(this.primaryStore, 'readonly');
        const pStore = pTx.objectStore(this.primaryStore);
        primaryRecords = await new Promise((res) => {
          const r = pStore.getAll();
          r.onsuccess = () => res(r.result || []);
          r.onerror = () => res([]);
        });
      } catch {}

      // Get backup records to fill gaps if primary was empty
      let backupRecords: any[] = [];
      if (primaryRecords.length === 0) {
        try {
          const bTx = db.transaction(this.backupStore, 'readonly');
          const bStore = bTx.objectStore(this.backupStore);
          backupRecords = await new Promise((res) => {
            const r = bStore.getAll();
            r.onsuccess = () => res(r.result || []);
            r.onerror = () => res([]);
          });
        } catch {}
      }

      const recordMap = new Map<string, any>();
      for (const b of backupRecords) {
        if (b && b.id) recordMap.set(b.id, b);
      }
      for (const p of primaryRecords) {
        if (p && p.id) recordMap.set(p.id, p);
      }

      const results: T[] = [];
      for (const [, rec] of recordMap.entries()) {
        if (!rec) continue;
        if (rec.payload) {
          const decrypted = await decryptData<T>(rec.payload);
          if (decrypted) {
            if (!includeBuffer && (decrypted as any).dataBuffer) {
              const { dataBuffer: _, ...meta } = decrypted as any;
              results.push(meta as T);
            } else {
              results.push(decrypted as T);
            }
          }
        } else if (typeof rec === 'object' && rec.id) {
          if (!includeBuffer && rec.dataBuffer) {
            const { dataBuffer: _, ...meta } = rec;
            results.push(meta as T);
          } else {
            results.push(rec as T);
          }
        }
      }

      return results.sort((a: any, b: any) => (b[sortField] || 0) - (a[sortField] || 0));
    } catch (err) {
      console.warn('DualStorageManager getAllItems error:', err);
      return [];
    }
  }

  /**
   * Deletes item from BOTH Primary and Backup stores completely upon confirmed user action
   */
  async deleteItem(id: string): Promise<void> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction([this.primaryStore, this.backupStore], 'readwrite');
          tx.objectStore(this.primaryStore).delete(id);
          tx.objectStore(this.backupStore).delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
          tx.onabort = () => resolve();
        } catch {
          resolve();
        }
      });
    } catch (err) {
      console.warn('DualStorageManager deleteItem error:', err);
    }
  }

  /**
   * Clears ALL items from BOTH Primary and Backup stores
   */
  async clearAll(): Promise<void> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction([this.primaryStore, this.backupStore], 'readwrite');
          tx.objectStore(this.primaryStore).clear();
          tx.objectStore(this.backupStore).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
          tx.onabort = () => resolve();
        } catch {
          resolve();
        }
      });
    } catch (err) {
      console.warn('DualStorageManager clearAll error:', err);
    }
  }

  /**
   * Helper to repair Primary Store using Backup Record
   */
  private async repairPrimary(id: string, record: any): Promise<void> {
    try {
      const db = await this.openDb();
      const pTx = db.transaction(this.primaryStore, 'readwrite');
      const pStore = pTx.objectStore(this.primaryStore);
      pStore.put(record);
      console.info(`Primary storage key ${id} automatically repaired from hidden backup copy.`);
    } catch {}
  }
}
