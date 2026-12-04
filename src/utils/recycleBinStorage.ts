import { DualStorageManager } from './secureStorageEngine';
import { ensurePersistentStorage } from './fileStorage';
import { SavedVaultFile, saveToVault } from './savedFilesVault';
import { CreatedPdfDocument, saveCreatedDoc } from './pdfCreatorStorage';
import * as pdfjsLib from 'pdfjs-dist';
import { initPdfWorker } from './pdfWorkerSetup';

initPdfWorker();

export interface TrashItem {
  id: string;
  originalId: string;
  sourceType: 'modified_vault' | 'pdf_creator';
  fileName: string;
  fileSize?: number;
  thumbnailUrl?: string;
  deletedAt: number;
  expiresAt: number; // deletedAt + 24 * 60 * 60 * 1000
  vaultData?: {
    toolId: string;
    toolNameAr: string;
    toolNameEn: string;
    fileSize: number;
    fileType: string;
    dataBuffer: ArrayBuffer;
    createdAt: number;
  };
  creatorDocData?: CreatedPdfDocument;
}

const TRASH_DB_NAME = 'HudhudMusnadRecycleBin';
const TRASH_STORE_PRIMARY = 'trashItems';
const TRASH_STORE_BACKUP = 'trashItems_BACKUP';

const trashStorageManager = new DualStorageManager(
  TRASH_DB_NAME,
  TRASH_STORE_PRIMARY,
  TRASH_STORE_BACKUP,
  2
);

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

/**
 * Extracts a lightweight thumbnail from PDF data buffer
 */
export async function extractPdfThumbnail(buffer: ArrayBuffer): Promise<string> {
  let pdfDoc: any = null;
  let canvas: HTMLCanvasElement | null = null;
  try {
    if (typeof window === 'undefined') return '';
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer.slice(0)),
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
    });
    pdfDoc = await loadingTask.promise;
    if (pdfDoc.numPages < 1) return '';
    const page = await pdfDoc.getPage(1);
    const viewport = page.getViewport({ scale: 0.35 });
    canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    await (page as any).render({ canvasContext: ctx, viewport, canvas } as any).promise;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    if (page.cleanup) page.cleanup();
    return dataUrl;
  } catch (err) {
    console.warn('Could not generate PDF thumbnail for trash:', err);
    return '';
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    if (pdfDoc && pdfDoc.destroy) {
      try { pdfDoc.destroy(); } catch {}
    }
  }
}

/**
 * Moves a saved vault file (modified file) into Recycle Bin
 */
export async function moveToTrashFromVault(file: SavedVaultFile, customThumbnail?: string): Promise<string> {
  try {
    await ensurePersistentStorage().catch(() => {});
    const now = Date.now();
    const id = `trash_vault_${now}_${Math.random().toString(36).slice(2, 7)}`;

    let thumbnail = customThumbnail || '';

    const trashItem: TrashItem = {
      id,
      originalId: file.id,
      sourceType: 'modified_vault',
      fileName: file.fileName,
      fileSize: file.fileSize,
      thumbnailUrl: thumbnail,
      deletedAt: now,
      expiresAt: now + TWENTY_FOUR_HOURS_MS,
      vaultData: {
        toolId: file.toolId,
        toolNameAr: file.toolNameAr,
        toolNameEn: file.toolNameEn,
        fileSize: file.fileSize,
        fileType: file.fileType,
        dataBuffer: file.dataBuffer,
        createdAt: file.createdAt
      }
    };

    // Save immediately so deletion is instant
    await trashStorageManager.saveItem(trashItem);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hudhud_trash_updated'));
    }

    // Generate thumbnail in background without blocking deletion
    if (!thumbnail && file.dataBuffer) {
      setTimeout(async () => {
        try {
          const bgThumb = await extractPdfThumbnail(file.dataBuffer);
          if (bgThumb) {
            trashItem.thumbnailUrl = bgThumb;
            await trashStorageManager.saveItem(trashItem);
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('hudhud_trash_updated'));
            }
          }
        } catch {}
      }, 20);
    }

    return id;
  } catch (err) {
    console.warn('Failed to move vault file to trash:', err);
    return '';
  }
}

/**
 * Moves a created PDF document from Creator Tool into Recycle Bin
 */
