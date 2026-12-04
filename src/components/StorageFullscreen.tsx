import React, { useState, useEffect } from 'react';
import { 
  ArrowRight, 
  ArrowLeft, 
  Trash2, 
  RotateCcw, 
  AlertTriangle, 
  FileText, 
  Clock, 
  CheckCircle2, 
  X, 
  HardDrive,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { PdfCutDeleteIcon } from './PdfCutDeleteIcon';
import { useApp } from '../context/AppContext';
import { isRTL } from '../utils/appTranslations';
import { 
  getAllTrashItems, 
  restoreTrashItem, 
  deletePermanently, 
  TrashItem 
} from '../utils/recycleBinStorage';

interface StorageFullscreenProps {
  isOpen: boolean;
  onClose: () => void;
}

export function StorageFullscreen({ isOpen, onClose }: StorageFullscreenProps) {
  const { lang, autoSaveModified, setAutoSaveModified } = useApp();
  const [currentView, setCurrentView] = useState<'storage' | 'trash'>('storage');
  const [trashItems, setTrashItems] = useState<TrashItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<TrashItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isRtl = isRTL(lang);

  // Load trash items
  const loadTrash = async () => {
    try {
      const items = await getAllTrashItems();
      setTrashItems(items);
    } catch (err) {
      console.warn('Could not load trash items:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadTrash();
      setCurrentView('storage');
      setDeleteConfirmItem(null);
    }
  }, [isOpen]);

  // Listen for external updates to trash
  useEffect(() => {
    const handleTrashUpdated = () => {
      loadTrash();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('hudhud_trash_updated', handleTrashUpdated);
      return () => window.removeEventListener('hudhud_trash_updated', handleTrashUpdated);
    }
  }, []);

  // Update countdown every second
  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Handle Restore
  const handleRestore = async (item: TrashItem) => {
    try {
      const res = await restoreTrashItem(item.id);
      if (res.success) {
        showToast(
          lang === 'ar'
            ? `تمت استعادة "${res.name}" بنجاح`
            : `Restored "${res.name}" successfully`
        );
        await loadTrash();
      }
    } catch (err) {
      console.error('Failed to restore:', err);
    }
  };

  // Handle Confirm Permanent Delete
  const handleConfirmDelete = async () => {
    if (!deleteConfirmItem) return;
    try {
      await deletePermanently(deleteConfirmItem.id);
      showToast(
        lang === 'ar' 
          ? `تم حذف الملف نهائياً` 
          : `File permanently deleted`
      );
      setDeleteConfirmItem(null);
      await loadTrash();
    } catch (err) {
      console.error('Failed to delete permanently:', err);
    }
  };

  // Format Countdown: HH:MM:SS or 00:00
  const formatCountdown = (expiresAt: number) => {
    const remainingMs = Math.max(0, expiresAt - now);
    if (remainingMs <= 0) {
      return '00:00';
    }
    const hours = Math.floor(remainingMs / (1000 * 60 * 60));
    const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((remainingMs % (1000 * 60)) / 1000);

    const hStr = String(hours).padStart(2, '0');
    const mStr = String(minutes).padStart(2, '0');
    const sStr = String(seconds).padStart(2, '0');

    return `${hStr}:${mStr}:${sStr}`;
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex flex-col bg-stone-100 dark:bg-stone-950 text-stone-900 dark:text-stone-100 animate-fade-in overflow-hidden select-none"
      dir={isRtl ? 'rtl' : 'ltr'}
      id="storage-fullscreen-page"
    >
      {/* Top Header */}
      <header className="h-14 px-4 sm:px-6 bg-white dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (currentView === 'trash') {
                setCurrentView('storage');
              } else {
                onClose();
              }
            }}
            className="p-2 -m-2 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
            id="storage-back-btn"
            title={lang === 'ar' ? 'رجوع' : 'Back'}
          >
            {isRtl ? <ArrowRight className="w-5 h-5" /> : <ArrowLeft className="w-5 h-5" />}
            <span className="hidden sm:inline">{lang === 'ar' ? 'رجوع' : 'Back'}</span>
          </button>

          <div className="h-4 w-px bg-stone-200 dark:bg-stone-800 mx-0.5" />

          {currentView === 'storage' ? (
            <div className="flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-stone-700 dark:text-stone-300" />
              <h1 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                {lang === 'ar' ? 'التخزين' : 'Storage'}
              </h1>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <PdfCutDeleteIcon size={20} className="text-stone-700 dark:text-stone-300" />
              <h1 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                {lang === 'ar' ? 'سلة المحذوفات' : 'Recycle Bin'}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-700">
                {trashItems.length}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
          title={lang === 'ar' ? 'إغلاق' : 'Close'}
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 max-w-2xl mx-auto w-full">
        
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-stone-900/95 dark:bg-stone-800/95 text-white text-xs font-bold shadow-lg border border-stone-700 flex items-center gap-2 animate-fade-in backdrop-blur-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* VIEW 1: Main Storage Overview */}
        {currentView === 'storage' && (
          <div className="space-y-3">
            {/* Setting 1: Auto-save Modified Files */}
            <div 
              className="bg-white dark:bg-stone-900 rounded-xl p-4 border border-stone-200 dark:border-stone-800 shadow-xs"
              id="storage-autosave-card"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 flex items-center justify-center shrink-0">
                    <HardDrive className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col">
                    <h2 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100">
                      {lang === 'ar' ? 'تخزين الملفات المعدلة تلقائياً' : 'Auto-save modified files'}
                    </h2>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 leading-relaxed">
                      {lang === 'ar' 
                        ? 'حفظ النسخ الناتجة من الدمج والضغط والتعديل تلقائياً في المتصفح. (لا يؤثر على أداة إنشاء PDF)'
                        : 'Automatically save compressed, merged, and edited PDFs in browser.'}
                    </p>
                  </div>
                </div>

                {/* Smooth Toggle Switch (Clean, only تشغيل / إيقاف, no extra badges) */}
                <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                  <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                    {autoSaveModified ? (lang === 'ar' ? 'تشغيل' : 'ON') : (lang === 'ar' ? 'إيقاف' : 'OFF')}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoSaveModified}
                    onClick={() => setAutoSaveModified(!autoSaveModified)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      autoSaveModified 
                        ? 'bg-[#556B2F]' 
                        : 'bg-stone-300 dark:bg-stone-700'
                    }`}
                    id="storage-autosave-switch"
                    title={lang === 'ar' ? 'تبديل التخزين التلقائي' : 'Toggle auto-save'}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out my-1 ${
                        isRtl
                          ? autoSaveModified ? '-translate-x-6 ms-1' : '-translate-x-1 ms-1'
                          : autoSaveModified ? 'translate-x-6 ms-1' : 'translate-x-1 ms-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Navigation Button 2: Go to Dedicated Recycle Bin Screen */}
            <button
              type="button"
              onClick={() => setCurrentView('trash')}
              className="w-full bg-white dark:bg-stone-900 rounded-xl p-4 border border-stone-200 dark:border-stone-800 shadow-xs hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-50/60 dark:hover:bg-stone-850/60 transition cursor-pointer flex items-center justify-between gap-3 text-start group"
              id="storage-open-trash-btn"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100">
                      {lang === 'ar' ? 'سلة المحذوفات' : 'Recycle Bin'}
                    </span>
                    <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-700">
                      {trashItems.length}
                    </span>
                  </div>
                  <span className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                    {lang === 'ar' 
                      ? 'يتم الاحتفاظ بالملفات المحذوفة مؤقتاً لمدة 24 ساعة' 
                      : 'Deleted files kept temporarily for 24 hours'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 text-stone-400 group-hover:text-stone-700 dark:group-hover:text-stone-200 transition-colors shrink-0">
                {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </div>
            </button>
          </div>
        )}

        {/* VIEW 2: Dedicated Recycle Bin Screen */}
        {currentView === 'trash' && (
          <div className="space-y-4">
            {/* Top Info Note */}
            <p className="text-[11px] text-stone-500 dark:text-stone-400 px-1 leading-relaxed">
              {lang === 'ar'
                ? 'يتم الاحتفاظ بالملفات المحذوفة مؤقتاً لمدة 24 ساعة، وتحذف تلقائياً عند انتهاء العداد'
                : 'Deleted files are kept temporarily for 24 hours, and automatically removed when the countdown expires'}
            </p>

            {/* Trash Items List or Empty State */}
            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-stone-400 text-xs">
                <div className="w-5 h-5 border-2 border-stone-300 border-t-[#556B2F] rounded-full animate-spin" />
                <span>{lang === 'ar' ? 'جارٍ التحميل...' : 'Loading...'}</span>
              </div>
            ) : trashItems.length === 0 ? (
              <div className="py-16 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-stone-100 dark:bg-stone-850 flex items-center justify-center text-stone-400">
                  <PdfCutDeleteIcon size={24} className="text-stone-400" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200">
                    {lang === 'ar' ? 'سلة المحذوفات فارغة' : 'Recycle Bin is empty'}
                  </h3>
                  <p className="text-[11px] text-stone-400 max-w-sm mt-1">
                    {lang === 'ar'
                      ? 'أي ملف تحذفه من الملفات المعدلة أو أداة إنشاء PDF سيبقى هنا لمدة 24 ساعة ليمكنك استعادته'
                      : 'Any file deleted from saved files or PDF creator will be kept here for 24 hours.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {trashItems.map((item) => {
                  const countdownText = formatCountdown(item.expiresAt);

                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-stone-300 dark:hover:border-stone-700 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                      id={`trash-item-${item.id}`}
                    >
                      {/* Left: Thumbnail + File name */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {/* Thumbnail */}
                        <div className="w-10 h-13 rounded-md bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shrink-0 overflow-hidden flex items-center justify-center">
                          {item.thumbnailUrl ? (
                            <img
                              src={item.thumbnailUrl}
                              alt={item.fileName}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-stone-400">
                              <FileText className="w-4 h-4 text-stone-400" />
                              <span className="text-[7px] font-bold uppercase text-stone-400">PDF</span>
                            </div>
                          )}
                        </div>

                        {/* Name & Origin Badge */}
                        <div className="flex flex-col min-w-0 flex-1">
                          <span 
                            className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200 truncate"
                            title={item.fileName}
                          >
                            {item.fileName}
                          </span>

                          <div className="flex items-center gap-2 mt-0.5">
                            <span className={`px-1.5 py-0.2 rounded text-[9px] font-medium ${
                              item.sourceType === 'pdf_creator'
                                ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                                : 'bg-blue-100 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300'
                            }`}>
                              {item.sourceType === 'pdf_creator'
                                ? (lang === 'ar' ? 'أداة إنشاء PDF' : 'PDF Creator')
                                : (lang === 'ar' ? 'ملف معدل محفوظ' : 'Modified File')}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Red Countdown + Action Buttons */}
                      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-100 dark:border-stone-800">
                        {/* Red Countdown Timer */}
                        <div 
                          className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/40 shrink-0"
                          title={lang === 'ar' ? 'الوقت المتبقي للحذف التلقائي' : 'Time remaining until auto deletion'}
                        >
                          <Clock className="w-3 h-3 text-red-500 animate-pulse" />
                          <span className="text-xs font-mono font-bold text-red-600 dark:text-red-400">
                            {countdownText}
                          </span>
                        </div>

                        {/* Action Buttons: حذف و استعادة */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Permanent Delete Button */}
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmItem(item)}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 active:scale-[0.98]"
                            id={`delete-trash-btn-${item.id}`}
                            title={lang === 'ar' ? 'حذف' : 'Delete'}
                          >
                            <PdfCutDeleteIcon size={14} />
                            <span>{lang === 'ar' ? 'حذف' : 'Delete'}</span>
                          </button>

                          {/* Restore Button */}
                          <button
                            type="button"
                            onClick={() => handleRestore(item)}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer bg-[#556B2F] hover:bg-[#465926] text-white shadow-2xs active:scale-[0.98]"
                            id={`restore-trash-btn-${item.id}`}
                            title={lang === 'ar' ? 'استعادة' : 'Restore'}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'استعادة' : 'Restore'}</span>
                          </button>
                        </div>
                      </div>

                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>

      {/* Confirmation Dialog for Permanent Deletion */}
      {deleteConfirmItem && (
        <div 
          className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          id="trash-confirm-modal"
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl max-w-sm w-full p-5 shadow-2xl flex flex-col items-center text-center space-y-3">
            
            <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-stone-600 dark:text-stone-300">
              <PdfCutDeleteIcon size={22} />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200 leading-relaxed">
                {lang === 'ar'
                  ? 'إذا قمت بتأكيد الحذف لن تستطيع استعادة الملف المحذوف بعدها'
                  : 'If you confirm deletion, you will not be able to recover this file afterwards.'}
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate max-w-xs px-2 font-mono">
                {deleteConfirmItem.fileName}
              </p>
            </div>

            <div className="w-full flex flex-col gap-2 pt-1">
              {/* Confirm Delete Button */}
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="w-full py-2 rounded-lg bg-stone-800 hover:bg-stone-900 dark:bg-stone-700 dark:hover:bg-stone-600 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.98]"
                id="confirm-permanent-delete-btn"
              >
                <PdfCutDeleteIcon size={16} />
                <span>{lang === 'ar' ? 'تأكيد الحذف' : 'Confirm Delete'}</span>
              </button>

              {/* Cancel Button */}
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                className="w-full py-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-bold text-stone-600 dark:text-stone-300 transition cursor-pointer active:scale-[0.98]"
                id="cancel-permanent-delete-btn"
              >
                <span>{lang === 'ar' ? 'تراجع' : 'Cancel'}</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
