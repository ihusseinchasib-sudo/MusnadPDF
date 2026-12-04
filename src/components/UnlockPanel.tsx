import React, { useState, useRef, useEffect } from 'react';
import { Upload, Unlock, Download, Eye, FileText, ArrowRight, CheckCircle2, AlertTriangle, Key, Lock, RefreshCw } from 'lucide-react';
import { formatBytes, createPlaceholderSvg, loadPdfWithFallback } from '../utils/pdfProcessor';
import { extractSingleFileFromChangeEvent, extractFilesFromDropEvent } from '../utils/fileUploadHelper';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ToolGuideButton } from './HowToGuideModal';
import { initPdfWorker } from '../utils/pdfWorkerSetup';
import { saveToVault } from '../utils/savedFilesVault';
import { ResultPreviewModal } from './ResultPreviewModal';

// Configure pdfjs worker
initPdfWorker();

interface UnlockPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

export default function UnlockPanel({ onBack }: UnlockPanelProps) {
  const { lang, theme } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState<string>('');
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [pageCount, setPageCount] = useState<number>(1);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [cryptoPayload, setCryptoPayload] = useState<{
    saltB64: string;
    ivB64: string;
    encryptedB64: string;
    originalName: string;
  } | null>(null);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [result, setResult] = useState<{
    name: string;
    blobUrl: string;
    thumbnailUrl: string | null;
    size: string;
  } | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const handleBackClick = () => {
    if (onBack) onBack(Boolean(file || isProcessing || result));
  };
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processSelectedContainer = async (selected: File) => {
    // Check if the file is an HTML file (or check content if MIME/ext stripped on mobile)
    let isHtml = selected.name.toLowerCase().endsWith('.html') || selected.name.toLowerCase().endsWith('.htm') || selected.type === 'text/html';
    if (!isHtml) {
      try {
        const snippet = await selected.slice(0, 512).text();
        if (snippet.includes('saltB64') || snippet.toLowerCase().includes('<html')) {
          isHtml = true;
        }
      } catch {}
    }
    if (!isHtml) {
      setErrorMsg(
        lang === 'ar' 
          ? 'الرجاء اختيار ملف PDF محمي (بصيغة .html) فقط.' 
          : 'Please choose a protected PDF container (.html file) only.'
      );
      return;
    }
    
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setResult(null);
    setIsLocked(true);
    setPassword('');
    setProgress(null);
    setCryptoPayload(null);

    try {
      const text = await selected.text();
      
      const saltMatch = text.match(/const saltB64 = "([^"]+)";/);
      const ivMatch = text.match(/const ivB64 = "([^"]+)";/);
      const encryptedMatch = text.match(/const encryptedB64 = "([^"]+)";/);

      if (!saltMatch || !ivMatch || !encryptedMatch) {
        throw new Error('Not a valid Musnad protected HTML container');
      }

      // Extract original file name from viewer/header if present
      let originalName = selected.name.replace(/_protected_Musnad\.html$/i, '.pdf')
                                      .replace(/_محمي_Musnad\.html$/i, '.pdf')
                                      .replace(/\.html$/i, '.pdf');
      
      const nameMatch = text.match(/<span class="font-bold text-sm tracking-wide">([^<]+)<\/span>/);
      if (nameMatch && nameMatch[1]) {
        originalName = nameMatch[1].trim();
      }

      setCryptoPayload({
        saltB64: saltMatch[1],
        ivB64: ivMatch[1],
        encryptedB64: encryptedMatch[1],
        originalName
      });

      setFile(selected);
      setThumbnailUrl(createPlaceholderSvg('مغلق'));
    } catch (err) {
      console.error('Error loading PDF container:', err);
      setErrorMsg(
        lang === 'ar' 
          ? 'فشل قراءة ملف الحماية. الرجاء التأكد من أن هذا الملف تم تشفيره بواسطة MusnadPDF.' 
          : 'Failed to read protected file. Please ensure this file was encrypted by MusnadPDF.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processSelectedContainer(selected);
  };

  const handleUnlock = async () => {
    if (!file || !cryptoPayload) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setResult(null);
    setProgress(null);

    try {
      const { saltB64, ivB64, encryptedB64, originalName } = cryptoPayload;

      // Decode base64 to Uint8Array
      const b64ToUint8 = (b64: string) => {
        const binaryString = atob(b64);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        return bytes;
      };

      let decryptedData: ArrayBuffer;
      try {
        const salt = b64ToUint8(saltB64);
        const iv = b64ToUint8(ivB64);
        const encryptedBytes = b64ToUint8(encryptedB64);

        const passwordBytes = new TextEncoder().encode(password);
        const baseKey = await window.crypto.subtle.importKey(
          'raw',
          passwordBytes,
          'PBKDF2',
          false,
          ['deriveKey']
        );

        const derivedKey = await window.crypto.subtle.deriveKey(
          {
            name: 'PBKDF2',
            salt: salt,
            iterations: 100000,
            hash: 'SHA-256'
          },
          baseKey,
          { name: 'AES-GCM', length: 256 },
          false,
          ['decrypt']
        );

        decryptedData = await window.crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: iv },
          derivedKey,
          encryptedBytes
        );
      } catch (authErr: any) {
        console.error('Decryption failed (probably wrong password):', authErr);
        setErrorMsg(
          lang === 'ar' 
            ? 'كلمة المرور المدخلة غير صحيحة. الرجاء التحقق والمحاولة مرة أخرى.' 
            : 'The password entered is incorrect. Please check and try again.'
        );
        setIsProcessing(false);
        return;
      }

      const unlockedBlob = new Blob([decryptedData], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(unlockedBlob);
      
      const baseName = originalName.replace(/\.[^/.]+$/, "");
      const unlockedName = lang === 'ar' ? `${baseName}_مفكوك_الحماية.pdf` : `${baseName}_unlocked.pdf`;
      
      // Render thumbnail & page count from the decrypted pdf
      let thumbUrl = null;
      let totalPages = 1;
      try {
        const pdf = await loadPdfWithFallback({
          data: new Uint8Array(decryptedData),
          cMapUrl: '/cmaps/',
          cMapPacked: true
        });
        totalPages = pdf.numPages;
        setPageCount(totalPages);

        try {
          const page = await pdf.getPage(1);
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          if (context) {
            const scale = 0.5;
            const viewport = page.getViewport({ scale });
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await page.render({ canvasContext: context, viewport: viewport, canvas: canvas }).promise;
            thumbUrl = canvas.toDataURL('image/jpeg', 0.85);
          }
        } catch {
          thumbUrl = createPlaceholderSvg('PDF');
        }
      } catch (err) {
        console.warn('Could not parse decrypted PDF metadata:', err);
        thumbUrl = createPlaceholderSvg('PDF');
      }

      setResult({
        name: unlockedName,
        blobUrl,
        thumbnailUrl: thumbUrl,
        size: formatBytes(decryptedData.byteLength)
      });

      // Save permanently to local vault
      saveToVault(unlockedBlob, unlockedName, 'unlock', 'فك حماية PDF', 'Unlock PDF');

      setSuccessMsg(
        lang === 'ar' 
          ? 'تم فك تشفير الملف بنجاح! تم التخلص من كلمة مرور الفتح وكافة قيود النسخ والطباعة تماماً.' 
          : 'File successfully unlocked! Open password and all copying/printing restrictions have been completely removed.'
      );
    } catch (err: any) {
      console.error('Unlocking error:', err);
      setErrorMsg(
        lang === 'ar' 
          ? 'عذراً، فشل فك قفل الملف بسبب خطأ هيكلي بالملف.' 
          : 'Failed to unlock file due to a structure error inside the document.'
      );
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const canvasToThumb = (name: string) => {
    return createPlaceholderSvg('PDF');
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
    setIsPreviewOpen(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsLocked(false);
    setPassword('');
    setProgress(null);
    setCryptoPayload(null);
  };

  const isRtl = lang === 'ar';

  return (
    <div className="w-full max-w-4xl mx-auto p-4 md:p-6" id="unlock-pdf-workspace-panel">
      {/* Navigation Header */}
      <div className="flex items-center justify-between mb-8 pb-4 border-b border-stone-200 dark:border-stone-800">
        <div className="flex items-center gap-3">
          <button 
            onClick={handleBackClick}
            className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
              theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
            }`}
            title={lang === 'ar' ? 'رجوع' : 'Back'}
          >
            <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
          </button>
          <div>
            <h2 className="text-xl md:text-2xl font-light tracking-wide flex items-center gap-2">
              <Unlock className="w-6 h-6 text-[#556B2F]" />
              <span>{lang === 'ar' ? 'فك قفل ملفات PDF' : 'Unlock PDF File'}</span>
              <ToolGuideButton toolId="unlock" />
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              {lang === 'ar' ? 'إزالة كلمة مرور الفتح وجميع قيود الطباعة والتعديل تماماً وبأمان محلي' : 'Remove open passwords and restrict permissions from PDF files securely'}
            </p>
          </div>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Dropzone/Preview */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {!file && isProcessing ? (
            <div className="border-2 border-dashed border-brand-300 dark:border-stone-800 rounded-3xl p-10 text-center flex flex-col items-center justify-center gap-3">
              <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
              <p className="font-bold text-sm">
                {lang === 'ar' ? 'جاري قراءة وفك حزمة الملف المحمي...' : 'Loading protected file container...'}
              </p>
            </div>
          ) : !file ? (
            <div 
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = extractFilesFromDropEvent(e)[0];
                if (dropped) void processSelectedContainer(dropped);
              }}
              className={`border-2 border-dashed rounded-3xl p-8 md:p-12 text-center transition-all duration-300 cursor-pointer flex flex-col items-center justify-center gap-4 ${
                theme === 'dark' 
                  ? 'border-stone-800 hover:border-[#556B2F] bg-stone-950/40 hover:bg-[#556B2F]/5' 
                  : 'border-brand-300 hover:border-[#556B2F] bg-white hover:bg-[#556B2F]/5 shadow-xs'
              }`}
            >
              <input 
                type="file" 
                ref={fileInputRef}
                onChange={handleFileChange}
                onClick={(e) => e.stopPropagation()}
                accept="text/html,.html,.htm"
                className="hidden"
              />
              <div className="w-16 h-16 rounded-2xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-[#556B2F]">
                <Upload className="w-8 h-8" />
              </div>
              <div>
                <p className="font-bold text-base md:text-lg text-stone-800 dark:text-stone-200">
                  {lang === 'ar' ? 'اضغط هنا لاختيار ملف PDF المحمي (بصيغة .html)' : 'Click here to choose a protected PDF container (.html)'}
                </p>
                <p className="text-xs text-stone-400 mt-1">
                  {lang === 'ar' ? 'أو قم بسحب ملف الـ HTML وإفلاته في هذه المساحة' : 'or drag and drop your HTML file in this space'}
                </p>
              </div>
            </div>
          ) : (
            <div className={`border rounded-3xl p-6 relative flex flex-col sm:flex-row items-center gap-6 ${
              theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-white border-brand-300 shadow-sm'
            }`}>
              <button 
                onClick={clearFile}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-400 dark:text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer transition"
                title={lang === 'ar' ? 'إزالة الملف' : 'Remove File'}
              >
                <RefreshCw className="w-4 h-4" />
              </button>

              <div className="w-28 h-36 bg-stone-100 dark:bg-stone-900 rounded-2xl overflow-hidden flex items-center justify-center border border-stone-200 dark:border-stone-800 relative shrink-0">
                {thumbnailUrl ? (
                  <img src={thumbnailUrl} alt="Thumbnail" className="w-full h-full object-contain" />
                ) : (
                  <FileText className="w-12 h-12 text-stone-300" />
                )}
                {isLocked && (
                  <div className="absolute inset-0 bg-stone-950/60 flex items-center justify-center">
                    <Lock className="w-8 h-8 text-white animate-pulse" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 text-center sm:text-start">
                <h4 className="font-bold text-stone-800 dark:text-stone-100 truncate text-base md:text-lg mb-1">{file.name}</h4>
                <p className="text-xs text-stone-400 flex items-center justify-center sm:justify-start gap-2">
                  <span>{formatBytes(file.size)}</span>
                  <span>•</span>
                  <span>{!isLocked ? `${pageCount} ${lang === 'ar' ? 'صفحات' : 'pages'}` : (lang === 'ar' ? 'ملف مغلق' : 'Locked File')}</span>
                </p>

                {isLocked && (
                  <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 bg-red-500/10 text-red-500 border border-red-500/20 rounded-lg text-xs font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'الملف مشفر ومغلق، يلزم إدخال كلمة المرور' : 'The file is encrypted and locked, password required'}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Progress / Decryption Loader */}
          {progress && (
            <div className={`border rounded-3xl p-6 ${
              theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-white border-brand-300 shadow-sm'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-stone-400 font-semibold">{lang === 'ar' ? 'جاري رسم ومعالجة صفحات المستند بخصوصية كاملة...' : 'Drawing and processing document pages securely...'}</span>
                <span className="text-xs text-[#556B2F] font-bold font-mono">
                  {progress.current} / {progress.total}
                </span>
              </div>
              <div className="w-full bg-stone-200 dark:bg-stone-800 h-2.5 rounded-full overflow-hidden">
                <div 
                  className="bg-[#556B2F] h-2.5 rounded-full transition-all duration-300"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                ></div>
              </div>
            </div>
          )}

          {/* Result Showcase */}
          {result && (
            <div className={`border rounded-3xl p-6 flex flex-col md:flex-row items-center gap-6 animate-fade-in ${
              theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-white border-brand-300 shadow-md'
            }`}>
              <div className="w-24 h-32 bg-stone-100 dark:bg-stone-900 rounded-2xl overflow-hidden flex items-center justify-center border border-stone-200 dark:border-stone-800 shrink-0">
                {result.thumbnailUrl ? (
                  <img src={result.thumbnailUrl} alt="Result Thumbnail" className="w-full h-full object-contain" />
                ) : (
                  <FileText className="w-10 h-10 text-stone-300" />
                )}
              </div>

              <div className="flex-1 min-w-0 text-center md:text-start">
                <div className="flex items-center justify-center md:justify-start gap-1.5 text-xs text-emerald-500 font-bold mb-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تم فك حماية المستند بنجاح' : 'Document unlocked successfully'}</span>
                </div>
                <h4 className="font-bold text-stone-800 dark:text-stone-100 truncate text-base mb-1">{result.name}</h4>
                <p className="text-xs text-stone-400">{result.size}</p>

                <div className="flex flex-wrap gap-3 mt-4 justify-center md:justify-start">
                  <button 
                    onClick={triggerDownload}
                    className="flex items-center gap-1.5 px-5 py-2.5 bg-[#556B2F] hover:bg-[#485b28] text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تحميل الملف مفكوك الحماية' : 'Download Unlocked PDF'}</span>
                  </button>
                  <button 
                    onClick={triggerOpen}
                    className="flex items-center gap-1.5 px-4 py-2.5 border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl text-xs font-bold cursor-pointer transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'فتح ورؤية النتيجة' : 'Open Result'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Feedback Messages */}
          {errorMsg && (
            <div className="p-4 bg-red-500/10 text-red-500 border border-red-500/20 rounded-2xl flex items-start gap-3 text-xs leading-relaxed">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-bold">{lang === 'ar' ? 'تنبيه:' : 'Alert:'}</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          {successMsg && !result && (
            <div className="p-4 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-2xl flex items-start gap-3 text-xs leading-relaxed">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-bold">{lang === 'ar' ? 'معلومات:' : 'Information:'}</p>
                <p className="mt-0.5">{successMsg}</p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Settings Panel */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className={`border rounded-3xl p-6 ${
            theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-white border-brand-300 shadow-sm'
          }`}>
            <h3 className="font-bold text-stone-800 dark:text-stone-100 text-base md:text-lg mb-4 flex items-center gap-2 border-b border-stone-100 dark:border-stone-900 pb-3">
              <Key className="w-5 h-5 text-[#556B2F]" />
              <span>{lang === 'ar' ? 'خطوات فك الحماية' : 'Unlocking Steps'}</span>
            </h3>

            {isLocked ? (
              <div className="flex flex-col gap-5">
                <div>
                  <label className="block text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-2">
                    {lang === 'ar' ? 'أدخل كلمة مرور فتح الملف:' : 'Enter open password:'}
                  </label>
                  <div className="relative">
                    <input 
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={lang === 'ar' ? 'كلمة المرور الحالية للمستند...' : 'Document password...'}
                      className={`w-full pl-10 pr-4 py-3 rounded-xl border focus:outline-none focus:ring-2 focus:ring-[#556B2F]/30 text-sm ${
                        theme === 'dark'
                          ? 'bg-stone-900 border-stone-800 text-white placeholder-stone-600 focus:border-[#556B2F]'
                          : 'bg-stone-50 border-brand-200 text-stone-800 placeholder-stone-400 focus:border-[#556B2F]'
                      }`}
                    />
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-3.5" />
                  </div>
                </div>

                <button
                  onClick={handleUnlock}
                  disabled={!password || isProcessing}
                  className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm shadow-md transition transform active:translate-y-0 flex items-center justify-center gap-2 cursor-pointer ${
                    !password || isProcessing
                      ? 'bg-stone-200 dark:bg-stone-800 text-stone-400 cursor-not-allowed shadow-none'
                      : 'bg-[#556B2F] hover:bg-[#485b28] text-white hover:shadow-lg hover:-translate-y-0.5'
                  }`}
                >
                  <Unlock className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'فك تشفير وإزالة الحماية' : 'Decrypt & Remove Protection'}</span>
                </button>
              </div>
            ) : (
              <div className="text-center py-6 text-stone-400 flex flex-col items-center justify-center gap-3">
                <FileText className="w-12 h-12 text-stone-300 dark:text-stone-800" />
                <p className="text-xs leading-relaxed max-w-xs font-semibold">
                  {file 
                    ? (lang === 'ar' ? 'هذا الملف المختار غير مشفر ولا يحتاج إلى كلمة مرور لفتحه.' : 'This file is not encrypted and doesn\'t require password.')
                    : (lang === 'ar' ? 'الرجاء اختيار ملف PDF محمي أولاً لتتمكن من إدخال كلمة المرور وفك حمايته.' : 'Please choose a locked PDF file first to enter its password and unlock it.')
                  }
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Processing Loader Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 bg-stone-950/60 backdrop-blur-xs z-50 flex flex-col items-center justify-center p-4 animate-fade-in text-center">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center gap-4 animate-scale-in">
            <div className="relative w-16 h-16 flex items-center justify-center">
              {/* Pulsing glow background */}
              <div className="absolute inset-0 rounded-full bg-[#556B2F]/10 animate-ping opacity-30"></div>
              {/* Outer Ring */}
              <div className="absolute inset-0 rounded-full border-4 border-[#556B2F]/10"></div>
              {/* Spinner Ring */}
              <div className="absolute inset-0 rounded-full border-4 border-t-transparent border-[#556B2F] animate-spin"></div>
            </div>
            <div>
              <h3 className="text-lg font-bold text-stone-800 dark:text-stone-100">
                {lang === 'ar' ? 'جاري معالجة وتجهيز الملف...' : 'Processing and preparing file...'}
              </h3>
              <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                {lang === 'ar' 
                  ? 'يتم معالجة وتجهيز ملف الـ PDF محلياً بالكامل لضمان الأمان والخصوصية القصوى، نرجو الانتظار...' 
                  : 'Your PDF file is being processed and prepared locally in your browser to guarantee maximum security. Please wait...'}
              </p>
            </div>
          </div>
        </div>
      )}
      <ResultPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        fileUrl={result?.blobUrl || null}
        fileName={result?.name || ''}
        lang={lang === 'ku' ? 'ar' : lang}
      />
    </div>
  );
}
