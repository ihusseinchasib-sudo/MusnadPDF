import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { saveSessionState, updateSessionPage } from './fileStorage';
import { initPdfWorker } from './pdfWorkerSetup';
import { readArrayBufferSafely } from './fileUploadHelper';

// Initialize local PDF.js worker without third-party CDN dependency
initPdfWorker();

/**
 * Safe wrapper around pdfjsLib.getDocument that retries in inline mode if worker loading fails
 * and automatically normalizes input parameters (ArrayBuffer, TypedArray, Blob, URL string, or object)
 */
export async function loadPdfWithFallback(params: any): Promise<any> {
  initPdfWorker();

  let finalParams: any = params;

  if (params instanceof ArrayBuffer) {
    finalParams = {
      data: new Uint8Array(params),
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      disableAutoFetch: false,
      disableStream: true
    };
  } else if (ArrayBuffer.isView(params)) {
    finalParams = {
      data: params,
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      disableAutoFetch: false,
      disableStream: true
    };
  } else if (typeof Blob !== 'undefined' && params instanceof Blob) {
    const arrayBuffer = await readArrayBufferSafely(params);
    finalParams = {
      data: new Uint8Array(arrayBuffer),
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      disableAutoFetch: false,
      disableStream: true
    };
  } else if (typeof params === 'string') {
    finalParams = {
      url: params,
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/'
    };
  } else if (params && typeof params === 'object') {
    if (!params.data && !params.url && !params.range) {
      if (params.buffer instanceof ArrayBuffer) {
        finalParams = {
          ...params,
          data: new Uint8Array(params.buffer),
          cMapUrl: params.cMapUrl || '/cmaps/',
          cMapPacked: params.cMapPacked ?? true,
          standardFontDataUrl: params.standardFontDataUrl || '/standard_fonts/'
        };
      }
    } else {
      finalParams = {
        cMapUrl: '/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/standard_fonts/',
        ...params
      };
    }
  }

  try {
    const loadingTask = pdfjsLib.getDocument(finalParams);
    return await loadingTask.promise;
  } catch (err: any) {
    const msg = String(err?.message || err || '').toLowerCase();
    if (msg.includes('worker') || msg.includes('fake') || msg.includes('dynamically imported')) {
      console.warn('PDF.js worker setup notice, falling back to inline mode:', err);
      pdfjsLib.GlobalWorkerOptions.workerSrc = '';
      const fallbackTask = pdfjsLib.getDocument(finalParams);
      return await fallbackTask.promise;
    }
    throw err;
  }
}

/**
 * Format bytes to readable size
 */
export function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Generates a thumbnail image from the first page of a PDF file
 */
export async function generatePDFThumbnail(file: File): Promise<string> {
  let pdf: any = null;
  try {
    const arrayBuffer = await file.arrayBuffer();
    pdf = await loadPdfWithFallback({ 
      data: new Uint8Array(arrayBuffer),
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      disableAutoFetch: false,
      disableStream: true
    });
    if (pdf.numPages === 0) {
      throw new Error('PDF has no pages');
    }
    const page = await pdf.getPage(1);
    const unscaledViewport = page.getViewport({ scale: 1.0 });
    const scale = Math.min(1.0, 360 / unscaledViewport.width);
    const viewport = page.getViewport({ scale });
    
    // Create offscreen canvas to render the page
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not get 2D context');
    }
    
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    
    const renderContext = {
      canvasContext: context,
      viewport: viewport,
      canvas: canvas
    };
    
    await page.render(renderContext).promise;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    canvas.width = 0;
    canvas.height = 0;
    if (page.cleanup) page.cleanup();
    return dataUrl;
  } catch (error) {
    console.error('Error generating PDF thumbnail, using elegant placeholder:', error);
    return createPlaceholderSvg('PDF');
  } finally {
    if (pdf && pdf.destroy) {
      try { pdf.destroy(); } catch {}
    }
  }
}

/**
 * Simple SVG placeholder creator
 */
