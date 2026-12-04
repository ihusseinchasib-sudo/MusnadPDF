import { DualStorageManager } from './secureStorageEngine';
import { ensurePersistentStorage } from './fileStorage';

export interface SavedVaultFile {
  id: string;
  fileName: string;
  toolId: string;
  toolNameAr: string;
  toolNameEn: string;
  createdAt: number;
  fileSize: number;
  fileType: string;
  dataBuffer: ArrayBuffer;
}

export interface VaultStorageStats {
  totalFiles: number;
  totalBytes: number;
  isPersisted: boolean;
  quotaBytes?: number;
  usageBytes?: number;
}

const VAULT_DB_NAME = 'HudhudMusnadPdfVault';
const VAULT_STORE_PRIMARY = 'savedOutputFiles';
const VAULT_STORE_BACKUP = 'savedOutputFiles_BACKUP';

const vaultStorageManager = new DualStorageManager(
  VAULT_DB_NAME,
  VAULT_STORE_PRIMARY,
  VAULT_STORE_BACKUP,
  2
);

/**
 * Saves a generated or processed file into IndexedDB dual-backup persistent storage with E2E encryption
 */
export async function saveToVault(
  data: Blob | File | ArrayBuffer,
  fileName: string,
  toolId: string,
  toolNameAr: string,
  toolNameEn: string,
  mimeType?: string
): Promise<string> {
  try {
    // Ensure persistent storage is active
    await ensurePersistentStorage().catch(() => {});

    const isCreateTool = toolId === 'create_pdf' || toolId === 'create';
    if (!isCreateTool && typeof localStorage !== 'undefined') {
      const autoSave = localStorage.getItem('musnad_auto_save_modified');
      if (autoSave === 'false') {
        return '';
      }
    }

    let buffer: ArrayBuffer;
    let fileType = mimeType || 'application/pdf';

    if (data instanceof ArrayBuffer) {
      buffer = data;
    } else if (data && typeof (data as any).arrayBuffer === 'function') {
      buffer = await (data as Blob).arrayBuffer();
      if ((data as Blob).type) fileType = (data as Blob).type;
    } else {
      return '';
    }

    const id = `vault_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const record: SavedVaultFile = {
      id,
      fileName: fileName || 'document.pdf',
      toolId: toolId || 'general',
      toolNameAr: toolNameAr || 'معالجة PDF',
      toolNameEn: toolNameEn || 'PDF Tool',
      createdAt: Date.now(),
      fileSize: buffer.byteLength,
      fileType: fileType,
      dataBuffer: buffer
    };

    // Keep up to 100 files in permanent vault storage with O(1) count check
    try {
      const count = await vaultStorageManager.getItemCount();
      if (count >= 100) {
        const allMetas = await getAllVaultFiles(false);
        const oldestFiles = allMetas.slice(90);
        for (const oldFile of oldestFiles) {
          await deleteVaultFile(oldFile.id);
        }
      }
    } catch {}

    await vaultStorageManager.saveItem(record);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hudhud_vault_updated'));
    }

    return id;
  } catch (err) {
    console.warn('Failed to save file to local encrypted vault:', err);
    return '';
  }
}

/**
 * Retrieves all saved files from dual storage vault with auto backup recovery
 * @param includeBuffer If false, omits heavy dataBuffer for ultra-fast listings with zero memory bloat
 */
export async function getAllVaultFiles(includeBuffer: boolean = true): Promise<SavedVaultFile[]> {
  try {
    const records = await vaultStorageManager.getAllItems<SavedVaultFile>('createdAt', includeBuffer);
    return records.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch (err) {
    console.warn('Failed to read files from vault dual storage:', err);
    return [];
  }
}

/**
 * Retrieves a single vault file by ID including its full binary dataBuffer
 */
export async function getVaultFile(id: string): Promise<SavedVaultFile | null> {
  try {
    return await vaultStorageManager.getItem<SavedVaultFile>(id);
  } catch (err) {
    console.warn(`Failed to retrieve vault file ${id}:`, err);
    return null;
  }
}

/**
 * Fast O(1) count of saved files in vault without loading any data into RAM
 */
export async function getVaultFilesCount(): Promise<number> {
  try {
    return await vaultStorageManager.getItemCount();
  } catch {
    return 0;
  }
}

/**
 * Gets storage statistics and persistence quota without loading heavy buffers
 */
export async function getVaultStorageStats(): Promise<VaultStorageStats> {
  const files = await getAllVaultFiles(false);
  const totalBytes = files.reduce((acc, f) => acc + (f.fileSize || 0), 0);
  let isPersisted = false;
  let quotaBytes: number | undefined;
  let usageBytes: number | undefined;

  if (typeof navigator !== 'undefined' && navigator.storage) {
    try {
      if (navigator.storage.persisted) {
        isPersisted = await navigator.storage.persisted();
      }
      if (navigator.storage.estimate) {
        const estimate = await navigator.storage.estimate();
        quotaBytes = estimate.quota;
        usageBytes = estimate.usage;
      }
    } catch {}
  }

  return {
    totalFiles: files.length,
    totalBytes,
    isPersisted,
    quotaBytes,
    usageBytes
  };
}

/**
 * Deletes a single file from primary and backup vault stores completely
 */
export async function deleteVaultFile(id: string): Promise<void> {
  try {
    await vaultStorageManager.deleteItem(id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hudhud_vault_updated'));
    }
  } catch (err) {
    console.warn(`Failed to delete vault file ${id}:`, err);
  }
}

/**
 * Clears all saved files from primary and backup vault stores
 */
export async function clearVaultFiles(): Promise<void> {
  try {
    await vaultStorageManager.clearAll();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hudhud_vault_updated'));
    }
  } catch (err) {
    console.warn('Failed to clear vault files:', err);
  }
}
