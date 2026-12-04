import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  FileText, 
  CheckCircle2, 
  Sliders, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  RefreshCw, 
  Download, 
  Layers, 
  X,
  Type,
  Image as ImageIcon,
  LayoutGrid,
  ArrowRight,
  Shield,
  ExternalLink
} from 'lucide-react';
import { formatBytes, processAndValidatePDF, renderAllPDFPages } from '../utils/pdfProcessor';
import { PDF_INPUT_ACCEPT, IMAGE_INPUT_ACCEPT, extractSingleFileFromChangeEvent, extractFilesFromDropEvent, isPdfFile, isImageFile, readArrayBufferSafely } from '../utils/fileUploadHelper';
import { saveSessionState, getSessionState, clearSessionState, SessionState } from '../utils/fileStorage';
import { PDFDocument, rgb, degrees } from 'pdf-lib';
import { useApp } from '../context/AppContext';
import { PANEL_TRANSLATIONS } from '../utils/translations';
import { ResultPreviewModal } from './ResultPreviewModal';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';

import { saveToVault } from '../utils/savedFilesVault';

interface AddWatermarkPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

type WatermarkType = 'text' | 'image';
type PositionPreset = 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'tiled';

export default function AddWatermarkPanel({ onBack }: AddWatermarkPanelProps) {
  const { lang, theme } = useApp();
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

  // Watermark Basic Configs
  const [watermarkType, setWatermarkType] = useState<WatermarkType>('text');
  const [positionPreset, setPositionPreset] = useState<PositionPreset>('center');
  const [opacity, setOpacity] = useState<number>(30); // 0-100%
  const [rotation, setRotation] = useState<number>(-45); // degrees: -180 to 180

  // Text Watermark Configs
  const [watermarkText, setWatermarkText] = useState<string>(lang === 'ar' ? 'مسند الـ PDF' : 'MusnadPDF');
  const [textColor, setTextColor] = useState<string>('#FF0000'); // Red default
  const [fontSize, setFontSize] = useState<number>(50);

  // Image Watermark Configs
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageScale, setImageScale] = useState<number>(50); // percentage 10-200%

  // Target Pages Exclusion Configs
  const [applyScope, setApplyScope] = useState<'all' | 'exclude-first' | 'custom'>('all');
  const [customPagesString, setCustomPagesString] = useState<string>('2,3,4');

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
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // Colors list for Text Watermark
  const textColorsList = [
    { value: '#FF0000', label: lang === 'ar' ? 'أحمر' : 'Red' },
    { value: '#000000', label: lang === 'ar' ? 'أسود' : 'Black' },
    { value: '#0000FF', label: lang === 'ar' ? 'أزرق' : 'Blue' },
    { value: '#008000', label: lang === 'ar' ? 'أخضر' : 'Green' },
    { value: '#808080', label: lang === 'ar' ? 'رمادي' : 'Grey' },
    { value: '#FFA500', label: lang === 'ar' ? 'برتقالي' : 'Orange' }
  ];

  useEffect(() => {
    if (!file) {
      getSessionState().then((session) => {
        if (session && session.fileData && session.fileData.byteLength > 0 && session.toolId === 'watermark') {
          const restoredFile = new File([session.fileData], session.fileName, {
            type: session.fileType || 'application/pdf',
            lastModified: session.fileLastModified || Date.now()
          });
          processFile(restoredFile, session, false);
        }
      }).catch(() => {});
    }
  }, []);

  // Handle PDF file upload
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processFile(selected, null, true);
  };

  const processFile = async (selected: File, restoredSession?: SessionState | null, isUserAction = true) => {
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessResult(null);
    setPagesDataUrls([]);
    setActivePageIndex(0);

    const existingPages = restoredSession?.renderedPages || [];
    const validCount = existingPages.filter(Boolean).length;

    if (validCount > 0 && restoredSession?.pageCount) {
      const initialPct = Math.round((validCount / restoredSession.pageCount) * 100);
      setLoadingProgress(initialPct);
      setLoadingCurrent(validCount);
      setPageCount(restoredSession.pageCount);
    } else {
      setLoadingProgress(0);
      setLoadingCurrent(0);
    }
    
    try {
      if (isUserAction) {
        const valid = await isPdfFile(selected);
        if (!valid) {
          setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please choose a valid PDF file only.');
          setIsProcessing(false);
          return;
        }
      }

      const arrayBuffer = await readArrayBufferSafely(selected);
      if (isUserAction) {
        saveSessionState({
          toolId: 'watermark',
          fileName: selected.name,
          fileType: selected.type,
          fileLastModified: selected.lastModified,
          fileData: arrayBuffer
        }).catch(() => {});
      }

      const result = await processAndValidatePDF(selected);
      if (!result.valid) {
        if (isUserAction) {
          setErrorMsg(result.error || (lang === 'ar' ? 'عذراً، هذا الملف محمي أو تالف.' : 'Sorry, this file is protected or corrupted.'));
        } else {
          clearSessionState().catch(() => {});
          setFile(null);
        }
        setIsProcessing(false);
        return;
      }

      setFile(selected);
      setPageCount(result.pageCount);
      setPdfVersion(result.version);
      
      let maxProgress = 0;
      let progressLocked = false;
      const renderedPages = await renderAllPDFPages(
        selected,
        (current, total, pct) => {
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
        },
        existingPages,
        'watermark'
      );
      
      setPagesDataUrls(renderedPages);
    } catch (err) {
      console.error('Error loading PDF:', err);
      setErrorMsg(lang === 'ar' ? 'فشل قراءة ملف الـ PDF. الرجاء التأكد من سلامة الملف.' : 'Failed to read PDF. Ensure the file is not corrupted.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle image watermark upload
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    const validImg = await isImageFile(selected);
    if (!validImg) {
      setErrorMsg(lang === 'ar' ? 'الرجاء تحميل صورة صالحة فقط (PNG / JPG).' : 'Please upload a valid image file only (PNG / JPG).');
      return;
    }
    setImageFile(selected);
    const reader = new FileReader();
    reader.onload = () => {
      setImageDataUrl(reader.result as string);
    };
    reader.readAsDataURL(selected);
  };

  // Convert hex color to rgb
  const hexToRgb = (hex: string) => {
    const r = parseInt(hex.substring(1, 3), 16) / 255;
    const g = parseInt(hex.substring(3, 5), 16) / 255;
    const b = parseInt(hex.substring(5, 7), 16) / 255;
    return { r, g, b };
  };

  // Parse page range input (e.g. "2, 3, 5-8")
  const parsePageNumbers = (total: number): number[] => {
    if (applyScope === 'all') {
      return Array.from({ length: total }, (_, i) => i);
    }
    if (applyScope === 'exclude-first') {
      return Array.from({ length: total - 1 }, (_, i) => i + 1);
    }
    
    // Parse custom scope
    const indices: number[] = [];
    const cleanStr = customPagesString.replace(/\s+/g, '');
    const parts = cleanStr.split(',');

    parts.forEach(part => {
      if (part.includes('-')) {
        const [startStr, endStr] = part.split('-');
        const start = parseInt(startStr);
        const end = parseInt(endStr);
        if (!isNaN(start) && !isNaN(end)) {
          for (let p = Math.max(1, start); p <= Math.min(total, end); p++) {
            indices.push(p - 1);
          }
        }
      } else {
        const val = parseInt(part);
        if (!isNaN(val) && val >= 1 && val <= total) {
          indices.push(val - 1);
        }
      }
    });

    // Remove duplicates and sort
    return Array.from(new Set(indices)).sort((a, b) => a - b);
  };

  // Apply Watermark and save using pdf-lib
  const handleApplyWatermark = async () => {
    if (!file) return;
    if (watermarkType === 'image' && !imageDataUrl) {
      setErrorMsg(lang === 'ar' ? 'الرجاء تحميل ملف صورة أولاً لاستخدامه كعلامة مائية.' : 'Please upload an image first to use as watermark.');
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessResult(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      const pages = pdfDoc.getPages();
      
      const targetPageIndices = parsePageNumbers(pages.length);
      if (targetPageIndices.length === 0) {
        setErrorMsg(lang === 'ar' ? 'قائمة الصفحات المستهدفة فارغة. الرجاء تعديل نطاق الصفحات المخصص.' : 'Target pages scope is empty. Please correct the custom range.');
        setIsProcessing(false);
        return;
      }

      // Embed Image or Text Watermark
      let embeddedImage: any = null;
      let textStampDimensions = { width: 0, height: 0 };

      if (watermarkType === 'text') {
        const createWatermarkStamp = async (text: string, size: number, colorHex: string) => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('No canvas context');

          const scale = 3;
          const isArabic = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
          const fontStr = `bold ${size * scale}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", "Tahoma", sans-serif`;
          ctx.font = fontStr;
          const metrics = ctx.measureText(text);
          const textW = Math.ceil(metrics.width);
          const textH = Math.ceil(size * scale * 1.4);

          canvas.width = textW + 16 * scale;
          canvas.height = textH;

          const ctx2 = canvas.getContext('2d')!;
          ctx2.clearRect(0, 0, canvas.width, canvas.height);
          ctx2.font = fontStr;
          ctx2.fillStyle = colorHex;
          ctx2.textBaseline = 'middle';
          ctx2.textAlign = 'center';
          ctx2.direction = isArabic ? 'rtl' : 'ltr';
          ctx2.fillText(text, canvas.width / 2, canvas.height / 2);

          const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
          const pngBytes = new Uint8Array(await blob.arrayBuffer());

          return {
            pngBytes,
            width: canvas.width / scale,
            height: canvas.height / scale,
          };
        };

        const { pngBytes, width: sW, height: sH } = await createWatermarkStamp(watermarkText, fontSize, textColor);
        textStampDimensions = { width: sW, height: sH };
        embeddedImage = await pdfDoc.embedPng(pngBytes);
      } else if (watermarkType === 'image' && imageFile) {
        const imgBuffer = await imageFile.arrayBuffer();
        if (imageFile.type === 'image/png') {
          embeddedImage = await pdfDoc.embedPng(imgBuffer);
        } else {
          embeddedImage = await pdfDoc.embedJpg(imgBuffer);
        }
      }

      // Process and apply watermark to targeted pages
      targetPageIndices.forEach((index) => {
        const page = pages[index];
        const { width: pWidth, height: pHeight } = page.getSize();
        const normOpacity = opacity / 100;
        const normRotation = degrees(rotation);

        if (watermarkType === 'text' && embeddedImage) {
          const sW = textStampDimensions.width;
          const sH = textStampDimensions.height;

          if (positionPreset === 'tiled') {
            // Draw a grid of text watermarks
            const stepX = pWidth / 3;
            const stepY = pHeight / 4;
            for (let x = stepX / 2; x < pWidth; x += stepX) {
              for (let y = stepY / 2; y < pHeight; y += stepY) {
                page.drawImage(embeddedImage, {
                  x: x - sW / 2,
                  y: y - sH / 2,
                  width: sW,
                  height: sH,
                  opacity: normOpacity,
                  rotate: normRotation,
                });
              }
            }
          } else {
            // Preset positions
            let xPos = pWidth / 2 - sW / 2;
            let yPos = pHeight / 2 - sH / 2;

            if (positionPreset === 'top-left') {
              xPos = 35;
              yPos = pHeight - sH - 35;
            } else if (positionPreset === 'top-right') {
              xPos = pWidth - sW - 35;
              yPos = pHeight - sH - 35;
            } else if (positionPreset === 'bottom-left') {
              xPos = 35;
              yPos = 35;
            } else if (positionPreset === 'bottom-right') {
              xPos = pWidth - sW - 35;
              yPos = 35;
            }

            page.drawImage(embeddedImage, {
              x: xPos,
              y: yPos,
              width: sW,
              height: sH,
              opacity: normOpacity,
              rotate: normRotation,
            });
          }

        } else if (watermarkType === 'image' && embeddedImage) {
          // Image Watermark drawing - Fills the screen/page completely while maintaining its aspect ratio and details
          const imgRatio = embeddedImage.width / embeddedImage.height;
          const pageRatio = pWidth / pHeight;
          let imgWidth, imgHeight;

          if (pageRatio > imgRatio) {
            // Page is wider than image aspect ratio, fit to width to cover the screen
            imgWidth = pWidth;
            imgHeight = pWidth / imgRatio;
          } else {
            // Page is taller than image aspect ratio, fit to height to cover the screen
            imgHeight = pHeight;
            imgWidth = pHeight * imgRatio;
          }

          const xPos = pWidth / 2 - imgWidth / 2;
          const yPos = pHeight / 2 - imgHeight / 2;

          page.drawImage(embeddedImage, {
            x: xPos,
            y: yPos,
            width: imgWidth,
            height: imgHeight,
            opacity: normOpacity,
          });
        }
      });

      const pdfBytes = await pdfDoc.save();
      const watermarkedBlob = new Blob([pdfBytes], { type: 'application/pdf' });
      const watermarkedBlobUrl = URL.createObjectURL(watermarkedBlob);

      const resultName = `${file.name.replace('.pdf', '')}_watermarked.pdf`;
      setSuccessResult({
        name: resultName,
        blobUrl: watermarkedBlobUrl,
        size: formatBytes(watermarkedBlob.size)
      });

      // Save output file to persistent vault
      saveToVault(watermarkedBlob, resultName, 'watermark', 'علامة مائية', 'Watermark PDF');
    } catch (err) {
      console.error('Error applying watermark:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ أثناء تطبيق العلامة المائية على المستند.' : 'An error occurred while applying watermark.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[550px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="add-watermark-panel-container"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      
      {/* Header section */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="watermark-header"
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={() => onBack(Boolean(file || isProcessing || successResult))}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
              }`}
              title={lang === 'ar' ? 'رجوع' : 'Back'}
            >
              <ArrowRight className={`w-5 h-5 ${lang === 'ar' ? '' : 'rotate-180'}`} />
            </button>
          )}
          <h2 className="text-xl font-semibold text-brand-500" id="watermark-panel-title">
            {lang === 'ar' ? 'إضافة علامة مائية على ملف PDF' : 'Add Watermark to PDF'}
          </h2>
          <ToolGuideButton toolId="watermark" />
        </div>
        <Shield className="w-5 h-5 text-brand-500" />
      </div>

      <div className="flex-1 p-6 flex flex-col overflow-y-auto" id="watermark-content-body">
        {errorMsg && (
          <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs leading-relaxed font-semibold mb-4" id="watermark-error">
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
              if (dropped) void processFile(dropped, null, true);
            }}
            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[140px] flex-1 ${
              theme === 'dark' 
                ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/70' 
                : 'border-[#ced5bd] bg-brand-50/50 hover:border-brand-500 hover:bg-brand-100/30'
            }`}
            id="watermark-dropzone"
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
              {lang === 'ar' ? 'اختر ملف الـ PDF المطلوب حمايته' : 'Choose PDF file to protect'}
            </span>
            <span className="text-xs text-stone-400 mt-1">
              {lang === 'ar' ? 'اسحب الملف هنا أو اضغط لتصفحه من جهازك.' : 'Drag and drop your file here or click to browse.'}
            </span>
          </div>
        )}

        {/* Loading overlay */}
        {isProcessing && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
            <div className="text-center">
              <p className="font-bold text-sm">
                {lang === 'ar' ? 'جاري معالجة وتجهيز صفحات المستند...' : 'Processing and preparing document...'}
              </p>
              {loadingProgress > 0 && (
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 font-semibold">
                  {lang === 'ar' ? `جاري تجهيز صفحة ${loadingCurrent} من ${pageCount}...` : `Preparing page ${loadingCurrent} of ${pageCount}...`} ({loadingProgress}%)
                </p>
              )}
            </div>
            <div className="w-64 h-2 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden mt-1">
              <div className="h-full bg-brand-500 transition-all duration-300" style={{ width: `${loadingProgress || 20}%` }}></div>
            </div>
          </div>
        )}

      {/* Step 2: Main Workspace */}
      {file && pagesDataUrls.length > 0 && !isProcessing && !successResult && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="watermark-workspace">
          
          {/* Left Column: Live Watermark Overlay Preview (Col 1-7) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                {lang === 'ar' ? 'معاينة العلامة المائية الحية' : 'Live Watermark Preview'}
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

            {/* Target Page Preview Block with CSS Overlay */}
            <div 
              className={`relative rounded-2xl overflow-hidden flex items-center justify-center max-w-md mx-auto w-full aspect-[3/4] shadow-inner select-none ${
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

              {/* Watermark Live CSS Overlay */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center">
                {watermarkType === 'image' ? (
                  imageDataUrl && (
                    <img
                      src={imageDataUrl}
                      alt="watermark item"
                      className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                      style={{
                        opacity: opacity / 100,
                      }}
                    />
                  )
                ) : positionPreset === 'tiled' ? (
                  <div className="grid grid-cols-3 grid-rows-4 w-full h-full p-6 gap-4">
                    {Array.from({ length: 12 }).map((_, idx) => (
                      <div key={idx} className="flex items-center justify-center">
                        <span
                          style={{
                            color: textColor,
                            fontSize: `${fontSize * 0.4}px`,
                            opacity: opacity / 100,
                            transform: `rotate(${rotation}deg)`,
                            whiteSpace: 'nowrap',
                            fontWeight: 'bold'
                          }}
                        >
                          {watermarkText}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  // Custom single preset absolute overlay
                  <div 
                    className={`absolute flex items-center justify-center p-8`}
                    style={{
                      left: positionPreset === 'top-left' || positionPreset === 'bottom-left' ? '10%' : positionPreset === 'top-right' || positionPreset === 'bottom-right' ? 'auto' : '50%',
                      right: positionPreset === 'top-right' || positionPreset === 'bottom-right' ? '10%' : 'auto',
                      top: positionPreset === 'top-left' || positionPreset === 'top-right' ? '10%' : positionPreset === 'bottom-left' || positionPreset === 'bottom-right' ? 'auto' : '50%',
                      bottom: positionPreset === 'bottom-left' || positionPreset === 'bottom-right' ? '10%' : 'auto',
                      transform: positionPreset === 'center' ? 'translate(-50%, -50%)' : 'none'
                    }}
                  >
                    <span
                      style={{
                        color: textColor,
                        fontSize: `${fontSize * 0.55}px`,
                        opacity: opacity / 100,
                        transform: `rotate(${rotation}deg)`,
                        whiteSpace: 'nowrap',
                        fontWeight: 'bold'
                      }}
                    >
                      {watermarkText}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Watermark settings (Col 8-12) */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            
            {/* Type selector tab */}
            <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'}`}>
              <span className="text-xs font-bold text-stone-500 block mb-2">
                {lang === 'ar' ? 'نوع العلامة المائية' : 'Watermark Type'}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setWatermarkType('text')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    watermarkType === 'text'
                      ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                      : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <Type className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'نص مخصص' : 'Custom Text'}</span>
                </button>
                <button
                  onClick={() => setWatermarkType('image')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    watermarkType === 'image'
                      ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                      : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'صورة شعار' : 'Image Logo'}</span>
                </button>
              </div>
            </div>

            {/* Custom Content based on type */}
            <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'}`}>
              {watermarkType === 'text' ? (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-stone-500 block mb-1">
                      {lang === 'ar' ? 'نص العلامة المائية:' : 'Watermark Text:'}
                    </label>
                    <input
                      type="text"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      className="w-full p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs font-bold"
                      placeholder={lang === 'ar' ? 'اكتب نص العلامة...' : 'Type text...'}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-stone-500 block mb-1.5">
                      {lang === 'ar' ? 'لون الخط:' : 'Text Color:'}
                    </label>
                    <div className="flex gap-2 flex-wrap">
                      {textColorsList.map((col) => (
                        <button
                          key={col.value}
                          onClick={() => setTextColor(col.value)}
                          className={`w-6 h-6 rounded-full border transition ${
                            textColor === col.value ? 'ring-2 ring-brand-500 scale-110' : 'opacity-70 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: col.value }}
                          title={col.label}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-bold text-stone-500">{lang === 'ar' ? 'حجم الخط:' : 'Font Size:'}</span>
                      <span className="font-mono font-bold">{fontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={90}
                      value={fontSize}
                      onChange={(e) => setFontSize(parseInt(e.target.value))}
                      className="w-full accent-brand-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-stone-500 block mb-1">
                      {lang === 'ar' ? 'تحميل الصورة الشعار:' : 'Upload Image Logo:'}
                    </label>
                    <input
                      type="file"
                      ref={imageInputRef}
                      onChange={handleImageUpload}
                      onClick={(e) => e.stopPropagation()}
                      accept={IMAGE_INPUT_ACCEPT}
                      className="hidden"
                    />
                    <button
                      onClick={() => imageInputRef.current?.click()}
                      className="w-full py-3 border border-dashed border-stone-300 dark:border-stone-800 hover:border-brand-500 hover:bg-brand-500/5 transition rounded-xl flex items-center justify-center gap-2 text-xs font-bold cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-brand-500" />
                      <span>{imageFile ? imageFile.name : (lang === 'ar' ? 'اختر صورة (PNG / JPG)' : 'Select image')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'}`}>
              <span className="text-xs font-bold text-stone-500 flex items-center gap-1 mb-3">
                <Sliders className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'المظهر والشفافية' : 'Appearance & Opacity'}
              </span>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-stone-400">{lang === 'ar' ? 'الشفافية (Opacity):' : 'Opacity:'}</span>
                    <span className="font-mono font-bold">{opacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={opacity}
                    onChange={(e) => setOpacity(parseInt(e.target.value))}
                    className="w-full accent-brand-500"
                  />
                </div>

                {watermarkType === 'text' && (
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-stone-400">{lang === 'ar' ? 'زاوية الدوران:' : 'Rotation Angle:'}</span>
                      <span className="font-mono font-bold">{rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={rotation}
                      onChange={(e) => setRotation(parseInt(e.target.value))}
                      className="w-full accent-brand-500"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Layout presets selection */}
            {watermarkType === 'text' && (
              <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'}`}>
                <label className="text-xs font-bold text-stone-500 block mb-2">
                  {lang === 'ar' ? 'موقع وتوزيع العلامة المائية' : 'Layout Positioning Preset'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setPositionPreset('center')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      positionPreset === 'center'
                        ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                        : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {lang === 'ar' ? 'وسط الصفحة' : 'Center'}
                  </button>
                  <button
                    onClick={() => setPositionPreset('tiled')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      positionPreset === 'tiled'
                        ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                        : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {lang === 'ar' ? 'تكرار شبكي' : 'Grid Tiled'}
                  </button>
                  <button
                    onClick={() => setPositionPreset('top-left')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      positionPreset === 'top-left'
                        ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                        : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {lang === 'ar' ? 'أعلى اليسار' : 'Top Left'}
                  </button>
                  <button
                    onClick={() => setPositionPreset('top-right')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      positionPreset === 'top-right'
                        ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                        : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {lang === 'ar' ? 'أعلى اليمين' : 'Top Right'}
                  </button>
                </div>
              </div>
            )}

            {/* Target pages selection scope */}
            <div className={`p-4 rounded-xl border ${theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'}`}>
              <label className="text-xs font-bold text-stone-500 block mb-2">
                {lang === 'ar' ? 'تطبيق على الصفحات' : 'Apply Scope Pages'}
              </label>

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => setApplyScope('all')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold text-right sm:text-center transition flex items-center gap-2 cursor-pointer ${
                    applyScope === 'all'
                      ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                      : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${applyScope === 'all' ? 'border-brand-500 bg-brand-500' : 'border-stone-400'}`}>
                    {applyScope === 'all' && <Check className="w-2.5 h-2.5 text-white" />}
                  </div>
                  <span>{lang === 'ar' ? 'تطبيق على جميع الصفحات' : 'Apply to all pages'}</span>
                </button>

                <button
                  onClick={() => setApplyScope('exclude-first')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold text-right sm:text-center transition flex items-center gap-2 cursor-pointer ${
                    applyScope === 'exclude-first'
                      ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                      : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${applyScope === 'exclude-first' ? 'border-brand-500 bg-brand-500' : 'border-stone-400'}`}>
                    {applyScope === 'exclude-first' && <Check className="w-2.5 h-2.5 text-white" />}
                  </div>
                  <span>{lang === 'ar' ? 'استثناء الصفحة الأولى (للغلاف)' : 'Exclude first page (for covers)'}</span>
                </button>

                <button
                  onClick={() => setApplyScope('custom')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold text-right sm:text-center transition flex items-center gap-2 cursor-pointer ${
                    applyScope === 'custom'
                      ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-400'
                      : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${applyScope === 'custom' ? 'border-brand-500 bg-brand-500' : 'border-stone-400'}`}>
                    {applyScope === 'custom' && <Check className="w-2.5 h-2.5 text-white" />}
                  </div>
                  <span>{lang === 'ar' ? 'تحديد نطاق صفحات مخصص' : 'Custom page range scope'}</span>
                </button>

                {applyScope === 'custom' && (
                  <input
                    type="text"
                    value={customPagesString}
                    onChange={(e) => setCustomPagesString(e.target.value)}
                    className="mt-1 p-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs font-mono font-bold"
                    placeholder="e.g. 2, 4, 6-9"
                  />
                )}
              </div>
            </div>

            {/* Action embed button */}
            <button
              onClick={handleApplyWatermark}
              className="w-full py-3.5 px-4 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-2xl shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>{lang === 'ar' ? 'تطبيق العلامة المائية وحفظ الـ PDF' : 'Apply Watermark & Save PDF'}</span>
            </button>

          </div>
        </div>
      )}

      {/* Success View */}
      {successResult && (
        <div className="text-center py-8 max-w-lg mx-auto flex flex-col items-center gap-4 animate-fade-in" id="watermark-success-view">
          <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 mb-2">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h2 className="text-xl font-bold">
            {lang === 'ar' ? 'تم إضافة العلامة المائية بنجاح' : 'Watermark Applied Successfully'}
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm">
            {lang === 'ar' ? 'تم دمج العلامة المائية وتوليد ملف جديد مجهز للتحميل والاستخدام.' : 'Your watermark text/image has been safely embedded on the selected pages.'}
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
              className="flex-1 py-3 px-4 bg-[#556B2F] hover:bg-[#485b28] text-white font-bold rounded-xl shadow-xs transition flex items-center justify-center gap-2 cursor-pointer text-xs"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'ar' ? 'تحميل الملف المحمي' : 'Download Watermarked PDF'}</span>
            </a>
            <ShareIconButton blobUrl={successResult.blobUrl} fileName={successResult.name} customTitle={successResult.name} className="!py-3 !px-4" />
            <button
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="py-3 px-4 border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer text-xs"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{lang === 'ar' ? 'فتح ورؤية النتيجة' : 'Open & View Result'}</span>
            </button>
            <button
              onClick={() => {
                setFile(null);
                setSuccessResult(null);
              }}
              className={`py-3 px-4 rounded-xl text-xs font-bold transition cursor-pointer ${
                theme === 'dark' ? 'bg-stone-800 hover:bg-stone-700 text-stone-300' : 'bg-stone-100 hover:bg-stone-200 text-stone-600'
              }`}
            >
              {lang === 'ar' ? 'ملف آخر' : 'Another File'}
            </button>
          </div>

          <ResultPreviewModal
            isOpen={isPreviewOpen}
            onClose={() => setIsPreviewOpen(false)}
            fileUrl={successResult.blobUrl}
            fileName={successResult.name}
            lang={lang}
          />
        </div>
      )}

    </div>
    </div>
  );
}
