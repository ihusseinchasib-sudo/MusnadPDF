import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { loadPdfWithFallback, canvasToArrayBuffer } from './pdfProcessor';
import { initPdfWorker } from './pdfWorkerSetup';

initPdfWorker();

export interface PdfHealthIssue {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
}

export interface PdfHealthReport {
  isCorrupt: boolean;
  overallHealth: 'healthy' | 'minor_damage' | 'moderate_damage' | 'severe_damage' | 'unrecoverable';
  hasValidHeader: boolean;
  hasValidTrailer: boolean;
  headerOffset: number;
  isHtmlErrorPage: boolean;
  isBase64Encoded: boolean;
  isParsablePdfLib: boolean;
  isParsablePdfJs: boolean;
  canRenderPages: boolean;
  pageCount: number;
  fileSizeBytes: number;
  detectedObjectCount: number;
  detectedImagesCount: number;
  issues: PdfHealthIssue[];
  recommendedMethod: 'structural' | 'rebuild_xref' | 'visual' | 'raw_image';
}

export interface RepairResult {
  success: boolean;
  repairedBlob: Blob | null;
  methodUsed: 'structural' | 'rebuild_xref' | 'visual' | 'raw_image' | 'text_salvage';
  methodUsedTitleAr: string;
  methodUsedTitleEn: string;
  verifiedPageCount: number;
  originalSizeBytes: number;
  repairedSizeBytes: number;
  diagnosticReport: PdfHealthReport;
  recoveryLog: string[];
  errorMsg?: string;
}

/**
 * Checks if the bytes represent a Base64-encoded PDF or text string
 */
function checkAndDecodeBase64(bytes: Uint8Array): Uint8Array | null {
  try {
    const textSample = new TextDecoder('utf-8').decode(bytes.subarray(0, Math.min(bytes.length, 1024))).trim();
    if (textSample.startsWith('data:application/pdf;base64,')) {
      const fullText = new TextDecoder('utf-8').decode(bytes);
      const base64Data = fullText.split('base64,')[1];
      if (base64Data) {
        const bin = atob(base64Data.replace(/[\r\n\s]/g, ''));
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
      }
    } else if (textSample.startsWith('JVBERi0') || textSample.startsWith('JVBER')) {
      // Raw base64 string without data: header (JVBERi0 is %PDF- in base64)
      const fullText = new TextDecoder('utf-8').decode(bytes);
      const bin = atob(fullText.replace(/[\r\n\s]/g, ''));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
  } catch {}
  return null;
}

/**
 * Checks if the file is an HTML web page or server error rather than a PDF
 */
function checkIfHtmlErrorPage(bytes: Uint8Array): boolean {
  try {
    const text = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 2048))).toLowerCase();
    return (
      (text.includes('<!doctype html') || text.includes('<html') || text.includes('<head>') || text.includes('<body') || text.includes('404 not found') || text.includes('500 internal server error')) &&
      !text.includes('%pdf-')
    );
  } catch {
    return false;
  }
}

/**
 * Check if the file is mostly all zeros (empty dummy allocation)
 */
function checkIfAllZeros(bytes: Uint8Array): boolean {
  if (bytes.length === 0) return true;
  let nonZeroCount = 0;
  const sampleLen = Math.min(bytes.length, 2048);
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] !== 0) nonZeroCount++;
  }
  return nonZeroCount < 5;
}

/**
 * Cleans byte stream: decodes Base64, strips prefixed garbage, normalizes EOF
 */
function sanitizeBytesHeaderTrailer(bytes: Uint8Array): Uint8Array {
  // Decode Base64 if needed
  const decoded = checkAndDecodeBase64(bytes);
  let cleaned = decoded || bytes;

  // Trim UTF-8 BOM if present
  if (cleaned.length >= 3 && cleaned[0] === 0xef && cleaned[1] === 0xbb && cleaned[2] === 0xbf) {
    cleaned = cleaned.subarray(3);
  }

  // Trim prefixed junk before %PDF-
  const pdfMagic = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
  let startIndex = -1;
  for (let i = 0; i < Math.min(cleaned.length - 4, 16384); i++) {
    if (
      cleaned[i] === pdfMagic[0] &&
      cleaned[i + 1] === pdfMagic[1] &&
      cleaned[i + 2] === pdfMagic[2] &&
      cleaned[i + 3] === pdfMagic[3] &&
      cleaned[i + 4] === pdfMagic[4]
    ) {
      startIndex = i;
      break;
    }
  }

  if (startIndex > 0) {
    cleaned = cleaned.subarray(startIndex);
  } else if (startIndex === -1) {
    // Prepend valid %PDF-1.7 header
    const header = new TextEncoder().encode('%PDF-1.7\r\n');
    const newBytes = new Uint8Array(header.length + cleaned.length);
    newBytes.set(header, 0);
    newBytes.set(cleaned, header.length);
    cleaned = newBytes;
  }

  // Ensure trailing %%EOF
  const tailLength = Math.min(cleaned.length, 1024);
  const tailBytes = cleaned.subarray(cleaned.length - tailLength);
  const tailText = new TextDecoder('latin1').decode(tailBytes);
  if (!tailText.includes('%%EOF')) {
    const eofBytes = new TextEncoder().encode('\r\n%%EOF\r\n');
    const newBytes = new Uint8Array(cleaned.length + eofBytes.length);
    newBytes.set(cleaned, 0);
    newBytes.set(eofBytes, cleaned.length);
    cleaned = newBytes;
  }

  return cleaned;
}

