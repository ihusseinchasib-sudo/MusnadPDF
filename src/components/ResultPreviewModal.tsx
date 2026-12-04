import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Download,
  ZoomIn,
  ZoomOut,
  FileText,
  Eye,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { ShareIconButton } from './ShareModal';
import { loadPdfWithFallback } from '../utils/pdfProcessor';
import { isRTL } from '../utils/appTranslations';

interface ResultPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  fileUrl?: string | null;
  pdfUrl?: string | null;
  fileName: string;
  fileType?: string;
  fileSize?: string;
  lang?: string;
}

type QueuedRenderJob = {
  pageNumber: number;
  start: () => Promise<void>;
  cancel: () => void;
};

interface PdfPageCanvasProps {
  pdfDoc: any;
  pageNumber: number;
  containerWidth: number;
  zoom: number;
  defaultAspectRatio: number;
  totalPages: number;
  currentPage: number;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  onPageVisible: (pageNumber: number, ratio: number) => void;
  registerPageRef: (pageNumber: number, el: HTMLDivElement | null) => void;
  enqueueRender: (job: QueuedRenderJob) => void;
  cancelQueuedRender: (pageNumber: number) => void;
}

const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  containerWidth,
  zoom,
  defaultAspectRatio,
  totalPages,
  currentPage,
  scrollContainerRef,
  onPageVisible,
  registerPageRef,
  enqueueRender,
  cancelQueuedRender
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderedWidthRef = useRef<number>(0);
  const [isVisible, setIsVisible] = useState(pageNumber === 1);
  const [pageRatio, setPageRatio] = useState<number>(defaultAspectRatio || 1.414);
  const [isRendering, setIsRendering] = useState(false);
  const [hasRendered, setHasRendered] = useState(false);

  const setCombinedRef = useCallback(
    (node: HTMLDivElement | null) => {
      wrapperRef.current = node;
      registerPageRef(pageNumber, node);
    },
    [pageNumber, registerPageRef]
  );

  // Observe visibility inside the preview scroll viewport
  useEffect(() => {
    const node = wrapperRef.current;
    const root = scrollContainerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsVisible(entry.isIntersecting);
          if (entry.isIntersecting) {
            onPageVisible(pageNumber, entry.intersectionRatio);
          }
        }
      },
      {
        root: root || null,
        rootMargin: '250px 0px',
        threshold: [0, 0.25, 0.5, 0.75, 1]
      }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [pageNumber, scrollContainerRef, onPageVisible]);

  // Only render visible page + 1 adjacent page; keep rendered bitmaps for nearby pages
  const shouldRender = isVisible || Math.abs(pageNumber - currentPage) <= 1;
  const shouldRetainCanvas =
    isVisible || totalPages <= 12 || Math.abs(pageNumber - currentPage) <= 4;

  const targetDisplayWidth = Math.max(220, Math.floor(containerWidth * (zoom / 100)));

  // Reset tracking when pdfDoc changes
  useEffect(() => {
    renderedWidthRef.current = 0;
    setHasRendered(false);
  }, [pdfDoc]);

  useEffect(() => {
    if (!pdfDoc) return;

    if (!shouldRetainCanvas) {
      cancelQueuedRender(pageNumber);
      if (canvasRef.current && renderedWidthRef.current !== 0) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
        renderedWidthRef.current = 0;
        setHasRendered(false);
      }
      return;
    }

    if (!shouldRender) {
      cancelQueuedRender(pageNumber);
      return;
    }

    if (renderedWidthRef.current === targetDisplayWidth && hasRendered) {
      return;
    }

    let cancelled = false;
    let renderTask: any = null;

    const job: QueuedRenderJob = {
      pageNumber,
      cancel: () => {
        cancelled = true;
        try {
          renderTask?.cancel?.();
        } catch {
          // Ignore cancellation cleanup errors
        }
      },
      start: async () => {
        if (cancelled || !canvasRef.current) return;
        setIsRendering(true);

        try {
          const page = await pdfDoc.getPage(pageNumber);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const ratio = baseViewport.height / Math.max(1, baseViewport.width);
          setPageRatio(ratio);

          const cssScale = targetDisplayWidth / Math.max(1, baseViewport.width);
          const dpr = Math.min(window.devicePixelRatio || 1, zoom <= 100 ? 1.5 : 2);
          const renderViewport = page.getViewport({ scale: cssScale * dpr });

          const pixelWidth = Math.max(1, Math.floor(renderViewport.width));
          const pixelHeight = Math.max(1, Math.floor(renderViewport.height));

          // Double-buffer offscreen to avoid blanking the visible canvas during zoom/re-render
          const offscreenCanvas = document.createElement('canvas');
          offscreenCanvas.width = pixelWidth;
          offscreenCanvas.height = pixelHeight;
          const offscreenCtx = offscreenCanvas.getContext('2d', { alpha: false });
          if (!offscreenCtx || cancelled) return;

          offscreenCtx.fillStyle = '#ffffff';
          offscreenCtx.fillRect(0, 0, pixelWidth, pixelHeight);

          renderTask = page.render({
            canvasContext: offscreenCtx,
            viewport: renderViewport
          });
          await renderTask.promise;

          if (cancelled) return;
          const targetCanvas = canvasRef.current;
          if (!targetCanvas) return;

          targetCanvas.width = pixelWidth;
          targetCanvas.height = pixelHeight;
          targetCanvas.style.width = `${Math.floor(renderViewport.width / dpr)}px`;
          targetCanvas.style.height = `${Math.floor(renderViewport.height / dpr)}px`;

          const targetCtx = targetCanvas.getContext('2d', { alpha: false });
          if (targetCtx) {
            targetCtx.drawImage(offscreenCanvas, 0, 0);
          }

          renderedWidthRef.current = targetDisplayWidth;
          setHasRendered(true);
        } catch (err: any) {
          if (err?.name !== 'RenderingCancelledException') {
            console.warn(`PDF preview render warning (page ${pageNumber}):`, err);
          }
        } finally {
          setIsRendering(false);
        }
      }
    };

    enqueueRender(job);

    return () => {
      cancelled = true;
      cancelQueuedRender(pageNumber);
      try {
        renderTask?.cancel?.();
      } catch {
        // Ignore cancellation cleanup errors
      }
    };
  }, [
    pdfDoc,
    pageNumber,
    shouldRender,
    shouldRetainCanvas,
    targetDisplayWidth,
    zoom,
    hasRendered,
    enqueueRender,
    cancelQueuedRender
  ]);

  const estimatedHeight = Math.round(targetDisplayWidth * pageRatio);

  return (
    <div
      ref={setCombinedRef}
      data-page-number={pageNumber}
      style={{ width: `${targetDisplayWidth}px`, minHeight: `${estimatedHeight}px` }}
      className="relative mx-auto bg-white rounded-lg shadow-md border border-stone-200 dark:border-stone-800 overflow-hidden shrink-0 flex items-center justify-center"
    >
      <canvas ref={canvasRef} className="block max-w-full h-auto" />
      {isRendering && !hasRendered && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/70 pointer-events-none">
          <RefreshCw className="w-5 h-5 text-brand-500 animate-spin" />
        </div>
      )}
      <span className="absolute bottom-2 right-2 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-stone-900/70 text-white pointer-events-none">
        {pageNumber} / {totalPages}
      </span>
    </div>
  );
};

