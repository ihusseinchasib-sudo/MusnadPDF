import React, { useState, useRef } from 'react';
import { Upload, ArrowRight, CheckCircle2, Download, RefreshCw, X, HelpCircle } from 'lucide-react';
import { PdfCutDeleteIcon } from './PdfCutDeleteIcon';
import { formatBytes, processAndValidatePDF, renderAllPDFPages, removePDFPages } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile, readArrayBufferSafely } from '../utils/fileUploadHelper';
import { saveSessionState, getSessionState, clearSessionState, SessionState } from '../utils/fileStorage';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';

import { saveToVault } from '../utils/savedFilesVault';

interface RemovePagesPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

interface PageItem {
  originalIndex: number; // 0-based page index
  dataUrl: string;       // rendered preview image
  willBeDeleted: boolean; // toggle delete status
}

export default function RemovePagesPanel({ onBack }: RemovePagesPanelProps) {
  const { lang, theme } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingCurrent, setLoadingCurrent] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBlob, setSuccessBlob] = useState<Blob | null>(null);
  const [successUrl, setSuccessUrl] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processFile(selected);
  };

  React.useEffect(() => {
    if (!file) {
      getSessionState().then((session) => {
        if (session && session.fileData && session.fileData.byteLength > 0 && session.toolId === 'remove_pages') {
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
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessBlob(null);
    setSuccessUrl(null);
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
          setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please choose valid PDF files only.');
          setIsProcessing(false);
          return;
        }
      }

      const arrayBuffer = await readArrayBufferSafely(selected);
      if (isUserAction) {
        saveSessionState({
          toolId: 'remove_pages',
          fileName: selected.name,
          fileType: selected.type,
          fileLastModified: selected.lastModified,
          fileData: arrayBuffer
        }).catch(() => {});
      }

      const validation = await processAndValidatePDF(selected);
      if (!validation.valid) {
        if (isUserAction) {
          setErrorMsg(validation.error || (lang === 'ar' ? 'عذراً، هذا الملف محمي أو تالف.' : 'Sorry, this file is protected or corrupted.'));
        } else {
          clearSessionState().catch(() => {});
          setFile(null);
        }
        setIsProcessing(false);
        return;
      }
      
      setFile(selected);
      setPageCount(validation.pageCount);
      setPdfVersion(validation.version);
      
      let maxProgress = 0;
      let progressLocked = false;
      const pageImages = await renderAllPDFPages(
        selected,
        (current, total, pct) => {
          if (progressLocked) return;
          setLoadingCurrent(current);
          const calculatedPct = pct ?? Math.round((current / total) * 100);
          if (calculatedPct >= maxProgress) {
            maxProgress = calculatedPct;
            setLoadingProgress(maxProgress);
          }
          if (maxProgress >= 100) {
            progressLocked = true;
          }
        },
        existingPages,
        'remove_pages'
      );
      
      const savedDeleted = restoredSession?.pendingData?.deletedIndices || [];

      const mappedPages: PageItem[] = pageImages.map((dataUrl, idx) => ({
        originalIndex: idx,
        dataUrl,
        willBeDeleted: savedDeleted.includes(idx)
      }));
      
      setPages(mappedPages);
    } catch (err) {
      console.error('Error reading PDF pages:', err);
      setErrorMsg(lang === 'ar' ? 'فشل استيراد وتحميل صفحات ملف الـ PDF. يرجى التأكد من سلامة الملف وخلوه من الحماية.' : 'Failed to import and load PDF pages. Please verify the document has no permission restrictions.');
    } finally {
      setIsProcessing(false);
    }
  };

  const saveTimerRef = React.useRef<any>(null);
  React.useEffect(() => {
    if (file && pages.length > 0) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        const deletedIndices = pages.filter(p => p.willBeDeleted).map(p => p.originalIndex);
        saveSessionState({
          toolId: 'remove_pages',
          fileName: file.name,
          pendingData: { deletedIndices }
        }).catch(() => {});
      }, 500);
    }
  }, [pages, file]);

  const togglePageDeletion = (index: number) => {
    if (isProcessing || successBlob) return;
    
    setPages(prev => prev.map((p, idx) => {
      if (idx === index) {
        return { ...p, willBeDeleted: !p.willBeDeleted };
      }
      return p;
    }));
    
    if (successBlob) {
      setSuccessBlob(null);
      setSuccessUrl(null);
    }
  };

  const clearFile = () => {
    setFile(null);
    setPages([]);
    setPageCount(0);
    setPdfVersion(null);
    setSuccessBlob(null);
    setSuccessUrl(null);
    setErrorMsg(null);
  };

  const handleRemoveAndCompile = async () => {
    if (!file || pages.length === 0) return;
    
    const pagesToDelete = pages.filter(p => p.willBeDeleted).map(p => p.originalIndex);
    if (pagesToDelete.length === 0) return;
    
    if (pagesToDelete.length === pages.length) {
      setErrorMsg(lang === 'ar' ? 'لا يمكن حذف جميع صفحات المستند. يجب الإبقاء على صفحة واحدة على الأقل.' : 'You cannot delete all pages of the document. Keep at least one page.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const compiledBlob = await removePDFPages(file, pagesToDelete);
      const url = URL.createObjectURL(compiledBlob);
      
      setSuccessBlob(compiledBlob);
      setSuccessUrl(url);

      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const outputName = lang === 'ar' ? `${baseName}_معدل.pdf` : `${baseName}_modified.pdf`;
      saveToVault(compiledBlob, outputName, 'remove_pages', 'حذف صفحات', 'Remove Pages');
    } catch (err) {
      console.error('Error removing pages:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ أثناء محاولة حذف الصفحات.' : 'An error occurred while deleting pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  const triggerDownload = () => {
    if (!file || !successUrl) return;
    const baseName = file.name.replace(/\.[^/.]+$/, "");
    const outputName = lang === 'ar' ? `${baseName}_معدل.pdf` : `${baseName}_modified.pdf`;
    
    const a = document.createElement('a');
    a.href = successUrl;
    a.download = outputName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const selectedCount = pages.filter(p => p.willBeDeleted).length;
  const isRtl = lang === 'ar';

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="remove-panel-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="remove-header"
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button 
              onClick={() => onBack(Boolean(file || isProcessing || successUrl))}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
              }`}
              title={t.back}
            >
              <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
            </button>
          )}
          <h2 className="text-xl font-semibold text-brand-500" id="remove-panel-title">{t.removePagesTitle}</h2>
          <ToolGuideButton toolId="remove_pages" />
        </div>
        <PdfCutDeleteIcon isCutting={false} size={22} />
      </div>

      <div className="flex-1 p-6 flex flex-col gap-4 overflow-y-auto">
        {/* Error Alert */}
        {errorMsg && (
          <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-bold shrink-0 animate-fade-in" id="remove-error">
            {errorMsg}
          </div>
        )}

        {!file && isProcessing ? (
          <div className="border-2 border-dashed border-brand-300 dark:border-stone-700 rounded-lg p-10 text-center flex flex-col items-center justify-center min-h-[280px] flex-1 gap-3">
            <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
            <span className="text-sm font-bold">
              {lang === 'ar' ? 'جاري قراءة وتجهيز ملف الـ PDF...' : 'Loading and preparing PDF file...'}
            </span>
          </div>
        ) : !file ? (
          /* Upload zone */
          <div 
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = extractFilesFromDropEvent(e)[0];
              if (dropped) void processFile(dropped, null, true);
            }}
            className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[280px] flex-1 ${
              theme === 'dark' 
                ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/70' 
                : 'border-[#ced5bd] bg-brand-50/50 hover:border-brand-500 hover:bg-brand-100/30'
            }`}
            id="remove-upload-zone"
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              onClick={(e) => e.stopPropagation()}
              accept={PDF_INPUT_ACCEPT} 
              className="hidden" 
            />
            <div className="mb-4">
              <PdfCutDeleteIcon isCutting={false} size={48} />
            </div>
            <span className="text-base font-bold">{t.removePagesPlaceholder}</span>
            <span className="text-xs text-stone-400 mt-2">{t.removePagesHint}</span>
          </div>
        ) : (
          /* Work Area */
          <div className="flex-1 flex flex-col gap-5" id="remove-workarea">
            {/* Top info bar */}
            <div className={`border rounded-lg p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shrink-0 ${
              theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-8 h-10 bg-white rounded overflow-hidden border border-stone-200 shrink-0 flex items-center justify-center shadow-xs">
                  <span className="text-[8px] font-bold text-stone-500">PDF</span>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate" title={file.name}>{file.name}</p>
                  <p className="text-[10px] text-stone-500 mt-0.5 flex items-center gap-1.5 flex-wrap font-bold">
                    <span>{formatBytes(file.size)}</span>
                    <span>•</span>
                    <span>{pageCount} {t.pages}</span>
                    {pdfVersion && (
                      <>
                        <span>•</span>
                        <span className="bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400 border border-brand-200 dark:border-stone-700 px-1.5 py-0.2 rounded text-[9px] font-bold">
                          {pdfVersion}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>
              <button 
                onClick={clearFile}
                className="text-xs text-brand-500 hover:text-brand-700 font-bold px-3 py-1.5 hover:bg-brand-50 rounded transition cursor-pointer shrink-0"
              >
                {t.changeFile}
              </button>
            </div>

            {/* Instruction Tip */}
            <div className={`p-3 rounded-lg border flex items-center gap-2.5 shrink-0 ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-300' : 'bg-brand-50/40 border-brand-200/50 text-stone-600'
            }`}>
              <HelpCircle className="w-4 h-4 text-brand-500 shrink-0" />
              <p className="text-[11px] font-semibold leading-relaxed">
                {lang === 'ar' 
                  ? 'اضغط على كرت الصفحة لتحديدها للحذف (ستتحول إلى اللون الأحمر مع شعار X). بعد الانتهاء اضغط على "حذف الصفحات المحددة" بالأسفل لتصدير الملف الجديد.'
                  : 'Click any page card to mark it for deletion (it will turn red with an X badge). When ready, click "Delete Selected Pages" below to save.'}
              </p>
            </div>

            {/* Load indicator */}
            {isProcessing && pages.length === 0 && (
              <div className="flex flex-col items-center justify-center py-10 flex-1 text-center animate-fade-in">
                <div className="relative w-14 h-14 flex items-center justify-center mb-3">
                  <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
                  <span className="absolute text-[10px] font-bold text-brand-600 font-mono">{loadingProgress}%</span>
                </div>
                <p className="text-xs font-bold text-stone-700 dark:text-stone-300 max-w-xs leading-relaxed">
                  {lang === 'ar' ? 'جاري استخراج وتجهيز كروت الصفحات للمعاينة الفورية...' : 'Importing and rendering PDF pages for deletion check...'}
                </p>
                <span className="text-[10px] text-stone-400 mt-1 font-mono font-bold">
                  {lang === 'ar' ? `تم تحميل ${loadingCurrent} من ${pageCount} صفحة` : `Processed ${loadingCurrent} of ${pageCount} pages`}
                </span>
              </div>
            )}

            {/* Grid of Pages */}
            {pages.length > 0 && (
              <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 py-1" id="remove-pages-grid">
                {pages.map((p, idx) => (
                  <div 
                    key={p.originalIndex}
                    onClick={() => togglePageDeletion(idx)}
                    className={`relative border rounded-xl p-3 shadow-xs flex flex-col items-center transition-all duration-200 cursor-pointer select-none ${
                      theme === 'dark' ? 'bg-stone-900' : 'bg-white'
                    } ${
                      p.willBeDeleted 
                        ? 'border-red-500 ring-2 ring-red-500/20 bg-red-50/20 dark:bg-red-950/10' 
                        : 'border-stone-200 hover:border-brand-400 hover:shadow-sm'
                    }`}
                  >
                    {/* Page reference marker */}
                    <span className="absolute top-1.5 left-1.5 text-[9px] bg-stone-100 dark:bg-stone-850 text-stone-500 px-1.5 py-0.5 rounded-md font-mono font-bold">
                      {lang === 'ar' ? `صفحة ${p.originalIndex + 1}` : `Page ${p.originalIndex + 1}`}
                    </span>

                    {/* Rendered Thumbnail */}
                    <div className={`w-full aspect-[3/4] rounded-lg overflow-hidden flex items-center justify-center mt-3 shadow-2xs ${
                      theme === 'dark' ? 'border border-stone-800 bg-stone-950' : 'border border-stone-200 bg-[#F9F9F7]'
                    }`}>
                      <img 
                        src={p.dataUrl} 
                        alt={`Page ${idx + 1}`} 
                        className={`w-full h-full object-contain transition-all ${
                          p.willBeDeleted ? 'opacity-40 grayscale blur-[0.5px]' : ''
                        }`}
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    {/* Delete Indicator overlay */}
                    {p.willBeDeleted && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 animate-scale-up" id="delete-overlay">
                        <div className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center shadow-md animate-bounce">
                          <X className="w-4 h-4 stroke-[3]" />
                        </div>
                        <span className="bg-red-600 text-white px-2 py-0.5 rounded text-[9px] font-bold shadow-sm">
                          {lang === 'ar' ? 'سوف تُحذف' : 'To Delete'}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Action controls */}
            <div className="flex flex-col items-center justify-center border-t border-stone-100 dark:border-stone-850 pt-6 gap-4 shrink-0">
              {!successBlob ? (
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full justify-center">
                  <button
                    onClick={handleRemoveAndCompile}
                    disabled={isProcessing || selectedCount === 0}
                    className="w-full sm:w-auto bg-stone-800 hover:bg-stone-900 dark:bg-stone-750 dark:hover:bg-stone-700 disabled:bg-stone-300 dark:disabled:bg-stone-800 disabled:text-stone-500 text-white font-bold text-xs px-8 py-3 rounded-xl transition shadow-xs hover:shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isProcessing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>{lang === 'ar' ? 'جاري معالجة وتعديل الملف...' : 'Modifying and building PDF file...'}</span>
                      </>
                    ) : (
                      <>
                        <PdfCutDeleteIcon isCutting={false} size={18} />
                        <span>{lang === 'ar' ? `حذف الصفحات المحددة (${selectedCount}) وحفظ الملف` : `Delete selected pages (${selectedCount}) and save`}</span>
                      </>
                    )}
                  </button>
                  {selectedCount > 0 && (
                    <button
                      onClick={() => setPages(prev => prev.map(p => ({ ...p, willBeDeleted: false })))}
                      className="text-xs font-bold text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 transition cursor-pointer"
                    >
                      {lang === 'ar' ? 'إلغاء التحديد بالكامل' : 'Clear selection'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="w-full bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/60 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 animate-scale-up">
                  <div className="flex items-center gap-3 font-bold">
                    <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center shadow-xs shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="text-right sm:text-left">
                      <h5 className="text-xs text-green-900 dark:text-green-450">{lang === 'ar' ? 'تم حذف الصفحات وإعادة تركيب الملف بنجاح!' : 'Pages deleted and PDF generated successfully!'}</h5>
                      <p className="text-[10px] text-green-700 dark:text-green-550 mt-0.5">{lang === 'ar' ? `الملف الجديد يحتوي على ${pages.length - selectedCount} صفحة حالياً` : `The output file now contains ${pages.length - selectedCount} pages`}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      onClick={() => {
                        setSuccessBlob(null);
                        setSuccessUrl(null);
                      }}
                      className="px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition"
                    >
                      {lang === 'ar' ? 'تعديل إضافي' : 'Further edit'}
                    </button>
                    <button
                      onClick={triggerDownload}
                      className="bg-green-600 hover:bg-green-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-xs hover:shadow-md flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{lang === 'ar' ? 'تحميل الملف المعدل' : 'Download compiled PDF'}</span>
                    </button>
                    <ShareIconButton blobUrl={successUrl} fileName={file ? (lang === 'ar' ? `${file.name.replace(/\.[^/.]+$/, "")}_معدل.pdf` : `${file.name.replace(/\.[^/.]+$/, "")}_modified.pdf`) : 'modified.pdf'} customTitle={file ? (lang === 'ar' ? `${file.name.replace(/\.[^/.]+$/, "")}_معدل.pdf` : `${file.name.replace(/\.[^/.]+$/, "")}_modified.pdf`) : 'modified.pdf'} className="!py-2.5 !px-3" />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
