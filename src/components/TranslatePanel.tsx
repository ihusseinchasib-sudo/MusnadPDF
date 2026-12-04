import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  ArrowRight, 
  ArrowLeft,
  Languages, 
  Upload, 
  Check, 
  Download, 
  Eye, 
  FileText, 
  RefreshCw, 
  AlertCircle, 
  CheckCircle2, 
  Copy, 
  ArrowLeftRight,
  ChevronLeft, 
  ChevronRight, 
  Bookmark,
  Sparkles,
  ZoomIn,
  ZoomOut,
  Maximize,
  Columns
} from 'lucide-react';
import { formatBytes, validatePDFFile, loadPdfWithFallback } from '../utils/pdfProcessor';
import { 
  translateText, 
  translatePageText,
  translateDocumentTextWithBatches,
  cleanAndNormalizePageText,
  TRANSLATION_ENGINE_VERSION,
  isArabicText, 
  healExtractedArabicText, 
  normalizeArabicPresentationForms 
} from '../utils/localTranslator';
import { generateTranslatedPdfDoc, TranslatedPageData } from '../utils/translatedPdfGenerator';
import { saveToVault } from '../utils/savedFilesVault';
import { performOcrExtraction } from '../utils/paperProcessor';
import { useApp } from '../context/AppContext';
import { isRTL } from '../utils/appTranslations';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';
import { ResultPreviewModal } from './ResultPreviewModal';
import { TranslationProgressCard } from './TranslationProgressCard';
import { HoopoeMascot } from './HoopoeMascot';
import {
  extractSingleFileFromChangeEvent,
  extractFilesFromDropEvent,
  isPdfFile,
  readArrayBufferSafely,
  PDF_INPUT_ACCEPT
} from '../utils/fileUploadHelper';

interface TranslatePanelProps {
  onBack?: (hasWork?: boolean) => void;
}

interface TranslationProgress {
  currentPage: number;
  totalPages: number;
  percent: number;
  stage: 'extracting' | 'translating' | 'generating' | 'done';
  statusText: string;
}

/**
 * Robust, layout-aware PDF text extraction that preserves full words and lines,
 * respects RTL bidirectional reading order for Arabic documents, and reconstructs natural spacing.
 */
function extractPageTextFromItems(items: any[]): string {
  if (!items || !Array.isArray(items) || items.length === 0) return '';

  // Group items by vertical baseline (y coordinate) with 5pt grouping tolerance
  const linesMap: { y: number; items: any[] }[] = [];

  for (const item of items) {
    if (typeof item?.str !== 'string') continue;
    const ty = (item.transform && Array.isArray(item.transform) && item.transform[5] !== undefined)
      ? Math.round(item.transform[5] * 2) / 2
      : 0;

    let targetLine = linesMap.find(l => Math.abs(l.y - ty) < 5);
    if (!targetLine) {
      targetLine = { y: ty, items: [] };
      linesMap.push(targetLine);
    }
    targetLine.items.push(item);
  }

  // Sort lines from top of the page downwards (higher y first in PDF coordinate space)
  linesMap.sort((a, b) => b.y - a.y);

  const textLines: string[] = [];

  for (const line of linesMap) {
    // Detect if this line predominantly contains Arabic characters
    const arabicCharCount = line.items.reduce((acc, it) => {
      const m = (it.str || '').match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g);
      return acc + (m ? m.length : 0);
    }, 0);
    const latinCharCount = line.items.reduce((acc, it) => {
      const m = (it.str || '').match(/[a-zA-Z]/g);
      return acc + (m ? m.length : 0);
    }, 0);

    const isArabicLine = arabicCharCount > latinCharCount;

    // In Arabic PDFs, text runs from RIGHT to LEFT.
    // If sorted xA - xB, Arabic lines get reversed.
    // For Arabic lines: sort from right to left (xB - xA).
    // For Latin lines: sort from left to right (xA - xB).
    line.items.sort((a, b) => {
      const xA = (a.transform && a.transform[4]) || 0;
      const xB = (b.transform && b.transform[4]) || 0;
      return isArabicLine ? xB - xA : xA - xB;
    });

    let lineText = '';
    for (let i = 0; i < line.items.length; i++) {
      const cur = line.items[i];
      const str = cur.str || '';
      if (!str) continue;

      lineText += str;

      const next = line.items[i + 1];
      if (next) {
        if (!/\s$/.test(str) && !/^\s/.test(next.str || '')) {
          const curX = (cur.transform && cur.transform[4]) || 0;
          const nextX = (next.transform && next.transform[4]) || 0;
          const curW = cur.width || 0;
          const fontSize = Math.abs(cur.transform ? cur.transform[0] : 12) || 12;

          const gap = isArabicLine
            ? (curX - (nextX + (next.width || 0)))
            : (nextX - (curX + curW));

          if (gap > fontSize * 0.22) {
            lineText += ' ';
          }
        }
      }
    }

    const trimmed = lineText.trim();
    if (trimmed) {
      textLines.push(trimmed);
    }
  }

  const rawFullText = textLines.join('\n');
  const normalizedForms = normalizeArabicPresentationForms(rawFullText);
  return healExtractedArabicText(normalizedForms);
}