const getInitialContainerWidth = () => {
  if (typeof window === 'undefined') return 720;
  return Math.max(260, Math.min(window.innerWidth - 48, 840));
};

export const ResultPreviewModal: React.FC<ResultPreviewModalProps> = ({
  isOpen,
  onClose,
  fileUrl,
  pdfUrl,
  fileName,
  fileType = 'application/pdf',
  lang = 'ar'
}) => {
  const [zoom, setZoom] = useState(100);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [defaultAspectRatio] = useState<number>(1.414);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(getInitialContainerWidth);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const visibilityMapRef = useRef<Record<number, number>>({});
  const currentPageRef = useRef<number>(1);
  const renderQueueRef = useRef<Map<number, QueuedRenderJob>>(new Map());
  const activeJobRef = useRef<QueuedRenderJob | null>(null);

  currentPageRef.current = currentPage;

  const processRenderQueue = useCallback(() => {
    if (activeJobRef.current || renderQueueRef.current.size === 0) return;

    const targetPage = currentPageRef.current;
    let bestJob: QueuedRenderJob | null = null;
    let bestDist = Infinity;

    for (const job of renderQueueRef.current.values()) {
      const dist = Math.abs(job.pageNumber - targetPage);
      if (
        dist < bestDist ||
        (dist === bestDist && bestJob && job.pageNumber < bestJob.pageNumber)
      ) {
        bestDist = dist;
        bestJob = job;
      }
    }

    if (!bestJob) return;
    renderQueueRef.current.delete(bestJob.pageNumber);
    activeJobRef.current = bestJob;

    void bestJob.start().finally(() => {
      if (activeJobRef.current === bestJob) {
        activeJobRef.current = null;
      }
      processRenderQueue();
    });
  }, []);

  const enqueueRender = useCallback(
    (job: QueuedRenderJob) => {
      renderQueueRef.current.set(job.pageNumber, job);
      processRenderQueue();
    },
    [processRenderQueue]
  );

  const cancelQueuedRender = useCallback((pageNumber: number) => {
    const queued = renderQueueRef.current.get(pageNumber);
    if (queued) {
      queued.cancel();
      renderQueueRef.current.delete(pageNumber);
    }
    if (activeJobRef.current?.pageNumber === pageNumber) {
      activeJobRef.current.cancel();
    }
  }, []);

  const effectiveUrl = fileUrl || pdfUrl || null;
  const lowerName = fileName.toLowerCase();
  const isImage = Boolean(
    effectiveUrl &&
      (/\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(lowerName) ||
        fileType.toLowerCase().includes('image'))
  );
  const hasNonPdfExt =
    /\.(docx?|txt|rtf|odt|html?|xhtml|xml|md|tex|epub|zip|csv|json|png|jpe?g|webp|gif|svg|bmp)$/i.test(
      lowerName
    );
  const isPdf = Boolean(
    effectiveUrl &&
      !isImage &&
      !hasNonPdfExt &&
      (lowerName.endsWith('.pdf') || fileType.toLowerCase().includes('pdf'))
  );
  const isRtl = isRTL(lang);

  const registerPageRef = useCallback((pageNum: number, el: HTMLDivElement | null) => {
    pageRefs.current[pageNum] = el;
  }, []);

  const handlePageVisible = useCallback((pageNum: number, ratio: number) => {
    visibilityMapRef.current[pageNum] = ratio;
    let bestPage = pageNum;
    let bestRatio = -1;
    for (const [pStr, r] of Object.entries(visibilityMapRef.current)) {
      if (r > bestRatio) {
        bestRatio = r;
        bestPage = Number(pStr);
      }
    }
    if (bestRatio > 0) {
      setCurrentPage(bestPage);
    }
  }, []);

  // Track responsive container width cleanly without jittery micro-updates
  useEffect(() => {
    if (!isOpen) return;
    const el = scrollContainerRef.current;
    const updateWidth = () => {
      const targetEl = scrollContainerRef.current;
      if (targetEl && targetEl.clientWidth > 0) {
        const available = targetEl.clientWidth - 24;
        const clamped = Math.max(260, Math.min(available, 840));
        setContainerWidth((prev) => (Math.abs(clamped - prev) > 4 ? clamped : prev));
      }
    };
    updateWidth();

    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateWidth);
      ro.observe(el);
    }
    window.addEventListener('resize', updateWidth);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, [isOpen, numPages]);

  // Load PDF bytes locally using PDF.js instead of browser iframe/embed
  useEffect(() => {
    if (!isOpen || !effectiveUrl || !isPdf) {
      setPdfDoc(null);
      setNumPages(0);
      setPdfError(null);
      setPdfLoading(false);
      return;
    }

    let cancelled = false;
    let loadedDoc: any = null;

    const loadDocument = async () => {
      setPdfLoading(true);
      setPdfError(null);
      setZoom(100);
      setCurrentPage(1);
      currentPageRef.current = 1;
      visibilityMapRef.current = {};
      pageRefs.current = {};
      renderQueueRef.current.clear();
      activeJobRef.current = null;

      try {
        const response = await fetch(effectiveUrl);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const buffer = await response.arrayBuffer();
        if (cancelled) return;

        const doc = await loadPdfWithFallback(buffer);
        if (cancelled) {
          doc?.destroy?.();
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        setNumPages(doc.numPages || 1);
      } catch (err: any) {
        if (!cancelled) {
          console.error('Local PDF preview load error:', err);
          setPdfError(
            lang === 'ar'
              ? 'تعذّر عرض معاينة ملف الـ PDF هنا (قد يكون محمياً بكلمة مرور أو تالفاً). يمكنك تحميله مباشرة من زر التحميل أعلاه.'
              : 'Could not render PDF preview directly. You can download the file using the Download button above.'
          );
        }
      } finally {
        if (!cancelled) {
          setPdfLoading(false);
        }
      }
    };

    void loadDocument();

    return () => {
      cancelled = true;
      renderQueueRef.current.forEach((j) => j.cancel());
      renderQueueRef.current.clear();
      activeJobRef.current?.cancel();
      activeJobRef.current = null;
      try {
        loadedDoc?.destroy?.();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [isOpen, effectiveUrl, isPdf, lang]);

  if (!isOpen || !effectiveUrl) return null;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = effectiveUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const jumpToPage = (target: number) => {
    const clamped = Math.max(1, Math.min(numPages || 1, target));
    setCurrentPage(clamped);
    const el = pageRefs.current[clamped];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="relative w-full max-w-5xl h-[92vh] bg-white dark:bg-stone-900 rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-800 flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-3 border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-brand-500/10 text-brand-600 dark:text-brand-400 rounded-lg shrink-0">
              <Eye className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-100 truncate">
                {fileName}
              </h3>
              <p className="text-[10px] text-stone-500 dark:text-stone-400 truncate">
                {isPdf && numPages > 0
                  ? lang === 'ar'
                    ? `قارئ PDF المحلي • ${numPages} صفحة`
                    : `Local PDF Reader • ${numPages} pages`
                  : lang === 'ar'
                  ? 'معاينة مباشرة في المتصفح'
                  : lang === 'fa'
                  ? 'پیش‌نمایش مستقیم در مرورگر'
                  : 'Live Browser Preview'}
              </p>
            </div>
          </div>

          {/* Primary Action Toolbar */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="py-1.5 px-3 bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold rounded-lg shadow-sm transition flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تحميل' : 'Download'}</span>
            </button>

            <ShareIconButton
              blobUrl={effectiveUrl}
              fileName={fileName}
              customTitle={fileName}
              className="!py-1.5 !px-2.5 !rounded-lg"
            />

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 hover:bg-stone-200 dark:hover:bg-stone-800 rounded-lg text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 transition cursor-pointer"
              aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Dedicated Local Reader Controls Bar (Page Navigation & Zoom for PDF / Image) */}
        {((isPdf && numPages > 0 && !pdfError) || isImage) && (
          <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shrink-0 text-xs">
            {isPdf && numPages > 0 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => jumpToPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="p-1.5 rounded-md border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                  title={lang === 'ar' ? 'الصفحة السابقة' : 'Previous Page'}
                >
                  <ChevronRight className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
                </button>
                <span className="font-mono font-bold text-[11px] px-2 text-stone-700 dark:text-stone-200 select-none">
                  {currentPage} / {numPages}
                </span>
                <button
                  type="button"
                  onClick={() => jumpToPage(currentPage + 1)}
                  disabled={currentPage >= numPages}
                  className="p-1.5 rounded-md border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                  title={lang === 'ar' ? 'الصفحة التالية' : 'Next Page'}
                >
                  <ChevronLeft className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
                </button>
              </div>
            ) : (
              <div />
            )}

            {/* Zoom Controls */}
            <div className="flex items-center bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(50, z - 25))}
                disabled={zoom <= 50}
                className="p-1.5 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-md text-stone-700 dark:text-stone-300 disabled:opacity-40 transition cursor-pointer"
                title={lang === 'ar' ? 'تصغير' : 'Zoom Out'}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(100)}
                className="text-[11px] font-mono font-bold px-2 text-stone-700 dark:text-stone-200 cursor-pointer"
                title={lang === 'ar' ? 'إعادة ضبط التكبير' : 'Reset Zoom'}
              >
                {zoom}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(200, z + 25))}
                disabled={zoom >= 200}
                className="p-1.5 hover:bg-stone-200 dark:hover:bg-stone-700 rounded-md text-stone-700 dark:text-stone-300 disabled:opacity-40 transition cursor-pointer"
                title={lang === 'ar' ? 'تكبير' : 'Zoom In'}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Preview Content Area */}
        <div
          ref={scrollContainerRef}
          className="flex-1 bg-stone-100 dark:bg-stone-950 p-3 sm:p-4 overflow-auto relative"
        >
          {isPdf ? (
            pdfLoading ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-stone-500 dark:text-stone-300">
                <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
                <span className="text-xs font-bold">
                  {lang === 'ar' ? 'جاري فتح الملف في القارئ المحلي...' : 'Opening PDF in local reader...'}
                </span>
              </div>
            ) : pdfError ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-white dark:bg-stone-900 rounded-xl shadow-md text-center max-w-lg mx-auto">
                <AlertTriangle className="w-12 h-12 text-amber-500 mb-3" />
                <h4 className="text-sm font-bold text-stone-800 dark:text-stone-100 mb-2">
                  {fileName}
                </h4>
                <p className="text-xs text-stone-500 dark:text-stone-400 mb-5 leading-relaxed">
                  {pdfError}
                </p>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="py-2.5 px-6 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تحميل الملف الآن' : 'Download File Now'}</span>
                </button>
              </div>
            ) : pdfDoc && numPages > 0 ? (
              <div className="flex flex-col items-center gap-4 pb-4 w-max min-w-full">
                {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <PdfPageCanvas
                    key={pageNum}
                    pdfDoc={pdfDoc}
                    pageNumber={pageNum}
                    containerWidth={containerWidth}
                    zoom={zoom}
                    defaultAspectRatio={defaultAspectRatio}
                    totalPages={numPages}
                    currentPage={currentPage}
                    scrollContainerRef={scrollContainerRef}
                    onPageVisible={handlePageVisible}
                    registerPageRef={registerPageRef}
                    enqueueRender={enqueueRender}
                    cancelQueuedRender={cancelQueuedRender}
                  />
                ))}
              </div>
            ) : null
          ) : isImage ? (
            <div className="w-full h-full flex items-center justify-center overflow-auto p-2 sm:p-4">
              <img
                src={effectiveUrl}
                alt={fileName}
                style={{ transform: `scale(${zoom / 100})`, transition: 'transform 0.15s ease-out' }}
                className="max-w-full max-h-full object-contain rounded-lg shadow-xl"
              />
            </div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-white dark:bg-stone-900 rounded-xl shadow-md text-center max-w-xl mx-auto">
              <FileText className="w-16 h-16 text-brand-500 mb-4 animate-bounce" />
              <h4 className="text-base font-bold text-stone-800 dark:text-stone-100 mb-2">
                {fileName}
              </h4>
              <p className="text-xs text-stone-500 dark:text-stone-400 mb-6 leading-relaxed">
                {lang === 'ar'
                  ? 'تم تجهيز الملف بنجاح. يمكنك تنزيله أو مشاركته بالضغط على أزرار التحكم.'
                  : 'File has been processed successfully. You can download or share it using the buttons below.'}
              </p>
              <div className="flex gap-3 items-center">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="py-2.5 px-6 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تحميل الملف الآن' : 'Download File Now'}</span>
                </button>
                <ShareIconButton
                  blobUrl={effectiveUrl}
                  fileName={fileName}
                  customTitle={fileName}
                  className="!py-2.5 !px-3.5 !rounded-xl"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
