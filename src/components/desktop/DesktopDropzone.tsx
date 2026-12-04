import React, { useState, useRef } from 'react';
import { 
  FileUp, 
  FileText, 
  X, 
  ArrowRight, 
  Scissors, 
  Minimize2, 
  Lock, 
  Edit3, 
  Grid, 
  Hash, 
  Sparkles, 
  PenTool, 
  ArrowDownUp,
  PlusCircle,
  ShieldCheck,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { ToolId } from '../../types/tools';
import { useApp } from '../../context/AppContext';
import {
  extractSingleFileFromChangeEvent,
  extractFilesFromDropEvent,
  isPdfFile,
  PDF_INPUT_ACCEPT
} from '../../utils/fileUploadHelper';

interface DesktopDropzoneProps {
  onSelectToolWithFile: (toolId: ToolId, file: File) => void;
  onCreateNewPdf: () => void;
}

export const DesktopDropzone: React.FC<DesktopDropzoneProps> = ({
  onSelectToolWithFile,
  onCreateNewPdf
}) => {
  const { lang, isRtl, theme } = useApp();
  const [isDragOver, setIsDragOver] = useState(false);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isAr = lang === 'ar';

  const validateAndStageFile = async (selectedFile: File) => {
    setErrorMsg(null);
    setIsValidating(true);
    try {
      const valid = await isPdfFile(selectedFile);
      if (!valid) {
        setErrorMsg(isAr ? 'الرجاء اختيار ملف PDF صالح.' : 'Please choose a valid PDF file.');
        return;
      }
      setStagedFile(selectedFile);
    } finally {
      setIsValidating(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const dropped = extractFilesFromDropEvent(e)[0];
    if (dropped) {
      void validateAndStageFile(dropped);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (selected) {
      void validateAndStageFile(selected);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const QUICK_ACTIONS: Array<{
    id: ToolId;
    titleAr: string;
    titleEn: string;
    icon: React.ComponentType<{ className?: string }>;
    accentColor: string;
  }> = [
    { id: 'compress', titleAr: 'ضغط وتقليل الحجم', titleEn: 'Compress PDF', icon: Minimize2, accentColor: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200 dark:border-amber-800' },
    { id: 'edit_pdf', titleAr: 'تحرير النصوص والمحتوى', titleEn: 'Edit PDF', icon: Edit3, accentColor: 'text-brand-600 bg-brand-50 dark:bg-brand-950/40 dark:text-brand-400 border-brand-200 dark:border-brand-800' },
    { id: 'merge', titleAr: 'دمج مع ملفات أخرى', titleEn: 'Merge with files', icon: ArrowDownUp, accentColor: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40 dark:text-sky-400 border-sky-200 dark:border-sky-800' },
    { id: 'protect', titleAr: 'قفل وتشفير بكلمة سر', titleEn: 'Protect & Encrypt', icon: Lock, accentColor: 'text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-400 border-rose-200 dark:border-rose-800' },
    { id: 'split', titleAr: 'تقسيم واستخراج صفحات', titleEn: 'Split Pages', icon: Scissors, accentColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800' },
    { id: 'pdf_to_image', titleAr: 'تحويل إلى صور JPG/PNG', titleEn: 'PDF to Images', icon: Grid, accentColor: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' },
    { id: 'numbering', titleAr: 'ترقيم الصفحات', titleEn: 'Page Numbers', icon: Hash, accentColor: 'text-purple-600 bg-purple-50 dark:bg-purple-950/40 dark:text-purple-400 border-purple-200 dark:border-purple-800' },
    { id: 'signature', titleAr: 'التوقيع الإلكتروني', titleEn: 'Sign Document', icon: PenTool, accentColor: 'text-teal-600 bg-teal-50 dark:bg-teal-950/40 dark:text-teal-400 border-teal-200 dark:border-teal-800' }
  ];

  return (
    <div className="w-full" id="desktop-interactive-dropzone">
      <input
        ref={fileInputRef}
        type="file"
        accept={PDF_INPUT_ACCEPT}
        className="hidden"
        onClick={(e) => e.stopPropagation()}
        onChange={handleFileInputChange}
      />

      {stagedFile ? (
        /* Staged File Active Panel with Instant Action Trays */
        <div className={`w-full rounded-2xl border p-5 sm:p-6 transition-all duration-300 shadow-md ${
          theme === 'dark'
            ? 'bg-stone-900 border-brand-500/50 text-stone-100'
            : 'bg-white border-brand-400 text-stone-900'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200 dark:border-stone-800">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                <FileText className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-base font-bold truncate max-w-md">{stagedFile.name}</h4>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-brand-100 dark:bg-stone-800 text-brand-700 dark:text-brand-300 font-bold shrink-0">
                    {formatFileSize(stagedFile.size)}
                  </span>
                </div>
                <p className="text-xs text-stone-400 mt-0.5">
                  {isAr ? 'تم إدراج المستند بنجاح! اختر العملية التي تريد تطبيقها عليه فوراً:' : 'Document loaded! Choose the operation you want to run immediately:'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setStagedFile(null)}
                className="px-3 py-1.5 rounded-xl border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-600 dark:text-stone-300 flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isAr ? 'إلغاء الملف' : 'Clear file'}</span>
              </button>
            </div>
          </div>

          {/* Quick Action Buttons Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
            {QUICK_ACTIONS.map((action) => {
              const ActionIcon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => onSelectToolWithFile(action.id, stagedFile)}
                  className={`p-3.5 rounded-xl border flex items-center gap-3 transition-all cursor-pointer text-start hover:shadow-md hover:-translate-y-0.5 ${
                    theme === 'dark'
                      ? 'bg-stone-850 hover:bg-stone-800 border-stone-700/80 hover:border-brand-500'
                      : 'bg-stone-50 hover:bg-white border-stone-200 hover:border-brand-500'
                  }`}
                  id={`staged-action-${action.id}`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${action.accentColor}`}>
                    <ActionIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate text-stone-900 dark:text-stone-100">
                      {isAr ? action.titleAr : action.titleEn}
                    </div>
                    <div className="text-[10px] text-stone-400 flex items-center gap-1 mt-0.5">
                      <span>{isAr ? 'بدء المعالجة' : 'Launch'}</span>
                      <ArrowRight className={`w-2.5 h-2.5 ${isRtl ? 'rotate-180' : ''}`} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Standby Dropzone & Hero Launcher */
        <div 
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`w-full rounded-2xl border-2 border-dashed p-6 transition-all duration-200 flex flex-col md:flex-row items-center justify-between gap-6 ${
            isDragOver 
              ? 'border-brand-500 bg-brand-500/10 scale-[1.005]' 
              : theme === 'dark'
              ? 'border-stone-800 bg-stone-900/60 hover:border-brand-500/60 hover:bg-stone-900'
              : 'border-brand-300 bg-white/80 hover:border-brand-500 hover:bg-white'
          }`}
          id="desktop-dropzone-standby"
        >
          {/* Dropzone prompt */}
          <div 
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-4 cursor-pointer group flex-1 min-w-0"
          >
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
              isDragOver
                ? 'bg-brand-500 text-white'
                : 'bg-brand-100 dark:bg-stone-800 text-brand-600 dark:text-brand-400'
            }`}>
              {isValidating ? <RefreshCw className="w-7 h-7 animate-spin" /> : <FileUp className="w-7 h-7" />}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <span>
                  {isValidating
                    ? (isAr ? 'جاري التحقق من الملف واستلامه...' : 'Receiving and verifying PDF file...')
                    : (isAr ? 'اسحب وأفلت أي مستند PDF هنا للبدء الفوري' : 'Drag & drop any PDF document here')}
                </span>
                <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  {isAr ? 'معالجة محلية' : 'Local'}
                </span>
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                {isAr ? 'أو انقر لتصفح الملفات من جهازك · كافة العمليات تتم محلياً دون رفع أي بيانات للسحاب' : 'or click to browse from your computer · Zero data uploaded to any server'}
              </p>
            </div>
          </div>

          {/* Quick Create New Document CTA Button */}
          <div className="shrink-0 flex items-center gap-3">
            <button
              type="button"
              onClick={onCreateNewPdf}
              className="px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs sm:text-sm shadow-sm hover:shadow transition-all flex items-center gap-2 cursor-pointer transform hover:-translate-y-0.5"
              id="desktop-hero-create-pdf-btn"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{isAr ? 'إنشاء ملف PDF جديد' : 'Create New PDF'}</span>
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="mt-3 p-3.5 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl flex items-center gap-2.5 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};

export default DesktopDropzone;
