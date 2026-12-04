import React, { useState, useEffect, useMemo } from 'react';
import { 
  FolderArchive, Download, X, Eye,
  Search, ArrowRight, ArrowLeft, AlertCircle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { 
  getAllVaultFiles, getVaultFile, deleteVaultFile, clearVaultFiles,
  SavedVaultFile
} from '../utils/savedFilesVault';
import { moveToTrashFromVault } from '../utils/recycleBinStorage';
import { generatePDFThumbnail } from '../utils/pdfProcessor';
import { ShareIconButton } from './ShareModal';
import { ResultPreviewModal } from './ResultPreviewModal';
import { PdfCutDeleteIcon } from './PdfCutDeleteIcon';

interface SavedFilesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface DeleteConfirmState {
  isOpen: boolean;
  type: 'single' | 'all';
  id?: string;
  fileName?: string;
}

export function SavedFilesModal({ isOpen, onClose }: SavedFilesModalProps) {
  const { lang, theme, isRtl } = useApp();
  const [files, setFiles] = useState<SavedVaultFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewItem, setPreviewItem] = useState<{ url: string; name: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedToolFilter, setSelectedToolFilter] = useState('all');
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadFiles = async () => {
    setLoading(true);
    const list = await getAllVaultFiles(false);
    setFiles(list);
    setLoading(false);
  };

  useEffect(() => {
    if (isOpen) {
      loadFiles();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleVaultUpdated = () => {
      if (isOpen) {
        loadFiles();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('hudhud_vault_updated', handleVaultUpdated);
      return () => window.removeEventListener('hudhud_vault_updated', handleVaultUpdated);
    }
  }, [isOpen]);

  const filteredFiles = useMemo(() => {
    return files.filter(f => {
      const matchesSearch = !searchQuery.trim() || 
        f.fileName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.toolNameAr.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.toolNameEn.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesTool = selectedToolFilter === 'all' || f.toolId === selectedToolFilter;
      return matchesSearch && matchesTool;
    });
  }, [files, searchQuery, selectedToolFilter]);

  const uniqueTools = useMemo(() => {
    const map = new Map<string, { id: string; nameAr: string; nameEn: string; count: number }>();
    files.forEach(f => {
      const existing = map.get(f.toolId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(f.toolId, { id: f.toolId, nameAr: f.toolNameAr, nameEn: f.toolNameEn, count: 1 });
      }
    });
    return Array.from(map.values());
  }, [files]);

  if (!isOpen) return null;

  const handleDownload = async (file: SavedVaultFile) => {
    let buffer = file.dataBuffer;
    if (!buffer) {
      const full = await getVaultFile(file.id);
      buffer = full?.dataBuffer;
    }
    if (!buffer) return;
    const blob = new Blob([buffer], { type: file.fileType || 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePreview = async (file: SavedVaultFile) => {
    let buffer = file.dataBuffer;
    if (!buffer) {
      const full = await getVaultFile(file.id);
      buffer = full?.dataBuffer;
    }
    if (!buffer) return;
    if (previewItem?.url) {
      URL.revokeObjectURL(previewItem.url);
    }
    const blob = new Blob([buffer], { type: file.fileType || 'application/pdf' });
    const url = URL.createObjectURL(blob);
    setPreviewItem({ url, name: file.fileName });
  };

  // Revoke preview item URL on component unmount
  useEffect(() => {
    return () => {
      if (previewItem?.url) {
        URL.revokeObjectURL(previewItem.url);
      }
    };
  }, [previewItem?.url]);

  const handleExecuteDelete = async () => {
    if (!deleteConfirm) return;
    const confirmData = { ...deleteConfirm };
    setDeleteConfirm(null);
    setIsDeleting(false);

    try {
      if (confirmData.type === 'single' && confirmData.id) {
        const idToDelete = confirmData.id;
        const target = files.find(f => f.id === idToDelete);
        
        // Immediate optimistic UI update (0ms delay for the user)
        setFiles(prev => prev.filter(f => f.id !== idToDelete));

        // Background persistence
        (async () => {
          try {
            if (target) {
              await moveToTrashFromVault(target);
            }
            await deleteVaultFile(idToDelete);
          } catch (err) {
            console.error('Error during deletion:', err);
          }
        })();
      } else if (confirmData.type === 'all') {
        const allFiles = [...files];
        
        // Immediate optimistic UI update
        setFiles([]);

        // Background persistence
        (async () => {
          try {
            for (const target of allFiles) {
              await moveToTrashFromVault(target);
            }
            await clearVaultFiles();
          } catch (err) {
            console.error('Error during clear all:', err);
          }
        })();
      }
    } catch (err) {
      console.error('Error in handleExecuteDelete:', err);
    }
  };

  const formatSize = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <>
      <div 
        className="fixed inset-0 z-50 flex flex-col bg-stone-100 dark:bg-stone-950 text-stone-900 dark:text-stone-100 animate-fade-in overflow-hidden select-none"
        dir={isRtl ? 'rtl' : 'ltr'}
        id="saved-files-fullscreen-view"
      >
        {/* Fullscreen Top Header */}
        <header className="h-16 px-4 sm:px-6 bg-white dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between shrink-0 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="p-2 -mr-1.5 sm:mr-0 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition cursor-pointer flex items-center gap-1.5 font-bold text-sm"
              title={lang === 'ar' ? 'رجوع للرئيسية' : 'Back to Home'}
              id="saved-files-back-btn"
            >
              {isRtl ? <ArrowRight className="w-5 h-5" /> : <ArrowLeft className="w-5 h-5" />}
              <span className="hidden sm:inline">{lang === 'ar' ? 'رجوع' : 'Back'}</span>
            </button>

            <div className="h-6 w-px bg-stone-200 dark:bg-stone-800 hidden sm:block" />

            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center font-bold shrink-0">
                <FolderArchive className="w-5 h-5" />
              </div>
              <h1 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 truncate">
                {lang === 'ar' ? 'الملفات المعدلة المحفوظة' : 'Saved Modified Files'}
              </h1>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2">
            {files.length > 0 && (
              <button
                type="button"
                onClick={() => setDeleteConfirm({ isOpen: true, type: 'all' })}
                className="px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-750 text-stone-700 dark:text-stone-300 font-medium text-xs transition cursor-pointer flex items-center gap-2 shrink-0 border border-stone-200 dark:border-stone-700"
                title={lang === 'ar' ? 'حذف كافة الملفات المحفوظة' : 'Clear all files'}
                id="saved-files-clear-all-btn"
              >
                <PdfCutDeleteIcon isCutting={false} size={18} />
                <span className="hidden md:inline">{lang === 'ar' ? 'حذف الكل' : 'Clear All'}</span>
              </button>
            )}
          </div>
        </header>

        {/* Filter & Search Bar */}
        {files.length > 0 && (
          <div className="px-4 sm:px-8 py-3 bg-white dark:bg-stone-900/80 border-b border-stone-200 dark:border-stone-800/80 flex flex-col sm:flex-row gap-3 items-center justify-between shrink-0">
            {/* Search Input */}
            <div className="relative w-full sm:max-w-md">
              <Search className={`w-4 h-4 absolute top-1/2 -translate-y-1/2 text-stone-400 ${isRtl ? 'right-3' : 'left-3'}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'بحث في أسماء الملفات المحفوظة...' : 'Search saved files...'}
                className={`w-full text-xs sm:text-sm py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/60 text-stone-800 dark:text-stone-200 outline-hidden focus:border-brand-500 focus:bg-white dark:focus:bg-stone-800 transition ${
                  isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'
                }`}
                id="saved-files-search-input"
              />
            </div>

            {/* Tool Filter Chips */}
            {uniqueTools.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 custom-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedToolFilter('all')}
                  className={`text-xs px-3 py-1.5 rounded-xl font-bold transition cursor-pointer shrink-0 ${
                    selectedToolFilter === 'all'
                      ? 'bg-brand-500 text-white shadow-xs'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                  }`}
                >
                  {lang === 'ar' ? 'الكل' : 'All'}
                </button>
                {uniqueTools.map(tool => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setSelectedToolFilter(tool.id)}
                    className={`text-xs px-3 py-1.5 rounded-xl font-bold transition cursor-pointer shrink-0 flex items-center gap-1 ${
                      selectedToolFilter === tool.id
                        ? 'bg-brand-500 text-white shadow-xs'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                    }`}
                  >
                    <span>{lang === 'ar' ? tool.nameAr : tool.nameEn}</span>
                    <span className="text-[10px] opacity-75 font-mono">({tool.count})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar">
          <div className="max-w-6xl mx-auto">
            {loading ? (
              <div className="py-24 text-center text-stone-400 flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-bold text-stone-600 dark:text-stone-300">
                  {lang === 'ar' ? 'جاري تحميل الملفات المحفوظة...' : 'Loading saved files...'}
                </p>
              </div>
            ) : files.length === 0 ? (
              <div className="py-24 text-center text-stone-400 flex flex-col items-center justify-center gap-4 max-w-md mx-auto">
                <div className="w-20 h-20 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex items-center justify-center text-stone-400 shadow-xs">
                  <FolderArchive className="w-10 h-10 text-stone-300 dark:text-stone-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-stone-700 dark:text-stone-200">
                    {lang === 'ar' ? 'لا توجد ملفات محفوظة حالياً' : 'No saved files yet'}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                    {lang === 'ar'
                      ? 'عند تعديل أو معالجة أي ملف PDF، سيتم حفظ نسختك الناتجة هنا تلقائياً لسهولة الوصول إليها وتحميلها في أي وقت.'
                      : 'When you edit or process any PDF file, your output will be automatically saved here for quick access.'}
                  </p>
                </div>
              </div>
            ) : filteredFiles.length === 0 ? (
              <div className="py-24 text-center text-stone-400 max-w-sm mx-auto">
                <Search className="w-10 h-10 mx-auto text-stone-300 dark:text-stone-600 mb-3" />
                <p className="text-sm font-bold text-stone-700 dark:text-stone-200">
                  {lang === 'ar' ? 'لا توجد نتائج تطابق بحثك' : 'No matching files found'}
                </p>
                <button
                  type="button"
                  onClick={() => { setSearchQuery(''); setSelectedToolFilter('all'); }}
                  className="mt-3 text-xs text-brand-600 dark:text-brand-400 font-bold hover:underline cursor-pointer"
                >
                  {lang === 'ar' ? 'إعادة ضبط البحث والتصفية' : 'Reset search & filters'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredFiles.map((f) => {
                  const blob = new Blob([f.dataBuffer], { type: f.fileType || 'application/pdf' });

                  return (
                    <div
                      key={f.id}
                      className="p-4 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xs hover:shadow-md hover:border-brand-500/40 transition-all flex flex-col justify-between gap-3 group"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-12 bg-red-500/10 text-red-600 dark:text-red-400 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border border-red-500/20">
                          {f.fileName.endsWith('.zip') ? 'ZIP' : f.fileName.endsWith('.png') || f.fileName.endsWith('.jpg') ? 'IMG' : 'PDF'}
                        </div>

                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs sm:text-sm font-bold truncate text-stone-800 dark:text-stone-100" title={f.fileName}>
                            {f.fileName}
                          </h4>

                          <div className="flex flex-wrap items-center gap-2 mt-1.5">
                            <span className="text-[10px] bg-brand-500/10 text-brand-600 dark:text-brand-400 font-bold px-2 py-0.5 rounded-md">
                              {lang === 'ar' ? f.toolNameAr : f.toolNameEn}
                            </span>
                            <span className="text-[10px] text-stone-400 font-mono">
                              {formatSize(f.fileSize)}
                            </span>
                            <span className="text-[10px] text-stone-400">
                              {formatDate(f.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action buttons bar */}
                      <div className="flex items-center gap-2 pt-3 border-t border-stone-100 dark:border-stone-800">
                        <button
                          type="button"
                          onClick={() => handleDownload(f)}
                          className="flex-1 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-98"
                          title={lang === 'ar' ? 'تنزيل الملف للجهاز' : 'Download to device'}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{lang === 'ar' ? 'تحميل' : 'Download'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handlePreview(f)}
                          className="p-2 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 rounded-xl transition cursor-pointer"
                          title={lang === 'ar' ? 'معاينة المستند' : 'Preview document'}
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <ShareIconButton
                          file={blob}
                          fileName={f.fileName}
                          customTitle={f.fileName}
                          className="!p-2 !rounded-xl"
                        />

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirm({
                              isOpen: true,
                              type: 'single',
                              id: f.id,
                              fileName: f.fileName
                            });
                          }}
                          className="p-2.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl transition cursor-pointer flex items-center justify-center"
                          title={lang === 'ar' ? 'حذف من المحفوظات' : 'Delete file'}
                          id={`delete-vault-file-${f.id}`}
                        >
                          <PdfCutDeleteIcon isCutting={false} size={18} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Direct Calm In-App Deletion Confirmation Modal */}
      {deleteConfirm && deleteConfirm.isOpen && (
        <div 
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs animate-fade-in"
          onClick={() => !isDeleting && setDeleteConfirm(null)}
          dir={isRtl ? 'rtl' : 'ltr'}
          id="vault-delete-confirm-dialog"
        >
          <div 
            className={`w-full max-w-sm rounded-3xl p-5 sm:p-6 border shadow-2xl animate-scale-in flex flex-col gap-4 ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-stone-200 text-stone-800'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center shrink-0 text-stone-700 dark:text-stone-300">
                <PdfCutDeleteIcon isCutting={false} size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {deleteConfirm.type === 'all' 
                    ? (lang === 'ar' ? 'حذف كافة المحفوظات' : 'Clear All Saved Files')
                    : (lang === 'ar' ? 'حذف الملف' : 'Delete File')}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                  {deleteConfirm.type === 'all'
                    ? (lang === 'ar' ? 'سيتم حذف جميع الملفات المحفوظة نهائياً.' : 'All saved files will be permanently removed.')
                    : (deleteConfirm.fileName || (lang === 'ar' ? 'هذا الملف' : 'this file'))}
                </p>
              </div>
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed bg-stone-50 dark:bg-stone-800/50 p-3 rounded-2xl border border-stone-100 dark:border-stone-800">
              {deleteConfirm.type === 'all'
                ? (lang === 'ar' 
                    ? 'هل أنت متأكد من رغبتك في تفريغ سجل الملفات المعدلة المحفوظة بالكامل؟' 
                    : 'Are you sure you want to permanently delete all saved modified files?')
                : (lang === 'ar'
                    ? 'هل أنت متأكد من رغبتك في حذف هذا المستند من قائمة المحفوظات؟'
                    : 'Are you sure you want to remove this document from saved files?')}
            </p>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 px-4 rounded-xl border border-stone-200 dark:border-stone-700 bg-transparent hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 text-xs font-bold transition cursor-pointer disabled:opacity-50"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>

              <button
                type="button"
                onClick={handleExecuteDelete}
                disabled={isDeleting}
                className="flex-1 py-2.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-900 dark:bg-stone-700 dark:hover:bg-stone-600 text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-98 disabled:opacity-75"
                id="vault-confirm-delete-btn"
              >
                <PdfCutDeleteIcon isCutting={isDeleting} size={16} />
                <span>
                  {isDeleting 
                    ? (lang === 'ar' ? 'جاري الحذف...' : 'Deleting...') 
                    : (deleteConfirm.type === 'all' 
                        ? (lang === 'ar' ? 'تأكيد حذف الكل' : 'Confirm Clear All') 
                        : (lang === 'ar' ? 'تأكيد الحذف' : 'Confirm Delete'))}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {previewItem && (
        <ResultPreviewModal
          isOpen={true}
          onClose={() => {
            if (previewItem?.url) {
              URL.revokeObjectURL(previewItem.url);
            }
            setPreviewItem(null);
          }}
          fileUrl={previewItem.url}
          fileName={previewItem.name}
        />
      )}
    </>
  );
}

export default SavedFilesModal;
