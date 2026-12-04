import React, { useState, useEffect } from 'react';
import { 
  Send, Copy, Check, X, MessageSquare, Mail, Globe, 
  FileText, Smartphone, Link as LinkIcon, HardDrive, MessageCircle, Download, ExternalLink, Sparkles, Share2
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  file?: File | Blob;
  blobUrl?: string;
  fileName?: string;
  customUrl?: string;
  customTitle?: string;
  customText?: string;
}

export function resolveShareFileSync(
  file?: File | Blob,
  fileName?: string
): File | null {
  try {
    if (file instanceof File) {
      return file;
    }
    if (file instanceof Blob) {
      const name = fileName || 'document.pdf';
      return new File([file], name, { type: file.type || 'application/pdf' });
    }
  } catch (err) {
    console.warn('Sync file resolution error:', err);
  }
  return null;
}

export async function resolveShareFile(
  file?: File | Blob,
  blobUrl?: string,
  fileName?: string
): Promise<File | null> {
  try {
    const sync = resolveShareFileSync(file, fileName);
    if (sync) return sync;

    if (blobUrl) {
      const res = await fetch(blobUrl);
      const blob = await res.blob();
      const name = fileName || 'document.pdf';
      return new File([blob], name, { type: blob.type || 'application/pdf' });
    }
  } catch (err) {
    console.warn('Could not resolve share file:', err);
  }
  return null;
}

export function canShareFile(file: File): boolean {
  try {
    return !!(
      typeof navigator !== 'undefined' &&
      navigator.canShare &&
      navigator.canShare({ files: [file] })
    );
  } catch {
    return false;
  }
}