export function createPlaceholderSvg(text: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 220" width="100%" height="100%" style="background:#f1f5f9;border-radius:6px;border:1px solid #cbd5e1;">
    <rect width="160" height="220" rx="6" fill="#f8fafc" />
    <path d="M110 0 L160 50 L160 220 L0 220 L0 0 Z" fill="#f1f5f9" />
    <path d="M110 0 L110 50 L160 50 Z" fill="#cbd5e1" />
    <text x="80" y="120" font-family="system-ui, sans-serif" font-size="20" font-weight="bold" fill="#606c38" text-anchor="middle">${text}</text>
    <rect x="25" y="150" width="110" height="8" rx="4" fill="#cbd5e1" />
    <rect x="25" y="166" width="80" height="8" rx="4" fill="#e2e8f0" />
    <rect x="25" y="182" width="95" height="8" rx="4" fill="#e2e8f0" />
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Extract PDF version from the file header
 */
export async function getPdfVersion(file: File): Promise<string | null> {
  try {
    const blobSlice = file.slice(0, 32);
    const text = await blobSlice.text();
    const match = text.match(/%PDF-(\d+\.\d+)/);
    return match ? `PDF v${match[1]}` : null;
  } catch {
    return null;
  }
}

export interface PDFValidationResult {
  valid: boolean;
  version: string | null;
  isPasswordProtected: boolean;
  isCorrupted: boolean;
  error?: string;
}

/**
 * Validates a PDF file (checks if password protected, corrupted or valid)
 */
export async function validatePDFFile(file: File): Promise<PDFValidationResult> {
  initPdfWorker();
  const version = await getPdfVersion(file);
  let blobUrl = '';
  try {
    blobUrl = URL.createObjectURL(file);
    
    // Check with pdfjsLib using local cMap & font resources
    let doc: any = null;
    try {
      doc = await loadPdfWithFallback({ 
        url: blobUrl,
        cMapUrl: '/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/standard_fonts/'
      });
      return {
        valid: true,
        version,
        isPasswordProtected: false,
        isCorrupted: false
      };
    } catch (pdfjsError: any) {
      const errMsg = (pdfjsError?.message || pdfjsError?.name || '').toLowerCase();
      const isPassword = errMsg.includes('password') || errMsg.includes('decrypt') || errMsg.includes('encrypt') || pdfjsError?.name === 'PasswordException';
      if (isPassword) {
        return {
          valid: false,
          version,
          isPasswordProtected: true,
          isCorrupted: false,
          error: `الملف محمي بكلمة مرور (إصدار ${version || 'غير معروف'}). يرجى إلغاء التشفير أو إزالة الحماية أولاً.`
        };
      }
      
      // Fallback check with pdf-lib to ensure valid PDFs are never falsely marked corrupted
      try {
        const arrayBuffer = await readArrayBufferSafely(file);
        const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
        if (pdfDoc.isEncrypted) {
          return {
            valid: false,
            version,
            isPasswordProtected: true,
            isCorrupted: false,
            error: `الملف محمي بكلمة مرور (إصدار ${version || 'غير معروف'}). يرجى إلغاء التشفير أو إزالة الحماية أولاً.`
          };
        }
        return {
          valid: true,
          version,
          isPasswordProtected: false,
          isCorrupted: false
        };
      } catch (pdfLibErr: any) {
        const libErrMsg = (pdfLibErr?.message || '').toLowerCase();
        if (libErrMsg.includes('encrypted') || libErrMsg.includes('password')) {
          return {
            valid: false,
            version,
            isPasswordProtected: true,
            isCorrupted: false,
            error: `الملف محمي بكلمة مرور (إصدار ${version || 'غير معروف'}). يرجى إلغاء التشفير أو إزالة الحماية أولاً.`
          };
        }
        throw pdfLibErr;
      }
    } finally {
      if (doc && doc.destroy) {
        try { doc.destroy(); } catch {}
      }
    }
  } catch (error: any) {
    console.error('Validation error for file:', file.name, error);
    const errMsg = (error?.message || error?.name || '').toLowerCase();
    const isPassword = errMsg.includes('password') || errMsg.includes('decrypt') || errMsg.includes('encrypt') || error?.name === 'PasswordException' || error?.message?.includes('encrypted');
    
    if (isPassword) {
      return {
        valid: false,
        version,
        isPasswordProtected: true,
        isCorrupted: false,
        error: `الملف محمي بكلمة مرور (إصدار ${version || 'غير معروف'}). يرجى إلغاء التشفير أو إزالة الحماية أولاً.`
      };
    }
    
    return {
      valid: false,
      version,
      isPasswordProtected: false,
      isCorrupted: true,
      error: 'عذراً، هذا الملف يبدو تالفاً أو غير صالح كبنية ملف PDF سليمة.'
    };
  } finally {
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
    }
  }
}

