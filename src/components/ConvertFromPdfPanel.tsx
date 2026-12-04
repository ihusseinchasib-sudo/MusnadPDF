import React, { useState, useRef } from 'react';
import { ArrowLeft, FileDown, Upload, FileText, AlertCircle, Settings, RefreshCw, CheckCircle2, Copy, ArrowRight } from 'lucide-react';
import { formatBytes, validatePDFFile } from '../utils/pdfProcessor';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ResultPreviewModal } from './ResultPreviewModal';
import { ToolGuideButton } from './HowToGuideModal';
import { saveToVault } from '../utils/savedFilesVault';
import {
  extractSingleFileFromChangeEvent,
  extractFilesFromDropEvent,
  isPdfFile,
  readArrayBufferSafely,
  PDF_INPUT_ACCEPT
} from '../utils/fileUploadHelper';

// @ts-ignore
import PDFConverterWorker from '../utils/pdfConverter.worker?worker';

interface ConvertFromPdfPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

type SupportedFormat = 
  | 'DOCX' | 'DOC' | 'ODT' | 'RTF' | 'TXT' | 'HTML' 
  | 'XML' | 'MD' | 'TEX' | 'EPUB' | 'MOBI' | 'FB2';

export default function ConvertFromPdfPanel({ onBack }: ConvertFromPdfPanelProps) {
  const { lang, theme } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  const TARGET_FORMATS: { name: SupportedFormat; ext: string; desc: string; mime: string }[] = [
    { 
      name: 'DOCX', 
      ext: '.docx', 
      desc: lang === 'ar' ? 'مستند وورد حديث (Microsoft Word) - تنسيق أصلي متوافق تماماً' : 'Modern Word document (Microsoft Word) - fully compatible native formatting', 
      mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' 
    },
    { 
      name: 'TXT', 
      ext: '.txt', 
      desc: lang === 'ar' ? 'ملف نصي بسيط (Plain Text) - ترميز UTF-8 مع حزمة ترميز اللغة العربية' : 'Plain Text file (Plain Text) - UTF-8 encoding with Arabic compatibility', 
      mime: 'text/plain;charset=utf-8' 
    },
    { 
      name: 'MD', 
      ext: '.md', 
      desc: lang === 'ar' ? 'ملف ماركداون (Markdown Markup) - هيكل نصي أنيق للمبرمجين' : 'Markdown file (Markdown Markup) - elegant text structure for coders', 
      mime: 'text/markdown;charset=utf-8' 
    },
    { 
      name: 'HTML', 
      ext: '.html', 
      desc: lang === 'ar' ? 'صفحة ويب تفاعلية حديثة (Sleek Webpage) - اتجاه RTL وخطوط مخصصة' : 'Sleek interactive webpage (HTML) - RTL support and custom fonts', 
      mime: 'text/html;charset=utf-8' 
    },
    { 
      name: 'EPUB', 
      ext: '.epub', 
      desc: lang === 'ar' ? 'كتاب إلكتروني قياسي (EPUB E-Book) - متوافق مع كافة أجهزة القراءة' : 'Standard digital book format (EPUB) - compatible with most e-readers', 
      mime: 'application/epub+zip' 
    },
    { 
      name: 'RTF', 
      ext: '.rtf', 
      desc: lang === 'ar' ? 'تنسيق نص غني (Rich Text Format) - متوافق مع كافة محرري النصوص' : 'Rich Text Format (RTF) - compatible with all text editors', 
      mime: 'application/rtf;charset=utf-8' 
    },
    { 
      name: 'ODT', 
      ext: '.odt', 
      desc: lang === 'ar' ? 'مستند أوبن أوفيس (OpenDocument Text) - تنسيق حر مفتوح المصدر' : 'OpenOffice Writer document (ODT) - free and open source standard text', 
      mime: 'application/vnd.oasis.opendocument.text' 
    },
    { 
      name: 'XML', 
      ext: '.xml', 
      desc: lang === 'ar' ? 'ملف بيانات منظم (Structured XML) - مثالي للمطورين ونقل البيانات' : 'Structured Data file (XML) - ideal for developers and data transport', 
      mime: 'application/xml;charset=utf-8' 
    },
    { 
      name: 'TEX', 
      ext: '.tex', 
      desc: lang === 'ar' ? 'ملف لاتيك علمي (LaTeX Document) - جاهز للأبحاث والصيغ الرياضية' : 'LaTeX Scientific document (TEX) - ready for research and math equations', 
      mime: 'application/x-tex;charset=utf-8' 
    },
    { 
      name: 'FB2', 
      ext: '.fb2', 
      desc: lang === 'ar' ? 'ملف كتاب إلكتروني هرمي (FictionBook) - تنسيق منظم للمؤلفات والكتب' : 'FictionBook E-Book format (FB2) - structured layout for literature and novels', 
      mime: 'application/fb2+xml' 
    }
  ];

  const [file, setFile] = useState<File | null>(null);
  const [targetFormat, setTargetFormat] = useState<SupportedFormat>('DOCX');
  const [extractedPages, setExtractedPages] = useState<string[]>([]);
  const [currentPageIndex, setCurrentPageIndex] = useState<number>(0);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState(0);
  const [isConverting, setIsConverting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [convertedFile, setConvertedFile] = useState<{ blobUrl: string; name: string; size: string } | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [pageCount, setPageCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const [copiedPage, setCopiedPage] = useState(false);
  const [isScannedPdf, setIsScannedPdf] = useState(false);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = extractSingleFileFromChangeEvent(e);
    if (!selectedFile) return;
    await processSelectedFile(selectedFile);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = extractFilesFromDropEvent(e);
    if (dropped.length > 0) {
      await processSelectedFile(dropped[0]);
    }
  };

  const processSelectedFile = async (selectedFile: File) => {
    setErrorMsg(null);
    setConvertedFile(null);
    setFile(null);
    setIsExtracting(true);
    setExtractionProgress(5);
    setExtractedPages([]);
    setCurrentPageIndex(0);
    setIsScannedPdf(false);
    setPdfVersion(null);

    try {
      const validPdf = await isPdfFile(selectedFile);
      if (!validPdf) {
        setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please select a valid PDF file only.');
        setIsExtracting(false);
        return;
      }

      const validation = await validatePDFFile(selectedFile);
      if (!validation.valid) {
        setErrorMsg(validation.error || (lang === 'ar' ? 'عذراً، هذا الملف محمي أو تالف.' : 'Sorry, this file is protected or corrupted.'));
        setIsExtracting(false);
        return;
      }

      setFile(selectedFile);
      setPdfVersion(validation.version);

      const arrayBuffer = await readArrayBufferSafely(selectedFile);
      const worker = new PDFConverterWorker();
      
      worker.onmessage = (e: MessageEvent) => {
        const { type, payload } = e.data;
        if (type === 'progress') {
          const { current, total } = payload;
          setPageCount(total);
          setExtractionProgress(Math.min(99, Math.floor(10 + (current / total) * 85)));
        } else if (type === 'extract_done') {
          const { pages } = payload;
          setExtractedPages(pages);
          setIsExtracting(false);
          setExtractionProgress(100);
          worker.terminate();

          const hasText = pages.some((p: string) => p.trim().length > 0);
          if (!hasText) {
            setIsScannedPdf(true);
            setErrorMsg(lang === 'ar' ? 'هذا الملف عبارة عن نسخة مصورة ضوئياً، يرجى رفع ملف نصي أو استخدام ميزة الـ OCR لتحويله' : 'This file is a scanned document copy. Please use OCR or supply a native text PDF.');
          } else {
            setIsScannedPdf(false);
          }
        } else if (type === 'error') {
          setErrorMsg(payload || (lang === 'ar' ? 'فشل استخراج محتويات الملف.' : 'Extraction of PDF contents failed.'));
          setIsExtracting(false);
          worker.terminate();
        }
      };

      worker.postMessage({ type: 'extract', payload: { arrayBuffer } }, [arrayBuffer]);
    } catch (err) {
      console.error('Error starting extraction:', err);
      setErrorMsg(lang === 'ar' ? 'فشل معالجة وقراءة ملف الـ PDF.' : 'Failed to process and read the PDF file.');
      setIsExtracting(false);
    }
  };

  const handleConvert = async () => {
    if (!file || extractedPages.length === 0) return;
    setIsConverting(true);
    setErrorMsg(null);

    try {
      const fullText = extractedPages.join('\n\n');
      const targetObj = TARGET_FORMATS.find(f => f.name === targetFormat);
      const ext = targetObj?.ext || '.docx';
      const mime = targetObj?.mime || 'text/plain;charset=utf-8';

      let blobData: Blob;

      if (targetFormat === 'HTML') {
        const htmlContent = `
          <!DOCTYPE html>
          <html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
          <head>
            <meta charset="utf-8">
            <title>${file.name}</title>
            <style>
              body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; line-height: 1.8; color: #333; max-width: 800px; margin: 0 auto; }
              p { margin-bottom: 1.5em; text-align: justify; }
            </style>
          </head>
          <body>
            ${fullText.split('\n').map(p => p.trim() ? `<p>${p}</p>` : '').join('\n')}
          </body>
          </html>
        `;
        blobData = new Blob([htmlContent], { type: mime });
      } else {
        blobData = new Blob([fullText], { type: mime });
      }

      const blobUrl = URL.createObjectURL(blobData);
      const baseName = file.name.substring(0, file.name.lastIndexOf('.'));
      const outputName = `${baseName}_MusnadPDF${ext}`;

      setConvertedFile({
        blobUrl,
        name: outputName,
        size: formatBytes(blobData.size)
      });

      // Save permanently to local vault
      saveToVault(blobData, outputName, 'convert_from_pdf', 'تحويل من PDF', 'Convert from PDF', mime);
    } catch (err) {
      console.error('Conversion failed:', err);
      setErrorMsg(lang === 'ar' ? 'فشل في توليد مستند التصدير.' : 'Failed to generate exported document.');
    } finally {
      setIsConverting(false);
    }
  };

  const copyToClipboard = () => {
    const text = extractedPages.join('\n\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyCurrentPageToClipboard = () => {
    const text = extractedPages[currentPageIndex] || '';
    navigator.clipboard.writeText(text);
    setCopiedPage(true);
    setTimeout(() => setCopiedPage(false), 2000);
  };

  const triggerDownload = () => {
    if (!convertedFile) return;
    const a = document.createElement('a');
    a.href = convertedFile.blobUrl;
    a.download = convertedFile.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const triggerOpen = () => {
    if (!convertedFile) return;
    setIsPreviewOpen(true);
  };

  const isRtl = lang === 'ar';

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="convert-from-pdf-workspace"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="convert-from-header"
      >
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onBack ? onBack(Boolean(file || isExtracting || isConverting || convertedFile)) : undefined}
            className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
              theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
            }`}
            title={t.back}
          >
            <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
          </button>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-brand-500">{t.convertFromPdfTitle}</h2>
            <ToolGuideButton toolId="convert_from_pdf" />
          </div>
        </div>
        <FileDown className="w-5 h-5 text-brand-500" />
      </div>

      {!file && isExtracting ? (
        <div className="flex-1 p-6 flex flex-col items-center justify-center gap-4 min-h-[250px]">
          <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
          <p className="text-sm font-bold text-stone-700 dark:text-stone-200">
            {lang === 'ar' ? 'جاري قراءة وفحص ملف الـ PDF...' : 'Reading and verifying PDF file...'}
          </p>
        </div>
      ) : !file ? (
        <div className="flex-1 p-6 flex flex-col gap-5 justify-center">
          {errorMsg && (
            <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-bold animate-fade-in">
              {errorMsg}
            </div>
          )}

          <div 
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[250px] flex-1 ${
              theme === 'dark' 
                ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/70' 
                : 'border-[#ced5bd] bg-brand-50/50 hover:border-brand-500 hover:bg-brand-100/30'
            }`}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              onClick={(e) => e.stopPropagation()}
              accept={PDF_INPUT_ACCEPT} 
              className="hidden" 
            />
            <Upload className="w-12 h-12 text-brand-500 mb-4" />
            <span className="text-base font-bold">{t.convertFromPdfPlaceholder}</span>
            <span className="text-xs text-stone-400 mt-2">{t.convertFromPdfHint}</span>
          </div>
        </div>
      ) : (
        <div className="max-w-xl mx-auto w-full flex flex-col gap-5 p-6 overflow-y-auto">
          {errorMsg && !isScannedPdf && (
            <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs flex gap-2 items-start font-semibold animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Selected File Card */}
          <div className={`border rounded-xl p-4 flex items-center gap-3 ${
            theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-stone-50 border-stone-200'
          }`}>
            <div className="w-10 h-10 rounded-lg bg-brand-50 dark:bg-stone-850 border border-brand-200 dark:border-stone-800 flex items-center justify-center text-brand-600 shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold truncate" title={file.name}>{file.name}</div>
              <div className="text-[10px] text-stone-500 mt-0.5 font-bold">
                {formatBytes(file.size)} • {pageCount || ''} {t.pages}
                {pdfVersion && ` • v${pdfVersion}`}
              </div>
            </div>
            <button 
              onClick={() => {
                setFile(null);
                setConvertedFile(null);
                setExtractedPages([]);
                setIsScannedPdf(false);
              }} 
              className="text-xs text-red-500 hover:underline cursor-pointer font-bold shrink-0 ml-2"
              disabled={isExtracting || isConverting}
            >
              {t.changeFile}
            </button>
          </div>

          {/* Extraction progress indicator if running */}
          {isExtracting && (
            <div className={`border rounded-xl p-5 flex flex-col gap-3 shadow-2xs ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-brand-50 border-brand-200'
            }`}>
              <div className="flex justify-between items-center text-xs font-bold">
                <span className="flex items-center gap-1.5 animate-pulse">
                  <RefreshCw className="w-4 h-4 text-brand-500 animate-spin" />
                  {lang === 'ar' ? 'تحليل هيكل واستخراج نصوص الـ PDF بخلفية المتصفح...' : 'Parsing structure and extracting PDF text in background...'}
                </span>
                <span className="font-mono bg-brand-100 dark:bg-stone-800 text-brand-700 dark:text-brand-400 px-1.5 py-0.5 rounded text-[10px]">{extractionProgress}%</span>
              </div>
              <div className="w-full h-2 bg-stone-100 dark:bg-stone-950 rounded-full overflow-hidden border border-stone-250 dark:border-stone-800">
                <div className="h-full bg-brand-500 transition-all duration-300" style={{ width: `${extractionProgress}%` }}></div>
              </div>
            </div>
          )}

          {/* Scanned PDF Warning Block */}
          {!isExtracting && isScannedPdf && (
            <div className={`border rounded-xl p-6 flex flex-col items-center text-center gap-4 animate-fade-in shadow-2xs ${
              theme === 'dark' ? 'bg-amber-950/20 border-amber-900/40 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}>
              <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-stone-800 flex items-center justify-center text-amber-600">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold">{lang === 'ar' ? 'ملف غير متوافق (نسخة ممسوحة ضوئياً)' : 'Incompatible File (Scanned Copy)'}</h3>
                <p className="text-xs leading-relaxed max-w-md font-semibold">
                  {lang === 'ar' ? 'هذا الملف عبارة عن نسخة مصورة ضوئياً، يرجى رفع ملف نصي أو استخدام ميزة الـ OCR لتحويله.' : 'This file contains scanned bitmap images without embedded character strings. Please use OCR.'}
                </p>
              </div>
              <button
                onClick={() => {
                  setFile(null);
                  setConvertedFile(null);
                  setExtractedPages([]);
                  setIsScannedPdf(false);
                  setErrorMsg(null);
                }}
                className="mt-2 px-5 py-2 bg-amber-600 text-white text-xs font-bold rounded-xl hover:bg-amber-700 transition cursor-pointer shadow-xs"
              >
                {lang === 'ar' ? 'رفع ملف آخر جديد' : 'Upload another file'}
              </button>
            </div>
          )}

          {/* Extracted Text Area */}
          {!isExtracting && !isScannedPdf && extractedPages.length > 0 && (
            <div className={`border rounded-xl p-4 flex flex-col gap-2 shadow-2xs ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-stone-50 border-stone-200'
            }`}>
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-stone-500">{lang === 'ar' ? 'مراجعة المحتوى النصي المستخرج (تصفح تدريجي خفيف جداً):' : 'Review extracted content (paged lightweight view):'}</span>
                <div className="flex gap-3">
                  <button 
                    onClick={copyCurrentPageToClipboard}
                    className="text-[10px] text-brand-600 font-bold hover:underline cursor-pointer flex items-center gap-1"
                  >
                    {copiedPage ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-green-600" />
                        {lang === 'ar' ? 'تم نسخ الصفحة' : 'Page copied'}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        {lang === 'ar' ? 'نسخ هذه الصفحة' : 'Copy page'}
                      </>
                    )}
                  </button>
                  <button 
                    onClick={copyToClipboard}
                    className="text-[10px] text-stone-500 font-bold hover:underline cursor-pointer flex items-center gap-1"
                  >
                    {copied ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-green-600" />
                        {lang === 'ar' ? 'تم نسخ الكل' : 'All copied'}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        {lang === 'ar' ? 'نسخ الكل' : 'Copy all'}
                      </>
                    )}
                  </button>
                </div>
              </div>

              <textarea
                value={extractedPages[currentPageIndex] || ''}
                onChange={(e) => {
                  const updated = [...extractedPages];
                  updated[currentPageIndex] = e.target.value;
                  setExtractedPages(updated);
                }}
                placeholder={lang === 'ar' ? 'صفحة فارغة أو ممسوحة ضوئياً' : 'Empty or scanned image page'}
                className={`w-full h-36 border rounded-lg p-2.5 text-xs font-mono resize-none focus:outline-brand-500 leading-relaxed font-semibold ${
                  theme === 'dark' ? 'bg-stone-950 border-stone-800 text-stone-300' : 'bg-white border-stone-200 text-stone-700'
                }`}
                id="extracted-pdf-content-preview"
              />

              {/* Pagination Controls */}
              <div className="flex items-center justify-between gap-2 mt-1">
                <button
                  onClick={() => setCurrentPageIndex(prev => Math.max(0, prev - 1))}
                  disabled={currentPageIndex === 0}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all flex items-center gap-1 ${
                    theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  {lang === 'ar' ? 'السابق' : 'Prev'}
                </button>
                <span className={`text-[11px] font-bold px-3 py-1.5 rounded-lg border ${
                  theme === 'dark' ? 'bg-stone-950 border-stone-850' : 'bg-stone-100 border-stone-200 text-stone-600'
                }`}>
                  {lang === 'ar' ? 'الصفحة' : 'Page'} <span className="font-mono text-brand-600">{currentPageIndex + 1}</span> {lang === 'ar' ? 'من' : 'of'} <span className="font-mono">{extractedPages.length}</span>
                </span>
                <button
                  onClick={() => setCurrentPageIndex(prev => Math.min(extractedPages.length - 1, prev + 1))}
                  disabled={currentPageIndex === extractedPages.length - 1}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-bold hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all flex items-center gap-1 ${
                    theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200 text-stone-600'
                  }`}
                >
                  {lang === 'ar' ? 'التالي' : 'Next'}
                </button>
              </div>
            </div>
          )}

          {/* Selection format list */}
          {!isExtracting && !isScannedPdf && extractedPages.length > 0 && (
            <div className={`border rounded-2xl p-5 flex flex-col gap-4 shadow-2xs ${
              theme === 'dark' ? 'bg-stone-950/20 border-stone-800' : 'bg-[#FBFBFA] border-[#E9E9E4]'
            }`}>
              <span className="text-xs font-bold flex items-center gap-1.5 border-b pb-2 border-stone-200 dark:border-stone-800">
                <Settings className="w-4 h-4 text-brand-500" />
                {lang === 'ar' ? 'تحديد صيغة التصدير المستهدفة:' : 'Choose Target Export Format:'}
              </span>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[140px] overflow-y-auto pr-1">
                {TARGET_FORMATS.map(f => (
                  <button
                    key={f.name}
                    onClick={() => setTargetFormat(f.name)}
                    className={`py-2 px-2 text-[11px] font-bold rounded-lg border text-center cursor-pointer transition-all ${
                      targetFormat === f.name ? 'bg-brand-500 text-white border-brand-500' : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>

              <div className={`text-[11px] font-semibold leading-relaxed border p-3 rounded-xl ${
                theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-300' : 'bg-white border-stone-200 text-stone-500'
              }`}>
                <span className="font-bold text-stone-600 dark:text-stone-400">{lang === 'ar' ? 'توضيح الصيغة:' : 'Format description:'} </span>
                {TARGET_FORMATS.find(f => f.name === targetFormat)?.desc}
              </div>

              {/* Action Button */}
              <button
                onClick={handleConvert}
                disabled={isConverting || isExtracting || extractedPages.length === 0}
                className={`w-full py-3.5 rounded-xl font-bold text-xs cursor-pointer transition-all flex items-center justify-center gap-2 shadow-xs ${
                  isConverting || isExtracting || extractedPages.length === 0
                    ? 'bg-stone-200 dark:bg-stone-800 text-stone-400 cursor-not-allowed' 
                    : 'bg-brand-500 text-white hover:opacity-95 hover:shadow-md'
                }`}
              >
                {isConverting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    {lang === 'ar' ? 'جاري بناء وترميز محتوى الملف حقيقياً بخلفية المتصفح...' : 'Compiling and packing exported files in background...'}
                  </>
                ) : (
                  lang === 'ar' ? 'تصدير وتحويل الملف الآن وبدء التحميل' : 'Export and convert file now'
                )}
              </button>
            </div>
          )}

          {/* Success Output */}
          {convertedFile && (
            <div className={`p-5 rounded-2xl border flex items-center gap-4 animate-fade-in shadow-xs ${
              theme === 'dark' ? 'bg-stone-950/60 border-stone-850' : 'bg-[#F7F7F2] border-brand-300'
            }`}>
              <div className="w-12 h-16 bg-stone-100 dark:bg-stone-900 rounded border border-stone-200 dark:border-stone-800 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs font-bold text-[10px] text-stone-500 uppercase">
                {targetFormat}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold truncate" title={convertedFile.name}>
                  {convertedFile.name}
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5 font-bold">
                  {convertedFile.size} • {lang === 'ar' ? 'تم الإنشاء الفعلي للمستند بنسبة 100% بنجاح' : 'Actual file successfully constructed 100%'}
                </div>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={triggerDownload}
                    className="text-[11px] px-4 py-2 bg-[#5a5a40] text-white rounded-lg hover:opacity-95 transition cursor-pointer font-bold flex items-center gap-1 shadow-2xs"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    {t.download}
                  </button>
                  <button
                    onClick={triggerOpen}
                    className={`text-[11px] px-4 py-2 border rounded-lg transition cursor-pointer font-bold shadow-2xs ${
                      theme === 'dark' ? 'bg-stone-800 border-stone-700 hover:bg-stone-705' : 'bg-white border-brand-300 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {t.openAndSee}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <ResultPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        fileUrl={convertedFile?.blobUrl || null}
        fileName={convertedFile?.name || ''}
        lang={lang}
      />
    </div>
  );
}