export function ShareModal({
  isOpen,
  onClose,
  file,
  blobUrl,
  fileName,
  customUrl,
  customTitle,
  customText
}: ShareModalProps) {
  const { lang, theme, isRtl } = useApp();
  const [copied, setCopied] = useState(false);
  const [resolvedFile, setResolvedFile] = useState<File | null>(() => resolveShareFileSync(file, fileName || customTitle));
  const [isResolving, setIsResolving] = useState(false);
  const [canNativeFileShare, setCanNativeFileShare] = useState(() => {
    const f = resolveShareFileSync(file, fileName || customTitle);
    return f ? canShareFile(f) : false;
  });

  const displayFileName = fileName || customTitle || (file instanceof File ? file.name : 'document.pdf');
  const shareUrl = customUrl || (typeof window !== 'undefined' ? window.location.href : 'https://musnadpdf.app');
  const appBrand = 'MusnadPDF (مسند PDF)';
  
  const shareTitle = customTitle || (lang === 'ar' ? `مستند PDF: ${displayFileName} - ${appBrand}` : `PDF Document: ${displayFileName} - ${appBrand}`);
  const shareText = customText || (lang === 'ar' 
    ? `مستند PDF: ${displayFileName}\nتمت المعالجة والإعداد عبر تطبيق ${appBrand}` 
    : `PDF Document: ${displayFileName}\nProcessed with ${appBrand}`);

  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;

    const syncFile = resolveShareFileSync(file, displayFileName);
    if (syncFile) {
      setResolvedFile(syncFile);
      setCanNativeFileShare(canShareFile(syncFile));
      return;
    }

    setIsResolving(true);
    resolveShareFile(file, blobUrl, displayFileName).then((f) => {
      if (!isMounted) return;
      setResolvedFile(f);
      setIsResolving(false);
      if (f && canShareFile(f)) {
        setCanNativeFileShare(true);
      } else {
        setCanNativeFileShare(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [isOpen, file, blobUrl, displayFileName]);

  if (!isOpen) return null;

  const handleCopyLink = async () => {
    try {
      const textToCopy = `${shareTitle}\n${shareText}\n${shareUrl}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const input = document.createElement('textarea');
        input.value = textToCopy;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleNativeShareFile = async () => {
    const targetFile = resolvedFile || resolveShareFileSync(file, displayFileName);
    if (targetFile && canShareFile(targetFile)) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          files: [targetFile]
        });
        onClose();
        return;
      } catch (e: any) {
        if (e.name === 'AbortError') return;
        console.warn('Native share file failed, falling back to text share', e);
      }
    }

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        onClose();
      } catch (e: any) {
        if (e.name !== 'AbortError') handleCopyLink();
      }
    } else {
      handleCopyLink();
    }
  };

  const handleDownloadFile = () => {
    if (resolvedFile) {
      const url = URL.createObjectURL(resolvedFile);
      const a = document.createElement('a');
      a.href = url;
      a.download = resolvedFile.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else if (blobUrl) {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = displayFileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const shareTargets = [
    {
      id: 'native_file',
      name: lang === 'ar' ? 'تطبيقات الهاتف' : 'Apps (PDF)',
      color: 'bg-brand-500 text-white',
      icon: Send,
      action: handleNativeShareFile
    },
    {
      id: 'whatsapp',
      name: lang === 'ar' ? 'واتساب' : 'WhatsApp',
      color: 'bg-emerald-500 text-white',
      icon: MessageCircle,
      action: async () => {
        if (canNativeFileShare || (resolvedFile && canShareFile(resolvedFile))) {
          await handleNativeShareFile();
        } else {
          window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText + '\n' + shareUrl)}`, '_blank');
        }
      }
    },
    {
      id: 'telegram',
      name: lang === 'ar' ? 'تيليجرام' : 'Telegram',
      color: 'bg-sky-500 text-white',
      icon: Send,
      action: async () => {
        if (canNativeFileShare || (resolvedFile && canShareFile(resolvedFile))) {
          await handleNativeShareFile();
        } else {
          window.open(`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`, '_blank');
        }
      }
    },
    {
      id: 'gmail',
      name: 'Gmail',
      color: 'bg-red-500 text-white',
      icon: Mail,
      action: async () => {
        if (canNativeFileShare || (resolvedFile && canShareFile(resolvedFile))) {
          await handleNativeShareFile();
        } else {
          window.open(`mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(shareText + '\n\n' + shareUrl)}`, '_blank');
        }
      }
    },
    {
      id: 'drive',
      name: lang === 'ar' ? 'حفظ بـ Drive' : 'Drive',
      color: 'bg-amber-500 text-white',
      icon: HardDrive,
      action: handleNativeShareFile
    },
    {
      id: 'messages',
      name: lang === 'ar' ? 'الرسائل' : 'Messages',
      color: 'bg-blue-600 text-white',
      icon: MessageSquare,
      action: handleNativeShareFile
    },
    {
      id: 'download',
      name: lang === 'ar' ? 'تنزيل PDF' : 'Download PDF',
      color: 'bg-stone-700 text-white',
      icon: Download,
      action: handleDownloadFile
    },
    {
      id: 'copy',
      name: lang === 'ar' ? 'نسخ المعلومات' : 'Copy Info',
      color: 'bg-stone-600 text-white',
      icon: Copy,
      action: handleCopyLink
    }
  ];

  return (
    <div 
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/75 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
      id="share-modal-backdrop"
    >
      <div 
        className={`relative w-full max-w-md rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden animate-slide-up sm:animate-scale-in p-5 sm:p-6 ${
          theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-stone-200 text-stone-800'
        }`}
        onClick={(e) => e.stopPropagation()}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Top Handle Pill */}
        <div className="w-12 h-1.5 rounded-full bg-stone-300 dark:bg-stone-700 mx-auto mb-4 cursor-pointer" onClick={onClose} />

        {/* Modal Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center">
              <Send className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                {lang === 'ar' ? 'مشاركة ملف PDF الحقيقي' : 'Share Native PDF Document'}
              </h3>
              <p className="text-[10px] text-stone-400 font-bold">MusnadPDF</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Document Card Showcase */}
        <div className={`mb-5 p-3.5 rounded-2xl border flex flex-col gap-3 ${
          theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'
        }`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-11 bg-red-500 text-white rounded-lg flex items-center justify-center font-bold text-[10px] shrink-0 shadow-xs">
                PDF
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate text-stone-800 dark:text-stone-200" title={displayFileName}>
                  {displayFileName}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[9px] bg-brand-500/10 text-brand-600 dark:text-brand-400 font-bold px-1.5 py-0.2 rounded">
                    MusnadPDF
                  </span>
                  {resolvedFile && (
                    <span className="text-[9px] text-stone-400 font-mono font-bold">
                      {(resolvedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </span>
                  )}
                </div>
              </div>
            </div>

            {(blobUrl || resolvedFile) && (
              <button
                onClick={handleDownloadFile}
                className="p-2 text-stone-500 hover:text-brand-500 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl transition cursor-pointer shrink-0"
                title={lang === 'ar' ? 'تنزيل/قراءة الملف' : 'Download file'}
              >
                <Download className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Direct File Share Button */}
          <button
            onClick={handleNativeShareFile}
            disabled={isResolving}
            className="w-full bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs py-2.5 px-4 rounded-xl transition shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50"
          >
            <Send className="w-4 h-4 stroke-[2.2]" />
            <span>
              {isResolving 
                ? (lang === 'ar' ? 'جاري تجهيز الملف...' : 'Preparing PDF file...')
                : canNativeFileShare
                  ? (lang === 'ar' ? 'مشاركة ملف الـ PDF مباشرة للتطبيقات' : 'Share PDF File Directly to Apps')
                  : (lang === 'ar' ? 'مشاركة المستند والمعلومات' : 'Share Document & Link')}
            </span>
          </button>
        </div>

        {/* Copy Text / Info Box */}
        <div className="mb-5">
          <div className={`p-2.5 rounded-2xl border flex items-center gap-2.5 ${
            theme === 'dark' ? 'bg-stone-950 border-stone-800' : 'bg-stone-50 border-stone-200'
          }`}>
            <button
              onClick={handleCopyLink}
              className="p-2 bg-stone-800 dark:bg-stone-200 text-white dark:text-stone-900 hover:bg-brand-500 dark:hover:bg-brand-500 dark:hover:text-white rounded-xl transition cursor-pointer shrink-0"
              title={lang === 'ar' ? 'نسخ المعلومات' : 'Copy info'}
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400 dark:text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>
            <span className="text-xs font-mono text-stone-600 dark:text-stone-300 truncate dir-ltr text-left flex-1 px-1">
              {displayFileName} - {appBrand}
            </span>
          </div>

          {copied && (
            <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1.5 text-center animate-fade-in flex items-center justify-center gap-1">
              <Check className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تم نسخ معلومات ومحتوى المستند بنجاح!' : 'Document info copied successfully!'}</span>
            </p>
          )}
        </div>

        {/* Share Target App Icons Grid */}
        <div className="grid grid-cols-4 gap-3 sm:gap-4 mb-2">
          {shareTargets.map((target) => {
            const IconComp = target.icon;
            return (
              <button
                key={target.id}
                onClick={target.action}
                className="flex flex-col items-center gap-2 p-2 rounded-2xl hover:bg-stone-100 dark:hover:bg-stone-800/60 transition group cursor-pointer"
              >
                <div className={`w-12 h-12 rounded-2xl ${target.color} flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}>
                  <IconComp className="w-6 h-6 stroke-[2.2]" />
                </div>
                <span className="text-[11px] font-medium text-stone-700 dark:text-stone-300 text-center truncate max-w-full">
                  {target.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface ShareIconButtonProps {
  file?: File | Blob;
  blobUrl?: string;
  fileName?: string;
  customUrl?: string;
  customTitle?: string;
  customText?: string;
  className?: string;
  id?: string;
}

export function ShareIconButton({
  file,
  blobUrl,
  fileName,
  customUrl,
  customTitle,
  customText,
  className = '',
  id
}: ShareIconButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { lang, theme } = useApp();
  const [isSharing, setIsSharing] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  const [preResolvedFile, setPreResolvedFile] = useState<File | null>(() => resolveShareFileSync(file, fileName || customTitle));

  // Keep pre-resolved file updated in memory so native sharing has zero latency
  useEffect(() => {
    let isMounted = true;
    const syncFile = resolveShareFileSync(file, fileName || customTitle);
    if (syncFile) {
      setPreResolvedFile(syncFile);
      return;
    }
    if (blobUrl) {
      resolveShareFile(undefined, blobUrl, fileName || customTitle).then((f) => {
        if (isMounted && f) {
          setPreResolvedFile(f);
        }
      });
    }
    return () => {
      isMounted = false;
    };
  }, [file, blobUrl, fileName, customTitle]);

  const handleOpen = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Trigger the paper plane flight animation every time on click
    setIsFlying(true);
    setTimeout(() => {
      setIsFlying(false);
    }, 950);

    const displayFileName = fileName || customTitle || (file instanceof File ? file.name : 'document.pdf');
    const appBrand = 'MusnadPDF';
    const shareTitle = customTitle || (lang === 'ar' ? `مستند PDF: ${displayFileName}` : `PDF Document: ${displayFileName}`);
    const shareText = customText || (lang === 'ar' 
      ? `مستند PDF: ${displayFileName}\nتمت المعالجة والإعداد عبر تطبيق ${appBrand}`
      : `PDF Document: ${displayFileName}\nProcessed with ${appBrand}`);

    // Fast synchronous resolution to preserve native user activation gesture
    const directFile = resolveShareFileSync(file, displayFileName) || preResolvedFile;

    if (directFile && canShareFile(directFile)) {
      try {
        setIsSharing(true);
        await navigator.share({
          title: shareTitle,
          text: shareText,
          files: [directFile]
        });
        setIsSharing(false);
        return; // Successfully displayed native OS share sheet!
      } catch (err: any) {
        setIsSharing(false);
        if (err.name === 'AbortError') {
          return; // User cancelled OS share sheet dialog
        }
        console.warn('Direct native share file encountered error, attempting fallback:', err);
      }
    }

    // Try resolving file if not already pre-cached
    try {
      setIsSharing(true);
      const resolved = directFile || await resolveShareFile(file, blobUrl, displayFileName);
      if (resolved && canShareFile(resolved)) {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          files: [resolved]
        });
        setIsSharing(false);
        return;
      } else if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: customUrl || (typeof window !== 'undefined' ? window.location.href : 'https://musnadpdf.app'),
        });
        setIsSharing(false);
        return;
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        setIsSharing(false);
        return;
      }
    } finally {
      setIsSharing(false);
    }

    // Fallback: open Share Modal
    setIsOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        disabled={isSharing}
        id={id}
        className={`p-2.5 sm:p-3 rounded-xl border transition-all duration-200 cursor-pointer shadow-xs flex items-center justify-center shrink-0 overflow-hidden relative group active:scale-95 ${
          theme === 'dark'
            ? 'bg-stone-800 border-stone-700 text-stone-200 hover:bg-stone-700 hover:text-white hover:border-stone-600'
            : 'bg-white border-stone-300 text-stone-700 hover:bg-stone-100 hover:text-stone-900 hover:border-stone-400'
        } ${className}`}
        title={lang === 'ar' ? 'مشاركة ملف الـ PDF عبر تطبيقات الهاتف' : 'Share PDF file via device apps'}
      >
        <Send className={`w-4 h-4 stroke-[2.2] transition-transform group-hover:scale-110 ${isFlying ? 'animate-plane-fly' : ''}`} />
      </button>

      <ShareModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        file={file || preResolvedFile || undefined}
        blobUrl={blobUrl}
        fileName={fileName}
        customUrl={customUrl}
        customTitle={customTitle}
        customText={customText}
      />
    </>
  );
}