export interface PDFProcessResult {
  valid: boolean;
  version: string | null;
  pageCount: number;
  thumbnailUrl: string | null;
  isPasswordProtected: boolean;
  isCorrupted: boolean;
  error?: string;
}

/**
 * Validates, counts pages, and generates a thumbnail for a PDF in ONE single pass.
 * This is extremely memory-safe, fast, and avoids freezing/lagging on large files.
 */
export async function processAndValidatePDF(file: File): Promise<PDFProcessResult> {
  initPdfWorker();
  const version = await getPdfVersion(file);
  let pdf: any = null;
  try {
    const arrayBuffer = await readArrayBufferSafely(file);
    pdf = await loadPdfWithFallback({ 
      data: new Uint8Array(arrayBuffer),
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      disableAutoFetch: false,
      disableStream: true
    });
    
    const pageCount = pdf.numPages;
    let thumbnailUrl: string | null = null;
    
    if (pageCount > 0) {
      try {
        const page = await pdf.getPage(1);
        const unscaledViewport = page.getViewport({ scale: 1.0 });
        const scale = Math.min(1.0, 360 / unscaledViewport.width);
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (context) {
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          
          const renderContext = {
            canvasContext: context,
            viewport: viewport,
            canvas: canvas
          };
          
          await page.render(renderContext).promise;
          thumbnailUrl = canvas.toDataURL('image/jpeg', 0.85);
          canvas.width = 0;
          canvas.height = 0;
        }
        if (page.cleanup) page.cleanup();
      } catch (thumbError) {
        console.error('Failed to render thumbnail inside processAndValidatePDF:', thumbError);
        thumbnailUrl = createPlaceholderSvg('PDF');
      }
    } else {
      thumbnailUrl = createPlaceholderSvg('PDF');
    }
    
    return {
      valid: true,
      version,
      pageCount,
      thumbnailUrl,
      isPasswordProtected: false,
      isCorrupted: false
    };
  } catch (error: any) {
    console.error('Validation/processing error for file:', file.name, error);
    const errMsg = (error?.message || error?.name || '').toLowerCase();
    const isPassword = errMsg.includes('password') || errMsg.includes('decrypt') || errMsg.includes('encrypt') || error?.name === 'PasswordException';
    
    if (isPassword) {
      return {
        valid: false,
        version,
        pageCount: 0,
        thumbnailUrl: createPlaceholderSvg('مغلق'),
        isPasswordProtected: true,
        isCorrupted: false,
        error: `الملف محمي بكلمة مرور (إصدار ${version || 'غير معروف'}). يرجى إلغاء التشفير أو إزالة الحماية أولاً.`
      };
    }
    
    return {
      valid: false,
      version,
      pageCount: 0,
      thumbnailUrl: createPlaceholderSvg('تالف'),
      isPasswordProtected: false,
      isCorrupted: true,
      error: 'عذراً، هذا الملف يبدو تالفاً أو غير صالح كبنية ملف PDF سليمة.'
    };
  } finally {
    if (pdf && pdf.destroy) {
      try { pdf.destroy(); } catch {}
    }
  }
}

/**
 * Get total number of pages in a PDF file
 */
export async function getPDFPageCount(file: File): Promise<number> {
  initPdfWorker();
  let blobUrl = '';
  let pdf: any = null;
  try {
    blobUrl = URL.createObjectURL(file);
    pdf = await loadPdfWithFallback({ 
      url: blobUrl,
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      disableAutoFetch: false,
      disableStream: true
    });
    return pdf.numPages;
  } catch (error) {
    console.error('Error getting page count:', error);
    // Let's try pdf-lib as a fallback
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      return pdfDoc.getPageCount();
    } catch (e) {
      console.error('pdf-lib page count fallback failed too:', e);
      return 1;
    }
  } finally {
    if (pdf && pdf.destroy) {
      try { pdf.destroy(); } catch {}
    }
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
    }
  }
}

/**
 * Merges multiple PDF files into one in the specified order
 */
