import React from 'react';
import { X, Keyboard, Command } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface DesktopKeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DesktopKeyboardShortcutsModal: React.FC<DesktopKeyboardShortcutsModalProps> = ({
  isOpen,
  onClose
}) => {
  const { lang, isRtl, theme } = useApp();
  const isAr = lang === 'ar';

  if (!isOpen) return null;

  const SHORTCUTS = [
    { key: 'Ctrl + K / ⌘K', descAr: 'فتح لوحة الأوامر والبحث السريع عن الأدوات', descEn: 'Open Command Palette & Tool Search' },
    { key: 'Esc', descAr: 'العودة للرئيسية / إغلاق الأداة الحالية أو النوافذ', descEn: 'Return Home / Close active tool or modal' },
    { key: 'Alt + D', descAr: 'التبديل بين وضع الكمبيوتر ووضع الهاتف', descEn: 'Toggle Desktop and Mobile views' },
    { key: '/', descAr: 'التركيز المباشر على مربع البحث', descEn: 'Focus search bar' },
    { key: '?', descAr: 'فتح دليل اختصارات لوحة المفاتيح', descEn: 'Open keyboard shortcuts cheatsheet' }
  ];

  return (
    <div 
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs animate-fade-in"
      onClick={onClose}
      id="shortcuts-modal-overlay"
    >
      <div 
        className={`w-full max-w-md rounded-2xl border p-5 sm:p-6 shadow-2xl relative space-y-4 ${
          theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-900'
        }`}
        onClick={(e) => e.stopPropagation()}
        dir={isRtl ? 'rtl' : 'ltr'}
        id="shortcuts-modal-card"
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-brand-600 dark:text-brand-400" />
            <h3 className="text-sm sm:text-base font-bold">
              {isAr ? 'اختصارات لوحة المفاتيح' : 'Keyboard Shortcuts'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {SHORTCUTS.map((s, idx) => (
            <div 
              key={idx}
              className="flex items-center justify-between p-2.5 rounded-xl border border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-850/50 text-xs"
            >
              <span className="text-stone-700 dark:text-stone-300 font-medium">
                {isAr ? s.descAr : s.descEn}
              </span>
              <kbd className="px-2 py-1 rounded-md text-[11px] font-mono font-bold bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 shadow-2xs">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>

        <div className="pt-2 text-center text-[11px] text-stone-400">
          {isAr ? 'مصمم لتجربة سطح مكتب عالمية وسريعة للغاية' : 'Designed for a seamless, world-class desktop experience'}
        </div>
      </div>
    </div>
  );
};

export default DesktopKeyboardShortcutsModal;
