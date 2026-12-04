import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  Scissors,
  Layers,
  Columns,
  Download,
  Eye,
  FileText,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  SlidersHorizontal
} from 'lucide-react';
import { SplitOption, SplitResult } from '../types';
import {
  splitPDFEqually,
  splitPDFAtPage,
  splitPDFByRange,
  splitEachPageInHalf,
  formatBytes,
  processAndValidatePDF,
  generatePDFThumbnail
} from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile } from '../utils/fileUploadHelper';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';
import { ResultPreviewModal } from './ResultPreviewModal';

import { saveToVault } from '../utils/savedFilesVault';

interface SplitPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

export default function SplitPanel({ onBack }: SplitPanelProps) {
  const { lang, theme } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(1);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);

  const [splitOption, setSplitOption] = useState<SplitOption>('equal_halves');
  const [selectedPage, setSelectedPage] = useState<number>(1);
  const [rangeFromInput, setRangeFromInput] = useState<string>('1');
  const [rangeToInput, setRangeToInput] = useState<string>('1');

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<SplitResult | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{ url: string; name: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Revoke split result blob URLs on component unmount or replacement
  useEffect(() => {
    return () => {
      if (result?.file1?.blobUrl) URL.revokeObjectURL(result.file1.blobUrl);
      if (result?.file2?.blobUrl) URL.revokeObjectURL(result.file2.blobUrl);
    };
  }, [result]);

  const parsedFrom = parseInt(rangeFromInput, 10);
  const parsedTo = parseInt(rangeToInput, 10);
  const isRangeValid =
    !Number.isNaN(parsedFrom) &&
    !Number.isNaN(parsedTo) &&
    parsedFrom >= 1 &&
    parsedTo <= pageCount &&
    parsedFrom <= parsedTo;

  const processSelectedFile = async (selected: File) => {
    setIsProcessing(true);
    setErrorMsg(null);
    setPdfVersion(null);
    try {
      const valid = await isPdfFile(selected);
      if (!valid) {
        setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please choose valid PDF files only.');
        setIsProcessing(false);
        return;
      }

      const validation = await processAndValidatePDF(selected);
      if (!validation.valid) {
        setErrorMsg(validation.error || (lang === 'ar' ? 'عذراً، هذا الملف محمي أو تالف.' : 'Sorry, this file is protected or corrupted.'));
        setIsProcessing(false);
        return;
      }

      if (result?.file1?.blobUrl) URL.revokeObjectURL(result.file1.blobUrl);
      if (result?.file2?.blobUrl) URL.revokeObjectURL(result.file2.blobUrl);
      setResult(null);
      setPreviewTarget(null);
      setFile(selected);
      setPageCount(validation.pageCount);
      setThumbnailUrl(validation.thumbnailUrl);
      setPdfVersion(validation.version);
      setSelectedPage(1);
      setRangeFromInput('1');
      setRangeToInput(String(validation.pageCount));
    } catch (err) {
      console.error('Error loading PDF:', err);
      setErrorMsg(lang === 'ar' ? 'فشل قراءة ملف الـ PDF. الرجاء التأكد من سلامة الملف وخلوه من حماية كلمة المرور.' : 'Failed to read PDF file. Please ensure the file is valid and password-free.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processSelectedFile(selected);
  };

  const handleRangeFromBlur = () => {
    const num = parseInt(rangeFromInput, 10);
    if (Number.isNaN(num) || num < 1) {
      setRangeFromInput('1');
    } else if (num > pageCount) {
      setRangeFromInput(String(pageCount));
    } else {
      setRangeFromInput(String(num));
    }
  };

  const handleRangeToBlur = () => {
    const num = parseInt(rangeToInput, 10);
    if (Number.isNaN(num) || num < 1) {
      setRangeToInput('1');
    } else if (num > pageCount) {
      setRangeToInput(String(pageCount));
    } else {
      setRangeToInput(String(num));
    }
  };

  const stepRangeFrom = (delta: number) => {
    const current = Number.isNaN(parsedFrom) ? 1 : parsedFrom;
    const upperBound = !Number.isNaN(parsedTo) ? Math.min(pageCount, parsedTo) : pageCount;
    const next = Math.max(1, Math.min(upperBound, current + delta));
    setRangeFromInput(String(next));
  };

  const stepRangeTo = (delta: number) => {
    const current = Number.isNaN(parsedTo) ? pageCount : parsedTo;
    const lowerBound = !Number.isNaN(parsedFrom) ? Math.max(1, parsedFrom) : 1;
    const next = Math.max(lowerBound, Math.min(pageCount, current + delta));
    setRangeToInput(String(next));
  };

  const handleSplit = async () => {
    if (!file) return;

    // Validate before clearing old result
    if (splitOption === 'custom_page' && (selectedPage < 1 || selectedPage >= pageCount)) {
      setErrorMsg(t.splitErrorInvalidPage);
      return;
    }

    if (splitOption === 'page_range' && !isRangeValid) {
      setErrorMsg(
        t.splitErrorInvalidRange ||
          (lang === 'ar'
            ? `الرجاء إدخال نطاق صفحات صحيح بين 1 و ${pageCount} بحيث تكون صفحة البداية أقل من أو مساوية لصفحة النهاية.`
            : `Please enter a valid page range between 1 and ${pageCount}.`)
      );
      return;
    }

    // Revoke previous split URLs before generating new ones
    if (result?.file1?.blobUrl) URL.revokeObjectURL(result.file1.blobUrl);
    if (result?.file2?.blobUrl) URL.revokeObjectURL(result.file2.blobUrl);

    setIsProcessing(true);
    setErrorMsg(null);
    setResult(null);
    setPreviewTarget(null);

    try {
      let finalResult: SplitResult;
      const baseName = file.name.replace(/\.[^/.]+$/, '');

      if (splitOption === 'equal_halves') {
        const { file1: blob1, file2: blob2 } = await splitPDFEqually(file);
        const midPoint = Math.floor(pageCount / 2);
        const name1 = `${baseName}_part1.pdf`;
        const name2 = `${baseName}_part2.pdf`;

        const f1 = new File([blob1], name1, { type: 'application/pdf' });
        const f2 = new File([blob2], name2, { type: 'application/pdf' });

        const [thumb1, thumb2] = await Promise.all([
          generatePDFThumbnail(f1),
          generatePDFThumbnail(f2)
        ]);

        finalResult = {
          mode: 'equal_halves',
          file1: {
            name: name1,
            blobUrl: URL.createObjectURL(blob1),
            thumbnailUrl: thumb1,
            size: formatBytes(blob1.size),
            pagesLabel: lang === 'ar'
              ? `الصفحات 1 – ${midPoint} (${midPoint} صفحة)`
              : `Pages 1–${midPoint} (${midPoint} pages)`
          },
          file2: {
            name: name2,
            blobUrl: URL.createObjectURL(blob2),
            thumbnailUrl: thumb2,
            size: formatBytes(blob2.size),
            pagesLabel: lang === 'ar'
              ? `الصفحات ${midPoint + 1} – ${pageCount} (${pageCount - midPoint} صفحة)`
              : `Pages ${midPoint + 1}–${pageCount} (${pageCount - midPoint} pages)`
          }
        };

        saveToVault(blob1, name1, 'split', 'تقسيم PDF', 'Split PDF');
        saveToVault(blob2, name2, 'split', 'تقسيم PDF', 'Split PDF');
      } else if (splitOption === 'page_range') {
        const blob1 = await splitPDFByRange(file, parsedFrom, parsedTo);
        const extractedCount = parsedTo - parsedFrom + 1;
        const name1 = `${baseName}_pages_${parsedFrom}_to_${parsedTo}.pdf`;

        const f1 = new File([blob1], name1, { type: 'application/pdf' });
        const thumb1 = await generatePDFThumbnail(f1);

        finalResult = {
          mode: 'page_range',
          file1: {
            name: name1,
            blobUrl: URL.createObjectURL(blob1),
            thumbnailUrl: thumb1,
            size: formatBytes(blob1.size),
            pagesLabel: lang === 'ar'
              ? `من الصفحة ${parsedFrom} إلى ${parsedTo} (${extractedCount} صفحة)`
              : `Pages ${parsedFrom}–${parsedTo} (${extractedCount} pages)`
          },
          file2: null
        };

        saveToVault(blob1, name1, 'split', 'تقسيم PDF', 'Split PDF');
      } else if (splitOption === 'custom_page') {
        const { file1: blob1, file2: blob2 } = await splitPDFAtPage(file, selectedPage);
        const name1 = `${baseName}_pages_1_to_${selectedPage}.pdf`;
        const name2 = `${baseName}_pages_${selectedPage + 1}_to_${pageCount}.pdf`;

        const f1 = new File([blob1], name1, { type: 'application/pdf' });
        const f2 = new File([blob2], name2, { type: 'application/pdf' });

        const [thumb1, thumb2] = await Promise.all([
          generatePDFThumbnail(f1),
          generatePDFThumbnail(f2)
        ]);

        finalResult = {
          mode: 'custom_page',
          file1: {
            name: name1,
            blobUrl: URL.createObjectURL(blob1),
            thumbnailUrl: thumb1,
            size: formatBytes(blob1.size),
            pagesLabel: lang === 'ar'
              ? `الصفحات 1 – ${selectedPage} (${selectedPage} صفحة)`
              : `Pages 1–${selectedPage} (${selectedPage} pages)`
          },
          file2: {
            name: name2,
            blobUrl: URL.createObjectURL(blob2),
            thumbnailUrl: thumb2,
            size: formatBytes(blob2.size),
            pagesLabel: lang === 'ar'
              ? `الصفحات ${selectedPage + 1} – ${pageCount} (${pageCount - selectedPage} صفحة)`
              : `Pages ${selectedPage + 1}–${pageCount} (${pageCount - selectedPage} pages)`
          }
        };

        saveToVault(blob1, name1, 'split', 'تقسيم PDF', 'Split PDF');
        saveToVault(blob2, name2, 'split', 'تقسيم PDF', 'Split PDF');
      } else {
        // each_page_half
        const blob1 = await splitEachPageInHalf(file);
        const name1 = `${baseName}_split_halves.pdf`;

        const f1 = new File([blob1], name1, { type: 'application/pdf' });
        const thumb1 = await generatePDFThumbnail(f1);

        finalResult = {
          mode: 'each_page_half',
          file1: {
            name: name1,
            blobUrl: URL.createObjectURL(blob1),
            thumbnailUrl: thumb1,
            size: formatBytes(blob1.size),
            pagesLabel: lang === 'ar'
              ? `${pageCount * 2} صفحة مقسومة`
              : `${pageCount * 2} split pages`
          },
          file2: null
        };

        saveToVault(blob1, name1, 'split', 'تقسيم PDF', 'Split PDF');
      }

      setResult(finalResult);
    } catch (err: any) {
      console.error('Split error:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ أثناء تقسيم الملف. يرجى التأكد من سلامة المستند وإعادة المحاولة.' : 'An error occurred while splitting the file. Please ensure the file is valid and try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const triggerDownload = (blobUrl: string, name: string) => {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const clearFile = () => {
    if (result?.file1?.blobUrl) URL.revokeObjectURL(result.file1.blobUrl);
    if (result?.file2?.blobUrl) URL.revokeObjectURL(result.file2.blobUrl);
    setFile(null);
    setResult(null);
    setPreviewTarget(null);
    setErrorMsg(null);
  };

  const isRtl = lang === 'ar';
  const resultFiles = result ? [result.file1, result.file2].filter((item): item is NonNullable<typeof item> => Boolean(item)) : [];

  return (
    <div
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`}
      id="split-panel-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header matching Sleek Interface */}
      <div
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`}
        id="split-panel-header"
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={() => onBack(Boolean(file || isProcessing || result))}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
              }`}
              title={t.back}
            >
              <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
            </button>
          )}
          <h2 className="text-xl font-semibold text-brand-500" id="split-panel-title">{t.splitTitle}</h2>
          <ToolGuideButton toolId="split" />
        </div>
        <Scissors className="w-5 h-5 text-brand-500" />
      </div>

      <div className="flex-1 p-6 flex flex-col gap-4">
        {/* Error Alert */}
        {errorMsg && (
          <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-medium" id="split-error-alert">
            {errorMsg}
          </div>
        )}

        {/* Unified Dedicated Result Screen */}
        {result ? (
          <div
            className="flex-1 flex flex-col items-center justify-center py-2 animate-fade-in"
            id="split-result-section"
          >
            <div
              className={`border rounded-2xl p-6 md:p-8 flex flex-col items-center text-center shadow-sm w-full ${
                resultFiles.length === 1 ? 'max-w-xl' : 'max-w-3xl'
              } ${
                theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-300'
              }`}
            >
              <div className="w-14 h-14 bg-green-50 dark:bg-green-950/50 text-green-500 rounded-full flex items-center justify-center mb-4 border border-green-200 dark:border-green-800 shadow-xs">
                <CheckCircle2 className="w-7 h-7" />
              </div>

              <h3 className="text-base md:text-lg font-bold mb-1">
                {result.mode === 'page_range'
                  ? (lang === 'ar' ? 'تم استخراج الجزء المحدد بنجاح!' : 'Selected page range extracted successfully!')
                  : (lang === 'ar' ? 'تم تقسيم المستند بنجاح!' : 'Document split successfully!')}
              </h3>
              <p className="text-xs text-stone-400 max-w-md leading-relaxed mb-6">
                {resultFiles.length === 2
                  ? (lang === 'ar'
                      ? 'تم إنشاء الملفين الناتجين وحفظهما تلقائياً، يمكنك المعاينة أو التحميل من هنا.'
                      : 'Both split PDF files are ready and saved automatically.')
                  : (lang === 'ar'
                      ? 'تم إنشاء الملف الناتج وحفظه تلقائياً، يمكنك معاينته أو تحميله من هنا.'
                      : 'Your resulting PDF file is ready and saved automatically.')}
              </p>

              <div
                className={`grid gap-4 w-full ${
                  resultFiles.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 max-w-md mx-auto'
                }`}
                id="split-results-grid"
              >
                {resultFiles.map((item, idx) => (
                  <div
                    key={item.name}
                    className={`p-4 rounded-xl border flex flex-col gap-3 text-start transition-colors ${
                      theme === 'dark' ? 'bg-stone-950/60 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-16 bg-white dark:bg-stone-800 rounded-md shadow-xs border border-stone-200 dark:border-stone-700 overflow-hidden relative shrink-0 flex items-center justify-center">
                        {item.thumbnailUrl ? (
                          <img src={item.thumbnailUrl} alt={`Part ${idx + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="text-[10px] font-bold text-stone-400">PDF</div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        {resultFiles.length === 2 && (
                          <span className="inline-block text-[10px] font-bold text-brand-600 dark:text-brand-400 bg-brand-100/70 dark:bg-stone-800 px-2 py-0.5 rounded mb-1">
                            {idx === 0
                              ? (lang === 'ar' ? 'الملف الأول' : 'Part 1')
                              : (lang === 'ar' ? 'الملف الثاني' : 'Part 2')}
                          </span>
                        )}
                        <div className="text-xs font-bold truncate" title={item.name}>
                          {item.name}
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-stone-400 mt-1 flex items-center gap-1.5 flex-wrap font-semibold">
                          <span>{item.size}</span>
                          {item.pagesLabel && (
                            <>
                              <span>•</span>
                              <span>{item.pagesLabel}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 w-full items-center pt-1">
                      <button
                        type="button"
                        onClick={() => triggerDownload(item.blobUrl, item.name)}
                        className="flex-1 py-2 px-3 bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                        id={`split-f${idx + 1}-download-btn`}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t.download}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPreviewTarget({ url: item.blobUrl, name: item.name })}
                        className={`py-2 px-3 border rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          theme === 'dark'
                            ? 'bg-stone-800 border-stone-700 hover:bg-stone-700 text-stone-200'
                            : 'bg-white border-stone-300 hover:bg-stone-50 text-stone-700'
                        }`}
                        id={`split-f${idx + 1}-open-btn`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'فتح' : 'Open'}</span>
                      </button>

                      <ShareIconButton
                        blobUrl={item.blobUrl}
                        fileName={item.name}
                        customTitle={item.name}
                        className="!py-2 !px-2.5 !rounded-lg"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-center gap-5 mt-6 flex-wrap">
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="text-xs font-bold text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200 hover:underline cursor-pointer"
                >
                  {lang === 'ar' ? 'تعديل خيارات التقسيم لنفس الملف' : 'Adjust options for this file'}
                </button>
                <span className="text-stone-300 dark:text-stone-700">•</span>
                <button
                  type="button"
                  onClick={clearFile}
                  className="text-xs font-bold text-brand-500 hover:underline cursor-pointer"
                >
                  {lang === 'ar' ? 'تقسيم ملف PDF آخر' : 'Split another PDF file'}
                </button>
              </div>
            </div>
          </div>
        ) : !file && isProcessing ? (
          <div className="border-2 border-dashed border-brand-300 dark:border-stone-700 rounded-lg p-8 text-center flex flex-col items-center justify-center min-h-[140px] flex-1 gap-3">
            <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
            <span className="text-sm font-semibold">
              {lang === 'ar' ? 'جاري قراءة وتجهيز ملف الـ PDF...' : 'Loading and preparing PDF file...'}
            </span>
          </div>
        ) : !file ? (
          <>
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = extractFilesFromDropEvent(e)[0];
                if (dropped) void processSelectedFile(dropped);
              }}
              className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[120px] flex-1 ${
                theme === 'dark'
                  ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/70'
                  : 'border-[#ced5bd] bg-brand-50/50 hover:border-brand-500 hover:bg-brand-100/30'
              }`}
              id="split-upload-zone"
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                onClick={(e) => e.stopPropagation()}
                accept={PDF_INPUT_ACCEPT}
                className="hidden"
              />
              <Upload className="w-8 h-8 text-brand-400 mb-2" />
              <span className="text-sm font-semibold">{t.splitPlaceholder}</span>
              <span className="text-xs text-stone-400 mt-1">{t.splitHint}</span>
            </div>

            {/* Empty State */}
            <div className="flex-1 flex flex-col items-center justify-center text-stone-400 p-8">
              <FileText className="w-10 h-10 stroke-[1.2] mb-2 text-stone-300" />
              <span className="text-xs font-bold">{t.noFilesYet}</span>
            </div>
          </>
        ) : (
          <div className="space-y-4 flex-1 flex flex-col" id="split-settings-section">
            {/* Selected File Card */}
            <div
              className={`border rounded-lg p-3.5 flex items-center gap-3 shrink-0 ${
                theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
              }`}
            >
              <div className="w-9 h-12 bg-white rounded overflow-hidden border border-stone-200 shrink-0 flex items-center justify-center shadow-sm">
                {thumbnailUrl ? (
                  <img src={thumbnailUrl} alt="Selected PDF" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="text-[9px] font-bold text-stone-500">PDF</span>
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
                className="text-xs text-brand-500 hover:text-brand-700 font-bold px-2 py-1 hover:bg-brand-50 rounded transition cursor-pointer"
              >
                {t.changeFile}
              </button>
            </div>

            {/* Split Options Selector */}
            <div className="space-y-3">
              <span className="text-xs font-bold text-stone-500 block">{t.splitOptionsHeader}</span>

              <div className="grid grid-cols-1 gap-2.5">
                {/* Option 1: Equal Halves */}
                <label
                  className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-all ${
                    splitOption === 'equal_halves'
                      ? 'border-brand-500 bg-[#F9F9F7] dark:bg-stone-950/60'
                      : 'border-[#E5E5E0] dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="splitOption"
                    value="equal_halves"
                    checked={splitOption === 'equal_halves'}
                    onChange={() => setSplitOption('equal_halves')}
                    className="mt-0.5 w-4 h-4 accent-brand-500"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-brand-500" />
                      {t.splitHalf}
                    </span>
                    <span className="text-[10px] text-stone-500 mt-1 block leading-relaxed font-semibold">
                      {t.splitHalfDesc}
                    </span>
                  </div>
                </label>

                {/* Option 2: Specific Page Range (From page X to page Y) */}
                <label
                  className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-all ${
                    splitOption === 'page_range'
                      ? 'border-brand-500 bg-[#F9F9F7] dark:bg-stone-950/60'
                      : 'border-[#E5E5E0] dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="splitOption"
                    value="page_range"
                    checked={splitOption === 'page_range'}
                    onChange={() => setSplitOption('page_range')}
                    className="mt-0.5 w-4 h-4 accent-brand-500"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-brand-500" />
                      {t.splitRange || (lang === 'ar' ? 'استخراج نطاق صفحات محدد (من صفحة إلى صفحة)' : 'Extract Specific Page Range (From Page to Page)')}
                    </span>
                    <span className="text-[10px] text-stone-500 mt-1 block leading-relaxed font-semibold">
                      {t.splitRangeDesc || (lang === 'ar' ? 'حدد رقم صفحة البداية والنهاية لاستخراج جزء معين فقط في ملف مستقل (مثلاً من 30 إلى 50)' : 'Specify start and end page numbers to extract a specific section into a standalone PDF')}
                    </span>
                  </div>
                </label>

                {/* Option 3: Custom split point */}
                <label
                  className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-all ${
                    splitOption === 'custom_page'
                      ? 'border-brand-500 bg-[#F9F9F7] dark:bg-stone-950/60'
                      : 'border-[#E5E5E0] dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="splitOption"
                    value="custom_page"
                    checked={splitOption === 'custom_page'}
                    onChange={() => setSplitOption('custom_page')}
                    className="mt-0.5 w-4 h-4 accent-brand-500"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Scissors className="w-3.5 h-3.5 text-brand-500" />
                      {t.splitAtPage}
                    </span>
                    <span className="text-[10px] text-stone-500 mt-1 block leading-relaxed font-semibold">
                      {t.splitAtPageDesc}
                    </span>
                  </div>
                </label>

                {/* Option 4: Each page half split */}
                <label
                  className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-all ${
                    splitOption === 'each_page_half'
                      ? 'border-brand-500 bg-[#F9F9F7] dark:bg-stone-950/60'
                      : 'border-[#E5E5E0] dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="splitOption"
                    value="each_page_half"
                    checked={splitOption === 'each_page_half'}
                    onChange={() => setSplitOption('each_page_half')}
                    className="mt-0.5 w-4 h-4 accent-brand-500"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Columns className="w-3.5 h-3.5 text-brand-500" />
                      {t.splitEachHalf}
                    </span>
                    <span className="text-[10px] text-stone-500 mt-1 block leading-relaxed font-semibold">
                      {t.splitEachHalfDesc}
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* Page Range Inputs (From Page -> To Page) */}
            {splitOption === 'page_range' && (
              <div
                className={`border rounded-lg p-4 space-y-3 animate-fade-in ${
                  theme === 'dark' ? 'bg-stone-950/60 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
                }`}
                id="page-range-controls"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold text-stone-500">
                    {lang === 'ar' ? 'حدد نطاق الصفحات المطلوب:' : 'Specify desired page range:'}
                  </span>
                  <span className="text-xs font-bold text-brand-500 bg-brand-100 dark:bg-stone-800 px-2.5 py-0.5 rounded">
                    {lang === 'ar' ? `من أصل ${pageCount} صفحة` : `Out of ${pageCount} pages`}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* From Page */}
                  <div className="space-y-1">
                    <label htmlFor="split-range-from" className="text-[11px] font-bold text-stone-600 dark:text-stone-300 block">
                      {t.splitRangeFrom || (lang === 'ar' ? 'من صفحة:' : 'From page:')}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => stepRangeFrom(-1)}
                        disabled={!Number.isNaN(parsedFrom) && parsedFrom <= 1}
                        className="px-2.5 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-md hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition cursor-pointer"
                        aria-label={lang === 'ar' ? 'إنقاص صفحة البداية' : 'Decrease start page'}
                      >
                        -
                      </button>
                      <input
                        id="split-range-from"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={pageCount}
                        value={rangeFromInput}
                        onChange={(e) => setRangeFromInput(e.target.value)}
                        onBlur={handleRangeFromBlur}
                        className={`w-full px-3 py-1.5 rounded-md border text-center text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                          theme === 'dark'
                            ? 'bg-stone-900 border-stone-700 text-stone-100 focus:border-brand-500'
                            : 'bg-white border-stone-300 text-stone-800 focus:border-brand-500'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => stepRangeFrom(1)}
                        disabled={!Number.isNaN(parsedFrom) && parsedFrom >= (!Number.isNaN(parsedTo) ? Math.min(pageCount, parsedTo) : pageCount)}
                        className="px-2.5 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-md hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition cursor-pointer"
                        aria-label={lang === 'ar' ? 'زيادة صفحة البداية' : 'Increase start page'}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* To Page */}
                  <div className="space-y-1">
                    <label htmlFor="split-range-to" className="text-[11px] font-bold text-stone-600 dark:text-stone-300 block">
                      {t.splitRangeTo || (lang === 'ar' ? 'إلى صفحة:' : 'To page:')}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => stepRangeTo(-1)}
                        disabled={!Number.isNaN(parsedTo) && parsedTo <= (!Number.isNaN(parsedFrom) ? Math.max(1, parsedFrom) : 1)}
                        className="px-2.5 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-md hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition cursor-pointer"
                        aria-label={lang === 'ar' ? 'إنقاص صفحة النهاية' : 'Decrease end page'}
                      >
                        -
                      </button>
                      <input
                        id="split-range-to"
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={pageCount}
                        value={rangeToInput}
                        onChange={(e) => setRangeToInput(e.target.value)}
                        onBlur={handleRangeToBlur}
                        className={`w-full px-3 py-1.5 rounded-md border text-center text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                          theme === 'dark'
                            ? 'bg-stone-900 border-stone-700 text-stone-100 focus:border-brand-500'
                            : 'bg-white border-stone-300 text-stone-800 focus:border-brand-500'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => stepRangeTo(1)}
                        disabled={!Number.isNaN(parsedTo) && parsedTo >= pageCount}
                        className="px-2.5 py-2 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-md hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition cursor-pointer"
                        aria-label={lang === 'ar' ? 'زيادة صفحة النهاية' : 'Increase end page'}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {isRangeValid ? (
                  <div
                    className={`text-[10px] p-2.5 rounded border leading-relaxed ${
                      theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-300' : 'bg-white border-[#E5E5E0] text-stone-500'
                    }`}
                  >
                    <p>
                      • <strong className="text-brand-500">{lang === 'ar' ? 'الملف الناتج:' : 'Output File:'}</strong>{' '}
                      {lang === 'ar'
                        ? `من الصفحة ${parsedFrom} إلى الصفحة ${parsedTo} (إجمالي ${parsedTo - parsedFrom + 1} صفحة من أصل ${pageCount})`
                        : `from Page ${parsedFrom} to Page ${parsedTo} (total ${parsedTo - parsedFrom + 1} of ${pageCount} pages)`}
                    </p>
                  </div>
                ) : (
                  <p className="text-[10px] text-rose-600 dark:text-rose-400 font-bold">
                    {lang === 'ar'
                      ? `أدخل أرقاماً صحيحة بين 1 و ${pageCount} بحيث لا تتجاوز صفحة البداية صفحة النهاية.`
                      : `Enter valid page numbers between 1 and ${pageCount} with start page <= end page.`}
                  </p>
                )}
              </div>
            )}

            {/* Custom Slider controls */}
            {splitOption === 'custom_page' && (
              <div
                className={`border rounded-lg p-4 space-y-3 animate-fade-in ${
                  theme === 'dark' ? 'bg-stone-950/60 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
                }`}
                id="custom-page-controls"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-500">{t.selectSplitPage}</span>
                  <span className="text-xs font-bold text-brand-500 bg-brand-100 dark:bg-stone-800 px-2.5 py-0.5 rounded">
                    {lang === 'ar' ? `الصفحة ${selectedPage} من ${pageCount}` : `Page ${selectedPage} of ${pageCount}`}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedPage((p) => Math.max(1, p - 1))}
                    disabled={selectedPage <= 1}
                    className="p-1.5 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-md hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    <ChevronRight className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
                  </button>

                  <input
                    type="range"
                    min="1"
                    max={Math.max(1, pageCount - 1)}
                    value={selectedPage}
                    onChange={(e) => setSelectedPage(parseInt(e.target.value, 10))}
                    className="flex-1 accent-brand-500 cursor-ew-resize"
                    disabled={pageCount <= 1}
                  />

                  <button
                    type="button"
                    onClick={() => setSelectedPage((p) => Math.min(pageCount - 1, p + 1))}
                    disabled={selectedPage >= pageCount - 1}
                    className="p-1.5 bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-md hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    <ChevronLeft className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {pageCount > 1 ? (
                  <div
                    className={`text-[10px] p-2.5 rounded border leading-relaxed space-y-1 ${
                      theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-300' : 'bg-white border-[#E5E5E0] text-stone-500'
                    }`}
                  >
                    <p>• <strong className="text-brand-500">{lang === 'ar' ? 'الملف الأول:' : 'First File:'}</strong> {lang === 'ar' ? `من الصفحة 1 إلى الصفحة ${selectedPage} (إجمالي ${selectedPage === 1 ? 'صفحة واحدة' : selectedPage === 2 ? 'صفحتين' : selectedPage <= 10 ? `${selectedPage} صفحات` : `${selectedPage} صفحة`})` : `from Page 1 to Page ${selectedPage} (total ${selectedPage} ${selectedPage === 1 ? 'page' : 'pages'})`}</p>
                    <p>• <strong className="text-brand-500">{lang === 'ar' ? 'الملف الثاني:' : 'Second File:'}</strong> {lang === 'ar' ? `من الصفحة ${selectedPage + 1} إلى الصفحة ${pageCount} (إجمالي ${pageCount - selectedPage === 1 ? 'صفحة واحدة' : pageCount - selectedPage === 2 ? 'صفحتين' : pageCount - selectedPage <= 10 ? `${pageCount - selectedPage} صفحات` : `${pageCount - selectedPage} صفحة`})` : `from Page ${selectedPage + 1} to Page ${pageCount} (total ${pageCount - selectedPage} ${pageCount - selectedPage === 1 ? 'page' : 'pages'})`}</p>
                  </div>
                ) : (
                  <p className="text-[10px] text-rose-700 font-bold">{lang === 'ar' ? 'الملف يحتوي على صفحة واحدة فقط، لا يمكن تجزئته.' : 'The file contains only one page, it cannot be split.'}</p>
                )}
              </div>
            )}

            {/* Split trigger section */}
            <div className="mt-auto flex flex-col gap-4 pt-4 border-t border-dashed border-brand-300">
              <button
                onClick={handleSplit}
                disabled={
                  isProcessing ||
                  (splitOption === 'equal_halves' && pageCount < 2) ||
                  (splitOption === 'custom_page' && pageCount < 2) ||
                  (splitOption === 'page_range' && !isRangeValid)
                }
                className="w-full bg-brand-500 text-white py-3 rounded-lg font-bold hover:opacity-95 disabled:bg-stone-200 dark:disabled:bg-stone-800 disabled:text-stone-400 dark:disabled:text-stone-600 disabled:cursor-not-allowed transition-all cursor-pointer text-xs"
                id="split-action-button"
              >
                {isProcessing ? t.splittingWait : t.splitButton}
              </button>
            </div>
          </div>
        )}
      </div>

      <ResultPreviewModal
        isOpen={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        fileUrl={previewTarget?.url || null}
        fileName={previewTarget?.name || ''}
        lang={lang}
      />
    </div>
  );
}
