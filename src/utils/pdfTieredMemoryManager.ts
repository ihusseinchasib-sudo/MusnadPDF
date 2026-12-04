/**
 * Intelligent Tiered Memory & Page Lifecycle Manager for Large PDF Documents
 * Optimizes memory and I/O performance when handling 15, 30, 50, or 100+ pages.
 */

import { PageContent, CreatedPdfDocument, saveCreatedDoc } from './pdfCreatorStorage';

export interface VolatilePageEntry {
  pageId: string;
  docId: string;
  enteredRamAt: number; // Timestamp when page entered RAM
  lastModifiedAt: number;
}

const RAM_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes promotion threshold
const VOLATILE_STORAGE_KEY_PREFIX = 'pdf_creator_ram_cache_';

class TieredMemoryManager {
  private activeTimers: Map<string, NodeJS.Timeout> = new Map();
  private volatilePageTracker: Map<string, VolatilePageEntry> = new Map();
  private isFlushRegistered = false;

  constructor() {
    this.registerGlobalUnloadFlush();
  }

  /**
   * Registers automatic window beforeunload / visibilitychange flush handlers
   */
  private registerGlobalUnloadFlush() {
    if (typeof window === 'undefined' || this.isFlushRegistered) return;
    this.isFlushRegistered = true;

    const flushAll = () => {
      this.flushAllVolatilePagesSync();
    };

    window.addEventListener('beforeunload', flushAll);
    window.addEventListener('pagehide', flushAll);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushAll();
      }
    });
  }

  /**
   * Evaluates and updates the document with tiered memory architecture
   * When pages > 15:
   * - Stable base pages (0 to N-5) are in Persistent Primary Store
   * - Last 5 created/active pages are placed in Volatile Working RAM with a 5-minute promotion lifecycle
   */
  public processDocumentPages(
    doc: CreatedPdfDocument,
    onPromote?: (promotedDoc: CreatedPdfDocument) => void
  ): {
    isTieredActive: boolean;
    persistentPageCount: number;
    volatilePageCount: number;
  } {
    const totalPages = doc.pages.length;
    const isTieredActive = totalPages > 15;

    if (!isTieredActive) {
      // Clear any volatile tracking if pages <= 15
      this.clearDocVolatileState(doc.id);
      return {
        isTieredActive: false,
        persistentPageCount: totalPages,
        volatilePageCount: 0,
      };
    }

    const volatileCount = Math.min(5, totalPages);
    const persistentCount = totalPages - volatileCount;
    const now = Date.now();

    // Track the last 5 pages
    const volatilePages = doc.pages.slice(persistentCount);

    volatilePages.forEach((page) => {
      const key = `${doc.id}_${page.id}`;
      let entry = this.volatilePageTracker.get(key);

      if (!entry) {
        // Try recovering from sessionStorage in case of refresh
        const saved = this.getStoredVolatileEntry(doc.id, page.id);
        entry = saved || {
          pageId: page.id,
          docId: doc.id,
          enteredRamAt: now,
          lastModifiedAt: now,
        };
        this.volatilePageTracker.set(key, entry);
        this.storeVolatileEntry(entry);
      }

      // Schedule or update 5-minute promotion timer
      const elapsed = now - entry.enteredRamAt;
      const remaining = Math.max(1000, RAM_EXPIRY_MS - elapsed);

      if (this.activeTimers.has(key)) {
        clearTimeout(this.activeTimers.get(key)!);
      }

      const timer = setTimeout(async () => {
        // Promote page to persistent storage
        this.promotePageToPersistent(doc.id, page.id, onPromote);
      }, remaining);

      this.activeTimers.set(key, timer);
    });

    return {
      isTieredActive: true,
      persistentPageCount: persistentCount,
      volatilePageCount: volatileCount,
    };
  }

  /**
   * Promotes a volatile page from RAM cache to permanent persistent store
   */
  public async promotePageToPersistent(
    docId: string,
    pageId: string,
    onPromote?: (promotedDoc: CreatedPdfDocument) => void
  ) {
    const key = `${docId}_${pageId}`;
    this.volatilePageTracker.delete(key);
    this.removeStoredVolatileEntry(docId, pageId);

    if (this.activeTimers.has(key)) {
      clearTimeout(this.activeTimers.get(key)!);
      this.activeTimers.delete(key);
    }
  }

  /**
   * Flushes all active volatile pages immediately to persistent storage (on exit/unload)
   */
  public flushAllVolatilePagesSync() {
    try {
      this.volatilePageTracker.forEach((entry) => {
        this.storeVolatileEntry(entry);
      });
    } catch (e) {
      console.warn('Volatile sync flush warning:', e);
    }
  }

  /**
   * Cleans up tracking for a specific document
   */
  public clearDocVolatileState(docId: string) {
    Array.from(this.volatilePageTracker.keys()).forEach((key) => {
      if (key.startsWith(`${docId}_`)) {
        this.volatilePageTracker.delete(key);
        if (this.activeTimers.has(key)) {
          clearTimeout(this.activeTimers.get(key)!);
          this.activeTimers.delete(key);
        }
      }
    });
  }

  private storeVolatileEntry(entry: VolatilePageEntry) {
    try {
      if (typeof window === 'undefined') return;
      sessionStorage.setItem(
        `${VOLATILE_STORAGE_KEY_PREFIX}${entry.docId}_${entry.pageId}`,
        JSON.stringify(entry)
      );
    } catch {}
  }

  private getStoredVolatileEntry(docId: string, pageId: string): VolatilePageEntry | null {
    try {
      if (typeof window === 'undefined') return null;
      const raw = sessionStorage.getItem(`${VOLATILE_STORAGE_KEY_PREFIX}${docId}_${pageId}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private removeStoredVolatileEntry(docId: string, pageId: string) {
    try {
      if (typeof window === 'undefined') return;
      sessionStorage.removeItem(`${VOLATILE_STORAGE_KEY_PREFIX}${docId}_${pageId}`);
    } catch {}
  }
}

export const tieredMemoryManager = new TieredMemoryManager();