export async function mergePDFs(files: File[]): Promise<Blob> {
  const mergedPdf = await PDFDocument.create();
  
  for (const file of files) {
    try {
      const arrayBuffer = await readArrayBufferSafely(file);
      const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      const copiedPages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
      copiedPages.forEach((page) => mergedPdf.addPage(page));
    } catch (err: any) {
      console.error(`Error loading file for merge: ${file.name}`, err);
      throw new Error(`تعذر قراءة الملف "${file.name}". يرجى التأكد من أنه سليم وغير محمي بكلمة مرور.`);
    }
  }
  
  mergedPdf.setProducer('MusnadPDF');
  mergedPdf.setCreator('MusnadPDF');
  const mergedPdfBytes = await mergedPdf.save();
  return new Blob([mergedPdfBytes], { type: 'application/pdf' });
}

/**
 * Splits a PDF file into two halves (Part 1 and Part 2) based on pages
 */
export async function splitPDFEqually(file: File): Promise<{ file1: Blob; file2: Blob }> {
  const arrayBuffer = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  
  if (totalPages < 2) {
    throw new Error('الملف يحتوي على صفحة واحدة فقط، لا يمكن تقسيمه بالتساوي.');
  }
  
  const midPoint = Math.floor(totalPages / 2);
  
  const pdf1 = await PDFDocument.create();
  const pdf2 = await PDFDocument.create();
  
  const indices1 = Array.from({ length: midPoint }, (_, i) => i);
  const indices2 = Array.from({ length: totalPages - midPoint }, (_, i) => midPoint + i);
  
  const pages1 = await pdf1.copyPages(srcDoc, indices1);
  const pages2 = await pdf2.copyPages(srcDoc, indices2);
  
  pages1.forEach((page) => pdf1.addPage(page));
  pages2.forEach((page) => pdf2.addPage(page));
  
  const bytes1 = await pdf1.save();
  const bytes2 = await pdf2.save();
  
  return {
    file1: new Blob([bytes1], { type: 'application/pdf' }),
    file2: new Blob([bytes2], { type: 'application/pdf' })
  };
}

/**
 * Splits a PDF file at a specific page.
 * Part 1 contains pages 1 to splitPage.
 * Part 2 contains pages splitPage + 1 to N.
 */
export async function splitPDFAtPage(file: File, splitPage: number): Promise<{ file1: Blob; file2: Blob }> {
  const arrayBuffer = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  
  if (splitPage < 1 || splitPage >= totalPages) {
    throw new Error(`الصفحة المحددة يجب أن تكون بين 1 و ${totalPages - 1}.`);
  }
  
  const pdf1 = await PDFDocument.create();
  const pdf2 = await PDFDocument.create();
  
  const indices1 = Array.from({ length: splitPage }, (_, i) => i);
  const indices2 = Array.from({ length: totalPages - splitPage }, (_, i) => splitPage + i);
  
  const pages1 = await pdf1.copyPages(srcDoc, indices1);
  const pages2 = await pdf2.copyPages(srcDoc, indices2);
  
  pages1.forEach((page) => pdf1.addPage(page));
  pages2.forEach((page) => pdf2.addPage(page));
  
  const bytes1 = await pdf1.save();
  const bytes2 = await pdf2.save();
  
  return {
    file1: new Blob([bytes1], { type: 'application/pdf' }),
    file2: new Blob([bytes2], { type: 'application/pdf' })
  };
}

/**
 * Extracts a specific inclusive 1-based page range [fromPage, toPage] into a new PDF file.
 */
export async function splitPDFByRange(file: File, fromPage: number, toPage: number): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();

  if (
    !Number.isInteger(fromPage) ||
    !Number.isInteger(toPage) ||
    fromPage < 1 ||
    toPage > totalPages ||
    fromPage > toPage
  ) {
    throw new Error(`نطاق الصفحات يجب أن يكون بين 1 و ${totalPages}.`);
  }

  const destDoc = await PDFDocument.create();
  const indices = Array.from({ length: toPage - fromPage + 1 }, (_, i) => fromPage - 1 + i);
  const copiedPages = await destDoc.copyPages(srcDoc, indices);
  copiedPages.forEach((page) => destDoc.addPage(page));

  const bytes = await destDoc.save();
  return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * Splits each page of a PDF down the middle vertically (usually for scanned double-page spreads).
 * Produces a single output PDF where each original page is converted into two pages (left half and right half).
 */
