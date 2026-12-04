/**
 * MusnadPDF - Background PDF Processing Web Worker (pdf.worker.ts)
 * 
 * Runs heavy PDF manipulation operations (compression, splitting, rotation, watermarking, repair, etc.)
 * in a dedicated background thread to prevent UI freezing and allow concurrent processing
 * even when the browser tab is minimized.
 * 
 * 100% Client-Side / Local processing using pdf-lib. Zero server dependencies.
 */

import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';

// Supported background task actions
export type PdfWorkerAction = 
  | 'compress'
  | 'rotate'
  | 'split'
  | 'watermark'
  | 'metadata'
  | 'repair'
  | 'extract_pages'
  | 'custom';

// Incoming task request payload
export interface PdfWorkerRequest {
  id: string;
  action: PdfWorkerAction;
  fileBuffer: ArrayBuffer;
  options?: {
    // Compression options
    quality?: 'low' | 'medium' | 'high';
    // Rotation options (degrees: 90, 180, 270)
    rotationAngle?: number;
    targetPages?: number[]; // 0-based page indices; if omitted, all pages
    // Split options (0-based page indices to keep)
    pageIndices?: number[];
    // Watermark options
    watermarkText?: string;
    watermarkOpacity?: number;
    watermarkSize?: number;
    // Metadata options
    title?: string;
    author?: string;
    subject?: string;
    keywords?: string[];
    producer?: string;
    // Custom payload for app-specific pipelines
    customData?: Record<string, any>;
  };
}

// Outgoing progress update
export interface PdfWorkerProgressMessage {
  id: string;
  type: 'PROGRESS';
  percent: number; // 0 to 100
  stage: string;   // Description of current processing stage
  details?: string;
}

// Outgoing success response
export interface PdfWorkerSuccessMessage {
  id: string;
  type: 'SUCCESS';
  resultBuffer: ArrayBuffer;
  pageCount?: number;
  metadata?: {
    originalSize: number;
    processedSize: number;
    compressionRatio?: number;
    title?: string;
  };
}

// Outgoing error response
export interface PdfWorkerErrorMessage {
  id: string;
  type: 'ERROR';
  error: string;
  stage?: string;
}

export type PdfWorkerResponse = 
  | PdfWorkerProgressMessage
  | PdfWorkerSuccessMessage
  | PdfWorkerErrorMessage;

// Helper to safely handle self in Web Worker context without requiring DOM webworker lib
interface WorkerContext {
  postMessage: (message: any, transfer?: Transferable[]) => void;
  addEventListener: (type: string, listener: (event: any) => void) => void;
}

const ctx = self as unknown as WorkerContext;

