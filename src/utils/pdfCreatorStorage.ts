import { DualStorageManager } from './secureStorageEngine';
import { ensurePersistentStorage } from './fileStorage';

export type NumberStyle = 'latin' | 'arabic_indic';
export type NumberFormatType = 'number_only' | 'page_x' | 'x_of_y' | 'page_x_of_y';

export interface PageNumberingConfig {
  enabled: boolean;
  position: string; // 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left' | 'middle-right' | 'middle-left' | 'custom'
  xPercent: number;
  yPercent: number;
  numberStyle: NumberStyle;
  format: NumberFormatType;
  startNumber: number;
  startPage: number; // 1-indexed (e.g. 1 means start at page 1, 2 means start at page 2)
  fontSize: number;
  fontColor: string;
  fontFamily?: string;
}

export interface PageContent {
  id: string;
  htmlContent: string;
  drawingDataUrl?: string; // Data URL for freehand drawing layer
  backgroundColor?: string;
  backgroundImageUrl?: string;
}

export interface CreatedPdfDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  pageSizeId: string;
  widthMm: number;
  heightMm: number;
  orientation: 'portrait' | 'landscape';
  marginsMm: number;
  fontFamily: string;
  paperColorType?: 'white' | 'black' | 'custom_image';
  paperBgImage?: string;
  pages: PageContent[];
  thumbnailUrl?: string;
  author?: string;
  showPageNumbers?: boolean;
  numberingConfig?: PageNumberingConfig;
}

const CREATOR_DB_NAME = 'SanadPdfCreatorStorage';
const CREATOR_STORE_PRIMARY = 'createdDocuments';
const CREATOR_STORE_BACKUP = 'createdDocuments_BACKUP';

const creatorStorageManager = new DualStorageManager(
  CREATOR_DB_NAME,
  CREATOR_STORE_PRIMARY,
  CREATOR_STORE_BACKUP,
  2
);

/**
 * Retrieves all user-created documents sorted by last updated date with E2E decryption & backup recovery
 */
export async function getAllCreatedDocs(): Promise<CreatedPdfDocument[]> {
  try {
    const docs = await creatorStorageManager.getAllItems<CreatedPdfDocument>('updatedAt');
    return docs.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch (err) {
    console.warn('Failed to read created PDF documents from dual storage engine:', err);
    return [];
  }
}

/**
 * Retrieves a single created document by ID
 */
export async function getCreatedDocById(id: string): Promise<CreatedPdfDocument | null> {
  try {
    return await creatorStorageManager.getItem<CreatedPdfDocument>(id);
  } catch (err) {
    console.warn(`Failed to retrieve created PDF document ${id}:`, err);
    return null;
  }
}

/**
 * Saves or updates a created document to both primary and hidden backup stores encrypted
 */
export async function saveCreatedDoc(doc: CreatedPdfDocument): Promise<void> {
  try {
    await ensurePersistentStorage().catch(() => {});
    const updatedDoc: CreatedPdfDocument = {
      ...doc,
      updatedAt: Date.now()
    };
    await creatorStorageManager.saveItem(updatedDoc);
  } catch (err) {
    console.warn('Failed to save created PDF document:', err);
  }
}

/**
 * Deletes a created document by ID from primary and backup copies upon user confirmation
 */
export async function deleteCreatedDoc(id: string): Promise<void> {
  try {
    await creatorStorageManager.deleteItem(id);
  } catch (err) {
    console.warn(`Failed to delete created PDF document ${id}:`, err);
  }
}

/**
 * Duplicates a created document with a new ID
 */
export async function duplicateCreatedDoc(id: string, newTitleSuffix: string = ' (نسخة)'): Promise<CreatedPdfDocument | null> {
  const original = await getCreatedDocById(id);
  if (!original) return null;

  const newDoc: CreatedPdfDocument = {
    ...original,
    id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: `${original.title}${newTitleSuffix}`,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  await saveCreatedDoc(newDoc);
  return newDoc;
}
