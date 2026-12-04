import React, { useState, useRef } from 'react';
import { 
  X, 
  Check, 
  Hash, 
  Sliders, 
  Trash2, 
  Layers, 
  Type, 
  ArrowRight,
  Move,
  CheckCircle2,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ColorPickerPopover } from './ColorPickerPopover';
import { 
  CreatedPdfDocument, 
  PageNumberingConfig, 
  NumberStyle, 
  NumberFormatType 
} from '../utils/pdfCreatorStorage';

interface DocumentNumberingModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: CreatedPdfDocument;
  onApply: (config: PageNumberingConfig) => void;
  onRemove: () => void;
}

export const toArabicIndicDigits = (num: number | string): string => {
  return String(num).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[parseInt(d, 10)]);
};

export default function DocumentNumberingModal({
  isOpen,
  onClose,
  document: activeDoc,
  onApply,
  onRemove
}: DocumentNumberingModalProps) {
  const { lang, theme, isRtl } = useApp();

  const initialConfig: PageNumberingConfig = activeDoc.numberingConfig || {
    enabled: activeDoc.showPageNumbers ?? true,
    position: 'bottom-center',
    xPercent: 50,
    yPercent: 93,
    numberStyle: 'arabic_indic',
    format: 'number_only',
    startNumber: 1,
    startPage: 1,
    fontSize: 14,
    fontColor: activeDoc.paperColorType === 'black' ? '#e7e5e4' : '#1c1917',
    fontFamily: activeDoc.fontFamily
  };

  const [positionType, setPositionType] = useState<string>(initialConfig.position || 'bottom-center');
  const [xPercent, setXPercent] = useState<number>(initialConfig.xPercent ?? 50);
  const [yPercent, setYPercent] = useState<number>(initialConfig.yPercent ?? 93);
  const [numberStyle, setNumberStyle] = useState<NumberStyle>(initialConfig.numberStyle || 'arabic_indic');
  const [format, setFormat] = useState<NumberFormatType>(initialConfig.format || 'number_only');
  const [startNumber, setStartNumber] = useState<number>(initialConfig.startNumber ?? 1);
  const [startPage, setStartPage] = useState<number>(initialConfig.startPage ?? 1);
  const [fontSize, setFontSize] = useState<number>(initialConfig.fontSize ?? 14);
  const [fontColor, setFontColor] = useState<string>(initialConfig.fontColor || '#1c1917');
  
  const [previewPageIndex, setPreviewPageIndex] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const previewSheetRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const positionsList = [
    { id: 'top-right', label: isRtl ? 'أعلى اليمين' : 'Top Right', x: 90, y: 7 },
    { id: 'top-center', label: isRtl ? 'أعلى الوسط' : 'Top Center', x: 50, y: 7 },
    { id: 'top-left', label: isRtl ? 'أعلى اليسار' : 'Top Left', x: 10, y: 7 },
    { id: 'middle-right', label: isRtl ? 'الهامش الأيمن' : 'Right Margin', x: 95, y: 50 },
    { id: 'custom', label: isRtl ? 'موضع حر مخصص 🎯' : 'Custom Position 🎯', x: xPercent, y: yPercent, isCustom: true },
    { id: 'middle-left', label: isRtl ? 'الهامش الأيسر' : 'Left Margin', x: 5, y: 50 },
    { id: 'bottom-right', label: isRtl ? 'أسفل اليمين' : 'Bottom Right', x: 90, y: 93 },
    { id: 'bottom-center', label: isRtl ? 'أسفل الوسط' : 'Bottom Center', x: 50, y: 93 },
    { id: 'bottom-left', label: isRtl ? 'أسفل اليسار' : 'Bottom Left', x: 10, y: 93 },
  ];

  const handlePositionPresetClick = (type: string) => {
    setPositionType(type);
    if (type !== 'custom') {
      const found = positionsList.find((p) => p.id === type);
      if (found) {
        setXPercent(found.x);
        setYPercent(found.y);
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(true);
    setPositionType('custom');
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
    const rect = previewSheetRef.current?.getBoundingClientRect();
    if (!rect) return;
    let x = ((e.clientX - rect.left) / rect.width) * 100;
    let y = ((e.clientY - rect.top) / rect.height) * 100;
    x = Math.max(1, Math.min(99, Math.round(x)));
    y = Math.max(1, Math.min(99, Math.round(y)));
    setXPercent(x);
    setYPercent(y);
  };

  const totalPages = activeDoc.pages?.length || 1;
  const currentPreview1Based = previewPageIndex + 1;
  const isNumbered = currentPreview1Based >= startPage;

  const currentNumberVal = isNumbered ? startNumber + (previewPageIndex - (startPage - 1)) : startNumber;
  const totalNumberVal = startNumber + (totalPages - startPage);

  const formatDigits = (n: number) => {
    return numberStyle === 'arabic_indic' ? toArabicIndicDigits(n) : String(n);
  };

  const curStr = formatDigits(currentNumberVal);
  const totalStr = formatDigits(totalNumberVal);

  let formattedPreviewText = curStr;
  if (format === 'page_x') {
    formattedPreviewText = isRtl ? `صفحة ${curStr}` : `Page ${curStr}`;
  } else if (format === 'x_of_y') {
    formattedPreviewText = `${curStr} / ${totalStr}`;
  } else if (format === 'page_x_of_y') {
    formattedPreviewText = isRtl ? `صفحة ${curStr} من ${totalStr}` : `Page ${curStr} of ${totalStr}`;
  }

  const handleSaveAndApply = () => {
    const newConfig: PageNumberingConfig = {
      enabled: true,
      position: positionType,
      xPercent,
      yPercent,
      numberStyle,
      format,
      startNumber: Math.max(1, startNumber),
      startPage: Math.max(1, startPage),
      fontSize,
      fontColor,
      fontFamily: activeDoc.fontFamily
    };
    onApply(newConfig);
  };

  const isDarkPaper = activeDoc.paperColorType === 'black';

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-xs animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className={`w-full max-w-4xl max-h-[92vh] flex flex-col rounded-none shadow-2xl border overflow-hidden ${
          theme === 'dark' ? 'bg-stone-900 border-stone-700 text-stone-100' : 'bg-white border-stone-300 text-stone-900'
        }`}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-none bg-brand-500/10 text-brand-500 flex items-center justify-center border border-brand-500/20">
              <Hash className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                {isRtl ? 'ترقيم صفحات المستند' : 'Document Page Numbering'}
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {isRtl ? 'تخصيص موضع وشكل وصيغة أرقام الصفحات في المسودة' : 'Customize position, format, and style of page numbers'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-none text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            title={isRtl ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body: Split into Interactive Preview (Left) & Controls (Right) */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          
          {/* Right Column: Controls & Configuration */}
          <div className="lg:col-span-7 flex flex-col gap-4 order-2 lg:order-1">
            
            {/* 1. Number Style (Arabic vs Latin) */}
            <div className="p-3 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded-none">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-2">
                {isRtl ? '١. نمط ولغة الأرقام:' : '1. Number Style & Digits:'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNumberStyle('arabic_indic')}
                  className={`py-2 px-3 rounded-none text-xs font-bold border transition flex items-center justify-center gap-2 cursor-pointer ${
                    numberStyle === 'arabic_indic'
                      ? 'bg-brand-500 text-white border-brand-500 shadow-xs'
                      : 'bg-white dark:bg-stone-900 border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <span className="font-mono text-sm font-bold">١، ٢، ٣</span>
                  <span>{isRtl ? 'أرقام مشرقية (عربية)' : 'Arabic Digits'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNumberStyle('latin')}
                  className={`py-2 px-3 rounded-none text-xs font-bold border transition flex items-center justify-center gap-2 cursor-pointer ${
                    numberStyle === 'latin'
                      ? 'bg-brand-500 text-white border-brand-500 shadow-xs'
                      : 'bg-white dark:bg-stone-900 border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                >
                  <span className="font-mono text-sm font-bold">1, 2, 3</span>
                  <span>{isRtl ? 'أرقام لاتينية' : 'Latin Digits'}</span>
                </button>
              </div>
            </div>

            {/* 2. Format Selector */}
            <div className="p-3 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded-none">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-2">
                {isRtl ? '٢. صيغة الترقيم:' : '2. Numbering Format:'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {[
                  { id: 'number_only' as NumberFormatType, label: numberStyle === 'arabic_indic' ? '١' : '1', desc: isRtl ? 'الرقم فقط' : 'Number only' },
                  { id: 'page_x' as NumberFormatType, label: numberStyle === 'arabic_indic' ? 'صفحة ١' : 'Page 1', desc: isRtl ? 'صفحة مع رقم' : 'Page X' },
                  { id: 'x_of_y' as NumberFormatType, label: numberStyle === 'arabic_indic' ? '١ / ٥' : '1 / 5', desc: isRtl ? 'من الإجمالي' : 'X of Y' },
                  { id: 'page_x_of_y' as NumberFormatType, label: numberStyle === 'arabic_indic' ? 'صفحة ١ من ٥' : 'Page 1 of 5', desc: isRtl ? 'كامل' : 'Full' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFormat(item.id)}
                    className={`py-2 px-2 rounded-none text-xs font-bold border transition flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                      format === item.id
                        ? 'bg-brand-500 text-white border-brand-500 shadow-xs'
                        : 'bg-white dark:bg-stone-900 border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    <span className="font-bold">{item.label}</span>
                    <span className={`text-[10px] ${format === item.id ? 'text-white/80' : 'text-stone-400'}`}>{item.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Position Grid Presets */}
            <div className="p-3 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded-none">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  {isRtl ? '٣. موضع الترقيم على الصفحة:' : '3. Position on Page:'}
                </label>
                <span className="text-[10px] text-stone-400 font-mono">
                  X: {xPercent}% | Y: {yPercent}%
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {positionsList.map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => handlePositionPresetClick(pos.id)}
                    className={`py-1.5 px-2 rounded-none text-[11px] font-bold border transition flex items-center justify-center text-center cursor-pointer ${
                      positionType === pos.id
                        ? 'bg-brand-500 text-white border-brand-500 shadow-xs'
                        : 'bg-white dark:bg-stone-900 border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Page Range & Start Page */}
            <div className="p-3 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded-none">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-2">
                {isRtl ? '٤. نطاق الترقيم والصفحات:' : '4. Page Range & Starting:'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                    {isRtl ? 'البدء من رقم:' : 'Start from number:'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={startNumber}
                    onChange={(e) => setStartNumber(Math.max(1, parseInt(e.target.value) || 1))}
                    className="h-8 px-2.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-none text-xs font-bold focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                      {isRtl ? 'بدء الترقيم من الصفحة:' : 'Start on page:'}
                    </span>
                    {startPage > 1 && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        {isRtl ? `تجاوز أول ${startPage - 1} صفحة` : `Skipping first ${startPage - 1}`}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={startPage}
                    onChange={(e) => setStartPage(Math.min(totalPages, Math.max(1, parseInt(e.target.value) || 1)))}
                    className="h-8 px-2.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-none text-xs font-bold focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>
            </div>

            {/* 5. Typography & Font Size & Color */}
            <div className="p-3 bg-stone-50 dark:bg-stone-950/60 border border-stone-200 dark:border-stone-800 rounded-none">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-2">
                {isRtl ? '٥. حجم الخط واللون:' : '5. Font Size & Color:'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                {/* Font Size */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium shrink-0">
                    {isRtl ? 'الحجم:' : 'Size:'}
                  </span>
                  <input
                    type="range"
                    min={8}
                    max={36}
                    value={fontSize}
                    onChange={(e) => setFontSize(parseInt(e.target.value))}
                    className="w-full accent-brand-500 cursor-pointer"
                  />
                  <span className="text-xs font-mono font-bold w-9 text-center bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 py-0.5 rounded-none">
                    {fontSize}pt
                  </span>
                </div>

                {/* Font Color Picker */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-stone-500 dark:text-stone-400 font-medium shrink-0">
                    {isRtl ? 'لون الرقم:' : 'Color:'}
                  </span>
                  <ColorPickerPopover
                    color={fontColor}
                    onChange={(c) => setFontColor(c)}
                    theme={theme}
                    lang={lang}
                    title={isRtl ? 'لون أرقام الصفحات' : 'Page Number Color'}
                  />
                </div>
              </div>
            </div>

          </div>

          {/* Left Column: Live Sheet Preview Canvas */}
          <div className="lg:col-span-5 flex flex-col gap-3 order-1 lg:order-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-brand-500" />
                {isRtl ? 'معاينة حية وموضع الترقيم التفاعلي' : 'Live Interactive Preview'}
              </span>
              
              {/* Page Navigator for preview */}
              {totalPages > 1 && (
                <div className="flex items-center gap-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setPreviewPageIndex(Math.max(0, previewPageIndex - 1))}
                    disabled={previewPageIndex <= 0}
                    className="p-1 rounded-none hover:bg-stone-200 dark:hover:bg-stone-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                  </button>
                  <span className="font-mono text-[11px] font-bold">
                    {previewPageIndex + 1} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewPageIndex(Math.min(totalPages - 1, previewPageIndex + 1))}
                    disabled={previewPageIndex >= totalPages - 1}
                    className="p-1 rounded-none hover:bg-stone-200 dark:hover:bg-stone-800 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
                  </button>
                </div>
              )}
            </div>

            {/* Interactive Sheet Container */}
            <div className="p-3 bg-stone-200 dark:bg-stone-950 border border-stone-300 dark:border-stone-800 rounded-none flex items-center justify-center min-h-[340px] sm:min-h-[380px] select-none">
              <div
                ref={previewSheetRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{
                  aspectRatio: activeDoc.orientation === 'landscape' ? '1.414' : '0.707',
                  backgroundColor: isDarkPaper ? '#1c1917' : '#ffffff',
                  fontFamily: activeDoc.fontFamily
                }}
                className="w-full max-w-[240px] sm:max-w-[270px] shadow-xl border border-stone-300 dark:border-stone-700 relative overflow-hidden cursor-crosshair transition-all"
              >
                {/* Simulated Document content lines */}
                <div className="p-3 sm:p-4 space-y-2 opacity-25 pointer-events-none">
                  <div className="h-2.5 bg-stone-400 dark:bg-stone-500 rounded-none w-3/4" />
                  <div className="h-2 bg-stone-400 dark:bg-stone-500 rounded-none w-full" />
                  <div className="h-2 bg-stone-400 dark:bg-stone-500 rounded-none w-5/6" />
                  <div className="h-2 bg-stone-400 dark:bg-stone-500 rounded-none w-4/5" />
                  <div className="h-2 bg-stone-400 dark:bg-stone-500 rounded-none w-2/3" />
                  <div className="h-8 border border-dashed border-stone-400 dark:border-stone-600 my-2" />
                  <div className="h-2 bg-stone-400 dark:bg-stone-500 rounded-none w-full" />
                  <div className="h-2 bg-stone-400 dark:bg-stone-500 rounded-none w-4/5" />
                </div>

                {/* Draggable Number Badge Tag */}
                {isNumbered ? (
                  <div
                    style={{
                      left: `${xPercent}%`,
                      top: `${yPercent}%`,
                      transform: 'translate(-50%, -50%)',
                      color: fontColor,
                      fontSize: `${Math.max(10, Math.min(22, fontSize))}px`,
                      fontFamily: activeDoc.fontFamily,
                      lineHeight: 1
                    }}
                    className={`absolute z-30 font-bold px-1.5 py-0.5 rounded-none whitespace-nowrap transition-transform duration-75 select-none pointer-events-none ${
                      isDragging ? 'ring-2 ring-brand-500 ring-offset-1 scale-110 bg-brand-500/10' : ''
                    }`}
                  >
                    {formattedPreviewText}
                  </div>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-stone-900/40 text-stone-200 text-[11px] font-bold p-2 text-center pointer-events-none">
                    {isRtl ? 'هذه الصفحة مستثناة من الترقيم (قبل صفحة البداية)' : 'This page is skipped (before start page)'}
                  </div>
                )}

                {/* Helper hint tooltip */}
                <div className="absolute bottom-1 right-1 left-1 text-center bg-black/60 backdrop-blur-xs text-white text-[9px] py-0.5 px-1 font-medium pointer-events-none opacity-80">
                  {isRtl ? '💡 يمكنك سحب الرقم في أي مكان بالورقة' : '💡 Drag number to any custom position'}
                </div>
              </div>
            </div>

            {/* Quick status summary */}
            <div className="text-[11px] text-stone-500 dark:text-stone-400 px-1">
              <span className="font-semibold">{isRtl ? 'النتيجة المطبقة:' : 'Applied result:'}</span>{' '}
              {isRtl 
                ? `سيتم ترقيم ${totalPages - (startPage - 1)} صفحة من أصل ${totalPages} صفحة بالصيغة (${formattedPreviewText})`
                : `Numbering ${totalPages - (startPage - 1)} of ${totalPages} pages with format (${formattedPreviewText})`}
            </div>

          </div>

        </div>

        {/* Modal Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/90">
          <div className="flex items-center gap-2">
            {activeDoc.numberingConfig?.enabled || activeDoc.showPageNumbers ? (
              <button
                type="button"
                onClick={onRemove}
                className="px-3 py-1.5 rounded-none bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                title={isRtl ? 'إزالة أرقام الصفحات نهائياً' : 'Remove Page Numbers'}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isRtl ? 'إلغاء الترقيم' : 'Remove Numbers'}</span>
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-none bg-stone-200 hover:bg-stone-300 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-bold transition cursor-pointer"
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>

            <button
              type="button"
              onClick={handleSaveAndApply}
              className="px-4 py-1.5 rounded-none bg-brand-500 hover:bg-brand-600 active:scale-95 text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isRtl ? 'تطبيق الترقيم على المستند' : 'Apply Numbering'}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
