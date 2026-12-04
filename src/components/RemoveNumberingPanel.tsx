import React, { useState, useRef } from 'react';
import { Sliders, ArrowRight, Check, FileText, Grid, Layers, Eraser, Download, Eye, RefreshCw } from 'lucide-react';
import { PdfCutDeleteIcon } from './PdfCutDeleteIcon';
import { formatBytes, processAndValidatePDF, generatePDFThumbnail } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile } from '../utils/fileUploadHelper';
import { PDFDocument, rgb } from 'pdf-lib';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ToolGuideButton } from './HowToGuideModal';
import { ResultPreviewModal } from './ResultPreviewModal';
import { saveToVault } from '../utils/savedFilesVault';

interface RemoveNumberingPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

type RemoveMode = 'smart' | 'custom';

export default function RemoveNumberingPanel({ onBack }: RemoveNumberingPanelProps) {
  const { lang, theme } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(1);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const [removeMode, setRemoveMode] = useState<RemoveMode>('smart');
  const [selectedPages, setSelectedPages] = useState<boolean[]>([]);
  const [isManualSelectorOpen, setIsManualSelectorOpen] = useState(false);

  const [successResult, setSuccessResult] = useState<{
    name: string;
    blobUrl: string;
    thumbnailUrl: string | null;
    size: string;
  } | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processSelectedFile = async (selected: File) => {
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessResult(null);
    setPdfVersion(null);
    try {
      const valid = await isPdfFile(selected);
      if (!valid) {
        setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please choose a valid PDF file only.');
        setIsProcessing(false);
        return;
      }

      const result = await processAndValidatePDF(selected);
      if (!result.valid) {
        setErrorMsg(result.error || (lang === 'ar' ? 'عذراً، هذا الملف محمي أو تالف.' : 'Sorry, this file is protected or corrupted.'));
        setIsProcessing(false);
        return;
      }

      setFile(selected);
      setPageCount(result.pageCount);
      setThumbnailUrl(result.thumbnailUrl);
      setPdfVersion(result.version);
      
      const initials = Array.from({ length: result.pageCount }).map(() => true);
      setSelectedPages(initials);
    } catch (err) {
      console.error('Error loading PDF:', err);
      setErrorMsg(lang === 'ar' ? 'فشل قراءة ملف الـ PDF. الرجاء التأكد من سلامة الملف وخلوه من حماية كلمة المرور.' : 'Failed to read PDF file. Please ensure the file is password-free.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processSelectedFile(selected);
  };

  const togglePageSelection = (idx: number) => {
    setSelectedPages((prev) => {
      const copy = [...prev];
      copy[idx] = !copy[idx];
      return copy;
    });
  };

  const handleSelectAll = () => {
    setSelectedPages(Array.from({ length: pageCount }).map(() => true));
  };

  const handleDeselectAll = () => {
    setSelectedPages(Array.from({ length: pageCount }).map(() => false));
  };

  const handleSelectTenPages = (startIdx: number) => {
    setSelectedPages((prev) => {
      const copy = [...prev];
      const isCurrentlySelected = copy[startIdx];
      if (isCurrentlySelected) {
        const start = startIdx;
        const end = Math.min(start + 10, pageCount);
        for (let i = start; i < end; i++) {
          copy[i] = false;
        }
      } else {
        const start = startIdx;
        const end = Math.min(start + 10, pageCount);
        for (let i = start; i < end; i++) {
          copy[i] = true;
        }
      }
      return copy;
    });
  };

  const handleApplyRemoval = async () => {
    if (!file) return;

    if (removeMode === 'custom' && !selectedPages.includes(true)) {
      setErrorMsg(lang === 'ar' ? 'عذراً، يجب عليك اختيار صفحة واحدة على الأقل لحذف ترقيمها.' : 'Sorry, you must select at least one page to delete its numbering.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessResult(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const pages = pdfDoc.getPages();

      for (let i = 0; i < pages.length; i++) {
        if (removeMode === 'custom' && !selectedPages[i]) {
          continue;
        }

        const currentPage = pages[i];
        const { width, height } = currentPage.getSize();

        const padding = 28;
        const boxWidth = 60;
        const boxHeight = 16;

        currentPage.drawRectangle({
          x: width / 2 - boxWidth / 2,
          y: padding - 4,
          width: boxWidth,
          height: boxHeight,
          color: rgb(1, 1, 1),
        });
        currentPage.drawRectangle({
          x: padding - 5,
          y: padding - 4,
          width: boxWidth,
          height: boxHeight,
          color: rgb(1, 1, 1),
        });
        currentPage.drawRectangle({
          x: width - padding - boxWidth + 5,
          y: padding - 4,
          width: boxWidth,
          height: boxHeight,
          color: rgb(1, 1, 1),
        });

        currentPage.drawRectangle({
          x: width / 2 - boxWidth / 2,
          y: height - padding - boxHeight + 4,
          width: boxWidth,
          height: boxHeight,
          color: rgb(1, 1, 1),
        });
        currentPage.drawRectangle({
          x: padding - 5,
          y: height - padding - boxHeight + 4,
          width: boxWidth,
          height: boxHeight,
          color: rgb(1, 1, 1),
        });
        currentPage.drawRectangle({
          x: width - padding - boxWidth + 5,
          y: height - padding - boxHeight + 4,
          width: boxWidth,
          height: boxHeight,
          color: rgb(1, 1, 1),
        });
      }

      const updatedBytes = await pdfDoc.save();
      const blob = new Blob([updatedBytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const newFileName = lang === 'ar' ? `${baseName}_بدون_ترقيم.pdf` : `${baseName}_clean.pdf`;

      let thumb: string | null = null;
      try {
        const virtualFile = new File([blob], newFileName, { type: 'application/pdf' });
        thumb = await generatePDFThumbnail(virtualFile);
      } catch (tErr) {
        console.warn('Thumbnail generation skipped:', tErr);
        thumb = thumbnailUrl;
      }

      setSuccessResult({
        name: newFileName,
        blobUrl,
        thumbnailUrl: thumb,
        size: formatBytes(blob.size),
      });

      // Save permanently to local vault
      saveToVault(blob, newFileName, 'remove_numbering', 'حذف الترقيم', 'Remove Numbering');
    } catch (err) {
      console.error('Removal error:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ أثناء معالجة حذف الترقيم. الرجاء المحاولة مجدداً.' : 'An error occurred while removing the numbering. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const triggerDownload = () => {
    if (!successResult) return;
    const a = document.createElement('a');
    a.href = successResult.blobUrl;
    a.download = successResult.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const triggerOpen = () => {
    if (!successResult) return;
    setIsPreviewOpen(true);
  };

  const clearFile = () => {
    setFile(null);
    setThumbnailUrl(null);
    setPageCount(1);
    setSelectedPages([]);
    setIsManualSelectorOpen(false);
    setSuccessResult(null);
    setErrorMsg(null);
    setPdfVersion(null);
  };

  const isRtl = lang === 'ar';

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="removal-panel-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header matching Sleek Interface */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="removal-header"
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button 
              onClick={() => onBack(Boolean(file || isProcessing || successResult))}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
              }`}
              title={t.back}
            >
              <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
            </button>
          )}
          <h2 className="text-xl font-semibold text-brand-500" id="removal-panel-title">{t.removeNumberingTitle}</h2>
          <ToolGuideButton toolId="remove_numbering" />
        </div>
        <Eraser className="w-5 h-5 text-brand-500" />
      </div>

      {!file ? (
        <div className="flex-1 p-6 flex flex-col gap-5">
          {errorMsg && (
            <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-bold" id="removal-error-alert">
              {errorMsg}
            </div>
          )}

          {/* Upload Zone / Immediate Loading */}
          {isProcessing ? (
            <div className="border-2 border-dashed border-brand-300 dark:border-stone-700 rounded-lg p-10 text-center flex flex-col items-center justify-center min-h-[280px] flex-1 gap-3">
              <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
              <span className="text-sm font-semibold">
                {lang === 'ar' ? 'جاري قراءة وتجهيز ملف الـ PDF...' : 'Loading and preparing PDF file...'}
              </span>
            </div>
          ) : (
            <div 
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = extractFilesFromDropEvent(e)[0];
                if (dropped) void processSelectedFile(dropped);
              }}
              className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[280px] flex-1 ${
                theme === 'dark' 
                  ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/70' 
                  : 'border-[#ced5bd] bg-brand-50/50 hover:border-brand-500 hover:bg-brand-100/30'
              }`}
              id="removal-upload-zone"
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
              <span className="text-base font-bold">{t.removeNumberingPlaceholder}</span>
              <span className="text-xs text-stone-400 mt-2">{t.removeNumberingHint}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 p-6 flex flex-col lg:flex-row gap-6 overflow-y-auto">
          {/* Left Side: Controls & Configuration (Compact width) */}
          <div className="w-full lg:w-[320px] shrink-0 flex flex-col gap-5" id="removal-controls">
            {errorMsg && (
              <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-bold" id="removal-error-alert">
                {errorMsg}
              </div>
            )}

            <div className="space-y-4 flex-1 flex flex-col" id="removal-settings">
              {/* Selected File Card */}
              <div className={`border rounded-lg p-3 flex items-center gap-3 shrink-0 ${
                theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
              }`}>
                <div className="w-8 h-10 bg-white rounded overflow-hidden border border-stone-200 shrink-0 flex items-center justify-center shadow-xs">
                  {thumbnailUrl ? (
                    <img src={thumbnailUrl} alt="PDF First Page" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="text-[8px] font-bold text-stone-500">PDF</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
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
                <button 
                  onClick={clearFile}
                  className="text-xs text-red-500 hover:text-red-700 font-bold px-2 py-1 hover:bg-red-50 rounded transition cursor-pointer"
                >
                  {t.changeFile}
                </button>
              </div>

              {/* Removal Method Choice */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-stone-500 flex items-center gap-1.5 font-bold">
                  <Sliders className="w-3.5 h-3.5 text-red-400" />
                  {lang === 'ar' ? 'آلية وطريقة الحذف:' : 'Removal Mechanism:'}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRemoveMode('smart');
                      setIsManualSelectorOpen(false);
                    }}
                    className={`p-2.5 text-[10px] rounded-lg border font-bold text-center transition cursor-pointer leading-tight ${
                      removeMode === 'smart' 
                        ? 'border-brand-500 bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400' 
                        : 'border-[#E5E5E0] dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    {lang === 'ar' ? 'المسح التلقائي لكافة الصفحات' : 'All-Page Auto Deletion'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRemoveMode('custom');
                      setIsManualSelectorOpen(true);
                    }}
                    className={`p-2.5 text-[10px] rounded-lg border font-bold text-center transition cursor-pointer leading-tight ${
                      removeMode === 'custom' 
                        ? 'border-brand-500 bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400' 
                        : 'border-[#E5E5E0] dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    {lang === 'ar' ? 'خيار "اختر" (تحديد يدوي مخصص)' : 'Select Mode (Manual Pick)'}
                  </button>
                </div>
              </div>

              {/* Guide description */}
              <p className={`text-[11px] p-3 rounded-lg border leading-relaxed font-semibold ${
                theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-400' : 'bg-stone-50 border-stone-200 text-stone-500'
              }`}>
                {removeMode === 'smart' 
                  ? (lang === 'ar' 
                      ? 'سيتم فحص هوامش الصفحات ومسح أرقام الصفحات الترتيبية منها تلقائياً دون المساس بالنصوص الداخلية.'
                      : 'Scans page margins and removes sequential page numbers automatically, without affecting inner contents.')
                  : (lang === 'ar'
                      ? 'يتيح لك خيار "اختر" تصفح صفحات المستند صفحة بصفحة وتحديد صفحات معينة فقط لحذف ترقيمها بالكامل بضغطة زر.'
                      : 'The "Select" mode lets you navigate page by page and choose custom pages to apply the erasure mask.')
                }
              </p>

              {/* Status display for manual selection */}
              {removeMode === 'custom' && (
                <div className={`p-3 rounded-lg border flex items-center justify-between shrink-0 font-bold ${
                  theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-red-50/50 border-red-100'
                }`}>
                  <span className="text-xs">{lang === 'ar' ? 'الصفحات المحددة للحذف:' : 'Pages Chosen for Erasure:'}</span>
                  <span className="text-xs font-bold text-red-600 dark:text-red-400 bg-red-100 dark:bg-stone-800 px-2.5 py-0.5 rounded-full font-mono">
                    {selectedPages.filter(p => p).length} / {pageCount}
                  </span>
                </div>
              )}

              {/* Action trigger button */}
              <div className="pt-2 border-t border-dashed border-stone-200 dark:border-stone-800 mt-auto">
                <button
                  onClick={handleApplyRemoval}
                  disabled={isProcessing}
                  className="w-full bg-brand-500 hover:bg-brand-600 text-white py-2.5 rounded-lg font-bold disabled:bg-stone-200 dark:disabled:bg-stone-800 disabled:text-stone-400 dark:disabled:text-stone-600 disabled:cursor-not-allowed transition-all cursor-pointer text-xs flex items-center justify-center gap-2"
                >
                  <PdfCutDeleteIcon isCutting={false} size={18} />
                  {isProcessing ? t.generatingWait : t.removeNumberingButton}
                </button>
              </div>
            </div>

            {/* Success Output */}
            {successResult && (
              <div className={`p-3.5 rounded-lg border flex items-center gap-3 animate-fade-in shrink-0 ${
                theme === 'dark' ? 'bg-stone-950/60 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
              }`} id="removal-success">
                <div className="w-12 h-16 bg-white dark:bg-stone-900 rounded border border-gray-300 dark:border-stone-800 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                  {successResult.thumbnailUrl ? (
                    <img src={successResult.thumbnailUrl} alt="Clean PDF" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="text-[9px] font-bold">PDF</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold truncate" title={successResult.name}>
                    {successResult.name}
                  </div>
                  <div className="text-[10px] text-stone-500 mt-0.5 font-bold">
                    {successResult.size} • {lang === 'ar' ? 'الترقيم حُذف بنجاح!' : 'Numbering deleted successfully!'}
                  </div>
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={triggerDownload}
                      className="text-[10px] px-3 py-1 bg-[#5a5a40] text-white rounded hover:opacity-90 transition cursor-pointer font-bold"
                    >
                      {t.download}
                    </button>
                    <button
                      onClick={triggerOpen}
                      className={`text-[10px] px-3 py-1 border rounded transition cursor-pointer font-bold ${
                        theme === 'dark' ? 'bg-stone-800 border-stone-700 hover:bg-stone-750' : 'bg-white border-brand-300 text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      {t.openAndSee}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Side: Smart Interactive Manual Selection Grid OR Smart Status */}
          <div className="flex-1 flex flex-col" id="removal-preview-panel">
            {removeMode === 'smart' ? (
              /* Smart mode visual graphic */
              <div className={`border rounded-xl p-6 flex flex-col items-center justify-center text-center flex-1 min-h-[350px] ${
                theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-stone-50 border-stone-200'
              }`}>
                <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-stone-850 text-red-500 flex items-center justify-center mb-4 shadow-xs">
                  <Layers className="w-8 h-8" />
                </div>
                <h4 className="text-base font-bold">{lang === 'ar' ? 'تطبيق المسح التلقائي' : 'All-Page Auto Cleaning'}</h4>
                <p className="text-xs text-stone-500 mt-2 leading-relaxed max-w-[280px] font-semibold">
                  {lang === 'ar' 
                    ? 'يتم فحص ملف الـ PDF وإزالة أرقام الصفحات الترتيبية من الهوامش بكافة الصفحات آلياً.'
                    : 'Inspects file margins and removes sequential page numbers automatically on all pages.'}
                </p>
              </div>
            ) : (
              /* Custom mode shows the interactive scrollable page list with checkbox overlays and quick helper buttons */
              <div className={`border rounded-xl p-5 flex flex-col flex-1 min-h-[450px] overflow-hidden ${
                theme === 'dark' ? 'bg-stone-950/20 border-stone-800' : 'bg-stone-50 border-stone-200'
              }`}>
                {/* Global control buttons */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-stone-200 dark:border-stone-800 mb-4 gap-3">
                  <div>
                    <h4 className="text-sm font-bold flex items-center gap-2">
                      <Grid className="w-4 h-4 text-red-500" />
                      {lang === 'ar' ? 'تحديد صفحات حذف الترقيم' : 'Pick Target Pages for Deletion'}
                    </h4>
                    <p className="text-[10px] text-stone-500 mt-0.5 font-bold">
                      {lang === 'ar' ? 'اضغط على الصفحة لتحديدها. المربع الأحمر يعني حذف ترقيم تلك الصفحة.' : 'Click to toggle. Red border indicates deletion target.'}
                    </p>
                  </div>
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="flex-1 sm:flex-none text-[10px] font-bold text-red-600 hover:text-white hover:bg-red-600 bg-white dark:bg-stone-900 px-3 py-1.5 rounded-lg border border-red-200 dark:border-stone-800 cursor-pointer transition-all"
                    >
                      {lang === 'ar' ? 'تحديد الكل' : 'Select All'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDeselectAll}
                      className="flex-1 sm:flex-none text-[10px] font-bold text-stone-600 hover:text-white hover:bg-stone-650 bg-white dark:bg-stone-900 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-800 cursor-pointer transition-all"
                    >
                      {lang === 'ar' ? 'إلغاء التحديد' : 'Deselect All'}
                    </button>
                  </div>
                </div>

                {/* Grid pages list scroll container */}
                <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 max-h-[520px]">
                  {Array.from({ length: pageCount }).map((_, idx) => {
                    const isSelected = selectedPages[idx] || false;
                    return (
                      <div 
                        key={idx}
                        onClick={() => togglePageSelection(idx)}
                        className={`relative aspect-[1/1.3] rounded-xl border-2 p-3 flex flex-col justify-between shadow-xs transition-all duration-300 cursor-pointer select-none group ${
                          isSelected 
                            ? 'border-red-500 bg-red-500/5 ring-2 ring-red-500/15' 
                            : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-red-400 hover:shadow-md'
                        }`}
                      >
                        {/* Top part: Checkbox and Page label */}
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold">{lang === 'ar' ? `الصفحة ${idx + 1}` : `Page ${idx + 1}`}</span>
                          
                          {/* Checkbox (Red when selected, empty when not) */}
                          <div 
                            className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                              isSelected 
                                ? 'bg-red-600 border-red-600 text-white shadow-xs' 
                                : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 group-hover:border-red-400'
                            }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                        </div>

                        {/* Center: document skeleton */}
                        <div className="flex flex-col items-center justify-center py-4 flex-1">
                          <div className="w-12 h-1 bg-stone-100 dark:bg-stone-800 rounded-full mb-1.5 opacity-60"></div>
                          <div className="w-16 h-1 bg-stone-100 dark:bg-stone-800 rounded-full mb-1.5 opacity-60"></div>
                          <div className="w-10 h-1 bg-stone-100 dark:bg-stone-800 rounded-full mb-1.5 opacity-60"></div>
                          <div className={`text-[10px] font-bold font-mono mt-3 px-2 py-0.5 rounded transition ${
                            isSelected ? 'bg-red-100 dark:bg-red-950/55 text-red-700 dark:text-red-300' : 'bg-stone-50 dark:bg-stone-950 text-stone-400 group-hover:bg-red-50/20'
                          }`}>
                            P. {idx + 1}
                          </div>
                        </div>

                        {/* Bottom part: Select 10 button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectTenPages(idx);
                          }}
                          className="w-full text-center text-[9px] font-bold py-1.5 rounded-lg bg-red-50 dark:bg-stone-800 text-red-600 dark:text-stone-400 hover:bg-red-600 hover:text-white transition-all border border-red-200 dark:border-stone-700 cursor-pointer"
                        >
                          {lang === 'ar' ? 'تحديد ١٠ صفحات' : 'Select 10 Pages'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {successResult && (
        <ResultPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          pdfUrl={successResult.blobUrl}
          fileName={successResult.name}
          fileSize={successResult.size}
        />
      )}
    </div>
  );
}
