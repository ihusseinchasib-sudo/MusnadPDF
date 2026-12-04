import React, { useState, useRef, useEffect } from 'react';
import { Upload, ArrowDownUp, FileText, Download, Eye, HelpCircle, ArrowRight, RefreshCw } from 'lucide-react';
import { PdfCutDeleteIcon } from './PdfCutDeleteIcon';
import { PDFFile, MergeResult } from '../types';
import { mergePDFs, formatBytes, processAndValidatePDF, generatePDFThumbnail } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractFilesFromChangeEvent, extractFilesFromDropEvent, isPdfFile } from '../utils/fileUploadHelper';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ResultPreviewModal } from './ResultPreviewModal';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';

import { saveToVault } from '../utils/savedFilesVault';

interface MergePanelProps {
  onBack?: (hasWork?: boolean) => void;
}

interface MergeQueueFile extends PDFFile {
  isLoading?: boolean;
}

export default function MergePanel({ onBack }: MergePanelProps) {
  const { lang, theme } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  const [files, setFiles] = useState<MergeQueueFile[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isValidatingIntake, setIsValidatingIntake] = useState(false);
  const [result, setResult] = useState<MergeResult | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<MergeQueueFile[]>([]);
  filesRef.current = files;

  // Drag and Drop state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = extractFilesFromChangeEvent(e);
    if (picked.length === 0) return;
    await processFiles(picked);
  };

  const processFiles = async (newFilesList: File[]) => {
    if (!newFilesList || newFilesList.length === 0) return;
    setErrorMsg(null);
    setIsValidatingIntake(true);

    try {
      const pdfChecks = await Promise.all(
        newFilesList.map(async (f) => ({ file: f, valid: await isPdfFile(f) }))
      );
      const pdfFiles = pdfChecks.filter((item) => item.valid).map((item) => item.file);

      if (pdfFiles.length === 0) {
        setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملفات PDF صالحة فقط.' : 'Please choose valid PDF files only.');
        return;
      }

      const currentCount = filesRef.current.length;
      if (currentCount + pdfFiles.length > 25) {
        setErrorMsg(t.mergeErrorLimit);
        return;
      }

      if (pdfFiles.length < newFilesList.length) {
        setErrorMsg(
          lang === 'ar'
            ? 'تم قبول ملفات PDF الصالحة وتجاهل الملفات الأخرى غير المتوافقة.'
            : 'Valid PDF files were added and incompatible files were skipped.'
        );
      }

      // Immediately insert placeholder items so the user sees all uploaded files right away
      const baseTime = Date.now();
      const pendingItems: MergeQueueFile[] = pdfFiles.map((file, i) => ({
        id: `${baseTime}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        name: file.name || `document_${currentCount + i + 1}.pdf`,
        size: formatBytes(file.size),
        order: currentCount + i + 1,
        pageCount: 0,
        thumbnailUrl: null,
        isLoading: true
      }));

      setFiles((prev) => {
        const updated = [...prev, ...pendingItems];
        return updated.map((f, idx) => ({ ...f, order: idx + 1 }));
      });
      setIsValidatingIntake(false);

      // Process & validate each file progressively one-by-one
      for (const pending of pendingItems) {
        try {
          const validation = await processAndValidatePDF(pending.file);
          if (!validation.valid) {
            setErrorMsg(
              lang === 'ar'
                ? `تنبيه بخصوص ملف "${pending.name}": ${validation.error}`
                : `Warning for file "${pending.name}": ${validation.error}`
            );
            setFiles((prev) =>
              prev.filter((f) => f.id !== pending.id).map((f, idx) => ({ ...f, order: idx + 1 }))
            );
            continue;
          }

          setFiles((prev) =>
            prev.map((f) =>
              f.id === pending.id
                ? {
                    ...f,
                    pageCount: validation.pageCount,
                    thumbnailUrl: validation.thumbnailUrl,
                    pdfVersion: validation.version,
                    isLoading: false
                  }
                : f
            )
          );
        } catch (err) {
          console.error('Error loading file:', pending.name, err);
          setErrorMsg(
            lang === 'ar'
              ? `فشل قراءة الملف "${pending.name}". قد يكون الملف تالفاً أو محمياً.`
              : `Failed to read file "${pending.name}". It might be corrupted or protected.`
          );
          setFiles((prev) =>
            prev.filter((f) => f.id !== pending.id).map((f, idx) => ({ ...f, order: idx + 1 }))
          );
        }
      }
    } finally {
      setIsValidatingIntake(false);
    }
  };

  const removeFile = (id: string) => {
    setFiles(prev => {
      const filtered = prev.filter(f => f.id !== id);
      return filtered.map((f, idx) => ({ ...f, order: idx + 1 }));
    });
    setErrorMsg(null);
  };

  const handleOrderChange = (id: string, newOrderVal: string) => {
    setErrorMsg(null);
    if (!newOrderVal.trim()) return;

    const newIdx = parseInt(newOrderVal, 10);
    if (isNaN(newIdx)) {
      setErrorMsg(lang === 'ar' ? 'الرجاء إدخال رقم صحيح لترتيب الملف.' : 'Please enter a valid number for order.');
      return;
    }

    if (newIdx < 1 || newIdx > files.length) {
      setErrorMsg(`${t.mergeErrorOrder} ${files.length}.`);
      return;
    }

    setFiles(prev => {
      const targetFile = prev.find(f => f.id === id);
      if (!targetFile) return prev;

      const currentIdx = prev.indexOf(targetFile);
      const targetIdx = newIdx - 1;

      if (currentIdx === targetIdx) return prev;

      const updated = [...prev];
      updated.splice(currentIdx, 1);
      updated.splice(targetIdx, 0, targetFile);

      return updated.map((f, index) => ({ ...f, order: index + 1 }));
    });
  };

  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    setDragOverIndex(index);
  };

  const handleDragEnd = () => {
    if (draggedIndex !== null && dragOverIndex !== null && draggedIndex !== dragOverIndex) {
      setFiles(prev => {
        const updated = [...prev];
        const [movedItem] = updated.splice(draggedIndex, 1);
        updated.splice(dragOverIndex, 0, movedItem);
        return updated.map((item, idx) => ({ ...item, order: idx + 1 }));
      });
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const isAnyItemLoading = files.some((f) => f.isLoading);

  const handleMerge = async () => {
    if (files.length < 2 || isAnyItemLoading) {
      if (files.length < 2) setErrorMsg(t.mergeErrorMin);
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const sortedFiles = [...files].sort((a, b) => a.order - b.order);
      const filesBlob = sortedFiles.map(f => f.file);
      
      if (result?.blobUrl) {
        URL.revokeObjectURL(result.blobUrl);
      }
      
      const mergedBlob = await mergePDFs(filesBlob);
      const blobUrl = URL.createObjectURL(mergedBlob);
      
      const resultName = `MusnadPDF_Merged_${Date.now().toString().slice(-4)}.pdf`;
      const virtualFile = new File([mergedBlob], resultName, { type: 'application/pdf' });
      const thumbnailUrl = await generatePDFThumbnail(virtualFile);

      setResult({
        name: resultName,
        blobUrl,
        thumbnailUrl,
        size: formatBytes(mergedBlob.size)
      });

      // Save output file to persistent vault
      const vaultId = await saveToVault(mergedBlob, resultName, 'merge', 'دمج PDF', 'Merge PDF');

      // Dispatch Toast Notification
      window.dispatchEvent(
        new CustomEvent('hudhud_toast', {
          detail: {
            message: vaultId
              ? (lang === 'ar' ? 'تم دمج ملفات الـ PDF بنجاح وحفظ المستند في الملفات المعدلة المحفوظة!' : 'PDF files merged successfully and saved to saved modified files!')
              : (lang === 'ar' ? 'تم دمج ملفات الـ PDF بنجاح!' : 'PDF files merged successfully!'),
            type: 'success'
          }
        })
      );
    } catch (err: any) {
      console.error('Merge error:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ أثناء دمج الملفات. يرجى التأكد من سلامة الملفات والمحاولة مرة أخرى.' : 'An error occurred while merging files. Please ensure the files are valid and try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const triggerDownload = () => {
    if (!result) return;
    const a = document.createElement('a');
    a.href = result.blobUrl;
    a.download = result.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const triggerOpen = () => {
    if (!result) return;
    setIsPreviewOpen(true);
  };

  const clearAll = () => {
    if (result?.blobUrl) {
      URL.revokeObjectURL(result.blobUrl);
    }
    setFiles([]);
    setResult(null);
    setErrorMsg(null);
  };

  // Revoke merged PDF URL on component unmount
  useEffect(() => {
    return () => {
      if (result?.blobUrl) {
        URL.revokeObjectURL(result.blobUrl);
      }
    };
  }, [result?.blobUrl]);

  const isRtl = lang === 'ar';

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="merge-panel-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header matching Sleek Interface */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="merge-panel-header"
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button 
              onClick={() => onBack(Boolean(files.length > 0 || isProcessing || result))}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
              }`}
              title={t.back}
            >
              <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
            </button>
          )}
          <h2 className="text-xl font-semibold text-brand-500" id="merge-panel-title">{t.mergeTitle}</h2>
          <ToolGuideButton toolId="merge" />
        </div>
        <ArrowDownUp className="w-5 h-5 text-brand-500" />
      </div>

      <div className="flex-1 p-6 flex flex-col gap-4">
        {/* Error Alert */}
        {errorMsg && (
          <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-medium" id="merge-error-alert">
            {errorMsg}
          </div>
        )}

        {/* Upload Zone */}
        <div 
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const dropped = extractFilesFromDropEvent(e);
            if (dropped.length > 0) {
              void processFiles(dropped);
            }
          }}
          className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[120px] ${
            theme === 'dark' 
              ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/70' 
              : 'border-[#ced5bd] bg-brand-50/50 hover:border-brand-500 hover:bg-brand-100/30'
          }`}
          id="merge-upload-zone"
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            onClick={(e) => e.stopPropagation()}
            multiple 
            accept={PDF_INPUT_ACCEPT} 
            className="hidden" 
          />
          <Upload className="w-8 h-8 text-brand-400 mb-2" />
          <span className="text-sm font-semibold">{t.mergePlaceholder}</span>
          <span className="text-xs text-stone-400 mt-1">{t.mergeLimitHint}</span>
        </div>

        {/* Selected Files List */}
        {files.length > 0 ? (
          <div className="flex-1 flex flex-col min-h-[200px]" id="merge-files-list-section">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-stone-500">{t.filesAdded} ({files.length} / 25)</span>
              <button 
                onClick={clearAll}
                className="text-xs text-red-600 hover:text-red-800 transition font-bold cursor-pointer"
              >
                {t.cancelAll}
              </button>
            </div>
            
            <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1 flex-1" id="merge-items-scroll">
              {files.map((item, idx) => {
                const isOver = dragOverIndex === idx;
                const isItemError = item.order > files.length || item.order < 1;
                
                return (
                  <div key={item.id} className="flex flex-col gap-1">
                    <div
                      draggable
                      onDragStart={() => handleDragStart(idx)}
                      onDragOver={(e) => handleDragOver(e, idx)}
                      onDragEnd={handleDragEnd}
                      onDrop={handleDrop}
                      className={`flex items-center gap-4 p-3 rounded border transition-all cursor-grab active:cursor-grabbing ${
                        isItemError 
                          ? 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900' 
                          : isOver 
                            ? 'border-brand-500 bg-brand-50 dark:bg-stone-800' 
                            : theme === 'dark' 
                              ? 'bg-stone-950/60 border-stone-800 hover:border-brand-500' 
                              : 'bg-[#F9F9F7] border-[#E5E5E0] hover:border-brand-300'
                      }`}
                      title={t.dragHint}
                    >
                      {/* Order Badge */}
                      <span className="w-8 h-8 flex items-center justify-center text-sm font-bold rounded shrink-0 bg-brand-500 text-white">
                        {item.order}
                      </span>

                      {/* Thumbnail */}
                      <div className="w-8 h-10 shrink-0 bg-stone-200 dark:bg-stone-800 rounded overflow-hidden border border-stone-300 dark:border-stone-700 flex items-center justify-center">
                        {item.isLoading ? (
                          <RefreshCw className="w-4 h-4 text-brand-500 animate-spin" />
                        ) : item.thumbnailUrl ? (
                          <img src={item.thumbnailUrl} alt="Thumbnail" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="text-[8px] font-bold text-stone-500">PDF</span>
                        )}
                      </div>

                      {/* Name / Info */}
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-bold truncate ${isItemError ? 'text-red-900 dark:text-red-400' : ''}`} title={item.name}>
                          {item.name}
                        </p>
                        <p className="text-[10px] text-stone-500 mt-0.5 flex items-center gap-1.5 flex-wrap font-semibold">
                          <span>{item.size}</span>
                          <span>•</span>
                          {item.isLoading ? (
                            <span className="text-brand-500 font-bold">
                              {lang === 'ar' ? 'جاري الفحص والتجهيز...' : 'Loading & validating...'}
                            </span>
                          ) : (
                            <span>{item.pageCount} {t.pages}</span>
                          )}
                          {item.pdfVersion && (
                            <>
                              <span>•</span>
                              <span className="bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400 border border-brand-200 dark:border-stone-700 px-1.5 py-0.2 rounded text-[9px] font-bold">
                                {item.pdfVersion}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      {/* Order inputs & Controls */}
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          inputMode="numeric"
                          key={item.id + '-' + item.order}
                          defaultValue={item.order}
                          onBlur={(e) => handleOrderChange(item.id, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleOrderChange(item.id, (e.target as HTMLInputElement).value);
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className={`w-10 h-8 text-center border rounded text-xs focus:outline-none font-bold ${
                            isItemError 
                              ? 'border-red-400 bg-white text-red-900 dark:bg-stone-900' 
                              : 'border-stone-300 focus:border-brand-500 bg-white dark:bg-stone-950 text-stone-800 dark:text-stone-200'
                          }`}
                        />
                        
                        <button
                          onClick={() => removeFile(item.id)}
                          className="p-2 text-stone-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 transition shrink-0 cursor-pointer flex items-center justify-center"
                          title={lang === 'ar' ? 'حذف الملف من القائمة' : 'Remove file'}
                        >
                          <PdfCutDeleteIcon isCutting={false} size={18} />
                        </button>
                      </div>
                    </div>

                    {/* Specific inline error explanation */}
                    {isItemError && (
                      <div className="text-[10px] text-red-600 font-bold mr-12 -mt-1 mb-1">
                        {t.mergeErrorOrder} {files.length}.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Merge Button section */}
            <div className="mt-4 p-4 border-t border-dashed border-brand-300">
              <button
                onClick={handleMerge}
                disabled={files.length < 2 || isProcessing || isAnyItemLoading}
                className="w-full bg-brand-500 text-white py-3 rounded-lg font-bold hover:opacity-95 disabled:bg-stone-200 dark:disabled:bg-stone-800 disabled:text-stone-400 dark:disabled:text-stone-600 disabled:cursor-not-allowed transition-all cursor-pointer"
                id="merge-action-button"
              >
                {isProcessing
                  ? t.mergingWait
                  : isAnyItemLoading
                  ? (lang === 'ar' ? 'جاري تجهيز الملفات المرفوعة...' : 'Preparing uploaded files...')
                  : t.mergeButton}
              </button>
            </div>
          </div>
        ) : (isValidatingIntake || isProcessing) ? (
          /* Immediate Loading State */
          <div className="flex-1 flex flex-col items-center justify-center text-brand-500 p-8 gap-3 animate-fade-in">
            <RefreshCw className="w-9 h-9 animate-spin" />
            <span className="text-xs font-bold">
              {lang === 'ar' ? 'جاري استلام وفحص ملفات PDF المختارة...' : 'Receiving and verifying selected PDF files...'}
            </span>
          </div>
        ) : (
          /* Empty state */
          <div className="flex-1 flex flex-col items-center justify-center text-stone-400 p-8">
            <FileText className="w-10 h-10 stroke-[1.2] mb-2 text-stone-300" />
            <span className="text-xs font-bold">{t.noFilesYet}</span>
          </div>
        )}

        {/* Merged PDF Result */}
        {result && (
          <div 
            className={`mt-4 p-4 rounded-lg border flex items-center gap-4 animate-fade-in ${
              theme === 'dark' ? 'bg-stone-950/60 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
            }`} 
            id="merge-result-container"
          >
            <div className="w-16 h-20 bg-gray-200 dark:bg-stone-800 rounded border border-gray-300 dark:border-stone-700 flex items-center justify-center overflow-hidden shrink-0">
              {result.thumbnailUrl ? (
                <img src={result.thumbnailUrl} alt="Merged PDF First Page" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="bg-white dark:bg-stone-900 w-12 h-16 shadow-sm border border-gray-100 flex items-start p-1">
                  <div className="w-full h-1 bg-gray-100 dark:bg-stone-800"></div>
                </div>
              )}
            </div>
            
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold truncate" title={result.name}>
                {result.name}
              </div>
              <p className="text-[10px] text-stone-500 mt-0.5 font-bold">{result.size}</p>
              
              <div className="flex gap-2 mt-2 items-center">
                <button
                  onClick={triggerDownload}
                  className={`text-[11px] px-3 py-1 border rounded font-bold transition cursor-pointer ${
                    theme === 'dark' ? 'bg-stone-800 border-stone-700 hover:bg-stone-700' : 'bg-white border-brand-300 hover:bg-stone-50'
                  }`}
                  id="merged-download-btn"
                >
                  {t.download}
                </button>
                <ShareIconButton blobUrl={result?.blobUrl} fileName={result?.name} customTitle={result?.name} className="!py-1 !px-2" />
                <button
                  onClick={triggerOpen}
                  className={`text-[11px] px-3 py-1 border rounded font-bold transition cursor-pointer ${
                    theme === 'dark' ? 'bg-stone-800 border-stone-700 hover:bg-stone-700' : 'bg-white border-brand-300 hover:bg-stone-50'
                  }`}
                  id="merged-open-btn"
                >
                  {t.openAndSee}
                </button>
              </div>
            </div>
          </div>
        )}

        <ResultPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          fileUrl={result?.blobUrl || null}
          fileName={result?.name || ''}
          lang={lang}
        />
      </div>
    </div>
  );
}
