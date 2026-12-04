import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  FileText, 
  CheckCircle2, 
  RotateCw, 
  RotateCcw, 
  FlipVertical, 
  Sliders, 
  Check, 
  RefreshCw, 
  Download, 
  ArrowRight, 
  Sparkles, 
  ExternalLink, 
  Info, 
  CheckSquare, 
  Square,
  Compass,
  MoveHorizontal
} from 'lucide-react';
import { formatBytes, processAndValidatePDF, renderAllPDFPages } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile, readArrayBufferSafely } from '../utils/fileUploadHelper';
import { saveSessionState, getSessionState, clearSessionState, saveActiveFile } from '../utils/fileStorage';
import { SessionState } from '../utils/fileStorage';
import { PDFDocument, degrees } from 'pdf-lib';
import { useApp } from '../context/AppContext';
import { ResultPreviewModal } from './ResultPreviewModal';
import { ToolGuideButton } from './HowToGuideModal';

import { saveToVault } from '../utils/savedFilesVault';

interface RotatePdfPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

interface PageItem {
  index: number;        // 0-based index
  dataUrl: string;      // rendered page image
  selected: boolean;    // whether checkbox is selected
  rotation: number;     // rotation angle in degrees (0 - 360)
}

export default function RotatePdfPanel({ onBack }: RotatePdfPanelProps) {
  const { lang, theme } = useApp();

  // Basic PDF file states
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  
  // Loading & Processing states
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [loadingCurrent, setLoadingCurrent] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Rotation Mode State: 'preset' | 'manual'
  const [activeTab, setActiveTab] = useState<'preset' | 'manual'>('preset');

  // Manual Rotation Degree State (0 - 360)
  const [manualDegree, setManualDegree] = useState<number>(0);
  const [manualDegreeInput, setManualDegreeInput] = useState<string>('0');
  const [isDraggingDial, setIsDraggingDial] = useState<boolean>(false);

  // Success result state
  const [successResult, setSuccessResult] = useState<{
    name: string;
    blobUrl: string;
    size: string;
  } | null>(null);

  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [processingPhase, setProcessingPhase] = useState<'rendering' | 'exporting' | null>(null);
  const saveTimerRef = useRef<any>(null);
  const dialRafRef = useRef<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Sync degree input string with numeric manualDegree
  useEffect(() => {
    setManualDegreeInput(manualDegree.toString());
  }, [manualDegree]);

  // Handle Drag & Drop File Upload
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const selected = extractFilesFromDropEvent(e)[0];
    if (selected) {
      await processFile(selected, null, true);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processFile(selected, null, true);
  };

  useEffect(() => {
    if (!file) {
      getSessionState().then((session) => {
        if (session && session.fileData && session.fileData.byteLength > 0 && session.toolId === 'rotate_pdf') {
          const restoredFile = new File([session.fileData], session.fileName, {
            type: session.fileType || 'application/pdf',
            lastModified: session.fileLastModified || Date.now()
          });
          processFile(restoredFile, session, false);
        }
      }).catch(() => {});
    }
  }, []);

  const processFile = async (selected: File, restoredSession?: SessionState | null, isUserAction = true) => {
    if (successResult?.blobUrl) {
      URL.revokeObjectURL(successResult.blobUrl);
    }
    setIsProcessing(true);
    setProcessingPhase('rendering');
    setErrorMsg(null);
    setSuccessResult(null);
    setPages([]);

    const existingPages = restoredSession?.renderedPages || [];
    const validCount = existingPages.filter(Boolean).length;

    if (validCount > 0 && restoredSession?.pageCount) {
      const initialPct = Math.round((validCount / restoredSession.pageCount) * 100);
      setLoadingProgress(initialPct);
      setLoadingCurrent(validCount);
      setPageCount(restoredSession.pageCount);
    } else {
      setLoadingProgress(0);
      setLoadingCurrent(0);
    }
    
    try {
      if (isUserAction) {
        const valid = await isPdfFile(selected);
        if (!valid) {
          setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please select a valid PDF file.');
          setIsProcessing(false);
          setProcessingPhase(null);
          return;
        }
      }
      const arrayBuffer = await readArrayBufferSafely(selected);
      if (isUserAction) {
        saveSessionState({
          toolId: 'rotate_pdf',
          fileName: selected.name,
          fileType: selected.type,
          fileLastModified: selected.lastModified,
          fileData: arrayBuffer
        }).catch(() => {});
      }

      const result = await processAndValidatePDF(selected);
      if (!result.valid) {
        if (isUserAction) {
          setErrorMsg(result.error || (lang === 'ar' ? 'عذراً، هذا الملف محمي أو تالف.' : 'Sorry, this file is protected or corrupted.'));
        } else {
          clearSessionState().catch(() => {});
          setFile(null);
        }
        setIsProcessing(false);
        return;
      }

      setFile(selected);
      setPageCount(result.pageCount);
      setPdfVersion(result.version);
      
      const renderedPages = await renderAllPDFPages(
        selected,
        (current, total, pct) => {
          setLoadingCurrent(current);
          setPageCount(total);
          setLoadingProgress(pct ?? Math.round((current / total) * 100));
        },
        existingPages,
        'rotate_pdf'
      );
      
      const savedRotations = restoredSession?.pendingData?.rotations || [];

      // Initialize page items: selected by default (true)
      const initialPages: PageItem[] = renderedPages.map((dataUrl, idx) => ({
        index: idx,
        dataUrl,
        selected: true,
        rotation: savedRotations[idx] || 0,
      }));

      setPages(initialPages);
    } catch (err) {
      console.error('Error loading PDF for rotation:', err);
      if (isUserAction) {
        setErrorMsg(lang === 'ar' ? 'فشل قراءة ملف الـ PDF. الرجاء التأكد من سلامة الملف.' : 'Failed to read PDF. Ensure file is valid.');
      } else {
        clearSessionState().catch(() => {});
        setFile(null);
      }
    } finally {
      setProcessingPhase(null);
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    if (file && pages.length > 0) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveSessionState({
          toolId: 'rotate_pdf',
          fileName: file.name,
          pendingData: { rotations: pages.map(p => p.rotation) }
        }).catch(() => {});
      }, 500);
    }
  }, [pages, file]);

  // Selection Toggle Actions
  const handleSelectAll = () => {
    setPages(prev => prev.map(p => ({ ...p, selected: true })));
  };

  const handleDeselectAll = () => {
    setPages(prev => prev.map(p => ({ ...p, selected: false })));
  };

  const handleTogglePageSelection = (index: number) => {
    setPages(prev => prev.map(p => p.index === index ? { ...p, selected: !p.selected } : p));
  };

  const selectedCount = pages.filter(p => p.selected).length;
  const isAllSelected = pages.length > 0 && selectedCount === pages.length;

  // Rotation Actions
  // 1. Vertical Flip (180 degrees)
  const handleRotateVerticalFlip = () => {
    setPages(prev => prev.map(p => {
      if (!p.selected) return p;
      return { ...p, rotation: (p.rotation + 180) % 360 };
    }));
  };

  // 2. Rotate Right (+90 degrees)
  const handleRotateRight90 = () => {
    setPages(prev => prev.map(p => {
      if (!p.selected) return p;
      return { ...p, rotation: (p.rotation + 90) % 360 };
    }));
  };

  // 3. Rotate Left (-90 / 270 degrees)
  const handleRotateLeft90 = () => {
    setPages(prev => prev.map(p => {
      if (!p.selected) return p;
      return { ...p, rotation: (p.rotation - 90 + 360) % 360 };
    }));
  };

  // Reset rotation for selected pages
  const handleResetRotation = () => {
    setPages(prev => prev.map(p => {
      if (!p.selected) return p;
      return { ...p, rotation: 0 };
    }));
  };

  // Per-page rotation helper
  const handleRotateSinglePage = (index: number, angleToAdd: number) => {
    setPages(prev => prev.map(p => {
      if (p.index === index) {
        return { ...p, rotation: (p.rotation + angleToAdd + 360) % 360 };
      }
      return p;
    }));
  };

  // Manual Degree Updates
  const applyManualDegreeToSelected = (deg: number) => {
    const validDeg = ((deg % 360) + 360) % 360;
    setManualDegree(validDeg);
    setPages(prev => prev.map(p => {
      if (!p.selected) return p;
      return { ...p, rotation: validDeg };
    }));
  };

  // Text Input Handler for Manual Degree
  const handleDegreeInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Strip non-numeric characters
    const rawVal = e.target.value.replace(/[^0-9]/g, '');
    setManualDegreeInput(rawVal);

    if (rawVal === '') {
      return;
    }

    let num = parseInt(rawVal, 10);
    if (isNaN(num)) return;

    // Automatic check: if > 360, convert/clamp to 360
    if (num > 360) {
      num = 360;
      setManualDegreeInput('360');
    }

    applyManualDegreeToSelected(num);
  };

  // Handle Dial Dragging (Touch/Mouse)
  const handleDialPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDraggingDial(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateAngleFromPointer(e);
  };

  const handleDialPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingDial) return;
    updateAngleFromPointer(e);
  };

  const handleDialPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDraggingDial(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const updateAngleFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dialRef.current) return;
    const rect = dialRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const x = e.clientX - centerX;
    const y = e.clientY - centerY;

    // Calculate angle in degrees from top (12 o'clock = 0 deg)
    let rad = Math.atan2(y, x);
    let deg = Math.round((rad * 180) / Math.PI) + 90;
    if (deg < 0) deg += 360;
    deg = deg % 360;

    if (dialRafRef.current) {
      cancelAnimationFrame(dialRafRef.current);
    }
    dialRafRef.current = requestAnimationFrame(() => {
      applyManualDegreeToSelected(deg);
    });
  };

  // Apply Rotation & Save using pdf-lib
  const handleSaveRotatedPdf = async () => {
    if (!file) return;
    if (successResult?.blobUrl) {
      URL.revokeObjectURL(successResult.blobUrl);
    }
    setIsProcessing(true);
    setProcessingPhase('exporting');
    setErrorMsg(null);
    setSuccessResult(null);

    try {
      const fileBuffer = await file.arrayBuffer();
      const srcDoc = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
      const destDoc = await PDFDocument.create();

      const srcPages = srcDoc.getPages();

      for (let i = 0; i < srcPages.length; i++) {
        if (i > 0 && i % 3 === 0) {
          await new Promise(r => setTimeout(r, 10));
        }

        const srcPage = srcPages[i];
        const pageItem = pages[i] || { rotation: 0 };
        const rotAngle = (pageItem.rotation % 360 + 360) % 360;

        if (rotAngle === 0) {
          // No rotation, copy directly
          const [copiedPage] = await destDoc.copyPages(srcDoc, [i]);
          destDoc.addPage(copiedPage);
        } else if (rotAngle % 90 === 0) {
          // Standard 90, 180, 270 degree rotation using native setRotation
          const [copiedPage] = await destDoc.copyPages(srcDoc, [i]);
          const currentRot = copiedPage.getRotation().angle || 0;
          copiedPage.setRotation(degrees((currentRot + rotAngle) % 360));
          destDoc.addPage(copiedPage);
        } else {
          // Arbitrary angle rotation (e.g. 280, 45, etc.) using page embedding
          const { width, height } = srcPage.getSize();
          const [embeddedPage] = await destDoc.embedPages([srcPage]);

          const rad = (rotAngle * Math.PI) / 180;
          const absCos = Math.abs(Math.cos(rad));
          const absSin = Math.abs(Math.sin(rad));

          // Calculate output target bounding box
          const targetW = width * absCos + height * absSin;
          const targetH = width * absSin + height * absCos;

          const newPage = destDoc.addPage([targetW, targetH]);

          // Compute origin position so the embedded page stays perfectly centered
          const dx = (width / 2) * Math.cos(rad) - (height / 2) * Math.sin(rad);
          const dy = (width / 2) * Math.sin(rad) + (height / 2) * Math.cos(rad);

          const posX = targetW / 2 - dx;
          const posY = targetH / 2 - dy;

          newPage.drawPage(embeddedPage, {
            x: posX,
            y: posY,
            width,
            height,
            rotate: degrees(rotAngle),
          });
        }
      }

      const destBytes = await destDoc.save();
      const blob = new Blob([destBytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const newFileName = `${file.name.replace(/\.[^/.]+$/, '')}_rotated.pdf`;

      setSuccessResult({
        name: newFileName,
        blobUrl,
        size: formatBytes(blob.size),
      });

      // Save output file to persistent vault
      saveToVault(blob, newFileName, 'rotate_pdf', 'تدوير PDF', 'Rotate PDF');

    } catch (err) {
      console.error('PDF rotation error:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ أثناء تدوير صفحات الـ PDF وحفظها.' : 'An error occurred while rotating PDF pages.');
    } finally {
      setProcessingPhase(null);
      setIsProcessing(false);
    }
  };

  // Revoke rotated result PDF blob URL on component unmount
  useEffect(() => {
    return () => {
      if (successResult?.blobUrl) {
        URL.revokeObjectURL(successResult.blobUrl);
      }
    };
  }, [successResult?.blobUrl]);

  return (
    <div className="w-full flex flex-col gap-6" id="rotate-pdf-panel">
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b pb-4 mb-2" id="rotate-panel-header">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onBack ? onBack(Boolean(file || isProcessing || successResult)) : undefined}
            className={`p-2 rounded-lg transition cursor-pointer flex items-center justify-center ${
              theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
            }`}
            title={lang === 'ar' ? 'رجوع للرئيسية' : 'Return to Home'}
          >
            <ArrowRight className={`w-5 h-5 ${lang === 'ar' ? '' : 'rotate-180'}`} />
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <RotateCw className="w-5 h-5 text-brand-500" />
              <span>{lang === 'ar' ? 'تدوير صفحات PDF' : 'Rotate PDF Pages'}</span>
              <ToolGuideButton toolId="rotate_pdf" />
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              {lang === 'ar' 
                ? 'تدوير الصفحات المحددة أو كامل المستند بالزوايا المطلوبة (رأسياً، لليمين، لليسار، أو يدوياً بالدرجات).' 
                : 'Rotate specific pages or all pages by exact degrees (Vertical, Right, Left, or Manual Degree).'}
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl flex items-start gap-3" id="error-banner">
          <Info className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div className="text-sm text-red-600 dark:text-red-400 font-semibold">{errorMsg}</div>
        </div>
      )}

      {/* Success Result View */}
      {successResult ? (
        <div className="border rounded-2xl p-6 md:p-8 flex flex-col items-center text-center shadow-lg animate-fade-in max-w-2xl mx-auto w-full bg-white dark:bg-stone-900 border-brand-300 dark:border-stone-800" id="success-view">
          <div className="w-16 h-16 bg-green-50 dark:bg-green-950/50 text-green-500 rounded-full flex items-center justify-center mb-5 border border-green-200 dark:border-green-800 shadow-xs">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h3 className="text-lg md:text-xl font-bold mb-2">
            {lang === 'ar' ? 'تمت عملية تدوير صفحات المستند وحفظها بنجاح!' : 'Pages rotated and saved successfully!'}
          </h3>
          <p className="text-xs text-stone-400 max-w-md leading-relaxed mb-6">
            {lang === 'ar' 
              ? 'تم تطبيق اتجاهات وزوايا التدوير على الصفحات المحددة مع الحفاظ على المستند.' 
              : 'Applied rotation angles to selected pages while preserving document content.'}
          </p>

          <div className="w-full border rounded-xl p-4 mb-6 text-right flex items-center justify-between bg-stone-50 dark:bg-stone-950 border-stone-200 dark:border-stone-800">
            <div className="flex items-center gap-3">
              <FileText className="w-9 h-9 text-brand-500" />
              <div className="text-right">
                <div className="text-sm font-bold truncate max-w-xs">{successResult.name}</div>
                <div className="text-[10px] text-stone-400 flex items-center gap-2 mt-0.5">
                  <span>{successResult.size}</span>
                  <span>•</span>
                  <span>{pageCount} {lang === 'ar' ? 'صفحة' : 'pages'}</span>
                </div>
              </div>
            </div>
            <div className="text-xs bg-[#556B2F] text-white px-2.5 py-1 rounded-md font-mono font-bold">PDF</div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full">
            <a 
              href={successResult.blobUrl}
              download={successResult.name}
              className="flex-1 py-3 px-5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تحميل الملف التدوير' : 'Download Rotated PDF'}</span>
            </a>
            <button 
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="py-3 px-5 border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{lang === 'ar' ? 'فتح ورؤية النتيجة' : 'Open & View Result'}</span>
            </button>
          </div>

          <ResultPreviewModal
            isOpen={isPreviewOpen}
            onClose={() => setIsPreviewOpen(false)}
            fileUrl={successResult.blobUrl}
            fileName={successResult.name}
            lang={lang === 'ku' ? 'ar' : lang}
          />

          <button 
            onClick={() => {
              setFile(null);
              setPages([]);
              setSuccessResult(null);
            }}
            className="mt-6 text-xs font-bold text-brand-500 hover:underline cursor-pointer"
          >
            {lang === 'ar' ? 'تدوير ملف آخر' : 'Rotate another PDF'}
          </button>
        </div>
      ) : !file && isProcessing ? (
        <div className="border-2 border-dashed border-brand-300 dark:border-stone-800 rounded-3xl p-12 text-center flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
          <h4 className="text-base font-bold">
            {lang === 'ar' ? 'جاري قراءة وتجهيز ملف الـ PDF...' : 'Loading and preparing PDF file...'}
          </h4>
        </div>
      ) : !file ? (
        /* Dropzone Upload */
        <div 
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-3xl p-12 text-center transition-all duration-300 cursor-pointer flex flex-col items-center justify-center gap-4 ${
            theme === 'dark' 
              ? 'border-stone-800 bg-stone-900/40 hover:bg-stone-900/70 hover:border-brand-500' 
              : 'border-brand-200 bg-brand-50/20 hover:bg-brand-50/50 hover:border-brand-500'
          }`}
          id="dropzone"
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            onClick={(e) => e.stopPropagation()}
            accept={PDF_INPUT_ACCEPT} 
            className="hidden" 
          />
          <div className="w-16 h-16 bg-brand-100 dark:bg-stone-800 rounded-2xl flex items-center justify-center text-brand-500 shadow-sm">
            <RotateCw className="w-7 h-7" />
          </div>
          <div>
            <h4 className="text-base font-bold mb-1">
              {lang === 'ar' ? 'اسحب ملف الـ PDF هنا أو انقر للاختيار' : 'Drag & Drop PDF here or click to upload'}
            </h4>
            <p className="text-xs text-stone-400">
              {lang === 'ar' ? 'سيتم التعرف على بنيات وصفحات المستند فوراً لمعاينتها وتدويرها.' : 'Document structure will be loaded instantly to inspect and rotate.'}
            </p>
          </div>
        </div>
      ) : (
        /* Workspace Screen */
        <div className="flex flex-col gap-6" id="workspace-container">
          
          {/* Top Control Bar & Controls */}
          <div className={`border rounded-2xl p-5 shadow-sm ${
            theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
          }`}>
            
            {/* File Info Bar & Select All / Deselect All Action */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-4 mb-5">
              <div className="flex items-center gap-3">
                <FileText className="w-8 h-8 text-brand-500 shrink-0" />
                <div>
                  <div className="text-sm font-bold truncate max-w-xs sm:max-w-md">{file.name}</div>
                  <div className="text-xs text-stone-400 mt-0.5">
                    {formatBytes(file.size)} • {pageCount} {lang === 'ar' ? 'صفحة' : 'pages'}
                  </div>
                </div>
              </div>

              {/* Selection Controls: Single Click Select/Deselect All */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                {isAllSelected ? (
                  <button
                    onClick={handleDeselectAll}
                    className="flex-1 sm:flex-initial py-2 px-3.5 border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Square className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'إلغاء اختيار الكل' : 'Deselect All'}</span>
                  </button>
                ) : (
                  <button
                    onClick={handleSelectAll}
                    className="flex-1 sm:flex-initial py-2 px-3.5 border border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-600 dark:text-blue-400 text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckSquare className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'تحديد كامل الصفحات' : 'Select All Pages'}</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    clearSessionState();
                    setFile(null);
                    setPages([]);
                  }}
                  className="py-2 px-3 border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  {lang === 'ar' ? 'تغيير الملف' : 'Change File'}
                </button>
              </div>
            </div>

            {/* Rotation Control Tabs & Actions */}
            <div className="flex flex-col gap-4">
              
              {/* Tab Selector: Standard Modes vs Manual Degree */}
              <div className="flex items-center gap-2 border-b pb-3">
                <button
                  onClick={() => setActiveTab('preset')}
                  className={`py-2 px-4 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    activeTab === 'preset'
                      ? 'bg-brand-500 text-white shadow-xs'
                      : theme === 'dark' ? 'bg-stone-800 text-stone-300 hover:bg-stone-700' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  <RotateCw className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'أوضاع التدوير السريعة' : 'Preset Rotation Modes'}</span>
                </button>

                <button
                  onClick={() => setActiveTab('manual')}
                  className={`py-2 px-4 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                    activeTab === 'manual'
                      ? 'bg-brand-500 text-white shadow-xs'
                      : theme === 'dark' ? 'bg-stone-800 text-stone-300 hover:bg-stone-700' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  <Compass className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'التدوير يدوياً بالدرجات (360°)' : 'Manual Degree Rotation (360°)'}</span>
                </button>

                <div className="mr-auto text-xs font-semibold text-stone-400 hidden md:block">
                  {selectedCount} {lang === 'ar' ? `من ${pageCount} صفحة محددة` : `of ${pageCount} pages selected`}
                </div>
              </div>

              {/* Tab 1: Preset Quick Action Buttons */}
              {activeTab === 'preset' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-fade-in">
                  
                  {/* Vertical Flip button (180deg upside down) */}
                  <button
                    onClick={handleRotateVerticalFlip}
                    disabled={selectedCount === 0}
                    className="p-3.5 border rounded-xl flex items-center gap-3 transition cursor-pointer hover:border-brand-500 hover:bg-brand-50/20 dark:hover:bg-brand-500/10 disabled:opacity-50 disabled:cursor-not-allowed text-right"
                  >
                    <div className="p-2.5 bg-purple-100 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 rounded-lg shrink-0">
                      <FlipVertical className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">{lang === 'ar' ? 'الإدارة رأساً على عقب (180°)' : 'Vertical Flip (180°)'}</div>
                      <div className="text-[10px] text-stone-400 mt-0.5">
                        {lang === 'ar' ? 'قلب الصفحات لتصبح الأعلى في الأسفل' : 'Flip upside down (Top to bottom)'}
                      </div>
                    </div>
                  </button>

                  {/* Rotate Right button (+90deg) */}
                  <button
                    onClick={handleRotateRight90}
                    disabled={selectedCount === 0}
                    className="p-3.5 border rounded-xl flex items-center gap-3 transition cursor-pointer hover:border-brand-500 hover:bg-brand-50/20 dark:hover:bg-brand-500/10 disabled:opacity-50 disabled:cursor-not-allowed text-right"
                  >
                    <div className="p-2.5 bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-lg shrink-0">
                      <RotateCw className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">{lang === 'ar' ? 'الإدارة لليمين (90°)' : 'Rotate Right (90°)'}</div>
                      <div className="text-[10px] text-stone-400 mt-0.5">
                        {lang === 'ar' ? 'تدوير الصفحات اتجاه عقارب الساعة' : 'Rotate clockwise'}
                      </div>
                    </div>
                  </button>

                  {/* Rotate Left button (-90deg / 270deg) */}
                  <button
                    onClick={handleRotateLeft90}
                    disabled={selectedCount === 0}
                    className="p-3.5 border rounded-xl flex items-center gap-3 transition cursor-pointer hover:border-brand-500 hover:bg-brand-50/20 dark:hover:bg-brand-500/10 disabled:opacity-50 disabled:cursor-not-allowed text-right"
                  >
                    <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-lg shrink-0">
                      <RotateCcw className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">{lang === 'ar' ? 'الإدارة لليسار (270°)' : 'Rotate Left (270°)'}</div>
                      <div className="text-[10px] text-stone-400 mt-0.5">
                        {lang === 'ar' ? 'تدوير عكس اتجاه عقارب الساعة' : 'Rotate counter-clockwise'}
                      </div>
                    </div>
                  </button>

                  {/* Reset Rotation */}
                  <button
                    onClick={handleResetRotation}
                    disabled={selectedCount === 0}
                    className="p-3.5 border rounded-xl flex items-center gap-3 transition cursor-pointer hover:border-stone-400 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-50 disabled:cursor-not-allowed text-right"
                  >
                    <div className="p-2.5 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 rounded-lg shrink-0">
                      <RefreshCw className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">{lang === 'ar' ? 'إعادة ضبط الوضع الأصلي' : 'Reset Rotation'}</div>
                      <div className="text-[10px] text-stone-400 mt-0.5">
                        {lang === 'ar' ? 'إعادة زاوية التدوير لـ 0°' : 'Reset angle back to 0°'}
                      </div>
                    </div>
                  </button>
                </div>
              )}

              {/* Tab 2: Manual Degree Rotation (360 degrees & Mouse/Touch Gesture & Direct Numeric Input) */}
              {activeTab === 'manual' && (
                <div className="p-5 bg-stone-50 dark:bg-stone-950 rounded-2xl border border-stone-200 dark:border-stone-800 flex flex-col md:flex-row items-center justify-between gap-6 animate-fade-in">
                  
                  {/* Left Controls: Degree Numeric Display & Direct Type Input Box */}
                  <div className="flex flex-col items-center md:items-start gap-3 w-full md:w-auto">
                    <label className="text-xs font-bold text-stone-500">
                      {lang === 'ar' ? 'درجة التدوير اليدوي الحالية:' : 'Current Manual Degree:'}
                    </label>

                    {/* Interactive Clickable & Editable Degree Input */}
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={manualDegreeInput}
                          onChange={handleDegreeInputChange}
                          className="w-32 py-2 px-3 pl-8 text-2xl font-black text-center rounded-xl border-2 border-brand-500 bg-white dark:bg-stone-900 text-brand-600 dark:text-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/20 shadow-xs"
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xl font-bold text-stone-400">°</span>
                      </div>
                      <div className="text-xs text-stone-400 max-w-[180px] leading-relaxed">
                        {lang === 'ar'
                          ? 'يمكنك ضغط الرقم والكتابة فيه مباشرة (أرقام فقط، الحد الأقصى 360°).'
                          : 'Click & type degree directly (digits only, max 360°).'}
                      </div>
                    </div>

                    {/* Quick Degree Preset Pills */}
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {[0, 45, 90, 135, 180, 225, 270, 280, 315, 360].map(deg => (
                        <button
                          key={deg}
                          onClick={() => applyManualDegreeToSelected(deg)}
                          className={`py-1 px-2.5 rounded-lg text-xs font-mono font-bold transition cursor-pointer ${
                            manualDegree === (deg % 360)
                              ? 'bg-brand-500 text-white'
                              : 'bg-stone-200 dark:bg-stone-800 hover:bg-stone-300 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300'
                          }`}
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Center: Interactive Touch/Mouse Circular Dial */}
                  <div className="flex flex-col items-center gap-2">
                    <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider flex items-center gap-1">
                      <MoveHorizontal className="w-3 h-3" />
                      <span>{lang === 'ar' ? 'اسحب القرص للتدوير بيدك أو الماوس' : 'Drag dial to rotate by hand or mouse'}</span>
                    </div>

                    <div 
                      ref={dialRef}
                      onPointerDown={handleDialPointerDown}
                      onPointerMove={handleDialPointerMove}
                      onPointerUp={handleDialPointerUp}
                      className="w-32 h-32 rounded-full border-4 border-brand-500/30 bg-white dark:bg-stone-900 relative cursor-grab active:cursor-grabbing flex items-center justify-center shadow-inner select-none touch-none"
                    >
                      {/* Center Pivot */}
                      <div className="w-4 h-4 rounded-full bg-brand-500" />

                      {/* Rotating Needle Indicator */}
                      <div 
                        className="absolute w-1 h-14 bg-brand-500 rounded-full origin-bottom bottom-1/2 left-1/2 -translate-x-1/2 transition-transform duration-75"
                        style={{ transform: `translateX(-50%) rotate(${manualDegree}deg)` }}
                      >
                        <div className="w-3 h-3 rounded-full bg-brand-600 absolute -top-1 left-1/2 -translate-x-1/2 border-2 border-white shadow-xs" />
                      </div>

                      {/* Degree Labels on Compass */}
                      <span className="absolute top-1 text-[9px] font-bold text-stone-400">0°</span>
                      <span className="absolute right-1 text-[9px] font-bold text-stone-400">90°</span>
                      <span className="absolute bottom-1 text-[9px] font-bold text-stone-400">180°</span>
                      <span className="absolute left-1 text-[9px] font-bold text-stone-400">270°</span>
                    </div>
                  </div>

                  {/* Right Controls: Range Slider */}
                  <div className="flex flex-col gap-2 w-full md:w-48">
                    <div className="flex justify-between items-center text-xs font-bold text-stone-500">
                      <span>0°</span>
                      <span className="text-brand-500 font-mono text-sm">{manualDegree}°</span>
                      <span>360°</span>
                    </div>
                    <input 
                      type="range"
                      min="0"
                      max="360"
                      value={manualDegree}
                      onChange={(e) => applyManualDegreeToSelected(parseInt(e.target.value, 10))}
                      className="w-full h-2 bg-stone-200 dark:bg-stone-800 rounded-lg appearance-none cursor-pointer accent-brand-500"
                    />
                    <div className="text-[10px] text-stone-400 text-center mt-1">
                      {lang === 'ar' ? 'ينطبق التدوير فوراً على كافة الصفحات المحددة' : 'Applies directly to all selected pages'}
                    </div>
                  </div>

                </div>
              )}

              {/* Apply & Save Button */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t">
                <div className="text-xs text-stone-400">
                  {lang === 'ar'
                    ? `سيتم حفظ ملف الـ PDF بحجمه الأصلي مع تطبيق الزوايا المحددة.`
                    : `Your PDF will be saved with updated rotations.`}
                </div>

                <button
                  onClick={handleSaveRotatedPdf}
                  disabled={isProcessing}
                  className="w-full sm:w-auto py-3 px-8 bg-[#556B2F] hover:bg-[#485b28] text-white text-sm font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-98 disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تطبيق التدوير وحفظ الملف' : 'Apply Rotation & Save PDF'}</span>
                </button>
              </div>

            </div>
          </div>

          {/* Interactive Pages Grid View */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-600 dark:text-stone-300 flex items-center gap-2">
                <span>{lang === 'ar' ? 'معاينة صفحات المستند والتحكم بالتحديد والتدوير:' : 'Page Previews & Selection Grid:'}</span>
              </h3>
              <span className="text-xs text-stone-400">
                {lang === 'ar' ? 'انقر المربع الأزرق لتحديد/إلغاء صفحة' : 'Click checkmark box to toggle selection'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
              {pages.map((p) => (
                <div
                  key={p.index}
                  className={`relative border-2 rounded-2xl p-3 flex flex-col items-center justify-between gap-3 transition-all duration-200 select-none ${
                    p.selected 
                      ? 'border-brand-500 bg-brand-50/10 dark:bg-brand-500/10 shadow-md scale-[1.02]' 
                      : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 opacity-60 hover:opacity-100'
                  }`}
                >
                  {/* Top Bar: Checkbox box on corner & degree badge */}
                  <div className="w-full flex items-center justify-between z-10">
                    
                    {/* Blue Checkbox box as requested */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePageSelection(p.index);
                      }}
                      className={`w-6 h-6 rounded-md border flex items-center justify-center transition cursor-pointer ${
                        p.selected 
                          ? 'bg-brand-500 border-brand-500 text-white shadow-xs' 
                          : 'bg-white dark:bg-stone-800 border-stone-300 dark:border-stone-700 text-transparent hover:border-stone-400'
                      }`}
                      title={p.selected ? (lang === 'ar' ? 'محددة' : 'Selected') : (lang === 'ar' ? 'غير محددة' : 'Not selected')}
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                    </button>

                    {/* Page Rotation Degree Badge */}
                    <div className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                      {p.rotation}°
                    </div>
                  </div>

                  {/* Thumbnail Image Container with smooth CSS rotate transform */}
                  <div 
                    onClick={() => handleTogglePageSelection(p.index)}
                    className="w-full aspect-3/4 flex items-center justify-center p-2 cursor-pointer overflow-hidden relative"
                  >
                    <img 
                      src={p.dataUrl} 
                      alt={`Page ${p.index + 1}`}
                      className="max-h-full max-w-full object-contain rounded-sm shadow-xs transition-transform duration-300 ease-out"
                      style={{ transform: `rotate(${p.rotation}deg)` }}
                    />
                  </div>

                  {/* Bottom Bar: Page Label & Quick Per-Page Rotation Controls */}
                  <div className="w-full flex items-center justify-between pt-2 border-t border-stone-200 dark:border-stone-800 text-xs">
                    <span className="font-bold text-stone-500">
                      {lang === 'ar' ? `ص ${p.index + 1}` : `p. ${p.index + 1}`}
                    </span>

                    {/* Quick per-page rotate buttons */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRotateSinglePage(p.index, -90);
                        }}
                        className="p-1 hover:bg-stone-200 dark:hover:bg-stone-800 rounded-md text-stone-500 transition"
                        title={lang === 'ar' ? 'تدوير لليسار' : 'Rotate left'}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRotateSinglePage(p.index, 90);
                        }}
                        className="p-1 hover:bg-stone-200 dark:hover:bg-stone-800 rounded-md text-stone-500 transition"
                        title={lang === 'ar' ? 'تدوير لليمين' : 'Rotate right'}
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* Processing Modal overlay with Web Worker & Service Worker background badge */}
      {isProcessing && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="loading-modal">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-8 rounded-3xl max-w-sm w-full flex flex-col items-center text-center shadow-2xl animate-scale-up">
            <RefreshCw className="w-10 h-10 text-brand-500 animate-spin mb-4" />
            <h4 className="text-base font-bold mb-1">
              {processingPhase === 'exporting'
                ? (lang === 'ar' ? 'جاري حفظ وتدوير مستند الـ PDF...' : 'Saving & exporting rotated PDF...')
                : (lang === 'ar' ? 'جاري قراءة وتحميل صفحات الملف...' : 'Loading & rendering PDF pages...')}
            </h4>
            <p className="text-xs text-stone-400 mb-4">
              {processingPhase === 'exporting'
                ? (lang === 'ar' ? 'جاري تطبيق زوايا التدوير وبناء الملف الجديد...' : 'Applying rotation angles and creating result PDF...')
                : loadingProgress > 0 
                  ? (lang === 'ar' ? `تحميل صفحة ${loadingCurrent} من أصل ${pageCount || '...'}` : `Rendering page ${loadingCurrent} of ${pageCount || '...'}`)
                  : (lang === 'ar' ? 'جاري بدء المعالجة...' : 'Starting process...')}
            </p>
            
            {processingPhase !== 'exporting' && (
              <div className="w-full space-y-2">
                <div className="w-full flex items-center justify-between text-xs font-bold text-stone-600 dark:text-stone-300">
                  <span>{lang === 'ar' ? 'التقدم الإجمالي:' : 'Overall Progress:'}</span>
                  <span className="text-brand-500 font-mono font-bold text-sm">{loadingProgress}%</span>
                </div>
                <div className="w-full bg-stone-100 dark:bg-stone-800 rounded-full h-3 overflow-hidden p-0.5 border border-stone-200 dark:border-stone-700">
                  <div 
                    className="bg-gradient-to-r from-brand-500 to-emerald-500 h-full rounded-full transition-all duration-300 shadow-xs" 
                    style={{ width: `${Math.max(5, loadingProgress)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-stone-100 dark:border-stone-800/80 w-full flex items-center justify-center gap-2 text-[10px] text-stone-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>{lang === 'ar' ? 'معالجة متواصلة بالخلفية عبر Web & Service Workers' : 'Background processing active via Workers'}</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