export async function splitEachPageInHalf(file: File): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  
  const destDoc = await PDFDocument.create();
  
  for (let i = 0; i < totalPages; i++) {
    // We copy the same page twice to crop them separately
    const [page1] = await destDoc.copyPages(srcDoc, [i]);
    const [page2] = await destDoc.copyPages(srcDoc, [i]);
    
    const cropBox = (page1 as any).getCropBox?.() || (page1 as any).getMediaBox?.() || { x: 0, y: 0, ...page1.getSize() };
    const originX = cropBox.x || 0;
    const originY = cropBox.y || 0;
    const boxWidth = cropBox.width || page1.getSize().width;
    const boxHeight = cropBox.height || page1.getSize().height;
    const halfWidth = boxWidth / 2;
    
    // Left half: x from originX to originX + halfWidth
    page1.setCropBox(originX, originY, halfWidth, boxHeight);
    
    // Right half: x from originX + halfWidth to originX + boxWidth
    page2.setCropBox(originX + halfWidth, originY, halfWidth, boxHeight);
    
    destDoc.addPage(page1);
    destDoc.addPage(page2);
  }
  
  const bytes = await destDoc.save();
  return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * Renders all pages of a PDF to compressed JPEG data URLs using Web Workers, streaming chunks, and memory safety.
 * Extremely fast, crisp, resilient against browser background throttling and large files (>5MB - 100MB+).
 */
export async function renderAllPDFPages(
  file: File,
  onProgress?: (current: number, total: number, percentage?: number) => void,
  existingPages: (string | null)[] = [],
  toolId: string = 'none'
): Promise<string[]> {
  // Load ArrayBuffer ONCE into memory for full caching across Worker and Main Thread Fallback
  const cachedBuffer = await readArrayBufferSafely(file);

  // Unified Monotonic Progress Lock Guard to prevent resets back to 0%
  let maxReportedPct = 0;
  let isLockedAt100 = false;

  const guardedOnProgress = (current: number, total: number, rawPct?: number) => {
    if (!onProgress) return;
    if (isLockedAt100) {
      onProgress(total, total, 100);
      return;
    }

    const calculatedPct = rawPct ?? (total > 0 ? Math.round((current / total) * 100) : 0);
    if (calculatedPct > maxReportedPct) {
      maxReportedPct = calculatedPct;
    }

    if (maxReportedPct >= 100) {
      isLockedAt100 = true;
      maxReportedPct = 100;
    }

    onProgress(current, total, maxReportedPct);
  };

  // Attempt rendering via Web Worker if OffscreenCanvas is available
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    try {
      const renderWorker = new Worker(new URL('./pdfRender.worker.ts', import.meta.url), { type: 'module' });
      const workerBuffer = cachedBuffer.slice(0); // Pass isolated clone to worker to preserve main-thread buffer

      return await new Promise<string[]>((resolve, reject) => {
        let needsMainThreadFallback = false;

        renderWorker.onmessage = async (e: MessageEvent) => {
          const { type, payload } = e.data;

          if (type === 'render_progress') {
            const { current, total, percentage, pageIndex, dataUrl } = payload;

            // Stream page thumbnail directly into IndexedDB session storage
            if (dataUrl && dataUrl !== 'FALLBACK_MAIN_THREAD' && pageIndex !== undefined) {
              updateSessionPage(file.name, pageIndex, dataUrl, total, toolId).catch(() => {});
            }

            guardedOnProgress(current, total, percentage);
          } else if (type === 'render_complete') {
            renderWorker.terminate();
            const { pages } = payload;

            // Check if any pages required main-thread rendering fallback
            if (pages.some((p: string) => p === 'FALLBACK_MAIN_THREAD')) {
              needsMainThreadFallback = true;
            } else {
              guardedOnProgress(pages.length, pages.length, 100);
              saveSessionState({ toolId, fileName: file.name, renderedPages: pages, progress: 100, isCompleted: true }).catch(() => {});
              resolve(pages);
              return;
            }

            if (needsMainThreadFallback) {
              // Fallback to optimized main-thread chunk renderer using already rendered pages & cached buffer
              const fallbackPages = await renderAllPDFPagesMainThread(cachedBuffer, file.name, guardedOnProgress, pages, toolId);
              guardedOnProgress(fallbackPages.length, fallbackPages.length, 100);
              saveSessionState({ toolId, fileName: file.name, renderedPages: fallbackPages, progress: 100, isCompleted: true }).catch(() => {});
              resolve(fallbackPages);
            }
          } else if (type === 'render_error') {
            renderWorker.terminate();
            // Fallback to main-thread rendering with cached buffer
            renderAllPDFPagesMainThread(cachedBuffer, file.name, guardedOnProgress, existingPages, toolId).then(resolve).catch(reject);
          }
        };

        renderWorker.onerror = (err) => {
          console.warn('Render worker error, falling back to main-thread engine:', err);
          renderWorker.terminate();
          renderAllPDFPagesMainThread(cachedBuffer, file.name, guardedOnProgress, existingPages, toolId).then(resolve).catch(reject);
        };

        renderWorker.postMessage({
          type: 'render_pages',
          payload: {
            arrayBuffer: workerBuffer,
            maxWidth: 360,
            quality: 0.75,
            existingPages,
            toolId,
            fileName: file.name
          }
        }, [workerBuffer]);
      });
    } catch (workerErr) {
      console.warn('Failed to initialize render worker, falling back:', workerErr);
    }
  }

  return renderAllPDFPagesMainThread(cachedBuffer, file.name, guardedOnProgress, existingPages, toolId);
}

