import type React from 'react';

export const PDF_INPUT_ACCEPT = '.pdf,application/pdf,application/x-pdf';
export const IMAGE_INPUT_ACCEPT = 'image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp';

const PDF_MIME_TYPES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/acrobat',
  'applications/vnd.pdf',
  'text/pdf',
  'text/x-pdf'
]);

const VALID_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif|bmp|svg|avif|heic|heif|ico|tiff?)$/i;

/**
 * Synchronously snapshots selected files from a file <input> onChange event
 * BEFORE any async work runs, then resets input.value so re-selecting the
 * same file after an error or clear always triggers onChange.
 */
export function extractFilesFromChangeEvent(
  e: React.ChangeEvent<HTMLInputElement>
): File[] {
  const input = e.target;
  const list = input?.files;
  const files = list && list.length > 0 ? Array.from(list) : [];
  try {
    if (input) {
      input.value = '';
    }
  } catch {
    // Some WebViews restrict resetting value during synthetic event dispatch
  }
  return files;
}

export function extractSingleFileFromChangeEvent(
  e: React.ChangeEvent<HTMLInputElement>
): File | null {
  const files = extractFilesFromChangeEvent(e);
  return files.length > 0 ? files[0] : null;
}

export function extractFilesFromDropEvent(e: React.DragEvent): File[] {
  const list = e.dataTransfer?.files;
  return list && list.length > 0 ? Array.from(list) : [];
}

/**
 * Reads a File/Blob slice or full ArrayBuffer with brief automatic retries
 * to handle transient Android Chrome content:// provider read locks.
 */
export async function readArrayBufferSafely(
  blob: Blob,
  maxAttempts = 3
): Promise<ArrayBuffer> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await blob.arrayBuffer();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 90));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Failed to read file bytes');
}

function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  // Search first 2048 bytes for "%PDF-" (0x25 0x50 0x44 0x46 0x2D)
  if (bytes.length < 5) return false;
  const limit = bytes.length - 5;
  for (let i = 0; i <= limit; i++) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 &&
      bytes[i + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
}

export function hasPdfMimeOrExt(file: File): boolean {
  const mime = (file.type || '').toLowerCase().trim();
  if (PDF_MIME_TYPES.has(mime)) return true;
  const name = (file.name || '').toLowerCase().trim();
  if (name.endsWith('.pdf')) return true;
  return false;
}

/**
 * Reliable PDF check for desktop & mobile browsers (Android Chrome often
 * reports file.type === "" or "application/octet-stream", or strips .pdf on
 * content:// URIs). Verifies MIME, .pdf extension, OR %PDF- magic bytes.
 */
export async function isPdfFile(file: File): Promise<boolean> {
  if (!file) return false;
  if (hasPdfMimeOrExt(file)) return true;

  // Reject obviously non-PDF MIME types like images/videos/audio unless named .pdf
  const mime = (file.type || '').toLowerCase().trim();
  if (
    mime &&
    mime !== 'application/octet-stream' &&
    mime !== 'binary/octet-stream' &&
    !mime.includes('pdf') &&
    (mime.startsWith('image/') ||
      mime.startsWith('video/') ||
      mime.startsWith('audio/') ||
      mime.startsWith('text/'))
  ) {
    return false;
  }

  try {
    const headerBuf = await readArrayBufferSafely(file.slice(0, 2048), 2);
    return hasPdfMagicHeader(new Uint8Array(headerBuf));
  } catch {
    return false;
  }
}

export function hasImageMimeOrExt(file: File): boolean {
  const mime = (file.type || '').toLowerCase().trim();
  if (mime.startsWith('image/')) return true;
  const name = (file.name || '').trim();
  if (VALID_IMAGE_EXTENSIONS.test(name)) return true;
  return false;
}

function hasImageMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return true;
  // GIF: 47 49 46 38
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return true;
  // BMP: 42 4D
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return true;
  // WEBP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

export async function isImageFile(file: File): Promise<boolean> {
  if (!file) return false;
  if (hasImageMimeOrExt(file)) return true;

  const mime = (file.type || '').toLowerCase().trim();
  if (mime && mime !== 'application/octet-stream' && mime !== 'binary/octet-stream') {
    return false;
  }

  try {
    const headerBuf = await readArrayBufferSafely(file.slice(0, 64), 2);
    return hasImageMagicHeader(new Uint8Array(headerBuf));
  } catch {
    return false;
  }
}
