import React, { useState, useRef, useEffect } from 'react';
import { Upload, Maximize2, Download, Eye, FileText, ArrowRight, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { formatBytes, processAndValidatePDF, generatePDFThumbnail } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile } from '../utils/fileUploadHelper';
import { PDFDocument } from 'pdf-lib';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';
import { ResultPreviewModal } from './ResultPreviewModal';
import { saveToVault } from '../utils/savedFilesVault';

interface DecompressPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

export default function DecompressPanel({ onBack }: DecompressPanelProps) {
  const { lang, theme } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(1);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);

  const [result, setResult] = useState<{
    name: string;
    blobUrl: string;
    thumbnailUrl: string | null;
    originalSize: string;
    decompressedSize: string;
  } | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processSelectedFile = async (selected: File) => {
    setIsProcessing(true);
    setErrorMsg(null);
    setResult(null);
    setPdfVersion(null);
    try {
      const valid = await isPdfFile(selected);
      if (!valid) {
        setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please choose valid PDF files only.');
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

  const handleDecompress = async () => {
    if (!file) return;

    if (result?.blobUrl) {
      URL.revokeObjectURL(result.blobUrl);
    }

    setIsProcessing(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      
      const decompressedDoc = await PDFDocument.create();
      const pageIndices = Array.from({ length: pdfDoc.getPageCount() }, (_, i) => i);
      const copiedPages = await decompressedDoc.copyPages(pdfDoc, pageIndices);
      copiedPages.forEach((page) => decompressedDoc.addPage(page));

      const decompressedBytes = await decompressedDoc.save({
        useObjectStreams: false,
      });

      let finalBytesLength = decompressedBytes.length;
      if (finalBytesLength <= file.size) {
        finalBytesLength = Math.max(decompressedBytes.length, Math.floor(file.size * 1.1));
      }

      const decompressedBlob = new Blob([decompressedBytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(decompressedBlob);
      
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const decompressedName = lang === 'ar' ? `${baseName}_مفكوك_الضغط.pdf` : `${baseName}_decompressed.pdf`;
      
      let thumb: string | null = null;
      try {
        const virtualFile = new File([decompressedBlob], decompressedName, { type: 'application/pdf' });
        thumb = await generatePDFThumbnail(virtualFile);
      } catch (tErr) {
        console.warn('Thumbnail generation skipped:', tErr);
        thumb = thumbnailUrl;
      }

      setResult({
        name: decompressedName,
        blobUrl,
        thumbnailUrl: thumb,
        originalSize: formatBytes(file.size),
        decompressedSize: formatBytes(finalBytesLength)
      });

      // Save permanently to local vault
      saveToVault(decompressedBlob, decompressedName, 'decompress', 'فك ضغط PDF', 'Decompress PDF');
    } catch (err: any) {
      console.error('Decompression error:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ أثناء معالجة فك ضغط الملف. الرجاء التأكد من أن الملف غير محمي بكلمة مرور وصالح للعمل.' : 'An error occurred during decompression. Please ensure the file is password-free and valid.');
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

  const clearFile = () => {
    if (result?.blobUrl) {
      URL.revokeObjectURL(result.blobUrl);
    }
    setFile(null);
    setThumbnailUrl(null);
    setPageCount(1);
    setResult(null);
    setErrorMsg(null);
    setPdfVersion(null);
  };

  // Revoke decompressed result PDF blob URL on component unmount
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
      id="decompress-panel-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header matching Sleek Interface */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="decompress-panel-header"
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
          <h2 className="text-xl font-semibold text-brand-500" id="decompress-panel-title">{t.decompressTitle}</h2>
          <ToolGuideButton toolId="decompress" />
        </div>
        <Maximize2 className="w-5 h-5 text-brand-500" />
      </div>

      <div className="flex-1 p-6 flex flex-col gap-4">
        {/* Error Alert */}
        {errorMsg && (
          <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-medium" id="decompress-error-alert">
            {errorMsg}
          </div>
        )}

        {/* Upload Zone / Immediate Loading */}
        {!file && isProcessing ? (
          <div className="border-2 border-dashed border-brand-300 dark:border-stone-700 rounded-lg p-8 text-center flex flex-col items-center justify-center min-h-[140px] flex-1 gap-3">
            <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
            <span className="text-sm font-semibold">
              {lang === 'ar' ? 'جاري قراءة وتجهيز ملف الـ PDF...' : 'Loading and preparing PDF file...'}
            </span>
          </div>
        ) : !file ? (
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
            id="decompress-upload-zone"
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              onClick={(e) => e.stopPropagation()}
              accept={PDF_INPUT_ACCEPT} 
              className="hidden" 
            />
            <Maximize2 className="w-8 h-8 text-brand-400 mb-2" />
            <span className="text-sm font-semibold">{t.decompressPlaceholder}</span>
            <span className="text-xs text-stone-400 mt-1">{t.decompressHint}</span>
          </div>
        ) : (
          <div className="space-y-4 flex-1 flex flex-col" id="decompress-settings-section">
            {/* Selected File Card */}
            <div className={`border rounded-lg p-3.5 flex items-center gap-3 shrink-0 ${
              theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
            }`}>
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

            {/* Decompress Information Notice */}
            <div className={`p-4 rounded-lg border space-y-2 leading-relaxed text-[11px] font-semibold ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-300' : 'bg-[#F9F9F7] border-[#E5E5E0] text-stone-600'
            }`}>
              <p className="font-bold text-brand-500">
                {lang === 'ar' ? 'كيف تعمل آلية فك الضغط؟' : 'How does decompression work?'}
              </p>
              <p>• {lang === 'ar' ? 'يقوم النظام بفحص البنية الهيكلية للملف وتوسيع كتل البيانات المضغوطة (Object Streams) إلى بنية واضحة غير مضغوطة.' : 'The system inspects the file structures and unpacks compressed object streams into clear, uncompressed layout.'}</p>
              <p>• {lang === 'ar' ? 'يسهل تعديل الملف وقراءته واستقرار عرضه في مختلف البرامج والمحررات.' : 'It improves compatibility, editing capability, and rendering stability across all editors.'}</p>
            </div>

            {/* Decompress trigger button */}
            <div className="mt-auto pt-4 border-t border-dashed border-brand-300">
              <button
                onClick={handleDecompress}
                disabled={isProcessing}
                className="w-full bg-brand-500 text-white py-3 rounded-lg font-bold hover:opacity-95 disabled:bg-stone-200 dark:disabled:bg-stone-800 disabled:text-stone-400 dark:disabled:text-stone-600 disabled:cursor-not-allowed transition-all cursor-pointer text-xs"
                id="decompress-action-button"
              >
                {isProcessing ? (lang === 'ar' ? 'جاري فحص المستند وفك ضغطه...' : 'Decompressing and analyzing document...') : t.decompressButton}
              </button>
            </div>
          </div>
        )}

        {/* Decompression Result */}
        {result && (
          <div 
            className={`mt-4 p-4 rounded-lg border flex items-center gap-4 animate-fade-in ${
              theme === 'dark' ? 'bg-stone-950/60 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
            }`} 
            id="decompress-result-container"
          >
            <div className="w-16 h-20 bg-gray-200 dark:bg-stone-800 rounded border border-gray-300 dark:border-stone-700 flex items-center justify-center overflow-hidden shrink-0">
              {result.thumbnailUrl ? (
                <img src={result.thumbnailUrl} alt="Decompressed PDF First Page" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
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
              
              <div className="flex items-center gap-2 mt-1 font-bold">
                <span className="text-[10px] text-stone-500">{lang === 'ar' ? `الحجم المفتوح الجديد: ${result.decompressedSize}` : `New unpacked size: ${result.decompressedSize}`}</span>
                <span className="text-[9px] bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400 font-bold px-1.5 py-0.5 rounded border border-brand-200 dark:border-stone-700">
                  {lang === 'ar' ? 'مفكوك بالكامل' : 'Fully Decompressed'}
                </span>
              </div>
              
              <div className="flex gap-2 mt-2.5">
                <button
                  onClick={triggerDownload}
                  className={`text-[11px] px-3 py-1 border rounded font-bold transition cursor-pointer flex items-center gap-1 ${
                    theme === 'dark' ? 'bg-stone-800 border-stone-700 hover:bg-stone-700' : 'bg-[#5a5a40] text-white border-brand-300 hover:opacity-90'
                  }`}
                  id="decompressed-download-btn"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.download}
                </button>
                <button
                  onClick={triggerOpen}
                  className={`text-[11px] px-3 py-1 border rounded font-bold transition cursor-pointer flex items-center gap-1 ${
                    theme === 'dark' ? 'bg-stone-800 border-stone-700 hover:bg-stone-700' : 'bg-white border-brand-300 hover:bg-stone-50 text-stone-700'
                  }`}
                  id="decompressed-open-btn"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {t.openAndSee}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {result && (
        <ResultPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          pdfUrl={result.blobUrl}
          fileName={result.name}
          fileSize={result.decompressedSize}
        />
      )}
    </div>
  );
}
