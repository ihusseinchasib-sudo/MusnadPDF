import React, { useState, useRef } from 'react';
import { Upload, Minimize2, Download, Eye, FileText, ArrowRight, CheckCircle2, RefreshCw } from 'lucide-react';
import { formatBytes, processAndValidatePDF, generatePDFThumbnail, compressPDFFile } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile } from '../utils/fileUploadHelper';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ResultPreviewModal } from './ResultPreviewModal';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';

import { saveToVault } from '../utils/savedFilesVault';

interface CompressPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

export default function CompressPanel({ onBack }: CompressPanelProps) {
  const { lang, theme } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(1);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);
  
  const [compressionLevel, setCompressionLevel] = useState<'medium' | 'high' | 'manual'>('medium');
  const [manualPercentage, setManualPercentage] = useState<number>(30);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressInfo, setProgressInfo] = useState<{ current: number; total: number; phase?: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const [result, setResult] = useState<{
    name: string;
    blobUrl: string;
    thumbnailUrl: string | null;
    originalSize: string;
    compressedSize: string;
    savingPercentage: number;
  } | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  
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

  const handleCompress = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setResult(null);
    setProgressInfo(null);

    try {
      const res = await compressPDFFile(
        file, 
        compressionLevel, 
        manualPercentage,
        (current, total, phase) => {
          setProgressInfo({ current, total, phase });
        }
      );
      
      const blobUrl = URL.createObjectURL(res.compressedBlob);
      
      const virtualFile = new File([res.compressedBlob], res.compressedName, { type: 'application/pdf' });
      const thumb = await generatePDFThumbnail(virtualFile);

      setResult({
        name: res.compressedName,
        blobUrl,
        thumbnailUrl: thumb,
        originalSize: formatBytes(res.originalSizeBytes),
        compressedSize: formatBytes(res.compressedSizeBytes),
        savingPercentage: res.savingPercentage
      });

      // Save output file to persistent vault
      const vaultId = await saveToVault(res.compressedBlob, res.compressedName, 'compress', 'ضغط PDF', 'Compress PDF');

      // Dispatch Toast Notification
      window.dispatchEvent(
        new CustomEvent('hudhud_toast', {
          detail: {
            message: vaultId 
              ? (lang === 'ar' ? 'تم ضغط ملف الـ PDF بنجاح وحفظه في الملفات المعدلة المحفوظة!' : 'PDF compressed successfully and saved to saved modified files!')
              : (lang === 'ar' ? 'تم ضغط ملف الـ PDF بنجاح!' : 'PDF compressed successfully!'),
            type: 'success'
          }
        })
      );
    } catch (err: any) {
      console.error('Compression error:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ غير متوقع أثناء معالجة ضغط الملف. الرجاء التأكد من أن الملف غير محمي بكلمة مرور وصالح للعمل.' : 'An unexpected error occurred during compression. Please ensure the file is password-free and valid.');
    } finally {
      setIsProcessing(false);
      setProgressInfo(null);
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
    setFile(null);
    setThumbnailUrl(null);
    setPageCount(1);
    setResult(null);
    setErrorMsg(null);
    setPdfVersion(null);
  };

  const isRtl = lang === 'ar';

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="compress-panel-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header matching Sleek Interface */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="compress-panel-header"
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
          <h2 className="text-xl font-semibold text-brand-500" id="compress-panel-title">{t.compressTitle}</h2>
          <ToolGuideButton toolId="compress" />
        </div>
        <Minimize2 className="w-5 h-5 text-brand-500" />
      </div>

      <div className="flex-1 p-6 flex flex-col gap-4">
        {/* Error Alert */}
        {errorMsg && (
          <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-medium" id="compress-error-alert">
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
            id="compress-upload-zone"
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              onClick={(e) => e.stopPropagation()}
              accept={PDF_INPUT_ACCEPT} 
              className="hidden" 
            />
            <Minimize2 className="w-8 h-8 text-brand-400 mb-2" />
            <span className="text-sm font-semibold">{t.compressPlaceholder}</span>
            <span className="text-xs text-stone-400 mt-1">{t.compressHint}</span>
          </div>
        ) : (
          <div className="space-y-4 flex-1 flex flex-col" id="compress-settings-section">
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

            {/* Compression Level Selector */}
            <div className="space-y-3">
              <span className="text-xs font-bold text-stone-500 block">{t.compressLevelHeader}</span>
              
              <div className="grid grid-cols-1 gap-2.5">
                {/* Option 1: Medium Compression */}
                <label className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-all ${
                  compressionLevel === 'medium' 
                    ? 'border-brand-500 bg-[#F9F9F7] dark:bg-stone-950/60' 
                    : 'border-[#E5E5E0] dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800'
                }`}>
                  <input 
                    type="radio" 
                    name="compressionLevel" 
                    value="medium"
                    checked={compressionLevel === 'medium'}
                    onChange={() => setCompressionLevel('medium')}
                    className="mt-0.5 w-4 h-4 accent-brand-500"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold">{t.compressRecommended}</span>
                    <span className="text-[10px] text-stone-500 mt-1 block leading-relaxed font-semibold">
                      {t.compressRecommendedDesc}
                    </span>
                  </div>
                </label>

                {/* Option 2: High Compression */}
                <label className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-all ${
                  compressionLevel === 'high' 
                    ? 'border-brand-500 bg-[#F9F9F7] dark:bg-stone-950/60' 
                    : 'border-[#E5E5E0] dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800'
                }`}>
                  <input 
                    type="radio" 
                    name="compressionLevel" 
                    value="high"
                    checked={compressionLevel === 'high'}
                    onChange={() => setCompressionLevel('high')}
                    className="mt-0.5 w-4 h-4 accent-brand-500"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold">{t.compressMax}</span>
                    <span className="text-[10px] text-stone-500 mt-1 block leading-relaxed font-semibold">
                      {t.compressMaxDesc}
                    </span>
                  </div>
                </label>

                {/* Option 3: Manual Custom Compression */}
                <label className={`flex items-start gap-3 p-4 border rounded-lg cursor-pointer transition-all ${
                  compressionLevel === 'manual' 
                    ? 'border-brand-500 bg-[#F9F9F7] dark:bg-stone-950/60' 
                    : 'border-[#E5E5E0] dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800'
                }`}>
                  <input 
                    type="radio" 
                    name="compressionLevel" 
                    value="manual"
                    checked={compressionLevel === 'manual'}
                    onChange={() => setCompressionLevel('manual')}
                    className="mt-0.5 w-4 h-4 accent-brand-500"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{t.compressManual || (lang === 'ar' ? 'ضغط يدوي مخصص (تحديد النسبة بنفسك)' : 'Manual Custom Compression')}</span>
                      {compressionLevel === 'manual' && (
                        <span className="text-xs font-mono font-bold bg-brand-500 text-white px-2 py-0.5 rounded-full">
                          {manualPercentage}%
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-stone-500 mt-1 block leading-relaxed font-semibold">
                      {t.compressManualDesc || (lang === 'ar' ? 'اختر نسبة الضغط المطلوبة يدوياً بين 1% إلى 50%' : 'Select target compression level between 1% and 50%')}
                    </span>

                    {/* Slider when manual is selected */}
                    {compressionLevel === 'manual' && (
                      <div className="mt-3 pt-3 border-t border-stone-200 dark:border-stone-800 space-y-2 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-between items-center text-xs font-bold text-stone-700 dark:text-stone-300">
                          <span>{t.selectCompressionPercentage || (lang === 'ar' ? 'اختر نسبة التخفيض المطلوبة:' : 'Target Reduction:')}</span>
                          <span className="text-brand-600 dark:text-brand-400 font-mono text-xs font-bold">{manualPercentage}%</span>
                        </div>
                        <input 
                          type="range" 
                          min={1} 
                          max={50} 
                          step={1} 
                          value={manualPercentage}
                          onChange={(e) => setManualPercentage(Number(e.target.value))}
                          className="w-full h-2 bg-stone-200 dark:bg-stone-800 rounded-lg appearance-none cursor-pointer accent-brand-500"
                          id="manual-compression-slider"
                        />
                        <div className="flex justify-between text-[10px] font-mono text-stone-400 font-bold">
                          <span>1%</span>
                          <span>25%</span>
                          <span>50%</span>
                        </div>
                        <p className="text-[10px] text-stone-500 dark:text-stone-400 font-normal italic mt-1 leading-relaxed">
                          {t.compressManualNote || (lang === 'ar' ? '* ملاحظة: قد تختلف نسبة الضغط الفعلية قليلاً بناءً على بنية الملف والصور المدمجة فيه.' : '* Note: Actual compression percentage may slightly vary depending on PDF structure and embedded images.')}
                        </p>
                      </div>
                    )}
                  </div>
                </label>
              </div>
            </div>

            {/* Compress trigger button */}
            <div className="mt-auto pt-4 border-t border-dashed border-brand-300">
              <button
                onClick={handleCompress}
                disabled={isProcessing}
                className="w-full bg-brand-500 text-white py-3 rounded-lg font-bold hover:opacity-95 disabled:bg-stone-800 disabled:text-stone-300 disabled:cursor-not-allowed transition-all cursor-pointer text-xs"
                id="compress-action-button"
              >
                {isProcessing ? (
                  <div className="flex flex-col items-center justify-center gap-1.5 py-0.5">
                    <div className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-brand-400 shrink-0" />
                      <span>
                        {progressInfo && progressInfo.total > 0
                          ? lang === 'ar'
                            ? `جاري معالجة الصفحة ${progressInfo.current} من ${progressInfo.total} (${Math.round((progressInfo.current / progressInfo.total) * 100)}%)`
                            : `Processing page ${progressInfo.current} of ${progressInfo.total} (${Math.round((progressInfo.current / progressInfo.total) * 100)}%)`
                          : t.compressingWait}
                      </span>
                    </div>
                    {progressInfo && progressInfo.total > 0 && (
                      <div className="w-full max-w-xs bg-stone-700 h-1.5 rounded-full overflow-hidden">
                        <div 
                          className="bg-brand-400 h-full transition-all duration-200" 
                          style={{ width: `${Math.min(100, Math.round((progressInfo.current / progressInfo.total) * 100))}%` }}
                        />
                      </div>
                    )}
                  </div>
                ) : t.compressButton}
              </button>
            </div>
          </div>
        )}

        {/* Compression Result */}
        {result && (
          <div 
            className={`mt-4 p-4 rounded-lg border flex items-center gap-4 animate-fade-in ${
              theme === 'dark' ? 'bg-stone-950/60 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
            }`} 
            id="compress-result-container"
          >
            <div className="w-16 h-20 bg-gray-200 dark:bg-stone-800 rounded border border-gray-300 dark:border-stone-700 flex items-center justify-center overflow-hidden shrink-0">
              {result.thumbnailUrl ? (
                <img src={result.thumbnailUrl} alt="Compressed PDF First Page" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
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
                {result.savingPercentage > 0 ? (
                  <>
                    <span className="text-[10px] text-stone-500 line-through">{result.originalSize}</span>
                    <span className="text-[10px] text-brand-600 dark:text-brand-400">{result.compressedSize}</span>
                    <span className="text-[9px] bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-400 px-1.5 py-0.5 rounded font-bold">
                      {lang === 'ar' ? `وفرنا ${result.savingPercentage}%` : `Saved ${result.savingPercentage}%`}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] text-brand-600 dark:text-brand-400">{result.compressedSize}</span>
                    <span className="text-[9px] bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 px-1.5 py-0.5 rounded font-bold">
                      {lang === 'ar' ? 'أفضل حجم ممكن' : 'Optimal Size'}
                    </span>
                  </>
                )}
              </div>
              
              <div className="flex gap-2 mt-2.5 items-center">
                <button
                  onClick={triggerDownload}
                  className={`text-[11px] px-3 py-1 border rounded font-bold transition cursor-pointer ${
                    theme === 'dark' ? 'bg-stone-800 border-stone-700 hover:bg-stone-700' : 'bg-[#5a5a40] text-white border-brand-300 hover:opacity-90'
                  }`}
                  id="compressed-download-btn"
                >
                  {t.download}
                </button>
                <ShareIconButton blobUrl={result?.blobUrl} fileName={result?.name || file?.name} customTitle={result?.name || file?.name} className="!py-1 !px-2" />
                <button
                  onClick={triggerOpen}
                  className={`text-[11px] px-3 py-1 border rounded font-bold transition cursor-pointer ${
                    theme === 'dark' ? 'bg-stone-800 border-stone-700 hover:bg-stone-700' : 'bg-white border-brand-300 hover:bg-stone-50 text-stone-700'
                  }`}
                  id="compressed-open-btn"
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
