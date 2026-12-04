import React, { useState, useRef } from 'react';
import { Upload, ArrowRight, CheckCircle2, Download, RefreshCw, Layers, Move, HelpCircle, Sliders } from 'lucide-react';
import { formatBytes, processAndValidatePDF, renderAllPDFPages, reorderPDFPages } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile, readArrayBufferSafely } from '../utils/fileUploadHelper';
import { saveSessionState, getSessionState, clearSessionState } from '../utils/fileStorage';
import { SessionState } from '../utils/fileStorage';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ToolGuideButton } from './HowToGuideModal';
import { saveToVault } from '../utils/savedFilesVault';

interface ReorderPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

interface PageItem {
  originalIndex: number; // 0-based original page index
  dataUrl: string;       // rendered preview image
}

export default function ReorderPanel({ onBack }: ReorderPanelProps) {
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
  
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [draggedOverIndex, setDraggedOverIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', index.toString());
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDragEnter = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    setDraggedOverIndex(index);
  };

  const handleDragLeave = () => {
    setDraggedOverIndex(null);
  };

  const handleDrop = (targetIndex: number) => {
    setDraggedOverIndex(null);
    if (draggedIndex === null || draggedIndex === targetIndex) return;
    
    const updatedPages = [...pages];
    const [removed] = updatedPages.splice(draggedIndex, 1);
    updatedPages.splice(targetIndex, 0, removed);
    
    setPages(updatedPages);
    setDraggedIndex(null);
    
    if (successBlob) {
      setSuccessBlob(null);
      setSuccessUrl(null);
    }
  };

  const handleMovePageManual = (currentIndex: number, newPositionStr: string) => {
    const targetPos = parseInt(newPositionStr, 10);
    if (isNaN(targetPos) || targetPos < 1 || targetPos > pages.length) {
      return;
    }
    
    const targetIndex = targetPos - 1;
    if (currentIndex === targetIndex) return;
    
    const updatedPages = [...pages];
    const [removed] = updatedPages.splice(currentIndex, 1);
    updatedPages.splice(targetIndex, 0, removed);
    
    setPages(updatedPages);
    
    if (successBlob) {
      setSuccessBlob(null);
      setSuccessUrl(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processFile(selected, null, true);
  };

  React.useEffect(() => {
    if (!file) {
      getSessionState().then((session) => {
        if (session && session.fileData && session.fileData.byteLength > 0 && (session.toolId === 'reorder' || session.toolId === 'reorder_pdf')) {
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
          toolId: 'reorder',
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

      const rendered = await renderAllPDFPages(
        selected,
        (current, total, pct) => {
          setLoadingCurrent(current);
          setLoadingProgress(pct ?? Math.round((current / total) * 100));
        },
        existingPages,
        'reorder'
      );

      const savedOrder = restoredSession?.pendingData?.order;

      let structured: PageItem[] = rendered.map((url, index) => ({
        originalIndex: index,
        dataUrl: url,
      }));

      if (Array.isArray(savedOrder) && savedOrder.length === rendered.length) {
        structured = savedOrder.map((origIdx) => ({
          originalIndex: origIdx,
          dataUrl: rendered[origIdx] || '',
        }));
      }

      setPages(structured);
    } catch (err) {
      console.error('Error rendering file:', err);
      setErrorMsg(lang === 'ar' ? 'فشل معالجة المستند وتوليد المعاينة الحية.' : 'Failed to process document and generate live preview.');
    } finally {
      setIsProcessing(false);
    }
  };

  const saveTimerRef = React.useRef<any>(null);
  React.useEffect(() => {
    if (file && pages.length > 0) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveSessionState({
          toolId: 'reorder',
          fileName: file.name,
          pendingData: { order: pages.map(p => p.originalIndex) }
        }).catch(() => {});
      }, 500);
    }
  }, [pages, file]);

  const handleReorderAndCompile = async () => {
    if (!file || pages.length === 0) return;
    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const orderArray = pages.map(p => p.originalIndex);
      const reorderedBlob = await reorderPDFPages(file, orderArray);
      const url = URL.createObjectURL(reorderedBlob);
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const outputName = `${baseName}_reordered.pdf`;
      
      setSuccessBlob(reorderedBlob);
      setSuccessUrl(url);

      // Save permanently to local vault
      saveToVault(reorderedBlob, outputName, 'reorder', 'إعادة ترتيب الصفحات', 'Reorder Pages');
    } catch (err) {
      console.error('Error reordering pages:', err);
      setErrorMsg(lang === 'ar' ? 'فشل إعادة ترتيب وحفظ الملف.' : 'Failed to reorder and compile the file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const triggerDownload = () => {
    if (!file || !successUrl) return;
    const baseName = file.name.replace(/\.[^/.]+$/, "");
    const outputName = lang === 'ar' ? `${baseName}_مرتب.pdf` : `${baseName}_reordered.pdf`;
    
    const a = document.createElement('a');
    a.href = successUrl;
    a.download = outputName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const clearFile = () => {
    setFile(null);
    setPages([]);
    setPageCount(0);
    setSuccessBlob(null);
    setSuccessUrl(null);
    setErrorMsg(null);
    setPdfVersion(null);
  };

  const isRtl = lang === 'ar';

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="reorder-panel-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header matching Sleek Interface */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="reorder-header"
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
          <h2 className="text-xl font-semibold text-brand-500" id="reorder-panel-title">{t.reorderTitle}</h2>
          <ToolGuideButton toolId="reorder" />
        </div>
        <Layers className="w-5 h-5 text-brand-500" />
      </div>

      <div className="flex-1 p-6 flex flex-col gap-4 overflow-y-auto">
        {/* Error Alert */}
        {errorMsg && (
          <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-bold shrink-0 animate-fade-in" id="reorder-error">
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
            id="reorder-upload-zone"
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              onClick={(e) => e.stopPropagation()}
              accept={PDF_INPUT_ACCEPT} 
              className="hidden" 
            />
            <Layers className="w-12 h-12 text-brand-400 mb-4" />
            <span className="text-base font-bold">{t.reorderPlaceholder}</span>
            <span className="text-xs text-stone-400 mt-2">{t.reorderHint}</span>
          </div>
        ) : (
          /* Work Area with Page list */
          <div className="flex-1 flex flex-col gap-5" id="reorder-workarea">
            {/* Top Control bar with file info */}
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

            {/* Drag & Drop Visual instruction tip banner */}
            <div className={`p-3 rounded-lg border flex items-center gap-2.5 shrink-0 ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-300' : 'bg-brand-50/40 border-brand-200/50 text-stone-600'
            }`}>
              <HelpCircle className="w-4 h-4 text-brand-500 shrink-0" />
              <p className="text-[11px] font-semibold leading-relaxed">
                {lang === 'ar' 
                  ? 'تنظيم الصفحات التفاعلي: اسحب أي صفحة وأفلتها في الموضع الذي تفضله، أو ببساطة اكتب رقم الترتيب الجديد يدوياً في الخانة المخصصة أسفل كرت المعاينة.'
                  : 'Interactive Page Sorter: drag and drop any page card to the target position, or simply type the new position index directly in the input field.'}
              </p>
            </div>

            {/* Load indicator when loading pages */}
            {isProcessing && pages.length === 0 && (
              <div className="flex flex-col items-center justify-center py-10 flex-1 text-center">
                <div className="relative w-14 h-14 flex items-center justify-center mb-3">
                  <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
                  <span className="absolute text-[10px] font-bold text-brand-600 font-mono">{loadingProgress}%</span>
                </div>
                <p className="text-xs font-bold text-stone-700 dark:text-stone-300 max-w-xs leading-relaxed">
                  {lang === 'ar' ? 'جاري استخراج وتجهيز معاينة صفحات الـ PDF...' : 'Extracting and rendering PDF pages for layout sorting...'}
                </p>
                <span className="text-[10px] text-stone-400 mt-1 font-mono">
                  {lang === 'ar' ? `تم تحميل ${loadingCurrent} من ${pageCount} صفحة` : `Processed ${loadingCurrent} of ${pageCount} pages`}
                </span>
              </div>
            )}

            {/* Grid of Pages */}
            {pages.length > 0 && (
              <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 py-1" id="reorder-pages-grid">
                {pages.map((p, idx) => {
                  const isItemDragged = idx === draggedIndex;
                  const isItemDraggedOver = idx === draggedOverIndex;
                  return (
                    <div 
                      key={p.originalIndex}
                      draggable={!isProcessing && !successBlob}
                      onDragStart={(e) => handleDragStart(e, idx)}
                      onDragOver={handleDragOver}
                      onDragEnter={(e) => handleDragEnter(e, idx)}
                      onDragLeave={handleDragLeave}
                      onDrop={() => handleDrop(idx)}
                      className={`relative border rounded-xl p-3 shadow-xs flex flex-col items-center transition-all duration-200 ${
                        theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
                      } ${
                        isItemDragged 
                          ? 'opacity-30 border-dashed border-brand-400 scale-95 bg-stone-100' 
                          : isItemDraggedOver
                          ? 'border-brand-500 bg-brand-50 shadow-md scale-105 z-10 border-2'
                          : 'hover:border-brand-400 hover:shadow-sm'
                      } ${!isProcessing && !successBlob ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
                    >
                      {/* Drag Indicator handle */}
                      {!isProcessing && !successBlob && (
                        <div className="absolute top-1.5 right-1.5 text-stone-400 hover:text-stone-600 cursor-grab p-1">
                          <Move className="w-3.5 h-3.5" />
                        </div>
                      )}

                      {/* Original page reference marker */}
                      <span className="absolute top-1.5 left-1.5 text-[9px] bg-stone-100 dark:bg-stone-800 text-stone-500 px-1.5 py-0.5 rounded-md font-mono font-bold" title={lang === 'ar' ? 'رقم الصفحة الأصلي' : 'Original Page'}>
                        {lang === 'ar' ? `أصل ${p.originalIndex + 1}` : `Orig ${p.originalIndex + 1}`}
                      </span>

                      {/* Rendered Thumbnail */}
                      <div className={`w-full aspect-[3/4] rounded-lg overflow-hidden flex items-center justify-center mt-3 shadow-2xs ${
                        theme === 'dark' ? 'border border-stone-800 bg-stone-950' : 'border border-stone-200 bg-[#F9F9F7]'
                      }`}>
                        <img 
                          src={p.dataUrl} 
                          alt={`Page ${idx + 1}`} 
                          className="w-full h-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </div>

                      {/* Positioning / Sorting Control */}
                      <div className="w-full mt-3 flex items-center justify-between gap-1 border-t border-stone-100 dark:border-stone-800 pt-2">
                        <span className="text-[10px] font-bold text-stone-600 dark:text-stone-400">{lang === 'ar' ? 'الترتيب:' : 'Order:'}</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            max={pages.length}
                            value={idx + 1}
                            disabled={isProcessing || !!successBlob}
                            onChange={(e) => handleMovePageManual(idx, e.target.value)}
                            className="w-12 h-6 border border-stone-300 dark:border-stone-700 rounded text-center text-xs font-bold text-brand-600 bg-white dark:bg-stone-900 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:bg-stone-50 disabled:text-stone-400"
                          />
                          <span className="text-[10px] text-stone-400 font-mono font-bold">/ {pages.length}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Action / Result compilation */}
            <div className="flex flex-col items-center justify-center border-t border-stone-100 dark:border-stone-800 pt-6 gap-4 shrink-0">
              {!successBlob ? (
                <button
                  onClick={handleReorderAndCompile}
                  disabled={isProcessing}
                  className="w-full sm:w-auto bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs px-8 py-3 rounded-xl transition shadow-xs hover:shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{lang === 'ar' ? 'جاري دمج وإعادة تركيب الملف...' : 'Compiling and packing new page order...'}</span>
                    </>
                  ) : (
                    <>
                      <Sliders className="w-4 h-4" />
                      <span>{t.reorderButton}</span>
                    </>
                  )}
                </button>
              ) : (
                <div className="w-full bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/60 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 animate-scale-up">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center shadow-xs shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="text-right sm:text-left font-bold">
                      <h5 className="text-xs text-green-900 dark:text-green-400">{lang === 'ar' ? 'تم تطبيق الترتيب الجديد وحفظ الملف بنجاح!' : 'New order applied and saved successfully!'}</h5>
                      <p className="text-[10px] text-green-700 dark:text-green-550 mt-0.5">{lang === 'ar' ? 'يمكنك تحميل الملف الآن، أو المتابعة وتعديل الترتيب مرة أخرى' : 'Download the file below, or keep dragging to tweak'}</p>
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
                      <span>{lang === 'ar' ? 'تحميل الملف المرتب' : 'Download reordered PDF'}</span>
                    </button>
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
