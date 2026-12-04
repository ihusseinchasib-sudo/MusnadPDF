import React, { useState, useRef } from 'react';
import { 
  Upload, Wrench, Download, Eye, FileText, ArrowRight, CheckCircle2, 
  AlertTriangle, Activity, Check, Info, ChevronDown, ChevronUp, RefreshCw
} from 'lucide-react';
import { formatBytes } from '../utils/pdfProcessor';
import { useApp } from '../context/AppContext';
import { 
  analyzePdfHealth, repairPdfFile, PdfHealthReport, RepairResult 
} from '../utils/pdfRepairEngine';
import { ToolGuideButton } from './HowToGuideModal';
import { ResultPreviewModal } from './ResultPreviewModal';
import { saveToVault } from '../utils/savedFilesVault';
import {
  extractSingleFileFromChangeEvent,
  extractFilesFromDropEvent,
  isPdfFile,
  PDF_INPUT_ACCEPT
} from '../utils/fileUploadHelper';

interface RepairPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

export default function RepairPanel({ onBack }: RepairPanelProps) {
  const { lang, theme, isRtl } = useApp();

  const [file, setFile] = useState<File | null>(null);
  const [healthReport, setHealthReport] = useState<PdfHealthReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStepMsg, setCurrentStepMsg] = useState<string>('');
  
  const [repairMethod, setRepairMethod] = useState<'auto' | 'structural' | 'visual'>('auto');
  const [repairResult, setRepairResult] = useState<RepairResult | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSelectFile = async (selected: File) => {
    setErrorMsg(null);
    setRepairResult(null);
    setHealthReport(null);
    setIsAnalyzing(true);

    const validPdf = await isPdfFile(selected);
    if (!validPdf) {
      setIsAnalyzing(false);
      setErrorMsg(
        lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' :
        lang === 'ku' ? 'تکایە تەنها فایلی PDF هەڵبژێرە.' :
        lang === 'fa' ? 'لطفاً فقط فایل PDF معتبر انتخاب کنید.' :
        lang === 'zh' ? '请仅选择有效的 PDF 文件。' :
        'Please choose valid PDF files only.'
      );
      return;
    }

    setFile(selected);

    try {
      const report = await analyzePdfHealth(selected);
      setHealthReport(report);
      if (report.recommendedMethod === 'visual') {
        setRepairMethod('visual');
      } else if (report.recommendedMethod === 'structural') {
        setRepairMethod('structural');
      } else {
        setRepairMethod('auto');
      }
    } catch (err) {
      console.warn('Health analysis notice:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await handleSelectFile(selected);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = extractFilesFromDropEvent(e);
    if (dropped.length > 0) {
      await handleSelectFile(dropped[0]);
    }
  };

  const handleRepair = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setRepairResult(null);
    setCurrentStepMsg(
      lang === 'ar' ? 'جاري بدء معالجة وتدقيق الملف...' :
      lang === 'ku' ? 'دەستپێکردنی پڕۆسەی چاککردن...' :
      lang === 'fa' ? 'شروع فرآیند تعمیر و بازیابی...' :
      lang === 'zh' ? '正在开始修复文件...' :
      'Starting repair process...'
    );

    try {
      const result = await repairPdfFile(
        file,
        repairMethod,
        (msg) => setCurrentStepMsg(msg),
        lang
      );

      if (result.success && result.repairedBlob) {
        setRepairResult(result);
        const blobUrl = URL.createObjectURL(result.repairedBlob);
        setPreviewBlobUrl(blobUrl);

        // Save permanently to local vault
        const repairedName = (result as any).repairedFileName || `repaired_${file.name}`;
        saveToVault(result.repairedBlob, repairedName, 'repair', 'إصلاح PDF', 'Repair PDF');
      } else {
        setErrorMsg(result.errorMsg || (
          lang === 'ar' ? 'تعذر إصلاح هذا الملف. البيانات الداخلية مدمرة بشكل كامل وغير قابلة للاسترداد.' :
          lang === 'ku' ? 'چاککردنەوەی ئەم فایلە سەرکەوتوو نەبوو. زانیارییەکان تەواو تێکچوون.' :
          lang === 'fa' ? 'تعمیر این فایل ناموفق بود. داده‌های داخلی به کلی آسیب دیده‌اند.' :
          lang === 'zh' ? '无法修复此文件。内部数据已完全损坏。' :
          'Failed to repair file. Internal data streams are permanently corrupted.'
        ));
      }
    } catch (err: any) {
      console.error('Repair execution error:', err);
      setErrorMsg(
        lang === 'ar' ? 'حدث خطأ أثناء معالجة الملف. قد يكون الملف مشوهاً بشكل غير قابل للاسترداد.' :
        lang === 'ku' ? 'هەڵەیەک ڕوویدا لە کاتی پڕۆسەکەدا.' :
        lang === 'fa' ? 'خطایی در حین پردازش رخ داد.' :
        lang === 'zh' ? '修复过程中发生错误。' :
        'An error occurred during file repair. The file might be irreparably damaged.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const triggerDownload = () => {
    if (!repairResult || !repairResult.repairedBlob || !file) return;
    const blobUrl = previewBlobUrl || URL.createObjectURL(repairResult.repairedBlob);
    const baseName = file.name.replace(/\.[^/.]+$/, '');
    const suffix = lang === 'ar' ? '_مصلح' : lang === 'ku' ? '_چاککراو' : lang === 'fa' ? '_تعمیرشده' : '_repaired';
    const repairedName = `${baseName}${suffix}.pdf`;

    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = repairedName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const triggerOpen = () => {
    if (!repairResult || !repairResult.repairedBlob) return;
    if (!previewBlobUrl) {
      setPreviewBlobUrl(URL.createObjectURL(repairResult.repairedBlob));
    }
    setIsPreviewOpen(true);
  };

  const clearFile = () => {
    if (previewBlobUrl) {
      URL.revokeObjectURL(previewBlobUrl);
      setPreviewBlobUrl(null);
    }
    setFile(null);
    setHealthReport(null);
    setRepairResult(null);
    setErrorMsg(null);
    setIsPreviewOpen(false);
  };

  return (
    <div className={`p-6 sm:p-8 rounded-3xl border transition-all duration-300 ${
      theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-300 shadow-xl'
    }`} id="repair-panel-container">
      
      {/* Header */}
      <div className="flex items-center justify-between mb-8 pb-4 border-b border-stone-200 dark:border-stone-800">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onBack ? onBack(Boolean(file || isAnalyzing || isProcessing || repairResult)) : undefined}
            className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
              theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500 hover:text-brand-600'
            }`}
          >
            <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <Wrench className="w-6 h-6 text-brand-500 animate-pulse" />
              <span>
                {lang === 'ar' ? 'إصلاح واسترداد ملفات PDF' :
                 lang === 'ku' ? 'چاککردنەوە و ڕزگارکردنی فایلی PDF' :
                 lang === 'fa' ? 'تعمیر و بازیابی فایل‌های PDF' :
                 lang === 'zh' ? '修复与恢复 PDF 文件' :
                 'Repair & Recover PDF Files'}
              </span>
              <ToolGuideButton toolId="repair" />
            </h2>
            <p className="text-xs text-stone-400 mt-1">
              {lang === 'ar' 
                ? 'فحص وتشخيص أضرار PDF وإعادة بناء الفهارس والترويسات والجداول التالفة واستخراج المحتوى محلياً.' 
                : lang === 'ku'
                ? 'پشکنینی زیانەکانی فایلی PDF و چاککردنەوەی خشتە و پەڕە تێکچووەکان بە پارێزراوی.'
                : 'Diagnose PDF damage and reconstruct broken headers, cross-references, and content streams locally.'}
            </p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-start gap-3 animate-fade-in">
          <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="text-sm font-bold text-red-500">
              {lang === 'ar' ? 'تنبيه الاسترداد:' :
               lang === 'ku' ? 'ئاگاداری:' :
               lang === 'fa' ? 'هشدار بازیابی:' :
               lang === 'zh' ? '恢复提示：' :
               'Recovery Notice:'}
            </h4>
            <p className="text-xs text-stone-400 mt-1 leading-relaxed">{errorMsg}</p>
            {repairMethod !== 'visual' && (
              <button
                onClick={() => {
                  setRepairMethod('visual');
                  handleRepair();
                }}
                className="mt-3 px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {lang === 'ar' ? 'محاولة الاسترداد البصري العميق الآن' :
                   lang === 'ku' ? 'تاقیکردنەوەی چاککردنەوەی بینراو' :
                   lang === 'fa' ? 'امتحان بازیابی بصری عمیق' :
                   lang === 'zh' ? '尝试深度视觉恢复' :
                   'Try Deep Visual Recovery Now'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Upload Zone */}
      {!file && isAnalyzing ? (
        <div className={`border-2 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center text-center min-h-[250px] gap-4 ${
          theme === 'dark' ? 'border-brand-500/40 bg-stone-950/30' : 'border-brand-300 bg-brand-50/20'
        }`}>
          <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
          <p className="text-sm font-bold text-stone-700 dark:text-stone-200">
            {lang === 'ar' ? 'جاري قراءة وفحص ملف الـ PDF...' : 'Reading and inspecting PDF file...'}
          </p>
        </div>
      ) : !file ? (
        <div 
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 min-h-[250px] ${
            theme === 'dark' 
              ? 'border-stone-800 hover:border-brand-500 bg-stone-950/30 hover:bg-stone-950/50' 
              : 'border-brand-300 hover:border-brand-500 bg-brand-50/20 hover:bg-brand-50/50'
          }`}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            onClick={(e) => e.stopPropagation()}
            className="hidden" 
            accept={PDF_INPUT_ACCEPT}
          />
          <div className="w-16 h-16 rounded-2xl bg-brand-500/10 flex items-center justify-center mb-4 text-brand-500">
            <Upload className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-stone-800 dark:text-stone-200">
            {lang === 'ar' ? 'اسحب ملف PDF المعطوب إلى هنا أو اضغط للاختيار' :
             lang === 'ku' ? 'فایلی PDF لێرە دابنێ یان کلیک بکە بۆ هەڵبژاردن' :
             lang === 'fa' ? 'فایل PDF آسیب‌دیده را اینجا بکشید یا انتخاب کنید' :
             lang === 'zh' ? '将损坏的 PDF 拖到此处或点击选择' :
             'Drag damaged PDF here or click to browse'}
          </h3>
          <p className="text-xs text-stone-400 mt-2 max-w-sm">
            {lang === 'ar' 
              ? 'يتعامل التطبيق تلقائياً وبأمان مع كافة الملفات محلياً 100٪ بدون مغادرة متصفحك.' 
              : 'Handles all files locally and safely inside your browser.'}
          </p>
        </div>
      ) : !repairResult ? (
        <div className="flex flex-col gap-6 animate-fade-in">
          {/* File Card & Health Diagnostic */}
          <div className={`p-6 border rounded-3xl flex flex-col gap-4 ${
            theme === 'dark' ? 'bg-stone-950/30 border-stone-800' : 'bg-stone-50 border-stone-200'
          }`}>
            <div className="flex flex-col sm:flex-row items-center gap-4 justify-between">
              <div className="flex items-center gap-3.5 w-full">
                <div className="w-12 h-16 bg-brand-500/10 border border-brand-500/20 rounded-xl flex items-center justify-center text-brand-500 shrink-0 shadow-xs">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-bold text-stone-800 dark:text-stone-100 truncate">{file.name}</h4>
                  <p className="text-xs text-stone-400 mt-1 font-mono">{formatBytes(file.size)}</p>
                </div>
              </div>
              
              <button 
                onClick={clearFile}
                className="px-4 py-2 text-xs font-bold rounded-xl border border-stone-300 dark:border-stone-800 text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer w-full sm:w-auto"
              >
                {lang === 'ar' ? 'تغيير الملف' :
                 lang === 'ku' ? 'گۆڕینی فایل' :
                 lang === 'fa' ? 'تغییر فایل' :
                 lang === 'zh' ? '更改文件' :
                 'Change File'}
              </button>
            </div>

            {/* Health Analysis Report Badge */}
            {isAnalyzing ? (
              <div className="p-3 bg-brand-500/10 border border-brand-500/20 rounded-2xl flex items-center gap-3 animate-pulse">
                <Activity className="w-4 h-4 text-brand-500 animate-spin" />
                <span className="text-xs font-bold text-brand-500">
                  {lang === 'ar' ? 'جاري تحليل وتشخيص سلامة بنية الملف...' :
                   lang === 'ku' ? 'پشکنینی پێکهاتەی فایلەکە...' :
                   'Analyzing file structure and health...'}
                </span>
              </div>
            ) : healthReport && (
              <div className={`p-4 rounded-2xl border flex flex-col gap-2.5 ${
                healthReport.isCorrupt 
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400' 
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
              }`}>
                <div className="flex items-center gap-2 font-bold text-xs">
                  {healthReport.isCorrupt ? (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {healthReport.isCorrupt 
                      ? (lang === 'ar' ? 'تقرير الفحص: تم اكتشاف أضرار في بنية هذا الملف' :
                         lang === 'ku' ? 'ڕاپۆرت: زیان لە پێکهاتەی فایلەکە دۆزرایەوە' :
                         'Diagnostic Report: Damage detected in file structure')
                      : (lang === 'ar' ? 'تقرير الفحص: الترويسة والفهرس بحالة جيدة' :
                         'Diagnostic Report: Header & index in good condition')}
                  </span>
                </div>

                {/* Detected Issues List */}
                {healthReport.issues.length > 0 ? (
                  <div className="flex flex-col gap-1.5 pt-1 border-t border-stone-200/20">
                    <span className="text-[11px] font-bold opacity-80">
                      {lang === 'ar' ? 'المشاكل المكتشفة:' :
                       lang === 'ku' ? 'کێشە دۆزراوەکان:' :
                       'Detected Issues:'}
                    </span>
                    <ul className="text-[11px] space-y-1 pl-2">
                      {healthReport.issues.map((issue) => (
                        <li key={issue.id} className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0"></span>
                          <span>{lang === 'ar' ? issue.titleAr : issue.titleEn}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="text-[11px] opacity-80">
                    {lang === 'ar' 
                      ? 'يمكنك إجراء إعادة بناء ومعالجة لتحسين الفهرس وتحديث الجداول المرجعية.' 
                      : 'You can process and rebuild to optimize index and update reference tables.'}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Repair Options Selection */}
          <div className="flex flex-col gap-3">
            <h3 className="text-xs font-bold text-stone-400 uppercase tracking-wider">
              {lang === 'ar' ? 'اختر طريقة معالجة واسترداد الملف:' :
               lang === 'ku' ? 'شێوازی چاککردنەوە هەڵبژێرە:' :
               'Select recovery method:'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                onClick={() => setRepairMethod('auto')}
                className={`p-4 border rounded-2xl flex flex-col items-start text-start transition cursor-pointer ${
                  repairMethod === 'auto'
                    ? 'border-brand-500 bg-brand-500/10'
                    : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800/50'
                }`}
              >
                <div className="flex items-center gap-2 mb-1 font-bold text-xs">
                  <span className={`w-2 h-2 rounded-full ${repairMethod === 'auto' ? 'bg-brand-500' : 'bg-stone-400'}`}></span>
                  <span className={theme === 'dark' ? 'text-stone-200' : 'text-stone-800'}>
                    {lang === 'ar' ? 'إصلاح ذكي شامل (موصى به)' :
                     lang === 'ku' ? 'چاککردنی زیرەکی هەمەلایەنە' :
                     'Multi-Stage Smart Repair'}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-stone-400">
                  {lang === 'ar' 
                    ? 'يتنقل تلقائياً من الإصلاح الهيكلي الخفيف وصولاً لإعادة بناء الفهارس والاسترداد البصري.' 
                    : 'Progressively escalates from structural cleanup to deep visual recovery.'}
                </p>
              </button>

              <button
                onClick={() => setRepairMethod('structural')}
                className={`p-4 border rounded-2xl flex flex-col items-start text-start transition cursor-pointer ${
                  repairMethod === 'structural'
                    ? 'border-brand-500 bg-brand-500/10'
                    : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800/50'
                }`}
              >
                <div className="flex items-center gap-2 mb-1 font-bold text-xs">
                  <span className={`w-2 h-2 rounded-full ${repairMethod === 'structural' ? 'bg-brand-500' : 'bg-stone-400'}`}></span>
                  <span className={theme === 'dark' ? 'text-stone-200' : 'text-stone-800'}>
                    {lang === 'ar' ? 'إصلاح الهيكل وجداول المراجع' :
                     lang === 'ku' ? 'چاککردنەوەی پێکهاتە و خشتەکان' :
                     'Structural & XRef Repair'}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-stone-400">
                  {lang === 'ar' 
                    ? 'يحافظ على التنسيق والخطوط الأصلية ويصلح الترويسات وجداول المراجع المكسورة.' 
                    : 'Preserves original text & vector layout while repairing headers & XRef offsets.'}
                </p>
              </button>

              <button
                onClick={() => setRepairMethod('visual')}
                className={`p-4 border rounded-2xl flex flex-col items-start text-start transition cursor-pointer ${
                  repairMethod === 'visual'
                    ? 'border-brand-500 bg-brand-500/10'
                    : 'border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800/50'
                }`}
              >
                <div className="flex items-center gap-2 mb-1 font-bold text-xs">
                  <span className={`w-2 h-2 rounded-full ${repairMethod === 'visual' ? 'bg-brand-500' : 'bg-stone-400'}`}></span>
                  <span className={theme === 'dark' ? 'text-stone-200' : 'text-stone-800'}>
                    {lang === 'ar' ? 'الاسترداد البصري المباشر' :
                     lang === 'ku' ? 'ڕزگارکردنی بینراو' :
                     'Visual Canvas Recovery'}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-stone-400">
                  {lang === 'ar' 
                    ? 'رسم واستخراج المحتوى برمجياً صفحة بصفحة وإعادة بناء المستند بالكامل.' 
                    : 'Redraws layout and extracts pages safely even if internal data is damaged.'}
                </p>
              </button>
            </div>
          </div>

          <button
            onClick={handleRepair}
            className="w-full py-4 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-2xl shadow-md hover:shadow-lg transition cursor-pointer flex items-center justify-center gap-2 text-sm"
          >
            <Wrench className="w-5 h-5" />
            <span>
              {lang === 'ar' ? 'بدء معالجة واسترداد الملف' :
               lang === 'ku' ? 'دەستپێکردنی چاککردنەوەی فایل' :
               lang === 'fa' ? 'شروع تعمیر فایل' :
               lang === 'zh' ? '开始修复文件' :
               'Start Repairing File'}
            </span>
          </button>
        </div>
      ) : (
        /* Results View */
        <div className="flex flex-col gap-6 animate-fade-in">
          <div className="p-6 border border-emerald-500/20 bg-emerald-500/5 rounded-3xl flex flex-col items-center text-center gap-4">
            <div className="w-16 h-16 bg-emerald-500/10 text-emerald-500 rounded-2xl flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-stone-800 dark:text-stone-100">
                {lang === 'ar' ? 'تم استرداد وإصلاح الملف بنجاح!' :
                 lang === 'ku' ? 'فایلەکە بە سەرکەوتوویی چاککرایەوە!' :
                 lang === 'fa' ? 'فایل با موفقیت تعمیر شد!' :
                 lang === 'zh' ? '文件修复并验证成功！' :
                 'File Repaired & Verified Successfully!'}
              </h3>
              <p className="text-xs text-stone-400 mt-1 max-w-sm">
                {lang === 'ar' 
                  ? `تم استخدام آلية (${repairResult.methodUsedTitleAr}) والتأكد من سلامة الملف.` 
                  : `Successfully recovered using ${repairResult.methodUsedTitleEn}.`}
              </p>
            </div>

            {/* Verified Details Card */}
            <div className={`w-full max-w-md border rounded-2xl p-4 flex flex-col gap-3 ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
            }`}>
              <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-5 h-5 text-brand-500 shrink-0" />
                  <span className="text-xs font-bold text-stone-800 dark:text-stone-200 truncate">{file.name}</span>
                </div>
                <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-500 text-[10px] font-bold rounded-lg shrink-0 flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  {lang === 'ar' ? `${repairResult.verifiedPageCount} صفحة مؤكدة` :
                   lang === 'ku' ? `${repairResult.verifiedPageCount} لاپەڕەی پشتڕاستکراو` :
                   `${repairResult.verifiedPageCount} pages verified`}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-stone-400">
                <span>{lang === 'ar' ? 'الحجم الأصلي:' : 'Original:'} {formatBytes(repairResult.originalSizeBytes)}</span>
                <span>{lang === 'ar' ? 'الحجم النهائي:' : 'Repaired:'} {formatBytes(repairResult.repairedSizeBytes)}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-4 w-full max-w-md">
              <button
                onClick={triggerOpen}
                className={`py-3.5 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 border cursor-pointer ${
                  theme === 'dark' 
                    ? 'border-stone-800 bg-stone-900 hover:bg-stone-800 text-stone-300' 
                    : 'border-stone-200 bg-white hover:bg-stone-100 text-stone-600 shadow-2xs'
                }`}
              >
                <Eye className="w-4 h-4" />
                <span>
                  {lang === 'ar' ? 'معاينة الملف' :
                   lang === 'ku' ? 'بینینی ئەنجام' :
                   lang === 'fa' ? 'پیش‌نمایش' :
                   lang === 'zh' ? '预览文件' :
                   'View File'}
                </span>
              </button>
              
              <button
                onClick={triggerDownload}
                className="py-3.5 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 bg-[#556B2F] hover:bg-[#485b28] text-white shadow-md cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {lang === 'ar' ? 'تحميل الملف المُصلَح' :
                   lang === 'ku' ? 'داگرتنی فایلی چاککراو' :
                   lang === 'fa' ? 'دانلود فایل تعمیر شده' :
                   lang === 'zh' ? '下载修复后的文件' :
                   'Download Repaired File'}
                </span>
              </button>
            </div>

            {/* Step Log Toggle */}
            <div className="w-full max-w-md mt-2">
              <button
                onClick={() => setShowLog(!showLog)}
                className="text-xs text-stone-400 hover:text-stone-200 flex items-center justify-center gap-1 mx-auto cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
                <span>
                  {lang === 'ar' ? 'عرض سجل وتفاصيل خطوات المعالجة' :
                   lang === 'ku' ? 'پیشاندانی تۆماری هەنگاوەکان' :
                   'Show Processing Log'}
                </span>
                {showLog ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showLog && (
                <div className="mt-3 p-3 bg-stone-950/80 border border-stone-800 rounded-xl text-start text-[11px] font-mono text-stone-400 space-y-1.5 max-h-40 overflow-y-auto">
                  {repairResult.recoveryLog.map((logItem, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <span className="text-emerald-400 shrink-0">✓</span>
                      <span>{logItem}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button 
              onClick={clearFile}
              className="text-xs text-brand-500 font-bold hover:underline cursor-pointer mt-3"
            >
              {lang === 'ar' ? 'إصلاح ملف PDF آخر' :
               lang === 'ku' ? 'چاککردنەوەی فایلێکی تر' :
               lang === 'fa' ? 'تعمیر یک فایل دیگر' :
               lang === 'zh' ? '修复另一个 PDF 文件' :
               'Repair another PDF file'}
            </button>
          </div>
        </div>
      )}

      {/* Result Preview Modal */}
      {previewBlobUrl && file && (
        <ResultPreviewModal
          isOpen={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          fileUrl={previewBlobUrl}
          fileName={file.name}
          lang={lang}
        />
      )}

      {/* Processing Loader Modal Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 bg-stone-950/60 backdrop-blur-xs z-50 flex flex-col items-center justify-center p-4 animate-fade-in text-center">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center gap-4 animate-scale-in">
            <div className="relative w-16 h-16 flex items-center justify-center animate-spin">
              <div className="absolute inset-0 rounded-full bg-[#556B2F]/10 animate-ping opacity-30"></div>
              <div className="absolute inset-0 rounded-full border-4 border-[#556B2F]/10"></div>
              <div className="absolute inset-0 rounded-full border-4 border-t-transparent border-[#556B2F]"></div>
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-800 dark:text-stone-100">
                {lang === 'ar' ? 'جاري الاسترداد وإعادة بناء المستند...' :
                 lang === 'ku' ? 'ڕزگارکردن و دروستکردنەوەی دۆکیۆمێنت...' :
                 'Recovering & rebuilding document...'}
              </h3>
              <p className="text-xs text-brand-500 font-medium mt-2 min-h-[32px] leading-relaxed">
                {currentStepMsg}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