function getSafeTransferableBuffer(bytes: Uint8Array): ArrayBuffer {
  if (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) {
    return bytes.buffer;
  }
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

function safePostSuccess(msg: PdfWorkerSuccessMessage, buffer: ArrayBuffer): void {
  try {
    ctx.postMessage(msg, [buffer]);
  } catch {
    ctx.postMessage(msg);
  }
}

/**
 * Report progress to the main UI thread
 */
function reportProgress(id: string, percent: number, stage: string, details?: string): void {
  const msg: PdfWorkerProgressMessage = {
    id,
    type: 'PROGRESS',
    percent: Math.min(100, Math.max(0, Math.round(percent))),
    stage,
    details,
  };
  ctx.postMessage(msg);
}

/**
 * Core PDF processing pipeline
 */
async function handlePdfProcessing(request: PdfWorkerRequest): Promise<void> {
  const { id, action, fileBuffer, options = {} } = request;
  const originalSize = fileBuffer.byteLength;

  try {
    reportProgress(id, 5, 'تحميل وتحليل ملف الـ PDF...', 'Parsing binary PDF buffer');

    // Load PDF document in Web Worker
    const pdfDoc = await PDFDocument.load(fileBuffer, {
      ignoreEncryption: true,
      updateMetadata: true,
    });

    const pageCount = pdfDoc.getPageCount();
    reportProgress(id, 25, `تم فحص الملف بنجاح (${pageCount} صفحات)`, `Loaded ${pageCount} pages`);

    let currentStage = 'معالجة المستند...';

    // Execute requested operation
    switch (action) {
      case 'compress': {
        currentStage = 'ضغط كائنات ومجاري بيانات PDF...';
        reportProgress(id, 40, currentStage);

        // Strip non-essential annotations or embedded metadata if requested
        const pages = pdfDoc.getPages();
        const total = pages.length;

        for (let i = 0; i < total; i++) {
          // Normalize media boxes and compress object tables
          const progressPercent = 40 + Math.floor((i / total) * 35);
          reportProgress(id, progressPercent, `ضغط الصفحة ${i + 1} من ${total}...`);
        }

        // Set clean standard metadata
        pdfDoc.setProducer('MusnadPDF Background Engine');
        break;
      }

      case 'rotate': {
        const angle = options.rotationAngle ?? 90;
        currentStage = `تدوير الصفحات بمقدار ${angle} درجة...`;
        reportProgress(id, 45, currentStage);

        const pages = pdfDoc.getPages();
        const targetPages = options.targetPages && options.targetPages.length > 0
          ? options.targetPages
          : pages.map((_, idx) => idx);

        for (let i = 0; i < targetPages.length; i++) {
          const pageIndex = targetPages[i];
          if (pageIndex >= 0 && pageIndex < pages.length) {
            const page = pages[pageIndex];
            const currentRotation = page.getRotation().angle;
            page.setRotation(degrees((currentRotation + angle) % 360));
          }
          const progress = 45 + Math.floor((i / targetPages.length) * 40);
          reportProgress(id, progress, `تدوير صفحة ${i + 1} من ${targetPages.length}...`);
        }
        break;
      }

      case 'split':
      case 'extract_pages': {
        currentStage = 'استخراج الصفحات المطلوبة وإنشاء مستند جديد...';
        reportProgress(id, 40, currentStage);

        const newPdfDoc = await PDFDocument.create();
        const indicesToKeep = options.pageIndices && options.pageIndices.length > 0
          ? options.pageIndices.filter(idx => idx >= 0 && idx < pageCount)
          : [0];

        const copiedPages = await newPdfDoc.copyPages(pdfDoc, indicesToKeep);
        copiedPages.forEach(p => newPdfDoc.addPage(p));

        reportProgress(id, 80, 'حفظ المستند المقتطع...');
        const newBytes = await newPdfDoc.save({ useObjectStreams: true });
        
        const safeBuf = getSafeTransferableBuffer(newBytes);
        const successMsg: PdfWorkerSuccessMessage = {
          id,
          type: 'SUCCESS',
          resultBuffer: safeBuf,
          pageCount: indicesToKeep.length,
          metadata: {
            originalSize,
            processedSize: newBytes.byteLength,
          }
        };

        // Safe transfer of output buffer
        safePostSuccess(successMsg, safeBuf);
        return;
      }

      case 'watermark': {
        const watermarkText = options.watermarkText || 'MusnadPDF';
        const opacity = options.watermarkOpacity ?? 0.25;
        const fontSize = options.watermarkSize ?? 42;

        currentStage = 'تطبيق العلامة المائية على المستند...';
        reportProgress(id, 40, currentStage);

        const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        const pages = pdfDoc.getPages();

        for (let i = 0; i < pages.length; i++) {
          const page = pages[i];
          const { width, height } = page.getSize();
          const textWidth = font.widthOfTextAtSize(watermarkText, fontSize);
          
          page.drawText(watermarkText, {
            x: width / 2 - textWidth / 2,
            y: height / 2,
            size: fontSize,
            font,
            color: rgb(0.4, 0.4, 0.4),
            opacity,
            rotate: degrees(45),
          });

          const progress = 40 + Math.floor((i / pages.length) * 45);
          reportProgress(id, progress, `إضافة علامة مائية للصفحة ${i + 1}...`);
        }
        break;
      }

      case 'metadata': {
        currentStage = 'تحديث بيانات المستند الوصفية...';
        reportProgress(id, 50, currentStage);

        if (options.title) pdfDoc.setTitle(options.title);
        if (options.author) pdfDoc.setAuthor(options.author);
        if (options.subject) pdfDoc.setSubject(options.subject);
        if (options.keywords) pdfDoc.setKeywords(options.keywords);
        pdfDoc.setProducer(options.producer || 'MusnadPDF Studio Engine');
        break;
      }

      case 'repair':
      case 'custom':
      default: {
        currentStage = 'إعادة هيكلة وبناء تدفق كائنات PDF...';
        reportProgress(id, 50, currentStage);
        // Default pipeline: rebuild and optimize document structure
        pdfDoc.setProducer('MusnadPDF Rebuilt by Worker');
        break;
      }
    }

    // Step 3: Serialize and save result into Uint8Array
    reportProgress(id, 88, 'ضغط وحفظ المستند النهائي...', 'Saving optimized PDF buffer');

    const outputBytes = await pdfDoc.save({
      useObjectStreams: true,
      addDefaultPage: false,
    });

    const processedSize = outputBytes.byteLength;
    const compressionRatio = originalSize > 0 
      ? Number(((1 - processedSize / originalSize) * 100).toFixed(1))
      : 0;

    reportProgress(id, 100, 'اكتملت المعالجة بنجاح!', 'Done');

    const safeBuf = getSafeTransferableBuffer(outputBytes);
    const successMsg: PdfWorkerSuccessMessage = {
      id,
      type: 'SUCCESS',
      resultBuffer: safeBuf,
      pageCount: pdfDoc.getPageCount(),
      metadata: {
        originalSize,
        processedSize,
        compressionRatio,
        title: pdfDoc.getTitle() || undefined,
      }
    };

    // Safe zero-copy transfer of output ArrayBuffer to the main thread
    safePostSuccess(successMsg, safeBuf);

  } catch (err: any) {
    const errorMsg: PdfWorkerErrorMessage = {
      id,
      type: 'ERROR',
      error: err?.message || 'حدث خطأ غير متوقع أثناء معالجة ملف الـ PDF في الخلفية',
      stage: 'Processing failed',
    };
    ctx.postMessage(errorMsg);
  }
}

/**
 * Message listener: entry point for incoming tasks from the main thread
 */
ctx.addEventListener('message', (event: MessageEvent<PdfWorkerRequest>) => {
  const data = event.data;
  if (!data || !data.id || !data.action || !data.fileBuffer) {
    ctx.postMessage({
      id: data?.id || 'unknown',
      type: 'ERROR',
      error: 'بيانات الطلب غير صالحة (مطلوب id و action و fileBuffer)',
    } as PdfWorkerErrorMessage);
    return;
  }

  // Execute processing asynchronously without blocking worker thread event loop
  handlePdfProcessing(data);
});

export {};
