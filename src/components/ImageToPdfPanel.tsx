import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Upload,
  FileText,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Download,
  Image as ImageIcon,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Eye,
  RotateCcw
} from 'lucide-react';
import { formatBytes, canvasToArrayBuffer } from '../utils/pdfProcessor';
import { PDFDocument } from 'pdf-lib';
import { useApp } from '../context/AppContext';
import { ToolGuideButton } from './HowToGuideModal';
import { saveToVault } from '../utils/savedFilesVault';
import { ShareIconButton } from './ShareModal';
import { ResultPreviewModal } from './ResultPreviewModal';
import {
  extractFilesFromChangeEvent,
  extractFilesFromDropEvent,
  isImageFile,
  IMAGE_INPUT_ACCEPT
} from '../utils/fileUploadHelper';

interface ImageToPdfPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

const MAX_IMAGES = 100;
const MAX_LOAD_RETRIES = 3;
const MAX_CONVERT_RETRIES = 3;

type ImageItemStatus = 'queued' | 'loading' | 'ready' | 'retrying' | 'converting' | 'done' | 'failed';

interface ImageQueueItem {
  id: string;
  file: File;
  name: string;
  size: number;
  status: ImageItemStatus;
  retryCount: number;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  error?: string;
}

const VALID_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif|bmp|svg|avif|heic|heif|ico|tiff?)$/i;

function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  if (VALID_IMAGE_EXTENSIONS.test(file.name)) return true;
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image data URL'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('FileReader error'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string, timeoutMs = 15000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let settled = false;

    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Image load timeout'));
      }
    }, timeoutMs);

    img.onload = async () => {
      if (settled) return;
      try {
        if (typeof img.decode === 'function') {
          await img.decode().catch(() => {});
        }
      } catch {}
      settled = true;
      window.clearTimeout(timer);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        reject(new Error('Image has zero dimensions'));
      }
    };

    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        reject(new Error('Image element decode failed'));
      }
    };

    img.src = src;
  });
}

type DecodedImageSource =
  | { kind: 'bitmap'; source: ImageBitmap; width: number; height: number; cleanup: () => void }
  | { kind: 'element'; source: HTMLImageElement; width: number; height: number; cleanup: () => void };

/**
 * Decodes an image file with automatic internal retries across multiple decoding strategies
 * (ObjectURL -> createImageBitmap -> FileReader DataURL).
 */
async function decodeImageWithRetry(
  file: File,
  maxAttempts: number = MAX_LOAD_RETRIES,
  onRetry?: (attempt: number) => void
): Promise<DecodedImageSource> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (attempt > 1) {
      onRetry?.(attempt);
      await sleep(attempt === 2 ? 180 : 420);
    }

    // Strategy 1 (Attempt 1): ObjectURL + HTMLImageElement
    if (attempt === 1) {
      const objectUrl = URL.createObjectURL(file);
      try {
        const img = await loadHtmlImage(objectUrl);
        return {
          kind: 'element',
          source: img,
          width: img.naturalWidth,
          height: img.naturalHeight,
          cleanup: () => {
            try {
              URL.revokeObjectURL(objectUrl);
            } catch {}
          }
        };
      } catch (err) {
        lastError = err;
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {}
      }
    }

    // Strategy 2 (Attempt 2 or fallback): createImageBitmap (handles EXIF & off-main-thread decoding)
    if (attempt === 2 || attempt === 1) {
      if (typeof createImageBitmap === 'function') {
        try {
          const bitmap = await createImageBitmap(file);
          if (bitmap.width > 0 && bitmap.height > 0) {
            return {
              kind: 'bitmap',
              source: bitmap,
              width: bitmap.width,
              height: bitmap.height,
              cleanup: () => {
                try {
                  bitmap.close();
                } catch {}
              }
            };
          }
          bitmap.close();
        } catch (err) {
          lastError = err;
        }
      }
    }

    // Strategy 3 (Final fallback): FileReader DataURL + HTMLImageElement
    if (attempt >= 3) {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const img = await loadHtmlImage(dataUrl);
        return {
          kind: 'element',
          source: img,
          width: img.naturalWidth,
          height: img.naturalHeight,
          cleanup: () => {
            img.src = '';
          }
        };
      } catch (err) {
        lastError = err;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Failed to decode image after retries');
}

/**
 * Creates a lightweight preview thumbnail (max 240px) so 100 images stay fast and low-RAM.
 */
async function createLightweightThumbnail(decoded: DecodedImageSource): Promise<string> {
  const maxThumbEdge = 240;
  const scale = Math.min(1, maxThumbEdge / Math.max(decoded.width, decoded.height));
  const targetW = Math.max(1, Math.round(decoded.width * scale));
  const targetH = Math.max(1, Math.round(decoded.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Thumbnail canvas context unavailable');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(decoded.source, 0, 0, targetW, targetH);

  return new Promise<string>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) {
          reject(new Error('Failed to create thumbnail blob'));
          return;
        }
        resolve(URL.createObjectURL(blob));
      },
      'image/jpeg',
      0.74
    );
  });
}

