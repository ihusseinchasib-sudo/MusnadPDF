// Utility for managing active working PDF session state, file blobs, and rendered pages in IndexedDB
const DB_NAME = 'SanadPdfStorage';
const STORE_NAME = 'activeFiles';
const DB_VERSION = 3;

/**
 * Automatically requests Persistent Storage API permission from the browser
 * so that IndexedDB data is never evicted under storage pressure.
 */
export async function ensurePersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
    try {
      const isPersisted = await navigator.storage.persisted();
      if (!isPersisted) {
        const granted = await navigator.storage.persist();
        return granted;
      }
      return true;
    } catch (e) {
      console.warn('Persistent storage request:', e);
    }
  }
  return false;
}

export interface SessionState {
  toolId: string;
  fileName: string;
  fileType: string;
  fileLastModified: number;
  fileData: ArrayBuffer;
  pageCount: number;
  renderedPages: (string | null)[];
  progress: number;
  pendingData?: any;
  isCompleted: boolean;
  updatedAt: number;
}

let cachedDb: IDBDatabase | null = null;
let dbOpenPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (cachedDb) {
    return Promise.resolve(cachedDb);
  }
  if (dbOpenPromise) {
    return dbOpenPromise;
  }

  // Ensure persistent storage quota on device
  ensurePersistentStorage().catch(() => {});

  dbOpenPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
      dbOpenPromise = null;
      return reject(new Error('IndexedDB is not supported'));
    }
    const timeout = setTimeout(() => {
      dbOpenPromise = null;
      reject(new Error('IndexedDB open timed out'));
    }, 4000);

    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        clearTimeout(timeout);
        const db = req.result;
        cachedDb = db;
        dbOpenPromise = null;
        db.onversionchange = () => {
          db.close();
          cachedDb = null;
        };
        db.onclose = () => {
          cachedDb = null;
        };
        resolve(db);
      };
      req.onerror = (err) => {
        clearTimeout(timeout);
        dbOpenPromise = null;
        reject(err);
      };
      req.onblocked = () => {
        clearTimeout(timeout);
        dbOpenPromise = null;
        reject(new Error('IndexedDB blocked by another connection'));
      };
    } catch (err) {
      clearTimeout(timeout);
      dbOpenPromise = null;
      reject(err);
    }
  });

  return dbOpenPromise;
}

/**
 * Saves or updates full session state in IndexedDB
 */