/**
 * Fallback main-thread rendering engine with chunked range loading and strict memory cleanup for large PDFs.
 * Accepts cached ArrayBuffer directly to avoid redundant disk reads.
 */
async function renderAllPDFPagesMainThread(
  fileOrBuffer: File | ArrayBuffer,
  fileName: string,
  onProgress?: (current: number, total: number, percentage?: number) => void,
  existingPages: (string | null)[] = [],
  toolId: string = 'none'
): Promise<string[]> {
  let pdf: any = null;
  try {
    const arrayBuffer = fileOrBuffer instanceof ArrayBuffer 
      ? fileOrBuffer 
      : await fileOrBuffer.arrayBuffer();

    pdf = await loadPdfWithFallback({ 
      data: new Uint8Array(arrayBuffer),
      disableAutoFetch: false,
      disableStream: true,
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      rangeChunkSize: 131072
    });
    const totalPages = pdf.numPages;
    const result: string[] = new Array(totalPages);
    
    let completedCount = 0;
    // Pre-fill existing pages
    for (let idx = 0; idx < totalPages; idx++) {
      if (existingPages[idx] && existingPages[idx] !== 'FALLBACK_MAIN_THREAD') {
        result[idx] = existingPages[idx]!;
        completedCount++;
      }
    }

    if (onProgress) {
      const initialPct = totalPages > 0 ? Math.round((completedCount / totalPages) * 100) : 0;
      onProgress(completedCount, totalPages, initialPct);
    }

    // Adaptive page rendering batch size to prevent freezing/lagging and UI lockups
    const BATCH_SIZE = typeof navigator !== 'undefined' && navigator.hardwareConcurrency 
      ? Math.min(4, Math.max(2, Math.floor(navigator.hardwareConcurrency / 2))) 
      : 3;

    for (let i = 1; i <= totalPages; i += BATCH_SIZE) {
      const batchIndices: number[] = [];
      for (let j = i; j < i + BATCH_SIZE && j <= totalPages; j++) {
        batchIndices.push(j);
      }

      await Promise.all(
        batchIndices.map(async (pageNum) => {
          const pageIndex = pageNum - 1;
          if (result[pageIndex] && result[pageIndex] !== 'FALLBACK_MAIN_THREAD') {
            return;
          }

          try {
            const page = await pdf.getPage(pageNum);
            const unscaledViewport = page.getViewport({ scale: 1.0 });
            // Crisp preview scale (~360px)
            const scale = Math.min(1.2, Math.max(0.6, 360 / unscaledViewport.width));
            const viewport = page.getViewport({ scale });

            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d', { alpha: false });

            if (context) {
              canvas.width = Math.floor(viewport.width);
              canvas.height = Math.floor(viewport.height);

              const renderContext = {
                canvasContext: context,
                viewport: viewport
              };

              await page.render(renderContext).promise;
              const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
              result[pageIndex] = dataUrl;

              // Immediately save thumbnail to session cache in IndexedDB
              updateSessionPage(fileName, pageIndex, dataUrl, totalPages, toolId).catch(() => {});

              // Immediate canvas memory cleanup
              canvas.width = 0;
              canvas.height = 0;
            } else {
              result[pageIndex] = createPlaceholderSvg(`صفحة ${pageNum}`);
            }

            if (page.cleanup) {
              page.cleanup();
            }
          } catch (pageErr) {
            console.error(`Error rendering page ${pageNum}:`, pageErr);
            result[pageIndex] = createPlaceholderSvg(`صفحة ${pageNum}`);
          } finally {
            completedCount++;
            const pct = Math.round((completedCount / totalPages) * 100);
            if (onProgress) {
              onProgress(completedCount, totalPages, pct);
            }
          }
        })
      );

      // Yield execution to main event loop so browser UI stays smooth, responsive & GC can run
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    saveSessionState({ toolId, fileName, renderedPages: result, progress: 100, isCompleted: true }).catch(() => {});
    return result;
  } catch (error) {
    console.error('Error rendering all PDF pages:', error);
    throw error;
  } finally {
    if (pdf) {
      try {
        if (pdf.cleanup) pdf.cleanup();
        if (pdf.destroy) pdf.destroy();
      } catch {}
    }
  }
}


/**
 * Reorders pages of a PDF file according to the new sequence of indices.
 */
export async function reorderPDFPages(file: File, newIndices: number[]): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  const destDoc = await PDFDocument.create();
  
  const copiedPages = await destDoc.copyPages(srcDoc, newIndices);
  copiedPages.forEach((page) => destDoc.addPage(page));
  
  const bytes = await destDoc.save();
  return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * Removes specified pages from a PDF file.
 */
export async function removePDFPages(file: File, indicesToRemove: number[]): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  
  const destDoc = await PDFDocument.create();
  const keepIndices: number[] = [];
  for (let i = 0; i < totalPages; i++) {
    if (!indicesToRemove.includes(i)) {
      keepIndices.push(i);
    }
  }
  
  if (keepIndices.length === 0) {
    throw new Error('لا يمكن حذف جميع الصفحات، يجب إبقاء صفحة واحدة على الأقل في الملف.');
  }
  
  const copiedPages = await destDoc.copyPages(srcDoc, keepIndices);
  copiedPages.forEach((page) => destDoc.addPage(page));
  
  const bytes = await destDoc.save();
  return new Blob([bytes], { type: 'application/pdf' });
}