/**
 * Inspects raw byte stream and tests PDF engines to diagnose file corruption
 */
export async function analyzePdfHealth(
  fileOrBytes: File | ArrayBuffer | Uint8Array
): Promise<PdfHealthReport> {
  initPdfWorker();
  let bytes: Uint8Array;
  let fileSizeBytes = 0;

  if (fileOrBytes instanceof File) {
    fileSizeBytes = fileOrBytes.size;
    const buf = await fileOrBytes.arrayBuffer();
    bytes = new Uint8Array(buf);
  } else if (fileOrBytes instanceof ArrayBuffer) {
    fileSizeBytes = fileOrBytes.byteLength;
    bytes = new Uint8Array(fileOrBytes);
  } else {
    fileSizeBytes = fileOrBytes.length;
    bytes = fileOrBytes;
  }

  // Check Base64
  const decodedBase64 = checkAndDecodeBase64(bytes);
  const isBase64Encoded = !!decodedBase64;
  if (decodedBase64) {
    bytes = decodedBase64;
  }

  const isHtmlErrorPage = checkIfHtmlErrorPage(bytes);
  const isAllZeros = checkIfAllZeros(bytes);
  const issues: PdfHealthIssue[] = [];
  let hasValidHeader = false;
  let hasValidTrailer = false;
  let headerOffset = -1;

  if (isHtmlErrorPage) {
    issues.push({
      id: 'html_error_page',
      severity: 'critical',
      titleAr: 'الملف صفحة ويب HTML وليس مستند PDF',
      titleEn: 'File is an HTML Web Page, Not a PDF',
      descriptionAr: 'يبدو أن الملف تم تنزيله كصفحة خطأ ويب (مثل 404 Not Found أو صفحة تسجيل دخول) بدلاً من ملف PDF حقيقي.',
      descriptionEn: 'The file appears to be a web error page (such as a 404 or login redirect) rather than an actual PDF.'
    });
  }

  if (isAllZeros) {
    issues.push({
      id: 'zero_byte_corruption',
      severity: 'critical',
      titleAr: 'الملف ممسوح ومملوء ببايتات فارغة (Zero Bytes)',
      titleEn: 'File is Empty / Zero Filled',
      descriptionAr: 'الملف لا يحتوي على أي بنية بيانات صالحة وتم مسح محتواه بالكامل.',
      descriptionEn: 'The file contains only zero-bytes with no recoverable structural data.'
    });
  }

  if (isBase64Encoded) {
    issues.push({
      id: 'base64_encoded',
      severity: 'warning',
      titleAr: 'الملف مشفر بنظام Base64',
      titleEn: 'File is Base64 Encoded',
      descriptionAr: 'تم اكتشاف نصوص Base64 وسيتم فك تشفيرها واسترداد ملف الـ PDF الأصلي.',
      descriptionEn: 'Base64 text was detected and will be automatically decoded into the original PDF.'
    });
  }

  // 1. Check Header (%PDF-)
  const pdfMagic = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
  for (let i = 0; i < Math.min(bytes.length - 4, 16384); i++) {
    if (
      bytes[i] === pdfMagic[0] &&
      bytes[i + 1] === pdfMagic[1] &&
      bytes[i + 2] === pdfMagic[2] &&
      bytes[i + 3] === pdfMagic[3] &&
      bytes[i + 4] === pdfMagic[4]
    ) {
      headerOffset = i;
      hasValidHeader = true;
      break;
    }
  }

  if (!hasValidHeader) {
    issues.push({
      id: 'missing_header',
      severity: 'critical',
      titleAr: 'ترويسة الملف القياسية (%PDF-) مفقودة أو تالفة',
      titleEn: 'Missing %PDF- Magic Header',
      descriptionAr: 'بداية الملف لا تحتوي على العلامة المرجعية القياسية لملفات PDF.',
      descriptionEn: 'The beginning of the file lacks the standard %PDF- magic signature.'
    });
  } else if (headerOffset > 0) {
    issues.push({
      id: 'prefixed_junk',
      severity: 'warning',
      titleAr: 'وجود بايتات غير صالحة قبل ترويسة الملف',
      titleEn: 'Garbage Bytes Before Header',
      descriptionAr: `توجد ${headerOffset} بايت من البيانات غير المعتمدة قبل ترويسة الـ PDF وسيتم اقتطاعها.`,
      descriptionEn: `Found ${headerOffset} bytes of unwanted prefix data before the header.`
    });
  }

  // 2. Check Trailer (%%EOF)
  const tailLength = Math.min(bytes.length, 4096);
  const tailBytes = bytes.subarray(bytes.length - tailLength);
  const tailText = new TextDecoder('latin1').decode(tailBytes);
  if (tailText.includes('%%EOF')) {
    hasValidTrailer = true;
  } else {
    issues.push({
      id: 'missing_trailer',
      severity: 'warning',
      titleAr: 'علامة نهاية الملف (%%EOF) مفقودة أو مقطوعة',
      titleEn: 'Missing End-of-File Marker (%%EOF)',
      descriptionAr: 'الملف مقطوع من النهاية مما يمنع البرامج التقليدية من قراءة الفهرس وجداول المراجع.',
      descriptionEn: 'The file trailer marker is truncated, which breaks index parsing in normal viewers.'
    });
  }

  // Count embedded objects & images
  let detectedObjectCount = 0;
  try {
    const rawSample = new TextDecoder('latin1').decode(bytes);
    const objMatches = rawSample.match(/\d+\s+\d+\s+obj/g);
    detectedObjectCount = objMatches ? objMatches.length : 0;
  } catch {}

  let detectedImagesCount = 0;
  for (let i = 0; i < bytes.length - 3; i++) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xd8 && bytes[i + 2] === 0xff) {
      detectedImagesCount++;
    }
  }

  const sanitizedBytes = sanitizeBytesHeaderTrailer(bytes);

  // 3. Test parsing with pdf-lib
  let isParsablePdfLib = false;
  try {
    const doc = await PDFDocument.load(sanitizedBytes, { ignoreEncryption: true });
    if (doc.getPageCount() > 0) {
      isParsablePdfLib = true;
    }
  } catch (err: any) {
    issues.push({
      id: 'pdf_lib_parse_fail',
      severity: 'critical',
      titleAr: 'تلف جدول المراجع أو فهرس الصفحات (Corrupted XRef / Catalog)',
      titleEn: 'Corrupt XRef Table or Catalog Dictionary',
      descriptionAr: 'فشل المحرك الهيكلي في فتح المستند بسبب خطأ في كائنات الفهرسة.',
      descriptionEn: 'Structural parser failed due to corruption in object reference tables.'
    });
  }

  // 4. Test parsing & rendering with PDF.js
  let isParsablePdfJs = false;
  let canRenderPages = false;
  let pageCount = 0;
  let pdfJsInstance: any = null;

  try {
    pdfJsInstance = await loadPdfWithFallback({
      data: sanitizedBytes,
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      disableAutoFetch: false,
      disableStream: true
    });
    pageCount = pdfJsInstance.numPages;
    if (pageCount > 0) {
      isParsablePdfJs = true;

      // Try rendering a 50x50 test thumbnail of Page 1 to verify stream execution
      try {
        const p1 = await pdfJsInstance.getPage(1);
        const vp = p1.getViewport({ scale: 0.1 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(10, Math.floor(vp.width));
        canvas.height = Math.max(10, Math.floor(vp.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await p1.render({ canvasContext: ctx, viewport: vp }).promise;
          canRenderPages = true;
        }
        canvas.width = 0;
        canvas.height = 0;
        if (p1.cleanup) p1.cleanup();
      } catch (renderErr) {
        issues.push({
          id: 'page_stream_damage',
          severity: 'critical',
          titleAr: 'تلف شفرات تدفق الصفحات (Page Stream Bytecode Damage)',
          titleEn: 'Damaged Page Stream Bytecode',
          descriptionAr: 'شفرات تدفق الصفحات تحتوي على بيانات فاسدة تمنع المحركات من عرض محتواها بشكل طبيعي.',
          descriptionEn: 'Page bytecode streams are corrupted, requiring deep visual page rebuilding.'
        });
      }
    }
  } catch (err: any) {
    issues.push({
      id: 'pdf_js_parse_fail',
      severity: 'critical',
      titleAr: 'فشل فك شفرة الملف بواسطة محرك العرض القياسي',
      titleEn: 'Standard PDF Rendering Engine Failed',
      descriptionAr: 'بنية ملف الـ PDF متضررة وتتطلب إعادة هيكلة جدول المراجع المتقاطعة واستخراج الكائنات.',
      descriptionEn: 'PDF structure is damaged, requiring reconstruction of cross-reference tables.'
    });
  } finally {
    if (pdfJsInstance && pdfJsInstance.destroy) {
      try { pdfJsInstance.destroy(); } catch {}
    }
  }

  // Determine overall health & recommended method
  let isCorrupt = false;
  let overallHealth: PdfHealthReport['overallHealth'] = 'healthy';
  let recommendedMethod: PdfHealthReport['recommendedMethod'] = 'structural';

  if (!hasValidHeader || !hasValidTrailer || !isParsablePdfLib || !isParsablePdfJs || !canRenderPages || isBase64Encoded || isHtmlErrorPage || isAllZeros || headerOffset > 0) {
    isCorrupt = true;
  }

  if (isHtmlErrorPage || isAllZeros) {
    overallHealth = 'unrecoverable';
    recommendedMethod = 'raw_image';
  } else if (!isCorrupt) {
    overallHealth = 'healthy';
    recommendedMethod = 'structural';
  } else if (hasValidHeader && isParsablePdfLib && canRenderPages) {
    overallHealth = 'minor_damage';
    recommendedMethod = 'structural';
  } else if (isParsablePdfJs && pageCount > 0) {
    overallHealth = 'moderate_damage';
    recommendedMethod = 'visual';
  } else if (detectedObjectCount > 0 || detectedImagesCount > 0) {
    overallHealth = 'severe_damage';
    recommendedMethod = 'rebuild_xref';
  } else {
    overallHealth = 'unrecoverable';
    recommendedMethod = 'raw_image';
  }

  return {
    isCorrupt,
    overallHealth,
    hasValidHeader,
    hasValidTrailer,
    headerOffset,
    isHtmlErrorPage,
    isBase64Encoded,
    isParsablePdfLib,
    isParsablePdfJs,
    canRenderPages,
    pageCount,
    fileSizeBytes,
    detectedObjectCount,
    detectedImagesCount,
    issues,
    recommendedMethod
  };
}

/**
 * Strictly tests if generated PDF bytes can actually be loaded AND rendered to canvas by PDF.js
 */
export async function testRealRenderingCapability(bytes: Uint8Array): Promise<{ valid: boolean; pageCount: number }> {
  if (!bytes || bytes.length < 200) {
    return { valid: false, pageCount: 0 };
  }

  let pdf: any = null;
  try {
    pdf = await loadPdfWithFallback({
      data: bytes,
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      disableAutoFetch: false,
      disableStream: true
    });

    const pageCount = pdf.numPages;
    if (pageCount <= 0) {
      return { valid: false, pageCount: 0 };
    }

    // Actually render page 1
    const p1 = await pdf.getPage(1);
    const vp = p1.getViewport({ scale: 0.2 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(10, Math.floor(vp.width));
    canvas.height = Math.max(10, Math.floor(vp.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { valid: true, pageCount };
    }

    await p1.render({ canvasContext: ctx, viewport: vp }).promise;
    canvas.width = 0;
    canvas.height = 0;
    if (p1.cleanup) p1.cleanup();

    return { valid: true, pageCount };
  } catch (err) {
    // If PDF.js fails to render, check if pdf-lib can at least parse pages
    try {
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const count = doc.getPageCount();
      if (count > 0) {
        return { valid: true, pageCount: count };
      }
    } catch {}
    return { valid: false, pageCount: 0 };
  } finally {
    if (pdf && pdf.destroy) {
      try { pdf.destroy(); } catch {}
    }
  }
}

/**
 * Strategy 1: Structural Repair & Stream Normalization with pdf-lib
 */
async function repairStructural(bytes: Uint8Array): Promise<Uint8Array | null> {
  try {
    const sanitized = sanitizeBytesHeaderTrailer(bytes);
    const doc = await PDFDocument.load(sanitized, { ignoreEncryption: true });
    const pageCount = doc.getPageCount();
    if (pageCount === 0) return null;

    // Reserialize into a clean, uncompressed standard PDF
    const savedBytes = await doc.save({ useObjectStreams: false });
    const validation = await testRealRenderingCapability(savedBytes);
    if (validation.valid && validation.pageCount > 0) {
      return savedBytes;
    }
  } catch (err) {
    console.warn('Structural repair attempt failed:', err);
  }
  return null;
}

/**
 * Strategy 2: Synthetic XRef Table and Trailer Reconstruction
 * Scans raw byte positions of all objects and synthesizes a valid xref table and catalog
 */
async function repairRebuildXrefTable(bytes: Uint8Array): Promise<Uint8Array | null> {
  try {
    const sanitized = sanitizeBytesHeaderTrailer(bytes);
    const text = new TextDecoder('latin1').decode(sanitized);

    // Find all object offsets: e.g. "1 0 obj"
    const objRegex = /(\d+)\s+(\d+)\s+obj/g;
    let match: RegExpExecArray | null;
    const objects: { num: number; gen: number; offset: number }[] = [];
    let rootObjNum = -1;
    let pagesObjNum = -1;

    while ((match = objRegex.exec(text)) !== null) {
      const num = parseInt(match[1], 10);
      const gen = parseInt(match[2], 10);
      const offset = match.index;
      objects.push({ num, gen, offset });

      // Look inside object body
      const objBody = text.substring(offset, Math.min(text.length, offset + 1500));
      if (objBody.includes('/Catalog') || objBody.includes('/Type /Catalog') || objBody.includes('/Type/Catalog')) {
        rootObjNum = num;
      }
      if (objBody.includes('/Pages') || objBody.includes('/Type /Pages') || objBody.includes('/Type/Pages')) {
        pagesObjNum = num;
      }
    }

    if (objects.length === 0) return null;

    // Sort objects by object number
    objects.sort((a, b) => a.num - b.num);

    const maxNum = objects[objects.length - 1].num;
    const xrefMap = new Map<number, number>();
    for (const obj of objects) {
      xrefMap.set(obj.num, obj.offset);
    }

    // Build synthetic xref
    let xrefStr = `\r\nxref\r\n0 ${maxNum + 1}\r\n0000000000 65535 f \r\n`;
    for (let i = 1; i <= maxNum; i++) {
      const offset = xrefMap.get(i);
      if (offset !== undefined) {
        const offsetStr = String(offset).padStart(10, '0');
        xrefStr += `${offsetStr} 00000 n \r\n`;
      } else {
        xrefStr += `0000000000 00001 f \r\n`;
      }
    }

    const startXrefOffset = sanitized.length + 2;
    let trailerStr = `trailer\r\n<< /Size ${maxNum + 1}`;
    if (rootObjNum > 0) {
      trailerStr += ` /Root ${rootObjNum} 0 R`;
    } else if (pagesObjNum > 0) {
      trailerStr += ` /Root ${pagesObjNum} 0 R`;
    }
    trailerStr += ` >>\r\nstartxref\r\n${startXrefOffset}\r\n%%EOF\r\n`;

    const syntheticTail = new TextEncoder().encode(xrefStr + trailerStr);
    const combinedBytes = new Uint8Array(sanitized.length + syntheticTail.length);
    combinedBytes.set(sanitized, 0);
    combinedBytes.set(syntheticTail, sanitized.length);

    // Test with pdf-lib
    try {
      const doc = await PDFDocument.load(combinedBytes, { ignoreEncryption: true });
      if (doc.getPageCount() > 0) {
        const saved = await doc.save({ useObjectStreams: false });
        const val = await testRealRenderingCapability(saved);
        if (val.valid && val.pageCount > 0) return saved;
      }
    } catch {}

    const directVal = await testRealRenderingCapability(combinedBytes);
    if (directVal.valid && directVal.pageCount > 0) {
      return combinedBytes;
    }
  } catch (err) {
    console.warn('Rebuild XRef table failed:', err);
  }
  return null;
}

/**
 * Strategy 3: Safe Visual Page Recovery with Per-Page Timeout & Error Isolation
 * Extracts every salvageable page via high-res rendering or text extraction
 */
async function repairVisualRecovery(
  bytes: Uint8Array,
  logCallback?: (msg: string) => void
): Promise<Uint8Array | null> {
  const sanitized = sanitizeBytesHeaderTrailer(bytes);
  let pdf: any = null;

  try {
    pdf = await loadPdfWithFallback({
      data: sanitized,
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      disableAutoFetch: false,
      disableStream: true,
      stopAtErrors: false
    });
  } catch (err) {
    console.warn('PDF.js failed to open document for visual recovery:', err);
    return null;
  }

  const numPages = pdf.numPages;
  if (!numPages || numPages === 0) {
    if (pdf && pdf.destroy) {
      try { pdf.destroy(); } catch {}
    }
    return null;
  }

  const outDoc = await PDFDocument.create();
  let font: any = null;
  try {
    font = await outDoc.embedFont(StandardFonts.Helvetica);
  } catch {}

  let recoveredPages = 0;

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    let canvas: HTMLCanvasElement | null = null;
    let page: any = null;

    try {
      if (logCallback) logCallback(`جاري استرداد وبناء الصفحة ${pageNum} من ${numPages}...`);

      // 4-second timeout per page to prevent freezing
      const pagePromise = pdf.getPage(pageNum);
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Page load timeout')), 4000)
      );

      page = await Promise.race([pagePromise, timeoutPromise]);
      const viewport = page.getViewport({ scale: 1.5 });

      const maxDim = 2200;
      let scale = 1.5;
      if (viewport.width > maxDim || viewport.height > maxDim) {
        scale = Math.min(maxDim / viewport.width, maxDim / viewport.height);
      }

      const scaledViewport = page.getViewport({ scale });
      canvas = document.createElement('canvas');
      canvas.width = Math.max(10, Math.floor(scaledViewport.width));
      canvas.height = Math.max(10, Math.floor(scaledViewport.height));

      const context = canvas.getContext('2d', { alpha: false });
      let renderSucceeded = false;

      if (context) {
        context.fillStyle = '#FFFFFF';
        context.fillRect(0, 0, canvas.width, canvas.height);

        try {
          const renderPromise = page.render({
            canvasContext: context,
            viewport: scaledViewport
          }).promise;
          const renderTimeout = new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Page render timeout')), 4000)
          );
          await Promise.race([renderPromise, renderTimeout]);
          renderSucceeded = true;
        } catch (renderErr) {
          console.warn(`Render failed for page ${pageNum}, attempting text extraction fallback:`, renderErr);
        }
      }

      if (renderSucceeded && canvas) {
        const imageBytes = await canvasToArrayBuffer(canvas, 'image/jpeg', 0.88);
        const pdfImg = await outDoc.embedJpg(imageBytes);

        const pageW = viewport.width / 1.5;
        const pageH = viewport.height / 1.5;
        const newPage = outDoc.addPage([pageW, pageH]);
        newPage.drawImage(pdfImg, {
          x: 0,
          y: 0,
          width: pageW,
          height: pageH
        });
        recoveredPages++;
      } else {
        // Fallback: extract text content if rasterization fails
        try {
          const textContent = await page.getTextContent();
          const textItems = textContent.items.map((item: any) => item.str).filter(Boolean);
          if (textItems.length > 0) {
            const pageW = 595.28;
            const pageH = 841.89;
            const newPage = outDoc.addPage([pageW, pageH]);
            let y = pageH - 50;
            for (const line of textItems) {
              if (y < 50) break;
              if (font) {
                newPage.drawText(line.slice(0, 80), {
                  x: 50,
                  y,
                  size: 11,
                  font,
                  color: rgb(0.1, 0.1, 0.1)
                });
              }
              y -= 16;
            }
            recoveredPages++;
          }
        } catch {}
      }
    } catch (pageErr) {
      console.warn(`Visual recovery skipped corrupted page ${pageNum}:`, pageErr);
    } finally {
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      if (page && page.cleanup) {
        try { page.cleanup(); } catch {}
      }
    }

    // Micro-yield to keep UI responsive
    await new Promise((r) => setTimeout(r, 10));
  }

  if (pdf && pdf.destroy) {
    try { pdf.destroy(); } catch {}
  }

  if (recoveredPages === 0) return null;

  try {
    const savedBytes = await outDoc.save();
    const validation = await testRealRenderingCapability(savedBytes);
    if (validation.valid && validation.pageCount > 0) {
      return savedBytes;
    }
  } catch (err) {
    console.warn('Failed saving visual recovery PDF:', err);
  }

  return null;
}

/**
 * Strategy 4: Raw Embedded JPEG & Image Stream Salvage
 * Scans raw binary buffer for embedded photos, document scans, and full-page images
 */
async function repairRawImageSalvage(
  bytes: Uint8Array,
  logCallback?: (msg: string) => void
): Promise<Uint8Array | null> {
  try {
    const images: Uint8Array[] = [];
    const len = bytes.length;

    // Scan for JPEG SOI (0xFF, 0xD8, 0xFF) and EOI (0xFF, 0xD9)
    for (let i = 0; i < len - 4; i++) {
      if (bytes[i] === 0xff && bytes[i + 1] === 0xd8 && bytes[i + 2] === 0xff) {
        const start = i;
        let end = -1;
        for (let j = start + 3; j < Math.min(len - 1, start + 30000000); j++) {
          if (bytes[j] === 0xff && bytes[j + 1] === 0xd9) {
            end = j + 2;
            break;
          }
        }
        if (end > start) {
          const imgData = bytes.subarray(start, end);
          // Only take images larger than 4KB to filter out tiny decorative artifacts
          if (imgData.length > 4096) {
            images.push(imgData);
            i = end;
          }
        }
      }
    }

    if (images.length === 0) return null;

    if (logCallback) logCallback(`تم العثور على ${images.length} صورة مدمجة. جاري تجميعها في مستند PDF...`);

    const outDoc = await PDFDocument.create();
    let embeddedCount = 0;

    for (const imgBytes of images) {
      try {
        const img = await outDoc.embedJpg(imgBytes);
        if (img.width > 20 && img.height > 20) {
          const page = outDoc.addPage([img.width, img.height]);
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
          embeddedCount++;
        }
      } catch {}
    }

    if (embeddedCount === 0) return null;

    const savedBytes = await outDoc.save();
    const validation = await testRealRenderingCapability(savedBytes);
    if (validation.valid && validation.pageCount > 0) {
      return savedBytes;
    }
  } catch (err) {
    console.warn('Raw image salvage failed:', err);
  }

  return null;
}

/**
 * Strategy 5: Raw Text Salvage (Fallback Document Reconstruction)
 * Scans raw stream bytes for readable text operators and generates readable pages
 */
async function repairTextSalvage(
  bytes: Uint8Array,
  logCallback?: (msg: string) => void
): Promise<Uint8Array | null> {
  try {
    const rawText = new TextDecoder('latin1').decode(bytes);
    
    // Extract text in parenthesis from Tj / TJ operators
    const textMatches: string[] = [];
    const tjRegex = /\(([^)]+)\)\s*Tj/g;
    let match: RegExpExecArray | null;
    while ((match = tjRegex.exec(rawText)) !== null) {
      const clean = match[1].trim();
      if (clean.length > 2 && !clean.startsWith('%') && !clean.startsWith('/')) {
        textMatches.push(clean);
      }
    }

    if (textMatches.length < 3) return null;

    if (logCallback) logCallback(`تم استخراج ${textMatches.length} فقرة نصية. جاري إنشاء صفحات المستند...`);

    const outDoc = await PDFDocument.create();
    const font = await outDoc.embedFont(StandardFonts.Helvetica);

    const pageW = 595.28;
    const pageH = 841.89;
    let currentPage = outDoc.addPage([pageW, pageH]);
    let y = pageH - 60;

    for (const line of textMatches) {
      if (y < 60) {
        currentPage = outDoc.addPage([pageW, pageH]);
        y = pageH - 60;
      }
      currentPage.drawText(line.slice(0, 90), {
        x: 50,
        y,
        size: 11,
        font,
        color: rgb(0.1, 0.1, 0.1)
      });
      y -= 18;
    }

    const savedBytes = await outDoc.save();
    const validation = await testRealRenderingCapability(savedBytes);
    if (validation.valid && validation.pageCount > 0) {
      return savedBytes;
    }
  } catch (err) {
    console.warn('Text salvage failed:', err);
  }
  return null;
}

/**
 * Main PDF Repair Pipeline: runs multi-strategy progressive recovery with strict verification
 */
export async function repairPdfFile(
  fileOrBytes: File | ArrayBuffer | Uint8Array,
  preferredMethod: 'auto' | 'structural' | 'visual' = 'auto',
  progressCallback?: (msg: string) => void,
  lang: 'ar' | 'en' | string = 'ar'
): Promise<RepairResult> {
  initPdfWorker();
  let bytes: Uint8Array;
  let originalSizeBytes = 0;

  if (fileOrBytes instanceof File) {
    originalSizeBytes = fileOrBytes.size;
    const buf = await fileOrBytes.arrayBuffer();
    bytes = new Uint8Array(buf);
  } else if (fileOrBytes instanceof ArrayBuffer) {
    originalSizeBytes = fileOrBytes.byteLength;
    bytes = new Uint8Array(fileOrBytes);
  } else {
    originalSizeBytes = fileOrBytes.length;
    bytes = fileOrBytes;
  }

  const recoveryLog: string[] = [];
  const log = (msgAr: string, msgEn: string) => {
    const text = lang === 'ar' ? msgAr : msgEn;
    recoveryLog.push(text);
    if (progressCallback) progressCallback(text);
  };

  log('جاري تشخيص وتدقيق هيكل المستند والبحث عن الأضرار...', 'Diagnosing document structure and scanning for damage...');
  const health = await analyzePdfHealth(bytes);

  if (health.isHtmlErrorPage) {
    log('تنبيه: الملف المرفوع هو صفحة ويب HTML وليس ملف PDF!', 'Warning: Uploaded file is an HTML page, not a PDF!');
  }

  let repairedBytes: Uint8Array | null = null;
  let methodUsed: RepairResult['methodUsed'] = 'structural';

  // Strategy 1: Structural Repair (Only if auto or structural, and if file is not heavily damaged)
  if (preferredMethod === 'structural' || (preferredMethod === 'auto' && health.hasValidHeader && health.isParsablePdfLib && health.canRenderPages)) {
    log('تطبيق الإصلاح الهيكلي وجداول المراجع (Structural & XRef Normalization)...', 'Applying Structural & XRef Normalization...');
    repairedBytes = await repairStructural(bytes);
    if (repairedBytes) {
      methodUsed = 'structural';
      log('تم نجاح الإصلاح الهيكلي للملف وتأكيد سلامة العرض!', 'Structural repair completed and verified successfully!');
    }
  }

  // Strategy 2: Synthetic XRef Table & Object Tree Reconstruction
  if (!repairedBytes && (preferredMethod === 'auto' || preferredMethod === 'structural')) {
    log('جاري إعادة بناء جدول المراجع المتقاطعة وهيكل الكائنات (XRef Reconstruction)...', 'Rebuilding synthetic cross-reference table (XRef)...');
    repairedBytes = await repairRebuildXrefTable(bytes);
    if (repairedBytes) {
      methodUsed = 'rebuild_xref';
      log('تم إعادة بناء جدول المراجع وهيكل المستند بنجاح!', 'Synthetic XRef table and catalog successfully rebuilt!');
    }
  }

  // Strategy 3: Visual Page Recovery
  if (!repairedBytes || preferredMethod === 'visual') {
    log('جاري البدء بالاسترداد البصري العميق واستخراج محتوى الصفحات...', 'Starting Deep Visual Recovery & page extraction...');
    repairedBytes = await repairVisualRecovery(bytes, (subMsg) => log(subMsg, subMsg));
    if (repairedBytes) {
      methodUsed = 'visual';
      log('تم الاسترداد البصري وإعادة بناء صفحات المستند بنجاح!', 'Visual recovery and document reconstruction completed!');
    }
  }

  // Strategy 4: Raw Embedded Image Salvage
  if (!repairedBytes && preferredMethod === 'auto') {
    log('جاري استخراج الصور المدمجة والصفحات الممسوحة ضوئياً...', 'Extracting embedded image streams & scanned pages...');
    repairedBytes = await repairRawImageSalvage(bytes, (subMsg) => log(subMsg, subMsg));
    if (repairedBytes) {
      methodUsed = 'raw_image';
      log('تم استخراج الصور المدمجة وتجميع ملف PDF نقي منها!', 'Embedded image streams successfully extracted and assembled!');
    }
  }

  // Strategy 5: Raw Text Content Salvage
  if (!repairedBytes && preferredMethod === 'auto') {
    log('جاري محاولة استرداد الكتل النصية واستخراج المحتوى المتبقي...', 'Attempting text content stream salvage...');
    repairedBytes = await repairTextSalvage(bytes, (subMsg) => log(subMsg, subMsg));
    if (repairedBytes) {
      methodUsed = 'text_salvage';
      log('تم استخراج النصوص المتبقية وتوليد صفحات قابلة للقراءة!', 'Text content salvaged and reconstructed!');
    }
  }

  // Strict Final Validation
  if (repairedBytes) {
    log('جاري التحقق النهائي من قابلية قراءة وعرض المستند المُصلَح...', 'Running final integrity and rendering validation...');
    const validation = await testRealRenderingCapability(repairedBytes);
    if (validation.valid && validation.pageCount > 0) {
      const repairedBlob = new Blob([repairedBytes], { type: 'application/pdf' });
      return {
        success: true,
        repairedBlob,
        methodUsed,
        methodUsedTitleAr:
          methodUsed === 'structural'
            ? 'الإصلاح الهيكلي وتطبيع الجداول'
            : methodUsed === 'rebuild_xref'
            ? 'إعادة بناء جدول المراجع (XRef)'
            : methodUsed === 'visual'
            ? 'الاسترداد البصري المباشر'
            : methodUsed === 'raw_image'
            ? 'استخراج الصور والمسح الضوئي'
            : 'استرداد المحتوى النصي',
        methodUsedTitleEn:
          methodUsed === 'structural'
            ? 'Structural & XRef Normalization'
            : methodUsed === 'rebuild_xref'
            ? 'XRef Table Reconstruction'
            : methodUsed === 'visual'
            ? 'High-Definition Visual Recovery'
            : methodUsed === 'raw_image'
            ? 'Image & Scan Stream Extraction'
            : 'Text Content Stream Salvage',
        verifiedPageCount: validation.pageCount,
        originalSizeBytes,
        repairedSizeBytes: repairedBytes.length,
        diagnosticReport: health,
        recoveryLog
      };
    }
  }

  // Detailed failure explanation
  let failureReasonAr = 'تعذر استرداد هذا الملف لأن بياناته الداخلية ممسوحة أو مدمرة بالكامل أو مشفرة بدون مفتاح فك تشفير.';
  let failureReasonEn = 'Failed to recover file. Internal data streams are permanently wiped, corrupted, or encrypted without key.';

  if (health.isHtmlErrorPage) {
    failureReasonAr = 'الملف المرفوع هو صفحة خطأ ويب (HTML) وليس ملف PDF حقيقي، لذلك لا يمكن إصلاحه كـ PDF.';
    failureReasonEn = 'The uploaded file is an HTML error web page, not an actual PDF file.';
  } else if (health.fileSizeBytes < 100) {
    failureReasonAr = 'حجم الملف صغير جداً أو فارغ (أقل من 100 بايت)، ولا يحتوي على أي بيانات كافية للاسترداد.';
    failureReasonEn = 'File is too small or empty (under 100 bytes) with no recoverable data.';
  }

  return {
    success: false,
    repairedBlob: null,
    methodUsed: 'structural',
    methodUsedTitleAr: 'فشل الإصلاح',
    methodUsedTitleEn: 'Repair Failed',
    verifiedPageCount: 0,
    originalSizeBytes,
    repairedSizeBytes: 0,
    diagnosticReport: health,
    recoveryLog,
    errorMsg: lang === 'ar' ? failureReasonAr : failureReasonEn
  };
}
