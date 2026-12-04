import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  FileText, 
  ArrowRight, 
  CheckCircle2, 
  PenTool, 
  Sliders, 
  Eye, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  RefreshCw, 
  Download, 
  Eraser, 
  Maximize2, 
  Layers, 
  X,
  Info
} from 'lucide-react';
import { formatBytes, processAndValidatePDF, renderAllPDFPages, canvasToArrayBuffer } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile } from '../utils/fileUploadHelper';
import { PDFDocument, rgb } from 'pdf-lib';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';

import { saveToVault } from '../utils/savedFilesVault';

interface AddSignaturePanelProps {
  onBack?: (hasWork?: boolean) => void;
}

export default function AddSignaturePanel({ onBack }: AddSignaturePanelProps) {
  const { lang, theme, isRtl } = useApp();
  const t = PANEL_TRANSLATIONS[lang];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // File States
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(1);
  const [pdfVersion, setPdfVersion] = useState<string | null>(null);
  const [pagesDataUrls, setPagesDataUrls] = useState<string[]>([]);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);

  // Signature Canvas Drawing States
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState<string>('#000080'); // Navy Blue by default
  const [brushWidth, setBrushWidth] = useState<number>(3);
  const [isCanvasEmpty, setIsCanvasEmpty] = useState<boolean>(true);

  // Position & Dimension States (percentages/sizes)
  const [sigX, setSigX] = useState<number>(40); // 0-100%
  const [sigY, setSigY] = useState<number>(75); // 0-100% from top
  const [sigWidth, setSigWidth] = useState<number>(150); // px
  const [sigHeight, setSigHeight] = useState<number>(75); // px
  const [applyToAll, setApplyToAll] = useState<boolean>(false); // default apply to active page

  // Dragging states on preview
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const [isDraggingSignature, setIsDraggingSignature] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0, initialX: 0, initialY: 0 });

  // Processing & Success States
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingCurrent, setLoadingCurrent] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<{
    name: string;
    blobUrl: string;
    size: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Color options for drawing brush
  const brushColors = [
    { value: '#000000', label: lang === 'ar' ? 'أسود' : lang === 'fa' ? 'مشکی' : 'Black' },
    { value: '#000080', label: lang === 'ar' ? 'أزرق داكن' : lang === 'fa' ? 'سرمه‌ای' : 'Navy' },
    { value: '#0000FF', label: lang === 'ar' ? 'أزرق زاهٍ' : lang === 'fa' ? 'آبی' : 'Blue' },
    { value: '#FF0000', label: lang === 'ar' ? 'أحمر' : lang === 'fa' ? 'قرمز' : 'Red' },
    { value: '#008000', label: lang === 'ar' ? 'أخضر' : lang === 'fa' ? 'سبز' : 'Green' }
  ];

  // Initialize and clear canvas drawing
  useEffect(() => {
    if (canvasRef.current) {
      clearCanvas();
    }
  }, [file]); // Reset when file changes

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Fill white background optionally or keep transparent
    ctx.fillStyle = 'rgba(255, 255, 255, 0)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setIsCanvasEmpty(true);
  };

  // Drawing mouse handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    setIsCanvasEmpty(false);

    const pos = getEventPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pos = getEventPos(e, canvas);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    
    // Prevent scrolling on touch screens
    if (e.cancelable) {
      e.preventDefault();
    }
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const getEventPos = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) {
      if (e.touches.length === 0) return { x: 0, y: 0 };
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }
  };

  // Dragging Signature handlers on Preview Page
  const startDraggingSig = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setIsDraggingSignature(true);
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    setDragStart({
      x: clientX,
      y: clientY,
      initialX: sigX,
      initialY: sigY
    });
  };

  const dragSig = (e: MouseEvent | TouchEvent) => {
    if (!isDraggingSignature || !previewContainerRef.current) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const rect = previewContainerRef.current.getBoundingClientRect();
    const dx = clientX - dragStart.x;
    const dy = clientY - dragStart.y;

    // Convert pixels to percentage of the container size
    const pctDx = (dx / rect.width) * 100;
    const pctDy = (dy / rect.height) * 100;

    let newX = Math.min(Math.max(0, dragStart.initialX + pctDx), 100);
    let newY = Math.min(Math.max(0, dragStart.initialY + pctDy), 100);

    setSigX(parseFloat(newX.toFixed(2)));
    setSigY(parseFloat(newY.toFixed(2)));
  };

  const stopDraggingSig = () => {
    setIsDraggingSignature(false);
  };

  useEffect(() => {
    if (isDraggingSignature) {
      window.addEventListener('mousemove', dragSig);
      window.addEventListener('mouseup', stopDraggingSig);
      window.addEventListener('touchmove', dragSig, { passive: false });
      window.addEventListener('touchend', stopDraggingSig);
    }
    return () => {
      window.removeEventListener('mousemove', dragSig);
      window.removeEventListener('mouseup', stopDraggingSig);
      window.removeEventListener('touchmove', dragSig);
      window.removeEventListener('touchend', stopDraggingSig);
    };
  }, [isDraggingSignature, dragStart, sigX, sigY]);

  // File Upload Handlers
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processFile(selected);
  };

  const processFile = async (selected: File) => {
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessResult(null);
    setPagesDataUrls([]);
    setActivePageIndex(0);
    setLoadingProgress(0);
    setLoadingCurrent(0);
    
    try {
      const valid = await isPdfFile(selected);
      if (!valid) {
        setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : lang === 'fa' ? 'لطفاً فقط یک فایل معتبر PDF انتخاب کنید.' : 'Please choose a valid PDF file only.');
        setIsProcessing(false);
        return;
      }

      const result = await processAndValidatePDF(selected);
      if (!result.valid) {
        setErrorMsg(result.error || (lang === 'ar' ? 'عذراً، هذا الملف محمي أو تالف.' : lang === 'fa' ? 'متأسفانه این فایل محافظت‌شده یا خراب است.' : 'Sorry, this file is protected or corrupted.'));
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
      setErrorMsg(lang === 'ar' ? 'فشل قراءة ملف الـ PDF. الرجاء التأكد من سلامة الملف.' : lang === 'fa' ? 'خواندن فایل PDF ناموفق بود. از خراب نبودن فایل مطمئن شوید.' : 'Failed to read PDF. Ensure the file is not corrupted.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Signature Embedding and pdf-lib output
  const handleApplySignature = async () => {
    if (!file) return;
    if (isCanvasEmpty || !canvasRef.current) {
      setErrorMsg(lang === 'ar' ? 'الرجاء رسم توقيع أولاً في مستطيل التوقيع.' : lang === 'fa' ? 'لطفاً ابتدا امضای خود را در کادر رسم کنید.' : 'Please draw a signature first on the pad.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessResult(null);

    try {
      const canvas = canvasRef.current;
      const pngBytes = await canvasToArrayBuffer(canvas, 'image/png');

      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      
      const sigImage = await pdfDoc.embedPng(pngBytes);
      const pages = pdfDoc.getPages();

      // We determine where to draw the signature on pages
      const targetIndices = applyToAll ? pages.map((_, idx) => idx) : [activePageIndex];

      targetIndices.forEach((index) => {
        const page = pages[index];
        const { width: pageWidth, height: pageHeight } = page.getSize();

        // Convert page scale from HTML preview layout
        // SigX is percentage of container width
        // SigY is percentage of container height from top. PDF-lib uses bottom-left as (0,0)
        // Convert width & height based on relative percentages to maintain visual integrity
        const absoluteWidth = (sigWidth / 400) * pageWidth; // Assumed preview width reference is 400px
        const absoluteHeight = (sigHeight / 400) * pageWidth; // Proportional scaling
        
        const xPos = (sigX / 100) * pageWidth;
        // pdf-lib origin is bottom-left, signature Y is top-down percent
        const yPos = pageHeight - ((sigY / 100) * pageHeight) - absoluteHeight;

        page.drawImage(sigImage, {
          x: xPos,
          y: yPos,
          width: absoluteWidth,
          height: absoluteHeight
        });
      });

      const pdfBytes = await pdfDoc.save();
      const signedBlob = new Blob([pdfBytes], { type: 'application/pdf' });
      const signedBlobUrl = URL.createObjectURL(signedBlob);

      const resultName = `${file.name.replace('.pdf', '')}_signed.pdf`;
      setSuccessResult({
        name: resultName,
        blobUrl: signedBlobUrl,
        size: formatBytes(signedBlob.size)
      });

      // Save output file to persistent vault
      saveToVault(signedBlob, resultName, 'signature', 'توقيع PDF', 'Sign PDF');
    } catch (err) {
      console.error('Error embedding signature:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ أثناء تطبيق التوقيع على الملف.' : lang === 'fa' ? 'خطایی در هنگام اعمال امضا روی فایل رخ داد.' : 'An error occurred while embedding signature.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="add-signature-panel-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header section */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="signature-header"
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
          <h2 className="text-xl font-semibold text-brand-500" id="signature-panel-title">
            {lang === 'ar' ? 'إضافة توقيع على ملف PDF' : lang === 'fa' ? 'افزودن امضا به PDF' : 'Add Signature to PDF'}
          </h2>
          <ToolGuideButton toolId="signature" />
        </div>
        <PenTool className="w-5 h-5 text-brand-500" />
      </div>

      <div className="flex-1 p-6 flex flex-col overflow-y-auto" id="signature-content-body">
        {errorMsg && (
          <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-semibold mb-4" id="signature-error">
            {errorMsg}
          </div>
        )}

        {/* Step 1: Upload File */}
        {!file && !isProcessing && (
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
            id="signature-dropzone"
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
            <span className="text-sm font-semibold">
              {lang === 'ar' ? 'اختر ملف الـ PDF المراد توقيعه' : 'Choose PDF file to sign'}
            </span>
            <span className="text-xs text-stone-400 mt-1">
              {lang === 'ar' ? 'اسحب الملف هنا أو اضغط لتصفحه من جهازك.' : 'Drag and drop your file here or click to browse.'}
            </span>
          </div>
        )}

        {/* Loading overlay during rendering/processing */}
        {isProcessing && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
            <div className="text-center">
              <p className="font-bold text-sm">
                {lang === 'ar' ? 'جاري معالجة وتجهيز ملف الـ PDF...' : 'Processing and preparing PDF...'}
              </p>
              {loadingProgress > 0 && (
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 font-semibold">
                  {lang === 'ar' ? `جاري معالجة صفحة ${loadingCurrent} من ${pageCount}...` : `Rendering page ${loadingCurrent} of ${pageCount}...`} ({loadingProgress}%)
                </p>
              )}
            </div>
            <div className="w-64 h-2 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden mt-1">
              <div className="h-full bg-brand-500 transition-all duration-300" style={{ width: `${loadingProgress || 20}%` }}></div>
            </div>
          </div>
        )}

      {/* Step 2: Main Workspace - Signature drawing and placement */}
      {file && pagesDataUrls.length > 0 && !isProcessing && !successResult && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="signature-workspace">
          
          {/* Left Column: Interactive Page Preview (Col 1-7) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                {lang === 'ar' ? 'معاينة مكان التوقيع' : 'Signature Position Preview'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={activePageIndex === 0}
                  onClick={() => setActivePageIndex(p => Math.max(0, p - 1))}
                  className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold">
                  {lang === 'ar' ? `صفحة ${activePageIndex + 1} من ${pageCount}` : `Page ${activePageIndex + 1} of ${pageCount}`}
                </span>
                <button
                  disabled={activePageIndex === pageCount - 1}
                  onClick={() => setActivePageIndex(p => Math.min(pageCount - 1, p + 1))}
                  className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Target Page Canvas Wrapper */}
            <div 
              ref={previewContainerRef}
              className={`relative rounded-2xl overflow-hidden flex items-center justify-center max-w-md mx-auto w-full aspect-[3/4] shadow-inner select-none cursor-crosshair ${
                theme === 'dark' ? 'bg-stone-950 border border-stone-800' : 'bg-[#F9F9F7] border border-stone-200'
              }`}
              style={{ maxHeight: '550px' }}
            >
              {/* PDF Page Image */}
              <img 
                src={pagesDataUrls[activePageIndex]} 
                alt="PDF page render" 
                className="w-full h-full object-contain pointer-events-none"
              />

              {/* Draggable & Resizable Signature overlay */}
              <div
                onMouseDown={startDraggingSig}
                onTouchStart={startDraggingSig}
                className="absolute border-2 border-dashed border-brand-500 bg-brand-500/10 cursor-move flex items-center justify-center select-none shadow-md group"
                style={{
                  left: `${sigX}%`,
                  top: `${sigY}%`,
                  width: `${sigWidth}px`,
                  height: `${sigHeight}px`,
                  maxWidth: '90%',
                  maxHeight: '90%',
                  transform: 'translate(-50%, -50%)',
                  touchAction: 'none'
                }}
              >
                {!isCanvasEmpty && canvasRef.current ? (
                  <img 
                    src={canvasRef.current.toDataURL('image/png')} 
                    alt="Signature" 
                    className="w-full h-full object-contain pointer-events-none p-1"
                  />
                ) : (
                  <span className="text-[10px] text-brand-500 dark:text-brand-400 font-bold text-center p-2 leading-none">
                    {lang === 'ar' ? 'اسحب التوقيع هنا' : 'Drag Signature Here'}
                  </span>
                )}

                {/* Corner indicator */}
                <div className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-brand-500 rounded-full"></div>
                <div className="absolute -top-1 -left-1 w-2.5 h-2.5 bg-brand-500 rounded-full"></div>
              </div>
            </div>

            {/* Help tip */}
            <p className="text-[11px] text-center text-stone-400 flex items-center justify-center gap-1.5 leading-normal">
              <Info className="w-3.5 h-3.5 text-brand-500 shrink-0" />
              <span>
                {lang === 'ar' ? 'يمكنك سحب مربع التوقيع داخل الصفحة بالماوس أو الإصبع لتعديل موقعه.' : 'You can drag the signature box inside the page with mouse or finger to change position.'}
              </span>
            </p>
          </div>

          {/* Right Column: Signature Drawing Pad & Controls (Col 8-12) */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            
            {/* Drawing Pad Section */}
            <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-500 flex items-center gap-1">
                  <PenTool className="w-3.5 h-3.5" />
                  {lang === 'ar' ? 'ارسم توقيعك هنا' : 'Draw your signature here'}
                </span>
                <button
                  onClick={clearCanvas}
                  className="text-xs font-bold text-red-500 hover:text-red-600 transition flex items-center gap-1 cursor-pointer"
                  title={lang === 'ar' ? 'مسح التوقيع البدء من جديد' : 'Clear and draw again'}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'مسح' : 'Clear'}</span>
                </button>
              </div>

              {/* Drawing Pad Area */}
              <canvas
                ref={canvasRef}
                width={380}
                height={160}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="w-full bg-white border border-stone-200 dark:border-stone-800 rounded-xl cursor-crosshair shadow-inner"
                style={{ height: '160px', touchAction: 'none' }}
              />

              {/* Brush Settings */}
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-stone-200/55 dark:border-stone-800/55">
                <div>
                  <span className="text-[11px] text-stone-400 block mb-1">
                    {lang === 'ar' ? 'لون قلم التوقيع:' : 'Brush Color:'}
                  </span>
                  <div className="flex gap-1.5 flex-wrap">
                    {brushColors.map((color) => (
                      <button
                        key={color.value}
                        onClick={() => setBrushColor(color.value)}
                        className={`w-6 h-6 rounded-full border transition-all ${
                          brushColor === color.value 
                            ? 'scale-110 ring-2 ring-brand-500' 
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: color.value }}
                        title={color.label}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-stone-400 flex justify-between mb-1">
                    <span>{lang === 'ar' ? 'سمك الخط:' : 'Brush Stroke:'}</span>
                    <span className="font-mono font-bold text-stone-500">{brushWidth}px</span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    value={brushWidth}
                    onChange={(e) => setBrushWidth(parseInt(e.target.value))}
                    className="w-full accent-brand-500"
                  />
                </div>
              </div>
            </div>

            {/* Layout & Dimension Settings */}
            <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'}`}>
              <span className="text-xs font-bold text-stone-500 flex items-center gap-1 mb-3">
                <Sliders className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'أبعاد وموضع التوقيع' : 'Dimensions & Position'}
              </span>

              <div className="space-y-3.5">
                {/* Width slider */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-stone-400">{lang === 'ar' ? 'العرض (Width):' : 'Width:'}</span>
                    <span className="font-mono font-bold">{sigWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={250}
                    value={sigWidth}
                    onChange={(e) => setSigWidth(parseInt(e.target.value))}
                    className="w-full accent-brand-500"
                  />
                </div>

                {/* Height slider */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-stone-400">{lang === 'ar' ? 'الارتفاع (Height):' : 'Height:'}</span>
                    <span className="font-mono font-bold">{sigHeight}px</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={150}
                    value={sigHeight}
                    onChange={(e) => setSigHeight(parseInt(e.target.value))}
                    className="w-full accent-brand-500"
                  />
                </div>

                {/* Fine position X */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-stone-400">{lang === 'ar' ? 'الموضع الأفقي (X):' : 'Horizontal Pos (X):'}</span>
                    <span className="font-mono font-bold">{sigX}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={sigX}
                    onChange={(e) => setSigX(parseInt(e.target.value))}
                    className="w-full accent-brand-500"
                  />
                </div>

                {/* Fine position Y */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-stone-400">{lang === 'ar' ? 'الموضع العمودي (Y):' : 'Vertical Pos (Y):'}</span>
                    <span className="font-mono font-bold">{sigY}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={sigY}
                    onChange={(e) => setSigY(parseInt(e.target.value))}
                    className="w-full accent-brand-500"
                  />
                </div>
              </div>
            </div>

            {/* Scope / Application Option */}
            <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'}`}>
              <span className="text-xs font-bold text-stone-500 flex items-center gap-1 mb-2">
                <Layers className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'خيارات التطبيق' : 'Apply Options'}
              </span>

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => setApplyToAll(false)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold text-right sm:text-center transition flex items-center gap-2 cursor-pointer ${
                    !applyToAll
                      ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                      : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${!applyToAll ? 'border-brand-500 bg-brand-500' : 'border-stone-400'}`}>
                    {!applyToAll && <Check className="w-2.5 h-2.5 text-white" />}
                  </div>
                  <span>{lang === 'ar' ? 'تطبيق على الصفحة المحددة فقط' : 'Apply to selected page only'}</span>
                </button>

                <button
                  onClick={() => setApplyToAll(true)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold text-right sm:text-center transition flex items-center gap-2 cursor-pointer ${
                    applyToAll
                      ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                      : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${applyToAll ? 'border-brand-500 bg-brand-500' : 'border-stone-400'}`}>
                    {applyToAll && <Check className="w-2.5 h-2.5 text-white" />}
                  </div>
                  <span>{lang === 'ar' ? 'تطبيق على جميع صفحات الملف' : 'Apply to all document pages'}</span>
                </button>
              </div>
            </div>

            {/* Action embed button */}
            <button
              onClick={handleApplySignature}
              className="w-full py-3.5 px-4 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-2xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>{lang === 'ar' ? 'تطبيق التوقيع وحفظ الـ PDF' : 'Embed Signature & Save PDF'}</span>
            </button>

          </div>
        </div>
      )}

      {/* Success View */}
      {successResult && (
        <div className="text-center py-8 max-w-lg mx-auto flex flex-col items-center gap-4 animate-fade-in" id="signature-success-view">
          <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 mb-2">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h2 className="text-xl font-bold">
            {lang === 'ar' ? 'تم توقيع ملف الـ PDF بنجاح' : 'PDF Signed Successfully'}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm">
            {lang === 'ar' ? 'تم دمج التوقيع وتوليد ملف جديد محمي بالكامل ومحفوظ محلياً.' : 'Your signature has been securely embedded on the document locally.'}
          </p>

          <div className={`w-full p-4 rounded-xl border text-right sm:text-left flex flex-col gap-1.5 ${
            theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'
          }`}>
            <div className="flex items-center gap-2 font-bold text-xs truncate">
              <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">{successResult.name}</span>
            </div>
            <div className="text-[10px] text-stone-400">
              {lang === 'ar' ? `الحجم النهائي: ${successResult.size}` : `Final Size: ${successResult.size}`}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full mt-4 items-center">
            <a
              href={successResult.blobUrl}
              download={successResult.name}
              className="flex-1 py-3 px-4 bg-[#556B2F] hover:bg-[#485b28] text-white font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تحميل الملف الموقع' : 'Download Signed PDF'}</span>
            </a>
            <ShareIconButton blobUrl={successResult.blobUrl} fileName={successResult.name} customTitle={successResult.name} className="!py-3 !px-4" />
            <button
              onClick={() => {
                setFile(null);
                setSuccessResult(null);
              }}
              className={`py-3 px-4 rounded-xl text-xs font-bold transition cursor-pointer ${
                theme === 'dark' ? 'bg-stone-800 hover:bg-stone-700 text-stone-300' : 'bg-stone-100 hover:bg-stone-200 text-stone-600'
              }`}
            >
              {lang === 'ar' ? 'توقيع ملف آخر' : 'Sign Another File'}
            </button>
          </div>
        </div>
      )}

    </div>
    </div>
  );
}