export async function moveToTrashFromCreator(doc: CreatedPdfDocument): Promise<string> {
  try {
    await ensurePersistentStorage().catch(() => {});
    const now = Date.now();
    const id = `trash_creator_${now}_${Math.random().toString(36).slice(2, 7)}`;

    const trashItem: TrashItem = {
      id,
      originalId: doc.id,
      sourceType: 'pdf_creator',
      fileName: doc.title || 'مستند PDF جديد',
      thumbnailUrl: doc.thumbnailUrl || '',
      deletedAt: now,
      expiresAt: now + TWENTY_FOUR_HOURS_MS,
      creatorDocData: doc
    };

    await trashStorageManager.saveItem(trashItem);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hudhud_trash_updated'));
    }

    return id;
  } catch (err) {
    console.warn('Failed to move creator doc to trash:', err);
    return '';
  }
}

/**
 * Automatically removes items that exceeded 24 hours
 */
export async function cleanupExpiredTrash(): Promise<void> {
  try {
    const items = await trashStorageManager.getAllItems<TrashItem>('deletedAt');
    const now = Date.now();
    for (const item of items) {
      if (now >= item.expiresAt) {
        await trashStorageManager.deleteItem(item.id);
      }
    }
  } catch (err) {
    console.warn('Failed to cleanup expired trash items:', err);
  }
}

/**
 * Gets all active trash items, automatically filtering and cleaning expired ones
 */
export async function getAllTrashItems(): Promise<TrashItem[]> {
  try {
    const items = await trashStorageManager.getAllItems<TrashItem>('deletedAt');
    const now = Date.now();
    const validItems: TrashItem[] = [];
    const expiredIds: string[] = [];

    for (const item of items) {
      if (now >= item.expiresAt) {
        expiredIds.push(item.id);
      } else {
        validItems.push(item);
      }
    }

    // Clean up expired items asynchronously
    if (expiredIds.length > 0) {
      setTimeout(async () => {
        for (const id of expiredIds) {
          await trashStorageManager.deleteItem(id).catch(() => {});
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('hudhud_trash_updated'));
        }
      }, 0);
    }

    return validItems.sort((a, b) => b.deletedAt - a.deletedAt);
  } catch (err) {
    console.warn('Failed to read items from trash:', err);
    return [];
  }
}

/**
 * Restores a trash item back to its original location
 */
export async function restoreTrashItem(id: string): Promise<{ success: boolean; target: 'modified_vault' | 'pdf_creator'; name: string }> {
  try {
    const item = await trashStorageManager.getItem<TrashItem>(id);
    if (!item) {
      return { success: false, target: 'modified_vault', name: '' };
    }

    if (item.sourceType === 'modified_vault' && item.vaultData) {
      await saveToVault(
        item.vaultData.dataBuffer,
        item.fileName,
        item.vaultData.toolId,
        item.vaultData.toolNameAr,
        item.vaultData.toolNameEn,
        item.vaultData.fileType
      );
    } else if (item.sourceType === 'pdf_creator' && item.creatorDocData) {
      await saveCreatedDoc(item.creatorDocData);
    }

    await trashStorageManager.deleteItem(id);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hudhud_trash_updated'));
      window.dispatchEvent(new CustomEvent('hudhud_vault_updated'));
      window.dispatchEvent(new CustomEvent('hudhud_creator_updated'));
    }

    return {
      success: true,
      target: item.sourceType,
      name: item.fileName
    };
  } catch (err) {
    console.error('Failed to restore trash item:', err);
    return { success: false, target: 'modified_vault', name: '' };
  }
}

/**
 * Permanently deletes a single item from the Recycle Bin
 */
export async function deletePermanently(id: string): Promise<boolean> {
  try {
    await trashStorageManager.deleteItem(id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hudhud_trash_updated'));
    }
    return true;
  } catch (err) {
    console.error('Failed to permanently delete trash item:', err);
    return false;
  }
}

/**
 * Clears all items permanently from the Recycle Bin
 */
export async function clearAllTrash(): Promise<void> {
  try {
    await trashStorageManager.clearAll();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hudhud_trash_updated'));
    }
  } catch (err) {
    console.error('Failed to clear trash:', err);
  }
}