export default function TranslatePanel({ onBack }: TranslatePanelProps) {
  const { lang, theme } = useApp();
  const isRtl = isRTL(lang);

  // File state
  const [file, setFile] = useState<File | null>(null);
  const [fileSize, setFileSize] = useState<string>('');
  const [pageCount, setPageCount] = useState<number>(0);
  const [pdfDocProxy, setPdfDocProxy] = useState<any>(null);

  // Settings: Source and Target languages
  const [sourceLang, setSourceLang] = useState<'ar' | 'en'>('en');
  const [targetLang, setTargetLang] = useState<'ar' | 'en'>('ar');
  const [rangeMode, setRangeMode] = useState<'all' | 'custom'>('all');
  const [customRange, setCustomRange] = useState<{ from: number; to: number }>({ from: 1, to: 1 });

  // Translation State
  const [isLoadingFile, setIsLoadingFile] = useState<boolean>(false);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [progress, setProgress] = useState<TranslationProgress>({
    currentPage: 0,
    totalPages: 0,
    percent: 0,
    stage: 'extracting',
    statusText: ''
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Results State
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [translatedPages, setTranslatedPages] = useState<TranslatedPageData[]>([]);
  const [currentResultPageIdx, setCurrentResultPageIdx] = useState<number>(0);
  const [translatedPdfUrl, setTranslatedPdfUrl] = useState<string | null>(null);
  const [translatedBlob, setTranslatedBlob] = useState<Blob | null>(null);
  const [translatedPdfDocProxy, setTranslatedPdfDocProxy] = useState<any>(null);
  const [isSavedToVault, setIsSavedToVault] = useState<boolean>(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  
  // Real Page View Modes: 'translated' (Real Translated Page), 'original' (Real Original Page), 'split' (Side by side), 'text' (Text transcript)
  const [viewMode, setViewMode] = useState<'translated' | 'original' | 'split' | 'text'>('translated');
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [isRenderingCanvas, setIsRenderingCanvas] = useState<boolean>(false);

  // Canvas Refs for Real Page Rendering
  const translatedCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<boolean>(false);

  // Clean up Object URL on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current = true;
      if (translatedPdfUrl) {
        URL.revokeObjectURL(translatedPdfUrl);
      }
    };
  }, [translatedPdfUrl]);

  // Handle file selection with robust validation
  const handleFileSelect = async (selectedFile: File) => {
    abortControllerRef.current = false;
    setIsLoadingFile(true);
    setErrorMsg(null);
    try {
      const validPdf = await isPdfFile(selectedFile);
      if (!validPdf) {
        setErrorMsg(isRtl ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please select a valid PDF file only.');
        return;
      }

      const validation = await validatePDFFile(selectedFile);
      if (!validation.valid) {
        setErrorMsg(validation.error || (isRtl ? 'ملف PDF غير صالح أو تالف' : 'Invalid or corrupted PDF file'));
        return;
      }

      setFile(selectedFile);
      setFileSize(formatBytes(selectedFile.size));
      setIsCompleted(false);
      setTranslatedPages([]);
      setTranslatedPdfUrl(null);
      setTranslatedBlob(null);
      setTranslatedPdfDocProxy(null);

      const buffer = await readArrayBufferSafely(selectedFile);
      const pdf = await loadPdfWithFallback({ data: new Uint8Array(buffer) });
      if (abortControllerRef.current) return;

      setPdfDocProxy(pdf);
      setPageCount(pdf.numPages);
      setCustomRange({ from: 1, to: pdf.numPages });

      // Auto-detect language from first page
      try {
        const firstPage = await pdf.getPage(1);
        const textContent = await firstPage.getTextContent();
        const extractedFirst = extractPageTextFromItems(textContent?.items || []);

        if (extractedFirst.trim().length > 0) {
          if (isArabicText(extractedFirst)) {
            setSourceLang('ar');
            setTargetLang('en');
          } else {
            setSourceLang('en');
            setTargetLang('ar');
          }
        }
      } catch (detectErr) {
        console.warn('Language auto-detection warning:', detectErr);
      }
    } catch (err: any) {
      console.error('Error loading PDF:', err);
      setFile(null);
      setErrorMsg(err?.message || (isRtl ? 'تعذر قراءة ملف PDF، يرجى التأكد من سلامته.' : 'Could not read PDF file, please ensure it is valid.'));
    } finally {
      setIsLoadingFile(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = extractFilesFromDropEvent(e);
    if (dropped.length > 0) {
      handleFileSelect(dropped[0]);
    }
  };

  // Swap translation languages
  const handleSwapLanguages = () => {
    setSourceLang(prev => (prev === 'ar' ? 'en' : 'ar'));
    setTargetLang(prev => (prev === 'ar' ? 'en' : 'ar'));
  };

  // Run Translation Pipeline with authentic, clean page extraction and real document generation
  const handleStartTranslation = async () => {
    if (!pdfDocProxy || !file) return;

    abortControllerRef.current = false;
    setIsTranslating(true);
    setErrorMsg(null);
    setIsCompleted(false);

    const startPage = rangeMode === 'all' ? 1 : Math.max(1, customRange.from);
    const endPage = rangeMode === 'all' ? pageCount : Math.min(pageCount, customRange.to);
    const totalSelectedPages = Math.max(1, endPage - startPage + 1);

    const extractedAndTranslated: TranslatedPageData[] = [];

    try {
      for (let pageNum = startPage; pageNum <= endPage; pageNum++) {
        if (abortControllerRef.current) break;

        const currentIdx = pageNum - startPage + 1;
        const percent = Math.round(((currentIdx - 0.5) / totalSelectedPages) * 75);

        setProgress({
          currentPage: currentIdx,
          totalPages: totalSelectedPages,
          percent,
          stage: 'extracting',
          statusText: isRtl 
            ? `جاري قراءة واستخراج الصفحة ${pageNum} من ${pageCount}...`
            : `Reading and extracting page ${pageNum} of ${pageCount}...`
        });

        // Yield briefly to browser UI
        await new Promise(r => setTimeout(r, 25));

        const pageStartTime = Date.now();
        const page = await pdfDocProxy.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.0 });
        const textContent = await page.getTextContent();
        
        // High-accuracy layout-aware text extraction & immediate whitespace normalization
        const rawItems = textContent?.items || [];
        let cleanExtractedText = cleanAndNormalizePageText(extractPageTextFromItems(rawItems));
        const extractionMs = Date.now() - pageStartTime;
        let ocrUsed = false;

        // Enhanced Smart OCR Trigger:
        // Evaluates character count (<30), item density, or garbled non-word characters
        const wordsInText = cleanExtractedText.split(/\s+/).filter(Boolean);
        const isSuspiciouslySparse = cleanExtractedText.length < 30 || wordsInText.length < 6 || rawItems.length < 3;

        if (isSuspiciouslySparse) {
          setProgress({
            currentPage: currentIdx,
            totalPages: totalSelectedPages,
            percent: Math.round(((currentIdx - 0.7) / totalSelectedPages) * 75),
            stage: 'extracting',
            statusText: isRtl 
              ? `الصفحة ${pageNum}: جاري استخراج النص عبر التعرف الضوئي على الحروف (OCR)...`
              : `Page ${pageNum}: Extracting text via OCR scan...`
          });

          try {
            const ocrCanvas = document.createElement('canvas');
            ocrCanvas.width = Math.round(viewport.width * 1.5);
            ocrCanvas.height = Math.round(viewport.height * 1.5);
            const ocrCtx = ocrCanvas.getContext('2d');
            if (ocrCtx) {
              await page.render({
                canvasContext: ocrCtx,
                viewport: page.getViewport({ scale: 1.5 })
              }).promise;
              const ocrRes = await performOcrExtraction(ocrCanvas, undefined, sourceLang === 'ar' ? 'ara+eng' : 'eng+ara');
              if (ocrRes?.text && ocrRes.text.trim().length >= 15) {
                cleanExtractedText = cleanAndNormalizePageText(ocrRes.text);
                ocrUsed = true;
                console.log(`[Hudhud PDF Pipeline] PAGE ${pageNum} OCR Recovered -> ${cleanExtractedText.length} characters`);
              }
            }
          } catch (ocrErr) {
            console.warn(`[Hudhud PDF Pipeline] OCR fallback for page ${pageNum} skipped:`, ocrErr);
          }
        }

        setProgress({
          currentPage: currentIdx,
          totalPages: totalSelectedPages,
          percent: Math.round(((currentIdx - 0.7) / totalSelectedPages) * 75),
          stage: 'translating',
          statusText: isRtl 
            ? `الصفحة ${pageNum} من ${pageCount}: جاري إرسال الترجمة في طلب واحد (${cleanExtractedText.length} حرف)...`
            : `Page ${pageNum} of ${pageCount}: Translating in 1 single request (${cleanExtractedText.length} chars)...`
        });

        // Translate using single-request page translator with validation and diagnostics
        const translateStartTime = Date.now();
        const translationOutcome = await translatePageText(
          cleanExtractedText, 
          sourceLang, 
          targetLang,
          (chunkIdx, totalChunks) => {
            setProgress({
              currentPage: currentIdx,
              totalPages: totalSelectedPages,
              percent: Math.round(((currentIdx - 1 + (chunkIdx / Math.max(1, totalChunks))) / totalSelectedPages) * 75),
              stage: 'translating',
              statusText: isRtl 
                ? (totalChunks === 1 
                    ? `الصفحة ${pageNum} من ${pageCount}: جاري الترجمة في طلب واحد (${cleanExtractedText.length} حرف)...`
                    : `الصفحة ${pageNum} من ${pageCount}: جاري ترجمة الجزء ${chunkIdx} من ${totalChunks}...`)
                : (totalChunks === 1 
                    ? `Page ${pageNum} of ${pageCount}: Translating (1 request - ${cleanExtractedText.length} chars)...`
                    : `Page ${pageNum} of ${pageCount}: Translating part ${chunkIdx} of ${totalChunks}...`)
            });
          },
          pageNum
        );
        const translationMs = Date.now() - translateStartTime;

        // Diagnostic breakdown log for developers and monitoring
        console.log(
          `[Hudhud Diagnostics] Page ${pageNum} | Version: ${TRANSLATION_ENGINE_VERSION} | ` +
          `Extraction: ${extractionMs}ms | OCR: ${ocrUsed ? 'applied' : 'skipped'} | ` +
          `Translation: ${translationMs}ms | Status: ${translationOutcome.success ? 'success' : 'failed'}`
        );

        // If translation failed completely on a page with meaningful source text, notify user clearly
        let finalPageTranslation = translationOutcome.text;
        if (!translationOutcome.success && cleanExtractedText.length > 20) {
          console.warn(`[Hudhud PDF Pipeline] Page ${pageNum} translation failed: ${translationOutcome.error}`);
          finalPageTranslation = translationOutcome.text || (isRtl 
            ? `[تعذر ترجمة هذه الصفحة بدقة: ${translationOutcome.error || 'خطأ في الاتصال'}]`
            : `[Failed to translate page accurately: ${translationOutcome.error || 'Connection error'}]`);
        }

        extractedAndTranslated.push({
          pageNumber: pageNum,
          originalText: cleanExtractedText,
          translatedText: finalPageTranslation,
          width: viewport.width,
          height: viewport.height,
          engineVersion: TRANSLATION_ENGINE_VERSION,
          translationStatus: translationOutcome.success ? 'success' : 'failed',
          diagnostics: {
            extractionMs,
            ocrUsed,
            translationMs,
            charCount: cleanExtractedText.length
          }
        });
      }

      if (abortControllerRef.current) return;

      // Final integrity check across all pages
      const emptyPages = extractedAndTranslated.filter(p => p.originalText.trim().length > 30 && (!p.translatedText || !p.translatedText.trim()));
      if (emptyPages.length > 0) {
        console.warn(`[Hudhud PDF Pipeline] Warning: ${emptyPages.length} pages have empty translations.`);
      }

      // Compile authentic translated PDF document
      setProgress({
        currentPage: totalSelectedPages,
        totalPages: totalSelectedPages,
        percent: 85,
        stage: 'generating',
        statusText: isRtl 
          ? 'جاري بناء وتنسيق صفحات PDF المترجمة...'
          : 'Compiling translated PDF document pages...'
      });

      await new Promise(r => setTimeout(r, 40));

      const pdfTitle = `${file.name.replace(/\.pdf$/i, '')}_translated_${targetLang}`;
      const generatedPdfBytes = await generateTranslatedPdfDoc(extractedAndTranslated, targetLang, pdfTitle);
      
      if (abortControllerRef.current) return;

      const blob = new Blob([generatedPdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      // Load translated document proxy for real page canvas rendering
      setProgress({
        currentPage: totalSelectedPages,
        totalPages: totalSelectedPages,
        percent: 95,
        stage: 'generating',
        statusText: isRtl ? 'جاري تجهيز العرض الاحترافي للصفحات...' : 'Preparing real page preview...'
      });

      try {
        const arrayBuf = await blob.arrayBuffer();
        const proxy = await loadPdfWithFallback({ data: new Uint8Array(arrayBuf) });
        setTranslatedPdfDocProxy(proxy);
      } catch (proxyErr) {
        console.warn('Notice loading translated proxy:', proxyErr);
      }

      // Calculate natural responsive fit scale to prevent unnatural excessive zoom
      let naturalScale = 1.0;
      if (viewportContainerRef.current) {
        const cW = viewportContainerRef.current.clientWidth;
        const pad = cW < 640 ? 24 : 64;
        const availableW = Math.max(260, cW - pad);
        const standardPageW = 595.28;
        naturalScale = Math.max(0.4, Math.min(1.0, Number((availableW / standardPageW).toFixed(2))));
      } else if (typeof window !== 'undefined' && window.innerWidth < 640) {
        naturalScale = Math.max(0.45, Math.min(0.65, Number(((window.innerWidth - 32) / 595.28).toFixed(2))));
      }

      setProgress({
        currentPage: totalSelectedPages,
        totalPages: totalSelectedPages,
        percent: 100,
        stage: 'done',
        statusText: isRtl ? 'اكتملت الترجمة بنجاح!' : 'Translation completed successfully!'
      });

      setTranslatedPages(extractedAndTranslated);
      setTranslatedBlob(blob);
      setTranslatedPdfUrl(url);
      setCurrentResultPageIdx(0);
      setViewMode('translated');
      setZoomScale(naturalScale);
      setIsCompleted(true);
      setIsTranslating(false);

    } catch (err: any) {
      console.error('Translation error:', err);
      setErrorMsg(isRtl ? `حدث خطأ أثناء الترجمة: ${err?.message || 'خطأ غير معروف'}` : `An error occurred: ${err?.message || 'Unknown error'}`);
      setIsTranslating(false);
    }
  };

  // Render a specific real PDF page to a canvas element with high DPI clarity
  const renderPageToCanvas = useCallback(async (
    docProxy: any,
    pageNumber: number,
    canvas: HTMLCanvasElement | null,
    scale: number
  ) => {
    if (!docProxy || !canvas) return;
    try {
      const page = await docProxy.getPage(pageNumber);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      
      const viewport = page.getViewport({ scale: scale * dpr });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.style.width = `${viewport.width / dpr}px`;
      canvas.style.height = `${viewport.height / dpr}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        viewport
      }).promise;
    } catch (renderErr) {
      console.warn(`Error rendering canvas page ${pageNumber}:`, renderErr);
    }
  }, []);

  // Update canvas rendering whenever page, viewMode, or zoom changes
  useEffect(() => {
    if (!isCompleted || translatedPages.length === 0) return;

    let isMounted = true;
    setIsRenderingCanvas(true);

    const activeItem = translatedPages[currentResultPageIdx];
    if (!activeItem) return;

    const realOriginalPageNum = activeItem.pageNumber;
    // Translated document page number corresponds to index + 1 in generated PDF
    const realTranslatedPageNum = currentResultPageIdx + 1;

    const render = async () => {
      try {
        if ((viewMode === 'translated' || viewMode === 'split') && translatedPdfDocProxy && translatedCanvasRef.current) {
          await renderPageToCanvas(translatedPdfDocProxy, realTranslatedPageNum, translatedCanvasRef.current, zoomScale);
        }

        if ((viewMode === 'original' || viewMode === 'split') && pdfDocProxy && originalCanvasRef.current) {
          await renderPageToCanvas(pdfDocProxy, realOriginalPageNum, originalCanvasRef.current, zoomScale);
        }
      } catch (err) {
        console.warn('Canvas render error:', err);
      } finally {
        if (isMounted) setIsRenderingCanvas(false);
      }
    };

    render();

    return () => {
      isMounted = false;
    };
  }, [
    isCompleted, 
    currentResultPageIdx, 
    viewMode, 
    zoomScale, 
    translatedPdfDocProxy, 
    pdfDocProxy, 
    translatedPages, 
    renderPageToCanvas
  ]);

  // Calculate natural responsive fit scale
  const calculateNaturalScale = useCallback(() => {
    if (!viewportContainerRef.current) {
      if (typeof window !== 'undefined' && window.innerWidth < 640) {
        return Math.max(0.45, Math.min(0.65, Number(((window.innerWidth - 32) / 595.28).toFixed(2))));
      }
      return 1.0;
    }
    const containerW = viewportContainerRef.current.clientWidth;
    const pad = containerW < 640 ? 24 : 64;
    const availableW = Math.max(260, containerW - pad);
    const standardPageW = 595.28;
    const divisor = viewMode === 'split' ? standardPageW * 2 + 40 : standardPageW;
    return Math.max(0.35, Math.min(1.2, Number((availableW / divisor).toFixed(2))));
  }, [viewMode]);

  // Fit to screen width
  const handleFitWidth = () => {
    const targetScale = calculateNaturalScale();
    setZoomScale(targetScale);
  };

  // Save & Download combined action (standard across all tools in Hudhud)
  const handleSaveAndDownload = async () => {
    if (!translatedBlob || !file) return;

    // 1. Auto-save to vault
    try {
      const fileName = `${file.name.replace(/\.pdf$/i, '')}_${targetLang.toUpperCase()}_translated.pdf`;
      await saveToVault(
        translatedBlob,
        fileName,
        'translate_pdf',
        'ترجمة صفحات PDF',
        'Translate PDF Pages',
        'application/pdf'
      );
      setIsSavedToVault(true);
      setTimeout(() => setIsSavedToVault(false), 3000);
    } catch (err) {
      console.error('Failed to save to vault:', err);
    }

    // 2. Trigger browser download
    if (translatedPdfUrl) {
      const a = document.createElement('a');
      a.href = translatedPdfUrl;
      a.download = `${file.name.replace(/\.pdf$/i, '')}_${targetLang.toUpperCase()}_translated.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  // Copy current page text
  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  // Reset to upload another file
  const handleReset = () => {
    abortControllerRef.current = true;
    if (translatedPdfUrl) {
      URL.revokeObjectURL(translatedPdfUrl);
    }
    setFile(null);
    setPageCount(0);
    setFileSize('');
    setPdfDocProxy(null);
    setTranslatedPdfDocProxy(null);
    setIsCompleted(false);
    setTranslatedPages([]);
    setTranslatedPdfUrl(null);
    setTranslatedBlob(null);
    setErrorMsg(null);
    setProgress({
      currentPage: 0,
      totalPages: 0,
      percent: 0,
      stage: 'extracting',
      statusText: ''
    });
  };

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="translate-panel-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header matching Sleek Interface */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="translate-panel-header"
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button 
              onClick={() => onBack(Boolean(file || isTranslating || isCompleted))}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
              }`}
              title={isRtl ? 'رجوع' : 'Back'}
              id="translate-back-btn"
            >
              <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
            </button>
          )}
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-brand-500" id="translate-panel-title">
              {isRtl ? 'ترجمة صفحات PDF' : 'Translate PDF Pages'}
            </h2>
            <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 rounded tracking-wider">
              Beta
            </span>
          </div>
          <ToolGuideButton toolId="translate_pdf" />
        </div>

        <div className="flex items-center gap-2">
          <ShareIconButton customTitle={isRtl ? 'ترجمة صفحات PDF' : 'Translate PDF Pages'} />
          <Languages className="w-5 h-5 text-brand-500" />
        </div>
      </div>

      <div className="flex-1 p-6 flex flex-col gap-4">
        {/* Error Alert */}
        {errorMsg && (
          <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-medium" id="translate-error-alert">
            {errorMsg}
          </div>
        )}

        {/* State 1: Uploading File / Initial Dropzone matching standard tools */}
        {!file && isLoadingFile ? (
          <div className="border-2 border-dashed border-brand-400 rounded-lg p-10 text-center flex flex-col items-center justify-center min-h-[220px] flex-1 gap-3">
            <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
            <p className="font-medium text-stone-700 dark:text-stone-300 text-sm">
              {isRtl ? 'جاري قراءة وفحص ملف الـ PDF...' : 'Reading and verifying PDF file...'}
            </p>
          </div>
        ) : !file && (
          <div 
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[220px] flex-1 ${
              theme === 'dark' 
                ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/70' 
                : 'border-[#ced5bd] bg-brand-50/50 hover:border-brand-500 hover:bg-brand-100/30'
            }`}
            id="translate-upload-dropzone"
          >
            <input 
              ref={fileInputRef} 
              type="file" 
              accept={PDF_INPUT_ACCEPT} 
              className="hidden" 
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                const selected = extractSingleFileFromChangeEvent(e);
                if (selected) {
                  handleFileSelect(selected);
                }
              }}
            />
            <Upload className="w-8 h-8 text-brand-500 mb-2" />
            <p className="font-medium text-stone-700 dark:text-stone-300 text-sm">
              {isRtl ? 'اختر ملف PDF أو اسحبه إلى هنا' : 'Select a PDF File or drag and drop'}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-md leading-relaxed">
              {isRtl 
                ? 'تتطلب الترجمة اتصالاً بالإنترنت: يتم استخراج النصوص وبناء الملف النهائي محلياً في متصفحك، وتُرسل النصوص المستخرجة فقط عبر HTTPS مشفر إلى Gemini 4 Flash دون رفع ملف PDF الأصلي أو تخزينه.'
                : 'Requires an active internet connection: PDF parsing and final document assembly run locally in your browser, while only extracted text snippets are sent over encrypted HTTPS to Gemini 4 Flash with zero file uploads or storage.'}
            </p>
          </div>
        )}

      {/* State 2: File Selected & Translation Setup */}
      {file && !isTranslating && !isCompleted && (
        <div className="space-y-5">
          {/* File Card */}
          <div className="p-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl flex items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-stone-900 dark:text-stone-100 text-sm truncate" title={file.name}>
                  {file.name}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 flex items-center gap-2">
                  <span>{fileSize}</span>
                  <span>•</span>
                  <span>{pageCount} {isRtl ? 'صفحات' : 'pages'}</span>
                </p>
              </div>
            </div>

            <button
              onClick={handleReset}
              className="px-3 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg transition-colors cursor-pointer shrink-0"
              id="btn-change-file"
            >
              {isRtl ? 'تغيير الملف' : 'Change File'}
            </button>
          </div>

          {/* Language Selection Card */}
          <div className="p-5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl shadow-2xs space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center">
              {/* Source Language */}
              <div className="md:col-span-5 space-y-1.5">
                <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {isRtl ? 'لغة الملف' : 'Source Language'}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSourceLang('ar');
                      setTargetLang('en');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      sourceLang === 'ar'
                        ? 'bg-brand-600 text-white border-brand-600 shadow-2xs'
                        : 'bg-stone-50 dark:bg-stone-800/80 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span>عربي</span>
                    {sourceLang === 'ar' && <Check className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSourceLang('en');
                      setTargetLang('ar');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      sourceLang === 'en'
                        ? 'bg-brand-600 text-white border-brand-600 shadow-2xs'
                        : 'bg-stone-50 dark:bg-stone-800/80 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span>English</span>
                    {sourceLang === 'en' && <Check className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Swap Button */}
              <div className="md:col-span-1 flex justify-center pt-2 md:pt-4">
                <button
                  type="button"
                  onClick={handleSwapLanguages}
                  className="p-2 rounded-full border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition shadow-2xs cursor-pointer"
                  title={isRtl ? 'تبديل اللغات' : 'Swap languages'}
                  id="btn-swap-languages"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              {/* Target Language */}
              <div className="md:col-span-5 space-y-1.5">
                <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {isRtl ? 'الترجمة إلى' : 'Target Language'}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTargetLang('ar');
                      setSourceLang('en');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      targetLang === 'ar'
                        ? 'bg-brand-600 text-white border-brand-600 shadow-2xs'
                        : 'bg-stone-50 dark:bg-stone-800/80 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span>عربي</span>
                    {targetLang === 'ar' && <Check className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTargetLang('en');
                      setSourceLang('ar');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs sm:text-sm font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      targetLang === 'en'
                        ? 'bg-brand-600 text-white border-brand-600 shadow-2xs'
                        : 'bg-stone-50 dark:bg-stone-800/80 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span>English</span>
                    {targetLang === 'en' && <Check className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Page Range Selection */}
            <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-1.5 cursor-pointer text-stone-700 dark:text-stone-300 font-medium">
                  <input
                    type="radio"
                    name="pageRange"
                    checked={rangeMode === 'all'}
                    onChange={() => setRangeMode('all')}
                    className="w-3.5 h-3.5 accent-brand-600 cursor-pointer"
                  />
                  <span>{isRtl ? `كل الصفحات (${pageCount})` : `All Pages (${pageCount})`}</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer text-stone-700 dark:text-stone-300 font-medium">
                  <input
                    type="radio"
                    name="pageRange"
                    checked={rangeMode === 'custom'}
                    onChange={() => setRangeMode('custom')}
                    className="w-3.5 h-3.5 accent-brand-600 cursor-pointer"
                  />
                  <span>{isRtl ? 'نطاق محدد' : 'Custom Range'}</span>
                </label>
              </div>

              {rangeMode === 'custom' && (
                <div className="flex items-center gap-1.5">
                  <span className="text-stone-500">{isRtl ? 'من' : 'From'}</span>
                  <input
                    type="number"
                    min={1}
                    max={pageCount}
                    value={customRange.from}
                    onChange={(e) => setCustomRange({ ...customRange, from: Math.max(1, parseInt(e.target.value) || 1) })}
                    className="w-14 px-2 py-1 text-xs border border-stone-300 dark:border-stone-600 rounded bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-center"
                  />
                  <span className="text-stone-500">{isRtl ? 'إلى' : 'To'}</span>
                  <input
                    type="number"
                    min={customRange.from}
                    max={pageCount}
                    value={customRange.to}
                    onChange={(e) => setCustomRange({ ...customRange, to: Math.min(pageCount, parseInt(e.target.value) || 1) })}
                    className="w-14 px-2 py-1 text-xs border border-stone-300 dark:border-stone-600 rounded bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-center"
                  />
                </div>
              )}
            </div>

            {/* Exact Required Disclaimer */}
            <div className="p-3 bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-800 rounded-lg text-center">
              <p className="text-xs sm:text-sm font-medium text-stone-600 dark:text-stone-300">
                {isRtl 
                  ? 'باستمرارك فانت توافق على احتمال وجود اخطاء املائية' 
                  : 'By continuing, you agree to the possibility of typographical errors'}
              </p>
            </div>
          </div>

          {/* Bottom Action Bar with Translate Button */}
          <div className="flex justify-end pt-1">
            <button
              onClick={handleStartTranslation}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 active:bg-brand-800 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
              id="btn-start-translation"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isRtl ? 'ترجمة' : 'Translate'}</span>
            </button>
          </div>
        </div>
      )}

      {/* State 3: Translation in Progress */}
      {isTranslating && (
        <>
          <TranslationProgressCard 
            targetPercent={progress.percent} 
            isCompleted={isCompleted} 
            isRtl={isRtl} 
          />
          <HoopoeMascot />
        </>
      )}

      {/* State 4: Translation Completed - Real Page Interactive Viewer */}
      {isCompleted && translatedPages.length > 0 && (
        <div className="space-y-4">
          {/* Top Success Bar & Actions */}
          <div className="p-3.5 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-stone-900 dark:text-stone-100 text-xs sm:text-sm">
                  {isRtl ? 'اكتملت الترجمة بنجاح' : 'Translation Completed'}
                </h3>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  {isRtl 
                    ? `تمت معالجة وترجمة ${translatedPages.length} صفحة.`
                    : `Processed and translated ${translatedPages.length} pages.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleSaveAndDownload}
                className="px-3.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-medium text-xs flex items-center gap-1.5 transition shadow-2xs cursor-pointer"
                title={isRtl ? 'حفظ في الخزنة وتحميل الملف لجهازك' : 'Save to Vault and Download PDF'}
                id="btn-save-download-translated-pdf"
              >
                {isSavedToVault ? <Check className="w-3.5 h-3.5 text-emerald-200" /> : <Download className="w-3.5 h-3.5" />}
                <span>{isSavedToVault ? (isRtl ? 'تم الحفظ والتحميل' : 'Saved & Downloaded') : (isRtl ? 'حفظ وتحميل PDF المترجم' : 'Save & Download Translated PDF')}</span>
              </button>

              <button
                onClick={() => setIsPreviewOpen(true)}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-medium text-xs flex items-center gap-1.5 transition cursor-pointer"
                title={isRtl ? 'معاينة المستند' : 'Preview Document'}
                id="btn-preview-translated-pdf"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{isRtl ? 'معاينة' : 'Preview'}</span>
              </button>

              <button
                onClick={handleReset}
                className="px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-medium text-xs flex items-center gap-1.5 transition cursor-pointer"
                title={isRtl ? 'ملف جديد' : 'New file'}
                id="btn-new-translation"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isRtl ? 'جديد' : 'New'}</span>
              </button>
            </div>
          </div>

          {/* Real Page Canvas Interactive Stage */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-2xs overflow-hidden">
            {/* Viewer Toolbar */}
            <div className="p-3 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3 bg-stone-50/50 dark:bg-stone-900/50">
              
              {/* Page Navigator */}
              <div className="flex items-center gap-1.5">
                <button
                  disabled={currentResultPageIdx <= 0}
                  onClick={() => setCurrentResultPageIdx(p => Math.max(0, p - 1))}
                  className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-white dark:hover:bg-stone-800 disabled:opacity-30 transition cursor-pointer"
                  title={isRtl ? 'الصفحة السابقة' : 'Previous page'}
                >
                  <ChevronRight className={`w-3.5 h-3.5 ${isRtl ? '' : 'rotate-180'}`} />
                </button>

                <div className="flex items-center gap-1 px-1">
                  <span className="text-xs text-stone-500">{isRtl ? 'صفحة' : 'Page'}</span>
                  <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
                    {currentResultPageIdx + 1}
                  </span>
                  <span className="text-xs text-stone-400">/</span>
                  <span className="text-xs text-stone-500">
                    {translatedPages.length}
                  </span>
                </div>

                <button
                  disabled={currentResultPageIdx >= translatedPages.length - 1}
                  onClick={() => setCurrentResultPageIdx(p => Math.min(translatedPages.length - 1, p + 1))}
                  className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-white dark:hover:bg-stone-800 disabled:opacity-30 transition cursor-pointer"
                  title={isRtl ? 'الصفحة التالية' : 'Next page'}
                >
                  <ChevronLeft className={`w-3.5 h-3.5 ${isRtl ? '' : 'rotate-180'}`} />
                </button>
              </div>

              {/* View Switcher Tabs: Real Page Views */}
              <div className="flex items-center bg-stone-100 dark:bg-stone-800 p-0.5 rounded-lg gap-1">
                <button
                  onClick={() => setViewMode('translated')}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    viewMode === 'translated'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-2xs font-semibold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                  id="tab-view-translated-page"
                >
                  {isRtl ? 'الصفحة المترجمة' : 'Translated Page'}
                </button>

                <button
                  onClick={() => setViewMode('original')}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    viewMode === 'original'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-2xs font-semibold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                  id="tab-view-original-page"
                >
                  {isRtl ? 'الصفحة الأصلية' : 'Original Page'}
                </button>

                <button
                  onClick={() => setViewMode('split')}
                  className={`hidden sm:inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    viewMode === 'split'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-2xs font-semibold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                  id="tab-view-split-page"
                >
                  <Columns className="w-3 h-3" />
                  <span>{isRtl ? 'مقارنة الصفحتين' : 'Side-by-Side'}</span>
                </button>

                <button
                  onClick={() => setViewMode('text')}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                    viewMode === 'text'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-2xs font-semibold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                  id="tab-view-text-transcript"
                >
                  {isRtl ? 'النص' : 'Text'}
                </button>
              </div>

              {/* Zoom Controls (for Real Page Canvases) */}
              {viewMode !== 'text' ? (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setZoomScale(z => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
                    className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-white dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition cursor-pointer"
                    title={isRtl ? 'تصغير' : 'Zoom Out'}
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>

                  <span className="text-[11px] font-mono font-bold text-stone-600 dark:text-stone-300 min-w-[38px] text-center">
                    {Math.round(zoomScale * 100)}%
                  </span>

                  <button
                    onClick={() => setZoomScale(z => Math.min(2.0, Number((z + 0.15).toFixed(2))))}
                    className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-white dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition cursor-pointer"
                    title={isRtl ? 'تكبير' : 'Zoom In'}
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={handleFitWidth}
                    className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-white dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition cursor-pointer text-xs"
                    title={isRtl ? 'ملاءمة العرض' : 'Fit Width'}
                  >
                    <Maximize className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                /* Copy Text Button for Text View */
                <button
                  onClick={() => {
                    const active = translatedPages[currentResultPageIdx];
                    if (active) handleCopyText(active.translatedText);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 flex items-center gap-1.5 transition cursor-pointer"
                  title={isRtl ? 'نسخ النص المترجم' : 'Copy translated text'}
                >
                  {copiedText ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedText ? (isRtl ? 'تم النسخ' : 'Copied') : (isRtl ? 'نسخ الترجمة' : 'Copy')}</span>
                </button>
              )}
            </div>

            {/* Stage Viewport Area */}
            <div 
              ref={viewportContainerRef}
              className="relative w-full overflow-auto p-4 sm:p-6 min-h-[460px] max-h-[calc(100vh-220px)] bg-stone-100/60 dark:bg-stone-950/40 select-none flex items-center justify-center"
              id="translate-canvas-stage"
            >
              {isRenderingCanvas && (
                <div className="absolute top-3 right-3 z-10 px-2.5 py-1 bg-black/60 text-white text-[10px] rounded-full backdrop-blur-xs flex items-center gap-1.5 animate-pulse">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>{isRtl ? 'جاري العرض...' : 'Rendering...'}</span>
                </div>
              )}

              {/* View 1: Real Translated Page */}
              {viewMode === 'translated' && (
                <div className="m-auto flex flex-col items-center gap-2 max-w-full">
                  <div className="relative bg-white shadow-xl rounded-sm border border-stone-300 dark:border-stone-700 overflow-hidden shrink-0 max-w-full transition-transform">
                    <canvas ref={translatedCanvasRef} className="block max-w-full h-auto" />
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                    {isRtl ? `صفحة مترجمة ${currentResultPageIdx + 1}` : `Translated Page ${currentResultPageIdx + 1}`}
                  </div>
                </div>
              )}

              {/* View 2: Real Original Page */}
              {viewMode === 'original' && (
                <div className="m-auto flex flex-col items-center gap-2 max-w-full">
                  <div className="relative bg-white shadow-xl rounded-sm border border-stone-300 dark:border-stone-700 overflow-hidden shrink-0 max-w-full transition-transform">
                    <canvas ref={originalCanvasRef} className="block max-w-full h-auto" />
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                    {isRtl ? `الصفحة الأصلية ${translatedPages[currentResultPageIdx]?.pageNumber}` : `Original Page ${translatedPages[currentResultPageIdx]?.pageNumber}`}
                  </div>
                </div>
              )}

              {/* View 3: Side-by-Side Split Pages */}
              {viewMode === 'split' && (
                <div className="m-auto flex flex-col lg:flex-row items-center justify-center gap-6 max-w-full">
                  {/* Original Page Box */}
                  <div className="flex flex-col items-center gap-2 max-w-full">
                    <span className="text-xs font-semibold text-stone-700 dark:text-stone-300 bg-white dark:bg-stone-800 px-3 py-1 rounded-full border border-stone-200 dark:border-stone-700 shadow-2xs">
                      {isRtl ? 'الأصلية' : 'Original'}
                    </span>
                    <div className="relative bg-white shadow-xl rounded-sm border border-stone-300 dark:border-stone-700 overflow-hidden shrink-0 max-w-full">
                      <canvas ref={originalCanvasRef} className="block max-w-full h-auto" />
                    </div>
                  </div>

                  {/* Translated Page Box */}
                  <div className="flex flex-col items-center gap-2 max-w-full">
                    <span className="text-xs font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-stone-800 px-3 py-1 rounded-full border border-brand-200 dark:border-stone-700 shadow-2xs">
                      {isRtl ? 'المترجمة' : 'Translated'}
                    </span>
                    <div className="relative bg-white shadow-xl rounded-sm border border-brand-300 dark:border-stone-700 overflow-hidden shrink-0 max-w-full">
                      <canvas ref={translatedCanvasRef} className="block max-w-full h-auto" />
                    </div>
                  </div>
                </div>
              )}

              {/* View 4: Plain Text Transcript (Auxiliary) */}
              {viewMode === 'text' && (
                <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Translated Text Column */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
                        {isRtl ? 'النص المترجم' : 'Translated Text'}
                      </span>
                      <button
                        onClick={() => handleCopyText(translatedPages[currentResultPageIdx]?.translatedText || '')}
                        className="text-[11px] text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{isRtl ? 'نسخ' : 'Copy'}</span>
                      </button>
                    </div>
                    <div 
                      className={`p-4 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 max-h-[400px] overflow-y-auto whitespace-pre-wrap text-xs sm:text-sm leading-relaxed ${
                        targetLang === 'ar' ? 'text-right font-arabic' : 'text-left'
                      }`}
                      dir={targetLang === 'ar' ? 'rtl' : 'ltr'}
                    >
                      {translatedPages[currentResultPageIdx]?.translatedText || (
                        <span className="text-stone-400 italic">
                          {isRtl ? 'لا يوجد نص في هذه الصفحة.' : 'No text on this page.'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Original Text Column */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
                        {isRtl ? 'النص الأصلي' : 'Original Text'}
                      </span>
                      <button
                        onClick={() => handleCopyText(translatedPages[currentResultPageIdx]?.originalText || '')}
                        className="text-[11px] text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{isRtl ? 'نسخ' : 'Copy'}</span>
                      </button>
                    </div>
                    <div 
                      className={`p-4 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 max-h-[400px] overflow-y-auto whitespace-pre-wrap text-xs sm:text-sm leading-relaxed ${
                        sourceLang === 'ar' ? 'text-right font-arabic' : 'text-left'
                      }`}
                      dir={sourceLang === 'ar' ? 'rtl' : 'ltr'}
                    >
                      {translatedPages[currentResultPageIdx]?.originalText || (
                        <span className="text-stone-400 italic">
                          {isRtl ? 'لا يوجد نص في هذه الصفحة.' : 'No text on this page.'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Result Preview Modal */}
      {isPreviewOpen && translatedPdfUrl && (
        <ResultPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          fileUrl={translatedPdfUrl}
          fileName={`${file?.name.replace(/\.pdf$/i, '') || 'document'}_${targetLang.toUpperCase()}_translated.pdf`}
          fileType="application/pdf"
        />
      )}
    </div>
  );
}