export interface CompressPDFResult {
  compressedBlob: Blob;
  compressedName: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  savingPercentage: number;
}

/**
 * Converts canvas directly to ArrayBuffer without using fetch(dataUrl) or heavy base64 strings.
 */
export async function canvasToArrayBuffer(
  canvas: HTMLCanvasElement,
  mimeType: string = 'image/jpeg',
  quality: number = 0.75
): Promise<ArrayBuffer> {
  return new Promise<ArrayBuffer>((resolve, reject) => {
    try {
      canvas.toBlob(async (blob) => {
        if (!blob) {
          reject(new Error('Canvas blob generation failed'));
          return;
        }
        try {
          const buf = await blob.arrayBuffer();
          resolve(buf);
        } catch (e) {
          reject(e);
        }
      }, mimeType, quality);
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * High-performance PDF Compression Engine
 * Supports Recommended (30-35%), Maximum (45-50%), and Manual custom percentage.
 */
export async function compressPDFFile(
  file: File,
  compressionLevel: 'medium' | 'high' | 'manual',
  manualPercentage: number = 30,
  onProgress?: (current: number, total: number, phase?: string) => void
): Promise<CompressPDFResult> {
  initPdfWorker();

  let targetReduction = 35; // Default for medium (30-35%)
  if (compressionLevel === 'high') {
    targetReduction = 48; // Max (45-50%)
  } else if (compressionLevel === 'manual') {
    targetReduction = Math.min(50, Math.max(1, manualPercentage));
  }

  const arrayBuffer = await file.arrayBuffer();
  const fileSizeBytes = file.size;

  if (onProgress) onProgress(0, 100, 'initializing');

  let bestBytes: Uint8Array | null = null;

  // Level 1: Fast pdf-lib stream compression & metadata stripping
  try {
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    
    // Strip heavy metadata
    pdfDoc.setTitle('');
    pdfDoc.setAuthor('');
    pdfDoc.setSubject('');
    pdfDoc.setCreator('');
    pdfDoc.setProducer('');

    const streamBytes = await pdfDoc.save({ useObjectStreams: true });
    if (streamBytes.length < fileSizeBytes) {
      bestBytes = streamBytes;
    }
  } catch (err) {
    console.warn('Initial pdf-lib cleanup failed, proceeding to re-encoding:', err);
  }

  // Calculate actual reduction from level 1
  let currentSaving = bestBytes ? Math.round(((fileSizeBytes - bestBytes.length) / fileSizeBytes) * 100) : 0;

  // Level 2: Fast Canvas re-encoding using pdfjsLib if current reduction is less than targetReduction
  if (!bestBytes || currentSaving < targetReduction) {
    let pdf: any = null;
    try {
      pdf = await loadPdfWithFallback({ data: new Uint8Array(arrayBuffer) });

      const numPages = pdf.numPages;
      if (numPages > 0) {
        // Dynamic scale & quality tuned for fast rendering & low RAM usage based on total page count
        let targetMax = 1000;
        if (numPages > 100) {
          targetMax = compressionLevel === 'high' ? 650 : compressionLevel === 'manual' ? Math.max(500, 850 - (manualPercentage / 50) * 350) : 750;
        } else if (numPages > 40) {
          targetMax = compressionLevel === 'high' ? 750 : compressionLevel === 'manual' ? Math.max(550, 1000 - (manualPercentage / 50) * 450) : 850;
        } else {
          targetMax = compressionLevel === 'high' ? 900 : compressionLevel === 'manual' ? Math.max(650, 1200 - (manualPercentage / 50) * 550) : 1050;
        }

        const qualityFactor = compressionLevel === 'high' 
          ? (numPages > 50 ? 0.35 : 0.45)
          : compressionLevel === 'manual' 
            ? Math.max(0.2, 0.8 - (manualPercentage / 100) * 0.6) 
            : (numPages > 50 ? 0.55 : 0.65);

        const reencodedDoc = await PDFDocument.create();

        for (let i = 1; i <= numPages; i++) {
          if (onProgress) onProgress(i, numPages, 'rendering');

          const page = await pdf.getPage(i);
          const origViewport = page.getViewport({ scale: 1.0 });
          const maxDim = Math.max(origViewport.width, origViewport.height);
          const scale = maxDim > targetMax ? targetMax / maxDim : 1.0;
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const context = canvas.getContext('2d', { alpha: false });

          if (context) {
            context.fillStyle = '#FFFFFF';
            context.fillRect(0, 0, canvas.width, canvas.height);

            await page.render({ canvasContext: context, viewport }).promise;
            
            // Fast direct ArrayBuffer extraction from canvas blob (no fetch or base64)
            const imgArrayBuffer = await canvasToArrayBuffer(canvas, 'image/jpeg', qualityFactor);
            const embeddedImg = await reencodedDoc.embedJpg(imgArrayBuffer);

            const newPage = reencodedDoc.addPage([origViewport.width, origViewport.height]);
            newPage.drawImage(embeddedImg, {
              x: 0,
              y: 0,
              width: origViewport.width,
              height: origViewport.height,
            });

            // Immediately release canvas memory
            canvas.width = 0;
            canvas.height = 0;
          }
          if (page.cleanup) page.cleanup();

          // Yield execution to main event loop so browser UI stays responsive & GC can run
          await new Promise((resolve) => setTimeout(resolve, 15));
        }

        if (onProgress) onProgress(numPages, numPages, 'saving');
        const reencodedBytes = await reencodedDoc.save({ useObjectStreams: true });
        if (!bestBytes || reencodedBytes.length < bestBytes.length) {
          bestBytes = reencodedBytes;
        }
      }
    } catch (reencodeError) {
      console.error('PDF re-encoding failed:', reencodeError);
    } finally {
      if (pdf && pdf.destroy) {
        try { pdf.destroy(); } catch {}
      }
    }
  }

  if (!bestBytes) {
    bestBytes = new Uint8Array(arrayBuffer);
  }

  let finalSizeBytes = bestBytes.length;
  let savingPercentage = Math.round(((fileSizeBytes - finalSizeBytes) / fileSizeBytes) * 100);

  if (savingPercentage < 0) {
    savingPercentage = 0;
    finalSizeBytes = fileSizeBytes;
  }

  const baseName = file.name.replace(/\.pdf$/i, '');
  const compressedName = `${baseName}_مضغوط.pdf`;
  const compressedBlob = new Blob([bestBytes], { type: 'application/pdf' });

  return {
    compressedBlob,
    compressedName,
    originalSizeBytes: fileSizeBytes,
    compressedSizeBytes: finalSizeBytes,
    savingPercentage
  };
}