export default function ImageToPdfPanel({ onBack }: ImageToPdfPanelProps) {
  const { lang, theme, isRtl } = useApp();

  const [items, setItems] = useState<ImageQueueItem[]>([]);
  const itemsRef = useRef<ImageQueueItem[]>([]);
  const isQueueRunningRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const cancelConvertRef = useRef<boolean>(false);

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [convertProgress, setConvertProgress] = useState<{
    current: number;
    total: number;
    statusText: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [isCheckingFiles, setIsCheckingFiles] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [successResult, setSuccessResult] = useState<{
    name: string;
    blobUrl: string;
    size: string;
    pageCount: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Localized copy with safe fallback for all 26 app languages
  const translations = {
    ar: {
      title: 'تحويل الصور إلى ملف PDF',
      desc: 'ارفع حتى 100 صورة مع حفظ ترتيب الرفع وتجهيزها تباعاً بذكاء وأمان.',
      dropLabel: 'اختر الصور المراد تحويلها (حتى 100 صورة)',
      dropSub: 'اسحب الصور هنا أو اضغط للاختيار. يتم تحميل الصور واحدة تلو الأخرى مع إعادة المحاولة تلقائياً عند تعثر أي صورة.',
      addMoreBtn: 'إضافة صور أخرى',
      clearAllBtn: 'مسح الكل',
      converting: 'جاري معالجة الصور وتوليد ملف PDF...',
      errorInvalid: 'الرجاء اختيار ملفات صور صالحة فقط (PNG, JPG, JPEG, WebP, GIF, BMP).',
      limitReachedWarning: `تم الوصول إلى الحد الأقصى (${MAX_IMAGES} صورة). تم قبول الصور ضمن الحد المسموح فقط.`,
      loadingQueueLabel: 'جاري استقبال وتجهيز الصور بالترتيب:',
      statusQueued: 'بالانتظار',
      statusLoading: 'جاري التحميل...',
      statusRetrying: 'إعادة تحميل تلقائية...',
      statusReady: 'جاهزة',
      statusConverting: 'جاري التحويل...',
      statusDone: 'تم التحويل',
      statusFailed: 'فشل التحميل',
      retryItem: 'إعادة المحاولة',
      generateBtn: 'توليد ملف PDF وحفظه',
      cancelBtn: 'إلغاء',
      successTitle: 'تم تحويل الصور إلى PDF بنجاح',
      successDesc: 'تم تجميع الصور بالترتيب الدقيق في مستند MusnadPDF وحفظه محلياً.',
      downloadBtn: 'تحميل ملف PDF',
      previewBtn: 'معاينة وفتح',
      convertAnother: 'تحويل صور أخرى',
      imagesCountLabel: 'الصور المحددة:',
      pagesSuffix: 'صفحة',
      moveUp: 'تقديم',
      moveDown: 'تأخير',
      remove: 'حذف',
      back: 'رجوع'
    },
    en: {
      title: 'Convert Images to PDF',
      desc: 'Upload up to 100 images in exact order with sequential loading and automatic internal retry.',
      dropLabel: 'Choose Images to Convert (Up to 100)',
      dropSub: 'Drag and drop images here or click to browse. Images are loaded one by one with automatic retry if any image fails.',
      addMoreBtn: 'Add More Images',
      clearAllBtn: 'Clear All',
      converting: 'Processing images and generating PDF...',
      errorInvalid: 'Please choose valid image files only (PNG, JPG, JPEG, WebP, GIF, BMP).',
      limitReachedWarning: `Maximum limit of ${MAX_IMAGES} images reached. Only images within the limit were added.`,
      loadingQueueLabel: 'Sequentially loading images in order:',
      statusQueued: 'Queued',
      statusLoading: 'Loading...',
      statusRetrying: 'Auto-retrying...',
      statusReady: 'Ready',
      statusConverting: 'Converting...',
      statusDone: 'Done',
      statusFailed: 'Failed',
      retryItem: 'Retry',
      generateBtn: 'Generate & Save PDF',
      cancelBtn: 'Cancel',
      successTitle: 'Images Converted to PDF Successfully',
      successDesc: 'Images were compiled in exact upload order into a MusnadPDF document and saved locally.',
      downloadBtn: 'Download PDF File',
      previewBtn: 'Preview & Open',
      convertAnother: 'Convert More Images',
      imagesCountLabel: 'Selected images:',
      pagesSuffix: 'pages',
      moveUp: 'Move Up',
      moveDown: 'Move Down',
      remove: 'Remove',
      back: 'Back'
    },
    fa: {
      title: 'تبدیل تصاویر به PDF',
      desc: 'تا ۱۰۰ تصویر را با حفظ ترتیب آپلود و بارگذاری مرحله‌ای به PDF تبدیل کنید.',
      dropLabel: 'انتخاب تصاویر (حداکثر ۱۰۰ تصویر)',
      dropSub: 'تصاویر را اینجا بکشید یا کلیک کنید. تصاویر یکی‌یکی بارگذاری می‌شوند و در صورت خطا به صورت خودکار مجدداً تلاش می‌شود.',
      addMoreBtn: 'افزودن تصاویر بیشتر',
      clearAllBtn: 'پاک کردن همه',
      converting: 'در حال تبدیل تصاویر و تولید فایل PDF...',
      errorInvalid: 'لطفاً فقط فایل‌های تصویر معتبر انتخاب کنید (PNG, JPG, JPEG, WebP, GIF, BMP).',
      limitReachedWarning: `حداکثر سقف مجاز (${MAX_IMAGES} تصویر) تکمیل شد.`,
      loadingQueueLabel: 'در حال بارگذاری ترتیبی تصاویر:',
      statusQueued: 'در صف',
      statusLoading: 'در حال بارگذاری...',
      statusRetrying: 'تلاش مجدد خودکار...',
      statusReady: 'آماده',
      statusConverting: 'در حال تبدیل...',
      statusDone: 'تکمیل شد',
      statusFailed: 'خطا در بارگذاری',
      retryItem: 'تلاش مجدد',
      generateBtn: 'تولید و ذخیره PDF',
      cancelBtn: 'انصراف',
      successTitle: 'تبدیل تصاویر به PDF با موفقیت انجام شد',
      successDesc: 'فایل PDF با نام MusnadPDF و ترتیب دقیق تولید و به صورت محلی ذخیره شد.',
      downloadBtn: 'دانلود فایل PDF',
      previewBtn: 'پیش‌نمایش',
      convertAnother: 'تبدیل تصاویر دیگر',
      imagesCountLabel: 'تعداد تصاویر:',
      pagesSuffix: 'صفحه',
      moveUp: 'بالا',
      moveDown: 'پایین',
      remove: 'حذف',
      back: 'بازگشت'
    }
  };

  const t = translations[lang as 'ar' | 'en' | 'fa'] || translations.en;

  const updateItemsState = useCallback((updater: (prev: ImageQueueItem[]) => ImageQueueItem[]) => {
    setItems((prev) => {
      const next = updater(prev);
      itemsRef.current = next;
      return next;
    });
  }, []);

  /**
   * Strict sequential image loader: loads ONE image at a time in exact upload order,
   * automatically retrying internally if decoding fails, so mobile devices never freeze or OOM.
   */
  const runSequentialLoaderQueue = useCallback(async () => {
    if (isQueueRunningRef.current) return;
    isQueueRunningRef.current = true;

    try {
      while (isMountedRef.current) {
        const nextItem = itemsRef.current.find((item) => item.status === 'queued');
        if (!nextItem) break;

        updateItemsState((prev) =>
          prev.map((it) =>
            it.id === nextItem.id ? { ...it, status: 'loading', error: undefined } : it
          )
        );

        let decoded: DecodedImageSource | null = null;
        try {
          decoded = await decodeImageWithRetry(nextItem.file, MAX_LOAD_RETRIES, (attempt) => {
            if (!isMountedRef.current) return;
            updateItemsState((prev) =>
              prev.map((it) =>
                it.id === nextItem.id
                  ? { ...it, status: 'retrying', retryCount: attempt - 1 }
                  : it
              )
            );
          });

          const thumbUrl = await createLightweightThumbnail(decoded);
          const w = decoded.width;
          const h = decoded.height;
          decoded.cleanup();
          decoded = null;

          if (!isMountedRef.current) {
            URL.revokeObjectURL(thumbUrl);
            break;
          }

          updateItemsState((prev) =>
            prev.map((it) => {
              if (it.id !== nextItem.id) return it;
              if (it.thumbnailUrl) {
                try {
                  URL.revokeObjectURL(it.thumbnailUrl);
                } catch {}
              }
              return {
                ...it,
                status: 'ready',
                thumbnailUrl: thumbUrl,
                width: w,
                height: h,
                error: undefined
              };
            })
          );
        } catch (err: any) {
          if (decoded) {
            try {
              decoded.cleanup();
            } catch {}
          }
          if (!isMountedRef.current) break;

          updateItemsState((prev) =>
            prev.map((it) =>
              it.id === nextItem.id
                ? {
                    ...it,
                    status: 'failed',
                    retryCount: MAX_LOAD_RETRIES,
                    error:
                      err?.message ||
                      (lang === 'ar' ? 'تعذر تحميل الصورة بعد عدة محاولات' : 'Failed to load image after retries')
                  }
                : it
            )
          );
        }

        // Micro-yield between sequential images to keep UI smooth & allow GC
        await sleep(15);
      }
    } finally {
      isQueueRunningRef.current = false;
      // Check if any items arrived right as the loop was finishing
      if (isMountedRef.current && itemsRef.current.some((it) => it.status === 'queued')) {
        void runSequentialLoaderQueue();
      }
    }
  }, [lang, updateItemsState]);

  const enqueueFiles = useCallback(
    async (rawFiles: FileList | File[]) => {
      const fileArray = Array.from(rawFiles);
      if (fileArray.length === 0) return;

      setErrorMsg(null);
      setWarningMsg(null);
      setIsCheckingFiles(true);

      try {
        const checks = await Promise.all(
          fileArray.map(async (f) => isSupportedImageFile(f) || (await isImageFile(f)))
        );
        const validImages = fileArray.filter((_, idx) => checks[idx]);
        if (validImages.length === 0) {
          setErrorMsg(t.errorInvalid);
          return;
        }

        if (successResult?.blobUrl) {
          URL.revokeObjectURL(successResult.blobUrl);
          setSuccessResult(null);
        }

        const currentCount = itemsRef.current.length;
        const availableSlots = MAX_IMAGES - currentCount;

        if (availableSlots <= 0) {
          setWarningMsg(t.limitReachedWarning);
          return;
        }

        const acceptedFiles = validImages.slice(0, availableSlots);
        if (validImages.length > availableSlots || validImages.length < fileArray.length) {
          if (validImages.length > availableSlots) {
            setWarningMsg(t.limitReachedWarning);
          } else if (validImages.length < fileArray.length) {
            setWarningMsg(
              lang === 'ar'
                ? 'تم تجاهل بعض الملفات غير الصالحة وقبول الصور فقط.'
                : 'Some unsupported non-image files were skipped.'
            );
          }
        }

        const timestamp = Date.now();
        const newQueueItems: ImageQueueItem[] = acceptedFiles.map((file, idx) => ({
          id: `img_${timestamp}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          name: file.name,
          size: file.size,
          status: 'queued',
          retryCount: 0
        }));

        // Append strictly in selection order
        updateItemsState((prev) => [...prev, ...newQueueItems]);
        void runSequentialLoaderQueue();
      } finally {
        setIsCheckingFiles(false);
      }
    },
    [lang, runSequentialLoaderQueue, successResult?.blobUrl, t.errorInvalid, t.limitReachedWarning, updateItemsState]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = extractFilesFromChangeEvent(e);
    if (selectedFiles.length > 0) {
      void enqueueFiles(selectedFiles);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    const droppedFiles = extractFilesFromDropEvent(e);
    if (droppedFiles.length > 0) {
      void enqueueFiles(droppedFiles);
    }
  };

  const handleRetrySingleItem = (itemId: string) => {
    updateItemsState((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, status: 'queued', retryCount: 0, error: undefined } : it
      )
    );
    void runSequentialLoaderQueue();
  };

  const handleRemoveItem = (itemId: string) => {
    if (isProcessing) return;
    updateItemsState((prev) => {
      const target = prev.find((it) => it.id === itemId);
      if (target?.thumbnailUrl) {
        try {
          URL.revokeObjectURL(target.thumbnailUrl);
        } catch {}
      }
      return prev.filter((it) => it.id !== itemId);
    });
  };

  const handleMoveItem = (index: number, direction: -1 | 1) => {
    if (isProcessing) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= itemsRef.current.length) return;
    updateItemsState((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  };

  /**
   * Embeds ONE image into the target PDFDocument with internal automatic retries.
   * Uses white background fill for transparency and adaptive max edge scaling for large 100-image batches.
   */
  const appendImageToPdfWithRetry = async (
    pdfDoc: PDFDocument,
    item: ImageQueueItem,
    totalImagesCount: number
  ): Promise<void> => {
    let lastError: unknown = null;

    // Adaptive quality/resolution so 100 images fit safely in browser RAM
    const maxEdgeLimit = totalImagesCount > 50 ? 2200 : totalImagesCount > 20 ? 2800 : 3800;
    const jpegQuality = totalImagesCount > 50 ? 0.82 : totalImagesCount > 20 ? 0.88 : 0.93;

    for (let attempt = 1; attempt <= MAX_CONVERT_RETRIES; attempt++) {
      if (attempt > 1) {
        updateItemsState((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, status: 'retrying', retryCount: attempt - 1 } : it
          )
        );
        await sleep(attempt === 2 ? 220 : 500);
      }

      let decoded: DecodedImageSource | null = null;
      const canvas = document.createElement('canvas');

      try {
        decoded = await decodeImageWithRetry(item.file, 2);

        // On final retry attempt, further reduce max edge in case canvas memory allocation caused failure
        const attemptEdgeLimit = attempt === MAX_CONVERT_RETRIES ? Math.min(maxEdgeLimit, 1800) : maxEdgeLimit;
        const scale = Math.min(1, attemptEdgeLimit / Math.max(decoded.width, decoded.height));
        const targetWidth = Math.max(1, Math.round(decoded.width * scale));
        const targetHeight = Math.max(1, Math.round(decoded.height * scale));

        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas 2d context is unavailable');
        }

        // Fill white background so transparent PNGs/WebPs render cleanly
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(decoded.source, 0, 0, targetWidth, targetHeight);

        decoded.cleanup();
        decoded = null;

        let embeddedImg;
        try {
          const jpegBytes = await canvasToArrayBuffer(canvas, 'image/jpeg', jpegQuality);
          embeddedImg = await pdfDoc.embedJpg(jpegBytes);
        } catch {
          // Fallback to PNG encoding if JPEG blob generation fails
          const pngBytes = await canvasToArrayBuffer(canvas, 'image/png', 1);
          embeddedImg = await pdfDoc.embedPng(pngBytes);
        }

        canvas.width = 0;
        canvas.height = 0;

        const page = pdfDoc.addPage([targetWidth, targetHeight]);
        page.drawImage(embeddedImg, {
          x: 0,
          y: 0,
          width: targetWidth,
          height: targetHeight
        });

        return;
      } catch (err) {
        lastError = err;
        if (decoded) {
          try {
            decoded.cleanup();
          } catch {}
        }
        canvas.width = 0;
        canvas.height = 0;
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Failed to convert ${item.name}`);
  };

  const handleConvert = async () => {
    const currentItems = itemsRef.current;
    if (currentItems.length === 0) return;

    // Wait briefly if any items are still queued/loading, or verify no failed items
    const pendingItems = currentItems.filter((it) => it.status === 'queued' || it.status === 'loading' || it.status === 'retrying');
    if (pendingItems.length > 0) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى الانتظار لحظة حتى يكتمل استقبال وتحميل جميع الصور بالترتيب.'
          : 'Please wait a moment until all queued images finish loading in order.'
      );
      return;
    }

    if (successResult?.blobUrl) {
      URL.revokeObjectURL(successResult.blobUrl);
      setSuccessResult(null);
    }

    cancelConvertRef.current = false;
    setIsProcessing(true);
    setErrorMsg(null);
    setWarningMsg(null);

    try {
      const pdfDoc = await PDFDocument.create();
      pdfDoc.setProducer('MusnadPDF');
      pdfDoc.setCreator('MusnadPDF');
      pdfDoc.setAuthor('MusnadPDF');

      const total = currentItems.length;
      const baseTitle =
        total === 1
          ? currentItems[0].name.replace(/\.[^/.]+$/, '') || 'MusnadPDF_Image'
          : `MusnadPDF_Images_${total}Pages`;
      pdfDoc.setTitle(baseTitle);

      // Process strictly ONE BY ONE in exact upload order
      for (let i = 0; i < total; i++) {
        if (cancelConvertRef.current || !isMountedRef.current) {
          setIsProcessing(false);
          setConvertProgress(null);
          return;
        }

        const currentItem = itemsRef.current[i];
        if (!currentItem) continue;

        setConvertProgress({
          current: i + 1,
          total,
          statusText:
            lang === 'ar'
              ? `جاري تحويل الصورة ${i + 1} من ${total} (${currentItem.name})...`
              : `Converting image ${i + 1} of ${total} (${currentItem.name})...`
        });

        updateItemsState((prev) =>
          prev.map((it) => (it.id === currentItem.id ? { ...it, status: 'converting', error: undefined } : it))
        );

        try {
          await appendImageToPdfToDoc(pdfDoc, currentItem, total);

          updateItemsState((prev) =>
            prev.map((it) => (it.id === currentItem.id ? { ...it, status: 'done' } : it))
          );
        } catch (imgErr: any) {
          updateItemsState((prev) =>
            prev.map((it) =>
              it.id === currentItem.id
                ? {
                    ...it,
                    status: 'failed',
                    error:
                      imgErr?.message ||
                      (lang === 'ar' ? 'تعذر تحويل هذه الصورة بعد عدة محاولات' : 'Conversion failed after retries')
                  }
                : it
            )
          );
          throw new Error(
            lang === 'ar'
              ? `تعذر تحويل الصورة رقم ${i + 1} ("${currentItem.name}") بعد ${MAX_CONVERT_RETRIES} محاولات تلقائية. يمكنك حذفها أو إعادة محاولتها والمتابعة.`
              : `Could not convert image #${i + 1} ("${currentItem.name}") after ${MAX_CONVERT_RETRIES} automatic retries. You can retry or remove it to continue.`
          );
        }

        // Yield between pages to prevent UI freeze and allow memory cleanup
        await sleep(20);
      }

      setConvertProgress({
        current: total,
        total,
        statusText:
          lang === 'ar'
            ? 'جاري تجميع وحفظ ملف MusnadPDF النهائي...'
            : 'Compiling and saving final MusnadPDF file...'
      });

      const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
      const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
      const pdfBlobUrl = URL.createObjectURL(pdfBlob);

      const firstBaseName = currentItems[0]?.name.replace(/\.[^/.]+$/, '') || 'Image';
      const pdfFileName =
        total === 1
          ? `${firstBaseName}_MusnadPDF.pdf`
          : `MusnadPDF_Images_${total}Pages_${Date.now().toString().slice(-4)}.pdf`;

      setSuccessResult({
        name: pdfFileName,
        blobUrl: pdfBlobUrl,
        size: formatBytes(pdfBlob.size),
        pageCount: total
      });

      saveToVault(pdfBlob, pdfFileName, 'image_to_pdf', 'تحويل الصور إلى PDF', 'Image to PDF');
    } catch (err: any) {
      console.error('Error converting images to PDF:', err);
      setErrorMsg(
        err?.message ||
          (lang === 'ar'
            ? 'فشل تحويل الصور إلى PDF. تأكد من سلامة الملفات.'
            : 'Failed to convert images to PDF. Ensure the files are valid.')
      );
    } finally {
      setIsProcessing(false);
      setConvertProgress(null);
    }
  };

  // Wrapper reference to keep method clean
  const appendImageToPdfToDoc = appendImageToPdfWithRetry;

  const resetPanel = () => {
    cancelConvertRef.current = true;
    itemsRef.current.forEach((it) => {
      if (it.thumbnailUrl) {
        try {
          URL.revokeObjectURL(it.thumbnailUrl);
        } catch {}
      }
    });
    if (successResult?.blobUrl) {
      URL.revokeObjectURL(successResult.blobUrl);
    }
    updateItemsState(() => []);
    setErrorMsg(null);
    setWarningMsg(null);
    setConvertProgress(null);
    setIsProcessing(false);
    setSuccessResult(null);
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cancelConvertRef.current = true;
      itemsRef.current.forEach((it) => {
        if (it.thumbnailUrl) {
          try {
            URL.revokeObjectURL(it.thumbnailUrl);
          } catch {}
        }
      });
    };
  }, []);

  useEffect(() => {
    return () => {
      if (successResult?.blobUrl) {
        URL.revokeObjectURL(successResult.blobUrl);
      }
    };
  }, [successResult?.blobUrl]);

  const loadedCount = items.filter(
    (it) => it.status === 'ready' || it.status === 'done' || it.status === 'converting'
  ).length;
  const isQueueLoading = items.some(
    (it) => it.status === 'queued' || it.status === 'loading' || it.status === 'retrying'
  );
  const hasFailedItems = items.some((it) => it.status === 'failed');

  return (
    <div
      className={`flex flex-col rounded-2xl border transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`}
      id="image-to-pdf-panel"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Hidden shared multi-file input (up to 100 images) */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        onClick={(e) => e.stopPropagation()}
        accept={IMAGE_INPUT_ACCEPT}
        multiple
        className="hidden"
      />

      {/* Header */}
      <div
        className="h-16 flex items-center justify-between px-4 sm:px-6 border-b shrink-0 border-inherit"
        id="image-to-pdf-header"
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={() => onBack(Boolean(items.length > 0 || isProcessing || successResult))}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
              }`}
              title={t.back}
            >
              <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
            </button>
          )}
          <h2 className="text-lg sm:text-xl font-semibold text-brand-500" id="image-to-pdf-title">
            {t.title}
          </h2>
          <ToolGuideButton toolId="image_to_pdf" />
        </div>
        <div className="flex items-center gap-2">
          {items.length > 0 && !successResult && (
            <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
              {items.length} / {MAX_IMAGES}
            </span>
          )}
          <ImageIcon className="w-5 h-5 text-brand-500" />
        </div>
      </div>

      <div className="flex-1 p-4 sm:p-6 flex flex-col overflow-y-auto" id="image-to-pdf-body">
        {items.length === 0 ? (
          <div className="flex flex-col gap-4 max-w-xl mx-auto w-full my-6 sm:my-8">
            <p className={`text-xs text-center font-semibold mb-1 ${theme === 'dark' ? 'text-stone-400' : 'text-stone-500'}`}>
              {t.desc}
            </p>
            {/* Drag & Drop Area */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 sm:p-10 flex flex-col items-center justify-center text-center cursor-pointer transition duration-200 ${
                isDraggingOver
                  ? 'border-brand-500 bg-brand-500/10 scale-[1.01]'
                  : theme === 'dark'
                    ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/60'
                    : 'border-brand-200 bg-brand-50/20 hover:border-brand-500 hover:bg-brand-50/50'
              }`}
              id="image-to-pdf-dropzone"
            >
              <div className="w-16 h-16 rounded-2xl bg-brand-50 dark:bg-stone-800 flex items-center justify-center mb-4 text-brand-500 shadow-xs">
                {isCheckingFiles ? <RefreshCw className="w-8 h-8 animate-spin" /> : <Upload className="w-8 h-8" />}
              </div>
              <h3 className="text-base font-bold mb-1.5">
                {isCheckingFiles
                  ? (lang === 'ar' ? 'جاري قراءة واستلام الصور...' : 'Receiving and preparing images...')
                  : t.dropLabel}
              </h3>
              <p className="text-xs text-stone-400 max-w-sm leading-relaxed">{t.dropSub}</p>
            </div>

            {errorMsg && (
              <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl flex items-start gap-3 mt-2 text-xs font-semibold leading-relaxed">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        ) : !successResult ? (
          <div
            className="flex flex-col gap-4 max-w-5xl mx-auto w-full"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {/* Top Controls & Sequential Progress Bar */}
            <div
              className={`p-3.5 sm:p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                isDraggingOver
                  ? 'border-brand-500 bg-brand-500/5'
                  : theme === 'dark'
                    ? 'bg-stone-950/70 border-stone-800'
                    : 'bg-[#F9F9F7] border-[#E5E5E0]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs sm:text-sm font-bold flex items-center gap-2">
                    <span>{t.imagesCountLabel}</span>
                    <span className="font-mono text-brand-500">
                      {items.length} / {MAX_IMAGES}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    {isQueueLoading
                      ? `${t.loadingQueueLabel} ${loadedCount} / ${items.length}`
                      : lang === 'ar'
                        ? 'مرتبة حسب تسلسل الرفع — جاهزة للتحويل'
                        : 'Ordered by exact upload sequence — ready to convert'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {items.length < MAX_IMAGES && (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => fileInputRef.current?.click()}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                      theme === 'dark'
                        ? 'bg-stone-800 border-stone-700 hover:bg-stone-700 text-stone-100'
                        : 'bg-white border-brand-300 hover:bg-brand-50 text-brand-700'
                    }`}
                    id="add-more-images-btn"
                  >
                    <Plus className="w-4 h-4 text-brand-500" />
                    <span>{t.addMoreBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={resetPanel}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                    theme === 'dark'
                      ? 'bg-stone-900 border-stone-700 hover:bg-red-950/40 text-red-400'
                      : 'bg-white border-red-200 hover:bg-red-50 text-red-600'
                  }`}
                  id="clear-all-images-btn"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.clearAllBtn}</span>
                </button>
              </div>
            </div>

            {/* Sequential Upload Loading Bar */}
            {isQueueLoading && (
              <div
                className={`p-3 rounded-xl border ${
                  theme === 'dark' ? 'bg-stone-950/60 border-stone-800' : 'bg-brand-50/40 border-brand-200'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span className="flex items-center gap-2 text-brand-600 dark:text-brand-400">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    {t.loadingQueueLabel}
                  </span>
                  <span className="font-mono">{loadedCount} / {items.length}</span>
                </div>
                <div className="w-full h-2 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand-500 transition-all duration-200"
                    style={{ width: `${Math.round((loadedCount / Math.max(1, items.length)) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Conversion Progress Bar */}
            {isProcessing && convertProgress && (
              <div
                className={`p-4 rounded-xl border ${
                  theme === 'dark' ? 'bg-stone-950 border-brand-500/40' : 'bg-brand-50/50 border-brand-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold mb-2">
                  <span className="flex items-center gap-2 text-brand-600 dark:text-brand-400 truncate">
                    <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                    <span className="truncate">{convertProgress.statusText}</span>
                  </span>
                  <span className="font-mono shrink-0">
                    {convertProgress.current} / {convertProgress.total}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#556B2F] transition-all duration-200"
                    style={{
                      width: `${Math.round((convertProgress.current / Math.max(1, convertProgress.total)) * 100)}%`
                    }}
                  />
                </div>
              </div>
            )}

            {warningMsg && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-start gap-2.5 text-xs font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{warningMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3.5 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl flex items-start gap-3 text-xs font-semibold leading-relaxed">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Ordered Grid of Uploaded Images */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 max-h-[430px] overflow-y-auto p-1">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className={`relative rounded-xl border p-2 flex flex-col gap-2 transition ${
                    item.status === 'failed'
                      ? 'border-red-500/50 bg-red-500/5'
                      : item.status === 'converting'
                        ? 'border-brand-500 ring-2 ring-brand-500/20'
                        : theme === 'dark'
                          ? 'bg-stone-950/70 border-stone-800'
                          : 'bg-white border-stone-200 shadow-2xs'
                  }`}
                >
                  {/* Sequence Badge */}
                  <div className="flex items-center justify-between gap-1">
                    <span className="px-2 py-0.5 rounded-md bg-brand-500 text-white text-[10px] font-mono font-bold">
                      #{idx + 1}
                    </span>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={isProcessing || idx === 0}
                        onClick={() => handleMoveItem(idx, -1)}
                        className="p-1 rounded hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-500 disabled:opacity-25 cursor-pointer"
                        title={t.moveUp}
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={isProcessing || idx === items.length - 1}
                        onClick={() => handleMoveItem(idx, 1)}
                        className="p-1 rounded hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-500 disabled:opacity-25 cursor-pointer"
                        title={t.moveDown}
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleRemoveItem(item.id)}
                        className="p-1 rounded hover:bg-red-500/10 text-red-500 disabled:opacity-25 cursor-pointer"
                        title={t.remove}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Thumbnail Box */}
                  <div
                    className={`aspect-[4/5] rounded-lg overflow-hidden flex items-center justify-center relative ${
                      theme === 'dark' ? 'bg-stone-900' : 'bg-stone-100'
                    }`}
                  >
                    {item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.name}
                        loading="lazy"
                        className="w-full h-full object-contain"
                      />
                    ) : item.status === 'failed' ? (
                      <div className="flex flex-col items-center justify-center gap-1.5 p-2 text-center text-red-500">
                        <AlertCircle className="w-6 h-6" />
                        <span className="text-[10px] font-bold">{t.statusFailed}</span>
                        <button
                          type="button"
                          onClick={() => handleRetrySingleItem(item.id)}
                          className="px-2 py-1 rounded bg-red-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer hover:bg-red-600"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{t.retryItem}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1.5 p-2 text-center text-stone-400">
                        {item.status === 'loading' || item.status === 'retrying' ? (
                          <RefreshCw className="w-5 h-5 animate-spin text-brand-500" />
                        ) : (
                          <ImageIcon className="w-5 h-5 opacity-50" />
                        )}
                        <span className="text-[10px] font-semibold">
                          {item.status === 'retrying'
                            ? t.statusRetrying
                            : item.status === 'loading'
                              ? t.statusLoading
                              : t.statusQueued}
                        </span>
                      </div>
                    )}

                    {/* Status corner indicator */}
                    {item.status === 'done' && (
                      <div className="absolute bottom-1.5 end-1.5 bg-emerald-600 text-white rounded-full p-0.5 shadow-sm">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </div>
                    )}
                    {item.status === 'converting' && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white">
                        <RefreshCw className="w-5 h-5 animate-spin" />
                      </div>
                    )}
                  </div>

                  {/* File info footer */}
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold truncate" title={item.name}>
                      {item.name}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-stone-400 font-mono mt-0.5">
                      <span>{formatBytes(item.size)}</span>
                      {item.width && item.height ? (
                        <span>
                          {item.width}×{item.height}
                        </span>
                      ) : (
                        <span>
                          {item.status === 'retrying' ? `#${item.retryCount}` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={handleConvert}
                disabled={isProcessing || isQueueLoading || hasFailedItems || items.length === 0}
                className="flex-1 py-3.5 px-5 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 disabled:pointer-events-none text-white font-bold rounded-xl transition duration-200 shadow-md cursor-pointer flex items-center justify-center gap-2"
                id="generate-images-pdf-btn"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>{t.converting}</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-5 h-5" />
                    <span>
                      {t.generateBtn} ({items.length} {t.pagesSuffix})
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isProcessing) {
                    cancelConvertRef.current = true;
                  } else {
                    resetPanel();
                  }
                }}
                className={`sm:w-44 py-3.5 px-4 border rounded-xl font-bold transition duration-200 cursor-pointer ${
                  theme === 'dark'
                    ? 'border-stone-700 hover:bg-stone-800 text-stone-300'
                    : 'border-brand-200 hover:bg-brand-50/50 text-brand-600'
                }`}
              >
                {t.cancelBtn}
              </button>
            </div>
          </div>
        ) : (
          /* Success Screen */
          <div className="flex flex-col items-center justify-center text-center py-8 sm:py-10 max-w-lg mx-auto w-full animate-fade-in">
            <div className="w-16 h-16 bg-[#556B2F] text-white rounded-2xl flex items-center justify-center mb-5 shadow-md">
              <FileText className="w-8 h-8" />
            </div>

            <h3 className="text-xl font-bold mb-2">{t.successTitle}</h3>
            <p className={`text-xs leading-relaxed max-w-sm mb-6 ${theme === 'dark' ? 'text-stone-400' : 'text-stone-500'}`}>
              {t.successDesc}
            </p>

            <div
              className={`w-full p-4 rounded-xl border mb-6 text-xs ${
                theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-brand-50/20 border-brand-200'
              }`}
            >
              <div className="flex justify-between items-center gap-4">
                <span className="font-bold text-stone-600 dark:text-stone-300 truncate max-w-[260px]" title={successResult.name}>
                  {successResult.name}
                </span>
                <span className="font-mono font-bold text-brand-500 shrink-0">
                  {successResult.pageCount} {t.pagesSuffix} • {successResult.size}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 w-full">
              <a
                href={successResult.blobUrl}
                download={successResult.name}
                className="flex-1 min-w-[160px] py-3 px-4 bg-[#556B2F] hover:bg-[#485b28] text-white font-bold rounded-xl transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
                id="image-to-pdf-download-btn"
              >
                <Download className="w-4 h-4" />
                <span>{t.downloadBtn}</span>
              </a>

              <ShareIconButton
                blobUrl={successResult.blobUrl}
                fileName={successResult.name}
                customTitle={successResult.name}
                className="!py-3 !px-4"
              />

              <button
                type="button"
                onClick={() => setIsPreviewOpen(true)}
                className={`py-3 px-4 border rounded-xl font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  theme === 'dark'
                    ? 'border-stone-700 hover:bg-stone-800 text-stone-200'
                    : 'border-brand-200 hover:bg-brand-50/50 text-brand-700'
                }`}
              >
                <Eye className="w-4 h-4" />
                <span>{t.previewBtn}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={resetPanel}
              className={`mt-3 w-full py-3 border rounded-xl font-bold text-xs transition cursor-pointer ${
                theme === 'dark'
                  ? 'border-stone-800 hover:bg-stone-800 text-stone-400'
                  : 'border-stone-200 hover:bg-stone-50 text-stone-600'
              }`}
            >
              {t.convertAnother}
            </button>
          </div>
        )}

        <ResultPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          fileUrl={successResult?.blobUrl || null}
          fileName={successResult?.name || ''}
          lang={lang}
        />
      </div>
    </div>
  );
}
