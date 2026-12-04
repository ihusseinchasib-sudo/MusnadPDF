import React, { useState, useRef } from 'react';
import { Upload, Flame, Download, FileText, ArrowRight, CheckCircle2, AlertTriangle, ShieldAlert, FileWarning, Save } from 'lucide-react';
import { formatBytes, canvasToArrayBuffer } from '../utils/pdfProcessor';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { initPdfWorker } from '../utils/pdfWorkerSetup';
import { useApp } from '../context/AppContext';

initPdfWorker();
import { ToolGuideButton } from './HowToGuideModal';
import { saveToVault } from '../utils/savedFilesVault';
import {
  extractSingleFileFromChangeEvent,
  extractFilesFromDropEvent,
  isPdfFile,
  readArrayBufferSafely,
  PDF_INPUT_ACCEPT
} from '../utils/fileUploadHelper';

interface DestructPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

export default function DestructPanel({ onBack }: DestructPanelProps) {
  const { lang, theme } = useApp();

  const [file, setFile] = useState<File | null>(null);
  const [fileHandle, setFileHandle] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isValidatingFile, setIsValidatingFile] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
    const [showConfirmStep, setShowConfirmStep] = useState(false);
  const [overwrittenDirectly, setOverwrittenDirectly] = useState(false);
  const [destructedBytesStore, setDestructedBytesStore] = useState<Uint8Array | null>(null);

  const [result, setResult] = useState<{
    name: string;
    blobUrl: string;
    size: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateAndSetSelectedFile = async (selected: File, handle: any | null = null) => {
    setIsValidatingFile(true);
    setErrorMsg(null);
    try {
      const validPdf = await isPdfFile(selected);
      if (!validPdf) {
        setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please choose valid PDF files only.');
        return;
      }
      setFileHandle(handle);
      setFile(selected);
      setErrorMsg(null);
      setResult(null);
      setDestructedBytesStore(null);
      setOverwrittenDirectly(false);
      setShowConfirmStep(false);
    } finally {
      setIsValidatingFile(false);
    }
  };

  // Native file handle picker for direct file overwriting
  const handleSelectFile = async () => {
    setErrorMsg(null);

    if (typeof window !== 'undefined' && 'showOpenFilePicker' in window) {
      try {
        const [handle] = await (window as any).showOpenFilePicker({
          types: [{
            description: 'PDF Files',
            accept: { 'application/pdf': ['.pdf'] }
          }],
          multiple: false
        });
        const selectedFile = await handle.getFile();
        await validateAndSetSelectedFile(selectedFile, handle);
        return;
      } catch (err: any) {
        if (err.name === 'AbortError') return;
        console.warn('Native picker aborted or unsupported, falling back:', err);
      }
    }

    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await validateAndSetSelectedFile(selected, null);
  };

  const handleDestruct = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const originalBuffer = await readArrayBufferSafely(file);
      const originalBytes = new Uint8Array(originalBuffer);

      // Load with PDF.js to render and scramble pages visually
      const loadingTask = pdfjsLib.getDocument({ 
        data: originalBytes,
        cMapUrl: '/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/standard_fonts/'
      });
      const pdf = await loadingTask.promise;
      const numPages = pdf.numPages;

      if (numPages === 0) {
        throw new Error('Could not parse any pages from the file');
      }

      const outDoc = await PDFDocument.create();
      
      // Clean up metadata to remove any trace
      outDoc.setTitle('');
      outDoc.setAuthor('');
      outDoc.setSubject('');
      outDoc.setCreator('');
      outDoc.setProducer('');

      for (let i = 1; i <= numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });
        
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = viewport.width;
        tempCanvas.height = viewport.height;
        const tempCtx = tempCanvas.getContext('2d');
        if (!tempCtx) continue;

        await page.render({
          canvasContext: tempCtx,
          viewport: viewport,
          canvas: tempCanvas
        }).promise;

        const finalCanvas = document.createElement('canvas');
        finalCanvas.width = viewport.width;
        finalCanvas.height = viewport.height;
        const finalCtx = finalCanvas.getContext('2d');
        if (!finalCtx) continue;

        finalCtx.filter = 'grayscale(100%) blur(14px)';
        finalCtx.translate(viewport.width, 0);
        finalCtx.scale(-1, 1);
        finalCtx.drawImage(tempCanvas, 0, 0);

        const pixelCanvas = document.createElement('canvas');
        pixelCanvas.width = Math.max(10, Math.floor(viewport.width / 12));
        pixelCanvas.height = Math.max(10, Math.floor(viewport.height / 12));
        const pixelCtx = pixelCanvas.getContext('2d');
        if (pixelCtx) {
          pixelCtx.imageSmoothingEnabled = false;
          pixelCtx.drawImage(finalCanvas, 0, 0, pixelCanvas.width, pixelCanvas.height);
          finalCtx.filter = 'none';
          finalCtx.clearRect(0, 0, viewport.width, viewport.height);
          finalCtx.imageSmoothingEnabled = false;
          finalCtx.drawImage(pixelCanvas, 0, 0, pixelCanvas.width, pixelCanvas.height, 0, 0, viewport.width, viewport.height);
        }

        finalCtx.fillStyle = 'rgba(100, 100, 100, 0.2)';
        for (let k = 0; k < 12; k++) {
          const rectHeight = Math.random() * 20 + 5;
          const rectY = Math.random() * viewport.height;
          finalCtx.fillRect(0, rectY, viewport.width, rectHeight);
        }

        finalCtx.fillStyle = 'black';
        for (let dot = 0; dot < 80; dot++) {
          const x = Math.random() * viewport.width;
          const y = Math.random() * viewport.height;
          const size = Math.random() * 4 + 2;
          finalCtx.fillRect(x, y, size, size);
        }

        const imageBytes = await canvasToArrayBuffer(finalCanvas, 'image/jpeg', 0.2);
        
        const pdfImg = await outDoc.embedJpg(imageBytes);
        const newPage = outDoc.addPage([viewport.width, viewport.height]);
        newPage.drawImage(pdfImg, {
          x: 0,
          y: 0,
          width: viewport.width,
          height: viewport.height
        });

        finalCanvas.width = 0;
        finalCanvas.height = 0;
        if (page.cleanup) page.cleanup();

        // Yield execution to event loop
        await new Promise((resolve) => setTimeout(resolve, 0));
      }

      const cleanBytes = await outDoc.save();
      let destructedBytes = new Uint8Array(cleanBytes);

      const corruptHeader = new TextEncoder().encode('%BAD-DEAD-1.9\n');
      if (destructedBytes.length > corruptHeader.length) {
        destructedBytes.set(corruptHeader, 0);
      }

      for (let j = 60; j < destructedBytes.length; j++) {
        destructedBytes[j] = destructedBytes[j] ^ 0x9F;
      }

      const targetSize = file.size;
      const currentSize = destructedBytes.length;
      if (currentSize < targetSize) {
        const paddedBytes = new Uint8Array(targetSize);
        paddedBytes.set(destructedBytes, 0);
        for (let p = currentSize; p < targetSize; p++) {
          paddedBytes[p] = Math.floor(Math.random() * 256);
        }
        destructedBytes = paddedBytes;
      }

      setDestructedBytesStore(destructedBytes);

      // Attempt direct in-place file overwrite if file handle is available
      let directWritten = false;
      if (fileHandle) {
        try {
          const options = { mode: 'readwrite' };
          let perm = 'granted';
          if (typeof fileHandle.queryPermission === 'function') {
            perm = await fileHandle.queryPermission(options);
            if (perm !== 'granted' && typeof fileHandle.requestPermission === 'function') {
              perm = await fileHandle.requestPermission(options);
            }
          }
          if (perm === 'granted') {
            const writable = await fileHandle.createWritable();
            await writable.write(destructedBytes);
            await writable.close();
            directWritten = true;
          }
        } catch (wErr) {
          console.warn('Direct file handle overwrite notice:', wErr);
        }
      }

      setOverwrittenDirectly(directWritten);

      const finalBlob = new Blob([destructedBytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(finalBlob);

      setResult({
        name: file.name,
        blobUrl,
        size: formatBytes(finalBlob.size),
      });

      // Save permanently to local vault
      saveToVault(finalBlob, `destructed_${file.name}`, 'destruct', 'إتلاف وتطهير PDF', 'Destruct PDF');

    } catch (err: any) {
      console.error('Destruction failed:', err);
      setErrorMsg(lang === 'ar' 
        ? 'حدث خطأ غير متوقع أثناء إتلاف وتدمير ملف الـ PDF.' 
        : 'An unexpected error occurred during PDF destruction.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveAndOverwrite = async () => {
    if (!result || !destructedBytesStore) return;
    
    if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
      try {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: result.name,
          types: [{
            description: 'PDF Files',
            accept: { 'application/pdf': ['.pdf'] }
          }]
        });
        const writable = await handle.createWritable();
        await writable.write(destructedBytesStore);
        await writable.close();
        setOverwrittenDirectly(true);
        return;
      } catch (err: any) {
        if (err.name === 'AbortError') return;
        console.warn('Save file picker failed:', err);
      }
    }

    triggerDownload();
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

  const clearFile = () => {
    setFile(null);
    setFileHandle(null);
    setResult(null);
    setErrorMsg(null);
    setDestructedBytesStore(null);
    setOverwrittenDirectly(false);
    setShowConfirmStep(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = extractFilesFromDropEvent(e);
    if (dropped.length > 0) {
      await validateAndSetSelectedFile(dropped[0], null);
    }
  };

  return (
    <div className={`p-6 sm:p-8 rounded-3xl border transition-all duration-300 ${
      theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-300 shadow-xl'
    }`} id="destruct-panel-container">
      
      {/* Header */}
      <div className="flex items-center justify-between mb-8 pb-4 border-b border-stone-200 dark:border-stone-800">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onBack ? onBack(Boolean(file || isProcessing || result)) : undefined}
            className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
              theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500 hover:text-brand-600'
            }`}
          >
            <ArrowRight className={`w-5 h-5 ${lang === 'ar' ? '' : 'rotate-180'}`} />
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <Flame className="w-6 h-6 text-red-500 animate-bounce" />
              <span>{lang === 'ar' ? 'إتلاف ملف PDF الأصلي' : 'Destruct Original PDF File'}</span>
              <ToolGuideButton toolId="destruct" />
            </h2>
            <p className="text-xs text-stone-400 mt-1">
              {lang === 'ar' 
                ? 'تدمير وإتلاف الملف الأصلي نفسه حرفياً على جهازك دون إبقاء أي نسخة صالحة.' 
                : 'Literally destructing and corrupting the original file itself on your disk.'}
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-3 animate-fade-in">
          <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-red-500">{lang === 'ar' ? 'تنبيه:' : 'Warning:'}</h4>
            <p className="text-xs text-stone-400 mt-1">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* 1. Disclaimer Section */}
      <div className={`mb-6 p-5 border rounded-2xl flex flex-col gap-4 ${
        theme === 'dark' ? 'bg-red-950/20 border-red-900/40' : 'bg-red-50 border-red-200'
      }`} id="destruct-disclaimer-card">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 text-red-500 shrink-0 mt-0.5" />
          <div className="text-right">
            <h4 className="text-sm font-bold text-red-700 dark:text-red-400">
              {lang === 'ar' ? 'إقرار وتوضيح أمني حول الإتلاف المباشر للملف الأصلي' : 'Security Clarification on Direct File Destruction'}
            </h4>
            <p className="text-xs text-stone-700 dark:text-stone-300 mt-1.5 leading-relaxed font-semibold">
              {lang === 'ar' 
                ? 'ملاحظة وتوضيح للمستخدم: تتيح لك هذه الأداة إتلاف وتدمير الملف الأصلي نفسه حرفياً على جهازك دون إبقاء أي نسخة صالحة. سيتم استبدال البيانات الداخلية للملف الأصلي وقفل بنيته برمجياً في مكانه لإتلافه نهائياً.' 
                : 'User Clarification: This tool destructs and corrupts the original file itself directly on your device without leaving a valid copy. The original file content and binary structure will be overwritten in-place.'}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">
              {lang === 'ar' 
                ? 'إخلاء مسؤولية: لا يمكن إتلاف الملف الأصلي إلا بموافقة المستخدم التامة وتحمله الكامل لكافة العواقب الأمنية والقانونية الناتجة عن تدمير المستند.' 
                : 'Disclaimer: Destruction is only executed upon full user confirmation. The user assumes full responsibility for corrupting the document.'}
            </p>
          </div>
        </div>

        
      </div>

      {/* 2. File Uploading & Controls Workspace */}
      {!file && isValidatingFile ? (
        <div className={`border-2 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center text-center min-h-[220px] gap-4 ${
          theme === 'dark' ? 'border-red-900/40 bg-stone-950/20' : 'border-red-300 bg-red-50/10'
        }`}>
          <div className="w-10 h-10 border-4 border-red-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-bold text-stone-700 dark:text-stone-200">
            {lang === 'ar' ? 'جاري قراءة وفحص ملف الـ PDF...' : 'Reading and verifying PDF file...'}
          </p>
        </div>
      ) : !file ? (
        <div 
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={handleSelectFile}
          className={`border-2 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center text-center transition-all duration-300 min-h-[220px] ${
            theme === 'dark'
                ? 'border-red-900/40 hover:border-red-500 bg-stone-950/20 hover:bg-stone-950/40 cursor-pointer'
                : 'border-red-300 hover:border-red-500 bg-red-50/10 hover:bg-red-50/30 cursor-pointer'
          }`}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            onClick={(e) => e.stopPropagation()}
            className="hidden" 
            accept={PDF_INPUT_ACCEPT}
            disabled={false}
          />
          <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 ${
            'bg-red-500/10 text-red-500'
          }`}>
            <Upload className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-stone-800 dark:text-stone-200">
            {lang === 'ar' ? 'اختر أو اسحب ملف PDF الأصلي المراد إتلافه' : 'Select or Drag Original PDF to Destruct'}
          </h3>
          <p className="text-xs text-stone-400 mt-2 max-w-sm">
                      </p>
        </div>
      ) : !result ? (
        <div className="flex flex-col gap-6 animate-fade-in">
          <div className={`p-6 border rounded-3xl flex flex-col sm:flex-row items-center gap-4 justify-between ${
            theme === 'dark' ? 'bg-stone-950/30 border-stone-800' : 'bg-stone-50 border-stone-200'
          }`}>
            <div className="flex items-center gap-3.5 w-full">
              <div className="w-12 h-16 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center justify-center text-red-500 shrink-0 shadow-xs animate-pulse">
                <FileText className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1 text-right rtl:text-right">
                <h4 className="text-sm font-bold text-stone-800 dark:text-stone-100 truncate">{file.name}</h4>
                <p className="text-xs text-stone-400 mt-1 font-mono">{formatBytes(file.size)}</p>
                {fileHandle ? (
                  <span className="inline-block mt-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                    {lang === 'ar' ? '✓ مقبض الملف مباشر (كتابة فوق الملف الأصلي)' : '✓ Direct file handle ready (in-place overwrite)'}
                  </span>
                ) : (
                  <span className="inline-block mt-1 text-[10px] font-bold text-stone-500 bg-stone-200 dark:bg-stone-800 px-2 py-0.5 rounded-md">
                    {lang === 'ar' ? 'سيتم تطبيق الإتلاف المباشر واستبدال الملف الأصلي' : 'Direct destruction & overwrite ready'}
                  </span>
                )}
              </div>
            </div>
            
            <button 
              onClick={clearFile}
              className={`px-4 py-2 text-xs font-bold rounded-xl border border-stone-300 dark:border-stone-800 text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer w-full sm:w-auto shrink-0`}
            >
              {lang === 'ar' ? 'تغيير الملف' : 'Change File'}
            </button>
          </div>

          {!showConfirmStep ? (
            <button
              onClick={() => setShowConfirmStep(true)}
              className="w-full py-4.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-2xl shadow-lg hover:shadow-xl transition cursor-pointer flex items-center justify-center gap-2 animate-pulse"
            >
              <Flame className="w-5 h-5 fill-current" />
              <span>{lang === 'ar' ? 'البدء في إتلاف وتدمير الملف الأصلي' : 'Begin Destructing Original File'}</span>
            </button>
          ) : (
            <div className="space-y-3 bg-red-500/10 border border-red-500/30 p-5 rounded-2xl animate-fade-in text-center">
              <p className="text-xs font-bold text-red-600 dark:text-red-400 mb-2 leading-relaxed">
                {lang === 'ar' 
                  ? '⚠️ هل أنت متأكد تماماً من إتلاف وتدمير الملف الأصلي نفسه؟ هذه العملية ستقوم بكتابة بيانات تالفة فوق الملف الأصلي مباشرة ولن تتمكن من استعادته بعد الآن.' 
                  : '⚠️ Are you completely sure you want to destruct the original file itself? This will overwrite corrupted binary data over the original file and cannot be undone.'}
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={handleDestruct}
                  className="flex-1 py-3.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-md transition cursor-pointer flex items-center justify-center gap-1.5 text-xs"
                >
                  <Flame className="w-4 h-4 fill-current animate-pulse" />
                  <span>{lang === 'ar' ? 'نعم، متأكد تماماً - ابدأ إتلاف الملف الأصلي الآن' : 'Yes, completely sure - Destruct original file now'}</span>
                </button>
                <button
                  onClick={() => setShowConfirmStep(false)}
                  className={`px-6 py-3.5 text-xs font-bold rounded-xl border border-stone-300 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer`}
                >
                  {lang === 'ar' ? 'إلغاء والتراجع' : 'Cancel & Go Back'}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        // Destruction Completed Card
        <div className="flex flex-col gap-6 animate-fade-in">
          <div className="p-6 border border-red-500/30 bg-red-500/5 rounded-3xl flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 bg-red-600 text-white rounded-2xl flex items-center justify-center shadow-lg animate-bounce">
              <Flame className="w-9 h-9" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-red-600 dark:text-red-400">
                {lang === 'ar' ? 'تم إتلاف وتدمير الملف الأصلي نفسه بنجاح!' : 'Original File Successfully Destructed & Corrupted!'}
              </h3>
              
              <div className={`mt-3 p-3.5 rounded-2xl border text-xs leading-relaxed max-w-md ${
                overwrittenDirectly
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
              }`}>
                <div className="flex items-start gap-2 text-right rtl:text-right ltr:text-left">
                  {overwrittenDirectly ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-bold">
                      {overwrittenDirectly
                        ? (lang === 'ar' ? 'تمت الكتابة فوق الملف الأصلي نفسه مباشرة على القرص.' : 'Directly overwritten onto the original file on disk.')
                        : (lang === 'ar' ? 'توضيح هام حول إتلاف الملف الأصلي على جهازك:' : 'Important note on overwriting original file:')}
                    </p>
                    <p className="mt-1 text-[11px] opacity-90">
                      {overwrittenDirectly
                        ? (lang === 'ar' 
                            ? 'تم تشويه وتدمير محتوى الملف الأصلي في مكانه فورياً. أصبح الملف الأصلي على جهازك تالفاً بالكامل الآن ولا يمكن فتحه أو استرجاعه.' 
                            : 'The original file content and binary stream were overwritten in-place. The original file on your drive is now corrupted and unrecoverable.')
                        : (lang === 'ar' 
                            ? 'تم تجهيز البيانات التالفة للملف. اضغط على زر "استبدال وإتلاف الملف الأصلي" بالأسفل واختر الملف الأصلي لاستبداله وإتلافه حرفياً على جهازك دون إبقاء نسخة ثانية.' 
                            : 'Corrupted data is ready. Click "Save & Overwrite Original File" below and confirm replacing the original file on your device to destroy it directly.')}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className={`w-full max-w-md border rounded-2xl p-4 flex items-center gap-3 justify-between ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
            }`}>
              <div className="min-w-0 flex-1 flex items-center gap-3">
                <FileWarning className="w-6 h-6 text-red-500 shrink-0" />
                <div className="truncate text-right rtl:text-right">
                  <h4 className="text-xs font-bold text-stone-800 dark:text-stone-200 truncate">{result.name}</h4>
                  <p className="text-[10px] text-stone-400 mt-0.5">{lang === 'ar' ? 'حجم البيانات المتلفة المطابقة:' : 'Destructed Data Size:'} {result.size}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 w-full max-w-md">
              <button
                onClick={handleSaveAndOverwrite}
                className="py-3.5 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white shadow-md cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{lang === 'ar' ? 'استبدال وإتلاف الملف الأصلي على الجهاز' : 'Save & Overwrite Original File'}</span>
              </button>
            </div>

            <button 
              onClick={clearFile}
              className="text-xs text-stone-500 font-bold hover:underline cursor-pointer mt-2"
            >
              {lang === 'ar' ? 'إتلاف ملف آخر' : 'Destruct another file'}
            </button>
          </div>
        </div>
      )}

      {/* Processing Loader Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 bg-stone-950/60 backdrop-blur-xs z-50 flex flex-col items-center justify-center p-4 animate-fade-in text-center">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center gap-4 animate-scale-in">
            <div className="relative w-16 h-16 flex items-center justify-center animate-spin">
              <div className="absolute inset-0 rounded-full bg-red-500/10 animate-ping opacity-30"></div>
              <div className="absolute inset-0 rounded-full border-4 border-red-500/10"></div>
              <div className="absolute inset-0 rounded-full border-4 border-t-transparent border-red-500"></div>
            </div>
            <div>
              <h3 className="text-lg font-bold text-red-600">
                {lang === 'ar' ? 'جاري تدمير وإتلاف الملف الأصلي...' : 'Shredding & overwriting original file...'}
              </h3>
              <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                {lang === 'ar' 
                  ? 'يتم تعمية النصوص وتشويه الصفحات بصرياً وحقن البيانات الصامتة في الملف الأصلي، نرجو الانتظار...' 
                  : 'Flipping layouts, blurring pages, overwriting binary stream locally. Please wait...'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
