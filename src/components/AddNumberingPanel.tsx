import React, { useState, useRef, useEffect } from 'react';
import { Upload, FileText, ArrowRight, CheckCircle2, Hash, Sliders, Eye, ChevronLeft, ChevronRight, Type, Check, RefreshCw, Download, Globe } from 'lucide-react';
import { formatBytes, processAndValidatePDF, renderAllPDFPages, generatePDFThumbnail } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile } from '../utils/fileUploadHelper';
import { PDFDocument } from 'pdf-lib';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ToolGuideButton } from './HowToGuideModal';
import { ColorPickerPopover } from './ColorPickerPopover';
import { ShareIconButton } from './ShareModal';

import { saveToVault } from '../utils/savedFilesVault';

interface AddNumberingPanelProps {
  onBack?: (hasWork?: boolean) => void; sharedFile?: File | null;
}

type NumberStyle = 'latin' | 'arabic_indic';

export default function AddNumberingPanel({ onBack, sharedFile }: AddNumberingPanelProps) {
  const { lang, theme } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(1);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);
  
  const [pagesDataUrls, setPagesDataUrls] = useState<string[]>([]);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  
  const [numberStyle, setNumberStyle] = useState<NumberStyle>('latin');
  const [startNumber, setStartNumber] = useState<number>(1);
  const [startPage, setStartPage] = useState<number>(1);
  const [fontSize, setFontSize] = useState<number>(14);
  const [fontColor, setFontColor] = useState<string>('#1c1917');
  const [applyToAll, setApplyToAll] = useState<boolean>(true);
  
  const [xPercent, setXPercent] = useState<number>(50); // Default: Center
  const [yPercent, setYPercent] = useState<number>(93); // Default: Bottom
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [positionType, setPositionType] = useState<string>('bottom-center');

  const positionsList = [
    { id: 'top-right', label: lang === 'ar' ? 'أعلى اليمين' : 'Top Right', x: 90, y: 7 },
    { id: 'top-center', label: lang === 'ar' ? 'أعلى الوسط' : 'Top Center', x: 50, y: 7 },
    { id: 'top-left', label: lang === 'ar' ? 'أعلى اليسار' : 'Top Left', x: 10, y: 7 },
    { id: 'middle-right', label: lang === 'ar' ? 'الهامش الأيمن' : 'Right Margin', x: 95, y: 50 },
    { id: 'custom', label: lang === 'ar' ? 'موضع حر مخصص 🎯' : 'Custom Position 🎯', x: 50, y: 50, isCustom: true },
    { id: 'middle-left', label: lang === 'ar' ? 'الهامش الأيسر' : 'Left Margin', x: 5, y: 50 },
    { id: 'bottom-right', label: lang === 'ar' ? 'أسفل اليمين' : 'Bottom Right', x: 90, y: 93 },
    { id: 'bottom-center', label: lang === 'ar' ? 'أسفل الوسط' : 'Bottom Center', x: 50, y: 93 },
    { id: 'bottom-left', label: lang === 'ar' ? 'أسفل اليسار' : 'Bottom Left', x: 10, y: 93 },
  ];

  const handlePositionTypeChange = (type: string) => {
    setPositionType(type);
    if (type !== 'custom') {
      const found = positionsList.find(p => p.id === type);
      if (found) {
        setXPercent(found.x);
        setYPercent(found.y);
      }
    }
  };
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingCurrent, setLoadingCurrent] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<{
    name: string;
    blobUrl: string;
    thumbnailUrl: string | null;
    size: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processFile(selected);
  };

  const processFile = async (selected: File) => {
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessResult(null);
    setPdfVersion(null);
    setPagesDataUrls([]);
    setActivePageIndex(0);
    setLoadingProgress(0);
    setLoadingCurrent(0);
    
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
      setPdfVersion(result.version);
      
      let maxProgress = 0;
      let progressLocked = false;
      const renderedPages = await renderAllPDFPages(selected, (current, total, pct) => {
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
      });
      
      setPagesDataUrls(renderedPages);
    } catch (err) {
      console.error('Error loading PDF:', err);
      setErrorMsg(lang === 'ar' ? 'فشل قراءة ملف الـ PDF. الرجاء التأكد من سلامة الملف وخلوه من حماية كلمة المرور.' : 'Failed to read PDF. Ensure it is valid and password-free.');
    } finally {
      setIsProcessing(false);
    }
  };

  const toArabicIndic = (num: number) => {
    return String(num).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[parseInt(d)]);
  };

  const formatNumberValue = (num: number) => {
    return numberStyle === 'arabic_indic' ? toArabicIndic(num) : String(num);
  };

  const createTextStampPng = async (text: string, size: number, colorHex: string): Promise<{ pngBytes: Uint8Array; width: number; height: number }> => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas context');

    const scale = 3;
    const fontStr = `bold ${size * scale}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", "Tahoma", sans-serif`;
    ctx.font = fontStr;
    const metrics = ctx.measureText(text);
    const textWidth = Math.ceil(metrics.width);
    const textHeight = Math.ceil(size * scale * 1.35);

    canvas.width = textWidth + 12 * scale;
    canvas.height = textHeight;

    const ctx2 = canvas.getContext('2d')!;
    ctx2.clearRect(0, 0, canvas.width, canvas.height);
    ctx2.font = fontStr;
    ctx2.fillStyle = colorHex;
    ctx2.textBaseline = 'middle';
    ctx2.textAlign = 'center';
    ctx2.fillText(text, canvas.width / 2, canvas.height / 2);

    const pngBlob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());

    return {
      pngBytes,
      width: canvas.width / scale,
      height: canvas.height / scale,
    };
  };

  const handleApplyNumbering = async () => {
    if (!file) return;

    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessResult(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const pages = pdfDoc.getPages();

      for (let i = 0; i < pages.length; i++) {
        if (!applyToAll && i !== activePageIndex) {
          continue;
        }

        if (applyToAll && i < (startPage - 1)) {
          continue;
        }

        const currentPage = pages[i];
        const { width, height } = currentPage.getSize();
        
        let currentNumberVal = startNumber;
        if (applyToAll) {
          currentNumberVal = startNumber + (i - (startPage - 1));
        }
        
        const textToDraw = formatNumberValue(currentNumberVal);
        const pdfFontSize = fontSize;
        
        const { pngBytes, width: stampW, height: stampH } = await createTextStampPng(textToDraw, pdfFontSize, fontColor);
        const embeddedPng = await pdfDoc.embedPng(pngBytes);
        
        const xPoints = (xPercent / 100) * width;
        const yPoints = (1 - (yPercent / 100)) * height;

        const drawX = Math.max(2, Math.min(width - stampW - 2, xPoints - stampW / 2));
        const drawY = Math.max(2, Math.min(height - stampH - 2, yPoints - stampH / 2));

        currentPage.drawImage(embeddedPng, {
          x: drawX,
          y: drawY,
          width: stampW,
          height: stampH,
        });

        if (i % 10 === 0) {
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      const updatedBytes = await pdfDoc.save();
      const blob = new Blob([updatedBytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const finalName = lang === 'ar' ? `${baseName}_مرقم.pdf` : `${baseName}_numbered.pdf`;

      let thumbUrl: string | null = null;
      try {
        const virtualFile = new File([blob], finalName, { type: 'application/pdf' });
        thumbUrl = await generatePDFThumbnail(virtualFile);
      } catch (tErr) {
        console.warn('Thumbnail generation skipped:', tErr);
        thumbUrl = pagesDataUrls[0] || null;
      }

      setSuccessResult({
        name: finalName,
        blobUrl,
        thumbnailUrl: thumbUrl,
        size: formatBytes(blob.size),
      });

      // Save output file to persistent vault
      saveToVault(blob, finalName, 'numbering', 'ترقيم PDF', 'Number PDF');
    } catch (err: any) {
      console.error('Error drawing numbers:', err);
      setErrorMsg(lang === 'ar' ? 'فشل تطبيق الترقيم على ملف الـ PDF.' : 'Failed to apply numbering to PDF.');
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

  const clearFile = () => {
    setFile(null);
    setPagesDataUrls([]);
    setActivePageIndex(0);
    setSuccessResult(null);
    setErrorMsg(null);
    setPdfVersion(null);
    setXPercent(50);
    setYPercent(93);
    setPositionType('bottom-center');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pagesDataUrls.length === 0 || !previewContainerRef.current) return;
    setIsDragging(true);
    setPositionType('custom'); // Dragging automatically switches preset to custom
    updateCoordsFromPointer(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateCoordsFromPointer(e);
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const updateCoordsFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = previewContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    let x = ((clientX - rect.left) / rect.width) * 100;
    let y = ((clientY - rect.top) / rect.height) * 100;
    x = Math.max(0.5, Math.min(99.5, x));
    y = Math.max(0.5, Math.min(99.5, y));
    setXPercent(x);
    setYPercent(y);
  };

  const showBadgeOnCurrentPage = applyToAll ? (activePageIndex >= (startPage - 1)) : true;
  const isRtl = lang === 'ar';

  useEffect(() => {
    if (sharedFile && !file) {
      setFile(sharedFile);
      processFile(sharedFile);
    }
  }, [sharedFile, file]);

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="numbering-panel-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="numbering-header"
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button 
              onClick={() => onBack(Boolean(file || successResult))}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
              }`}
              title={t.back}
            >
              <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
            </button>
          )}
          <h2 className="text-xl font-semibold text-brand-500" id="numbering-title">{t.numberingTitle}</h2>
          <ToolGuideButton toolId="numbering" />
        </div>
        <Hash className="w-5 h-5 text-brand-500" />
      </div>

      <div className="flex-1 p-6 flex flex-col lg:flex-row gap-6 overflow-y-auto">
        {/* Left Side: Parameters Form */}
        <div className="flex-1 flex flex-col gap-4 min-w-[280px]" id="numbering-form-area">
          {/* Error Alert */}
          {errorMsg && (
            <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-semibold" id="numbering-error">
              {errorMsg}
            </div>
          )}

          {/* Upload Dropzone / Immediate Loading */}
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
                if (dropped) void processFile(dropped);
              }}
              className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[140px] flex-1 ${
                theme === 'dark' 
                  ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/70' 
                  : 'border-[#ced5bd] bg-brand-50/50 hover:border-brand-500 hover:bg-brand-100/30'
              }`}
              id="numbering-upload-zone"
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
              <span className="text-sm font-semibold">{t.numberingPlaceholder}</span>
              <span className="text-xs text-stone-400 mt-1">{t.numberingHint}</span>
            </div>
          ) : (
            <div className="space-y-4 flex-1 flex flex-col" id="numbering-settings-scroll">
              {/* Selected File Card */}
              <div className={`border rounded-lg p-3 flex items-center gap-3 shrink-0 ${
                theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-white border-stone-200 shadow-sm'
              }`}>
                <div className="w-9 h-12 bg-white rounded border border-stone-200 shrink-0 flex items-center justify-center shadow-xs overflow-hidden">
                  <FileText className="w-5 h-5 text-brand-500" />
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
                  className="text-xs text-brand-500 hover:text-brand-700 font-bold px-2 py-1 hover:bg-brand-50 rounded transition cursor-pointer shrink-0"
                >
                  {t.changeFile}
                </button>
              </div>

              {/* Choose Numbering Style */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-stone-500 flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-brand-400" />
                  {t.numberStyleLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNumberStyle('latin')}
                    className={`py-2 text-xs rounded-lg border font-bold text-center transition cursor-pointer ${
                      numberStyle === 'latin' 
                        ? 'border-brand-500 bg-brand-50 dark:bg-stone-800 text-brand-500' 
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    {t.numberStyleLatin}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNumberStyle('arabic_indic')}
                    className={`py-2 text-xs rounded-lg border font-bold text-center transition cursor-pointer ${
                      numberStyle === 'arabic_indic' 
                        ? 'border-brand-500 bg-brand-50 dark:bg-stone-800 text-brand-500' 
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    {t.numberStyleIndic}
                  </button>
                </div>
              </div>

              {/* Positions List with Color Picker side by side */}
              <div className={`border rounded-xl p-3.5 space-y-3.5 ${
                theme === 'dark' ? 'bg-stone-950/60 border-stone-800' : 'bg-white border-stone-200 shadow-sm'
              }`} id="numbering-position-and-color">
                <span className="text-xs font-bold flex items-center gap-1.5 border-b pb-2 border-stone-200 dark:border-stone-800">
                  <Sliders className="w-4 h-4 text-brand-500" />
                  {t.positionLabel}
                </span>

                {/* 3x3 Grid for Positions */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    {positionsList.map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => handlePositionTypeChange(pos.id)}
                        className={`py-2 px-1 text-[10px] rounded border font-bold text-center transition cursor-pointer flex flex-col items-center justify-center min-h-[44px] ${
                          positionType === pos.id 
                            ? 'border-brand-500 bg-brand-50 dark:bg-stone-800 text-brand-500 shadow-xs' 
                            : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-800 hover:text-stone-800'
                        }`}
                      >
                        <span>{pos.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color Selector */}
                <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                  <span className="text-[10px] font-bold text-stone-500 block">{t.fontColorLabel}</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { hex: '#1c1917', name: lang === 'ar' ? 'أسود فحمي' : 'Charcoal Black' },
                      { hex: '#2563eb', name: lang === 'ar' ? 'أزرق ملكي' : 'Royal Blue' },
                      { hex: '#dc2626', name: lang === 'ar' ? 'أحمر قاني' : 'Red' },
                      { hex: '#16a34a', name: lang === 'ar' ? 'أخضر داكن' : 'Green' },
                      { hex: '#ea580c', name: lang === 'ar' ? 'برتقالي' : 'Orange' },
                    ].map((color) => (
                      <button
                        key={color.hex}
                        type="button"
                        onClick={() => setFontColor(color.hex)}
                        className="w-7 h-7 rounded-full border border-stone-300 flex items-center justify-center transition scale-95 hover:scale-105 shrink-0 cursor-pointer"
                        style={{ backgroundColor: color.hex }}
                        title={color.name}
                      >
                        {fontColor === color.hex && (
                          <Check className="w-3.5 h-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" />
                        )}
                      </button>
                    ))}
                    <div className="h-5 w-px bg-stone-300 dark:bg-stone-800 mx-1 shrink-0"></div>
                    <ColorPickerPopover 
                      color={fontColor} 
                      onChange={(val) => setFontColor(val)} 
                      lang={lang} 
                      theme={theme} 
                    />
                    <span className="text-[10px] font-mono text-stone-500 uppercase shrink-0 font-bold">{fontColor}</span>
                  </div>
                </div>
              </div>

              {/* Start numbers inputs */}
              <div className={`grid grid-cols-2 gap-3 p-3 rounded-lg border ${
                theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-white border-stone-200 shadow-sm'
              }`}>
                <div>
                  <label className="text-[10px] font-bold text-stone-500 block mb-1">{t.startNumberLabel}</label>
                  <input
                    type="number"
                    min="1"
                    value={startNumber}
                    disabled={isProcessing || !!successResult}
                    onChange={(e) => setStartNumber(Math.max(1, parseInt(e.target.value) || 1))}
                    className={`w-full border rounded px-2.5 py-1 text-xs font-bold focus:outline-brand-500 ${
                      theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-200' : 'bg-white border-stone-300 text-stone-800'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-stone-500 block mb-1">{t.startPageLabel}</label>
                  <input
                    type="number"
                    min="1"
                    max={pageCount}
                    value={startPage}
                    disabled={isProcessing || !!successResult}
                    onChange={(e) => setStartPage(Math.max(1, Math.min(pageCount, parseInt(e.target.value) || 1)))}
                    className={`w-full border rounded px-2.5 py-1 text-xs font-bold focus:outline-brand-500 ${
                      theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-200' : 'bg-white border-stone-300 text-stone-800'
                    }`}
                  />
                </div>
                <div className="col-span-2 pt-2 border-t border-stone-200 dark:border-stone-800">
                  <label className="text-[10px] font-bold text-stone-500 block mb-1">{t.fontSizeLabel}</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="range"
                      min="8"
                      max="48"
                      value={fontSize}
                      disabled={isProcessing || !!successResult}
                      onChange={(e) => setFontSize(parseInt(e.target.value) || 14)}
                      className="w-full h-1 bg-stone-200 dark:bg-stone-800 rounded-lg appearance-none cursor-pointer accent-brand-500"
                    />
                    <span className="text-xs font-bold font-mono shrink-0">{fontSize}pt</span>
                  </div>
                </div>
              </div>

              {/* Application range Choice */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-stone-500 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-brand-400" />
                  {t.rangeLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setApplyToAll(true)}
                    className={`py-2 px-3 text-[10px] rounded-lg border font-bold text-center transition cursor-pointer flex flex-col items-center justify-center ${
                      applyToAll 
                        ? 'border-brand-500 bg-brand-50 dark:bg-stone-800 text-brand-500' 
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span>{t.applyToAll}</span>
                    <span className="text-[9px] font-medium text-stone-500 mt-0.5">{t.applyToAllDesc}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyToAll(false)}
                    className={`py-2 px-3 text-[10px] rounded-lg border font-bold text-center transition cursor-pointer flex flex-col items-center justify-center ${
                      !applyToAll 
                        ? 'border-brand-500 bg-brand-50 dark:bg-stone-800 text-brand-500' 
                        : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span>{t.applyToCurrent}</span>
                    <span className="text-[9px] font-medium text-stone-500 mt-0.5">{t.applyToCurrentDesc}</span>
                  </button>
                </div>
              </div>

              {/* Action trigger button */}
              <div className="pt-2 border-t border-dashed border-stone-200 dark:border-stone-800 mt-auto">
                <button
                  type="button"
                  onClick={handleApplyNumbering}
                  disabled={isProcessing || pagesDataUrls.length === 0}
                  className="w-full bg-brand-500 text-white py-2.5 rounded-lg font-bold hover:bg-brand-600 disabled:bg-stone-200 dark:disabled:bg-stone-800 disabled:text-stone-400 dark:disabled:text-stone-600 disabled:cursor-not-allowed transition-all cursor-pointer text-xs"
                >
                  {isProcessing ? t.generatingWait : t.applyNumberingButton}
                </button>
              </div>
            </div>
          )}

          {/* Success Output */}
          {successResult && (
            <div className="bg-green-50 dark:bg-green-950/20 p-4 rounded-xl border border-green-200 dark:border-green-900/60 flex items-center gap-3.5 animate-scale-up" id="numbering-success">
              <div className="w-12 h-16 bg-white dark:bg-stone-900 rounded border border-green-300 dark:border-green-800 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                {successResult.thumbnailUrl ? (
                  <img src={successResult.thumbnailUrl} alt="Numbered PDF" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="text-[9px] font-bold text-green-600">PDF</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-green-900 dark:text-green-400 truncate" title={successResult.name}>
                  {successResult.name}
                </div>
                <div className="text-[10px] text-green-700 dark:text-green-500 mt-0.5 font-bold">
                  {successResult.size} • {lang === 'ar' ? 'الملف جاهز للتحميل بنجاح!' : 'File is ready for download successfully!'}
                </div>
                <div className="flex gap-2 mt-2 items-center">
                  <button
                    onClick={triggerDownload}
                    className="text-[10px] px-3.5 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition cursor-pointer font-bold flex items-center gap-1 shadow-xs"
                  >
                    <Download className="w-3 h-3" /> {t.download}
                  </button>
                  <ShareIconButton blobUrl={successResult.blobUrl} fileName={successResult.name} customTitle={successResult.name} className="!py-1.5 !px-2.5" />
                  <button
                    onClick={() => setSuccessResult(null)}
                    className="text-[10px] px-3 py-1.5 bg-white dark:bg-stone-800 border border-green-200 dark:border-green-900 text-green-700 dark:text-green-400 rounded-lg hover:bg-green-50 dark:hover:bg-stone-700 transition cursor-pointer font-bold"
                  >
                    {lang === 'ar' ? 'ترقيم مرة أخرى' : 'Number again'}
                  </button>
                  {sharedFile && onBack && (
                    <button
                      onClick={() => onBack()}
                      className="text-[10px] px-3 py-1.5 bg-white dark:bg-stone-800 border border-brand-200 dark:border-brand-900 text-brand-700 dark:text-brand-400 rounded-lg hover:bg-brand-50 dark:hover:bg-stone-700 transition cursor-pointer font-bold flex items-center gap-1"
                    >
                      {lang === 'ar' ? 'إكمال التعديل (العودة)' : 'Continue Editing'}
                      <ArrowRight className="w-3 h-3 rtl:rotate-180" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Smart Interactive Live Preview */}
        <div className="w-full lg:w-[410px] shrink-0 flex flex-col" id="numbering-preview-panel">
          <span className="text-xs font-bold text-stone-500 mb-2 block flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-brand-500" />
            {t.pageBrowserTitle}
          </span>

          <div className={`border rounded-xl p-4 flex flex-col justify-center items-center flex-1 min-h-[460px] ${
            theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-stone-100 border-stone-200'
          }`}>
            {isProcessing && pagesDataUrls.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center p-6">
                <div className="relative w-14 h-14 flex items-center justify-center mb-3">
                  <RefreshCw className="w-7 h-7 text-brand-500 animate-spin" />
                  <span className="absolute text-[9px] font-bold text-brand-600">{loadingProgress}%</span>
                </div>
                <p className="text-xs font-bold text-stone-700 dark:text-stone-300 max-w-xs">
                  {lang === 'ar' ? 'جاري قراءة الملف وتوليد المعاينة...' : 'Reading file and generating preview...'}
                </p>
                <span className="text-[10px] text-stone-400 mt-1 font-mono font-bold">
                  {lang === 'ar' ? `تم تحميل ${loadingCurrent} من ${pageCount} صفحة` : `Loaded ${loadingCurrent} of ${pageCount} pages`}
                </span>
              </div>
            ) : pagesDataUrls.length > 0 ? (
              <div className="flex flex-col items-center w-full gap-3">
                {/* Visual browser helper header */}
                <div className="flex items-center justify-between w-full max-w-[340px] px-1 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 py-1 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setActivePageIndex(p => Math.max(0, p - 1))}
                    disabled={activePageIndex <= 0}
                    className="p-1 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-800 rounded disabled:opacity-30 cursor-pointer"
                    title={t.prevPage}
                  >
                    <ChevronRight className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
                  </button>
                  <span className="text-[10px] font-bold text-stone-500">
                    {lang === 'ar' ? `صفحة ${activePageIndex + 1} ${t.pageBrowserOf} ${pageCount}` : `Page ${activePageIndex + 1} ${t.pageBrowserOf} ${pageCount}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePageIndex(p => Math.min(pageCount - 1, p + 1))}
                    disabled={activePageIndex >= pageCount - 1}
                    className="p-1 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-800 rounded disabled:opacity-30 cursor-pointer"
                    title={t.nextPage}
                  >
                    <ChevronLeft className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {/* Frame Container */}
                <div 
                  ref={previewContainerRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className={`relative rounded-lg shadow-md w-full max-w-[340px] aspect-[1/1.414] overflow-hidden select-none cursor-crosshair transition-all duration-200 ${
                    theme === 'dark'
                      ? 'bg-white border border-stone-300'
                      : 'bg-[#F9F9F7] border border-stone-200'
                  } ${
                    isDragging ? 'shadow-lg ring-2 ring-brand-100 dark:ring-stone-800' : 'hover:border-stone-400'
                  }`}
                  style={{ touchAction: 'none' }}
                >
                  <img 
                    src={pagesDataUrls[activePageIndex]} 
                    alt={`Page ${activePageIndex + 1} Preview`} 
                    className="w-full h-full object-fill pointer-events-none opacity-90 select-none"
                    referrerPolicy="no-referrer"
                  />

                  {/* Dynamic Draggable Number - ABSOLUTELY ONLY TEXT, NO border, NO white container background as explicitly requested */}
                  {showBadgeOnCurrentPage && (
                    <div 
                      className="absolute select-none pointer-events-none transition-all duration-75 font-bold z-20 flex items-center justify-center shrink-0 text-center"
                      style={{
                        left: `${xPercent}%`,
                        top: `${yPercent}%`,
                        fontSize: `${fontSize}px`,
                        color: fontColor,
                        transform: 'translate(-50%, -50%)',
                      }}
                    >
                      {formatNumberValue(applyToAll ? startNumber + (activePageIndex - (startPage - 1)) : startNumber)}
                    </div>
                  )}

                  {/* Soft Drag Handle visual helper */}
                  {showBadgeOnCurrentPage && (
                    <div 
                      className="absolute select-none pointer-events-none h-4 w-4 rounded-full bg-brand-500 border border-white opacity-60 z-10 animate-ping"
                      style={{
                        left: `${xPercent}%`,
                        top: `${yPercent}%`,
                        transform: 'translate(-50%, -50%)',
                      }}
                    />
                  )}
                </div>

                <div className="flex items-center justify-between w-full max-w-[340px] text-[10px] text-stone-500 px-1 font-mono font-bold">
                  <span>{isRtl ? 'عرض:' : 'X:'} {xPercent.toFixed(0)}%</span>
                  <span>{isRtl ? 'ارتفاع:' : 'Y:'} {yPercent.toFixed(0)}%</span>
                </div>
              </div>
            ) : (
              <div className="text-center p-6 flex flex-col items-center justify-center text-stone-400">
                <Eye className="w-10 h-10 mb-2 text-stone-300" />
                <p className="text-xs font-bold">
                  {lang === 'ar' ? 'الرجاء اختيار مستند PDF أولاً لتشغيل المعاينة التفاعلية والترقيم الحر' : 'Please select a PDF document first to enable active preview and position tweaking'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