export async function saveSessionState(state: Partial<SessionState> & { toolId: string; fileName: string }): Promise<void> {
  isSessionCleared = false;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    const existingRecord: any = await new Promise((resolve) => {
      const getReq = store.get('session_state');
      getReq.onsuccess = () => resolve(getReq.result);
      getReq.onerror = () => resolve(null);
    });

    const existing = existingRecord as SessionState | null;

    const updatedState: SessionState = {
      toolId: state.toolId,
      fileName: state.fileName,
      fileType: state.fileType || existing?.fileType || 'application/pdf',
      fileLastModified: state.fileLastModified || existing?.fileLastModified || Date.now(),
      fileData: state.fileData || existing?.fileData || new ArrayBuffer(0),
      pageCount: state.pageCount ?? existing?.pageCount ?? 0,
      renderedPages: state.renderedPages || existing?.renderedPages || [],
      progress: state.progress ?? existing?.progress ?? 0,
      pendingData: state.pendingData !== undefined ? state.pendingData : existing?.pendingData,
      isCompleted: state.isCompleted ?? existing?.isCompleted ?? false,
      updatedAt: Date.now()
    };

    await new Promise<void>((resolve, reject) => {
      const putReq = store.put({ id: 'session_state', ...updatedState });
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
  } catch (err) {
    console.warn('Failed to save session state:', err);
  }
}

let pendingPageUpdates: { [pageIndex: number]: string } = {};
let pendingUpdateTimer: any = null;
let isSessionCleared = false;

/**
 * Incrementally updates rendered page thumbnails in session cache with debounced batching
 */
export async function updateSessionPage(
  fileName: string,
  pageIndex: number,
  dataUrl: string,
  totalPages: number,
  toolId?: string
): Promise<void> {
  if (isSessionCleared) return;
  pendingPageUpdates[pageIndex] = dataUrl;

  const flush = async () => {
    if (pendingUpdateTimer) {
      clearTimeout(pendingUpdateTimer);
      pendingUpdateTimer = null;
    }
    if (isSessionCleared || Object.keys(pendingPageUpdates).length === 0) {
      pendingPageUpdates = {};
      return;
    }
    const updates = { ...pendingPageUpdates };
    pendingPageUpdates = {};

    try {
      const db = await openDb();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);

      const record: any = await new Promise((resolve) => {
        const req = store.get('session_state');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      });

      if (record && record.fileName === fileName && !isSessionCleared) {
        const pages = record.renderedPages || new Array(totalPages).fill(null);
        Object.entries(updates).forEach(([idxStr, url]) => {
          pages[Number(idxStr)] = url;
        });

        const completedCount = pages.filter((p: string | null) => Boolean(p) && p !== 'FALLBACK_MAIN_THREAD').length;
        const progress = Math.round((completedCount / totalPages) * 100);

        record.renderedPages = pages;
        record.pageCount = totalPages;
        record.progress = progress;
        if (progress === 100) record.isCompleted = true;
        if (toolId) record.toolId = toolId;
        record.updatedAt = Date.now();

        await new Promise<void>((resolve, reject) => {
          const req = store.put(record);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
      }
    } catch (err) {
      console.warn('Failed to incrementally update session pages:', err);
    }
  };

  if (!pendingUpdateTimer) {
    pendingUpdateTimer = setTimeout(flush, 400);
  }
}

/**
 * Retrieves the stored session state from IndexedDB
 */
export async function getSessionState(): Promise<SessionState | null> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const record: any = await new Promise((resolve, reject) => {
      const req = store.get('session_state');
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e);
    });

    if (record && record.fileName && record.fileData && record.fileData.byteLength > 0) {
      return record as SessionState;
    }
  } catch (err) {
    console.warn('Failed to retrieve session state from IndexedDB:', err);
  }
  return null;
}

/**
 * Retrieves stored File object from active session state
 */
export async function getActiveFile(): Promise<File | null> {
  const session = await getSessionState();
  if (session && session.fileData) {
    return new File([session.fileData], session.fileName, {
      type: session.fileType || 'application/pdf',
      lastModified: session.fileLastModified || Date.now()
    });
  }
  return null;
}

/**
 * Clears stored active session state from IndexedDB
 */
export async function clearSessionState(): Promise<void> {
  isSessionCleared = true;
  if (pendingUpdateTimer) {
    clearTimeout(pendingUpdateTimer);
    pendingUpdateTimer = null;
  }
  pendingPageUpdates = {};
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    await new Promise<void>((resolve, reject) => {
      const req = store.delete('session_state');
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Failed to clear session state:', err);
  }
}

// Backward compatibility helpers
export async function saveActiveFile(file: File): Promise<void> {
  const arrayBuffer = await file.arrayBuffer();
  await saveSessionState({
    toolId: (sessionStorage.getItem('sanad_active_tool') || localStorage.getItem('sanad_active_tool')) || 'none',
    fileName: file.name,
    fileType: file.type,
    fileLastModified: file.lastModified,
    fileData: arrayBuffer
  });
}

export async function saveRenderedPages(fileName: string, pages: string[]): Promise<void> {
  const existing = await getSessionState();
  if (existing && existing.fileName === fileName) {
    await saveSessionState({
      toolId: existing.toolId,
      fileName,
      renderedPages: pages,
      progress: 100,
      isCompleted: true
    });
  }
}

export async function getRenderedPages(fileName: string): Promise<string[] | null> {
  const existing = await getSessionState();
  if (existing && existing.fileName === fileName && existing.renderedPages && existing.renderedPages.length > 0) {
    const validPages = existing.renderedPages.filter((p): p is string => Boolean(p) && p !== 'FALLBACK_MAIN_THREAD');
    if (validPages.length === existing.pageCount) {
      return validPages;
    }
  }
  return null;
}

export async function clearActiveFile(): Promise<void> {
  await clearSessionState();
}
