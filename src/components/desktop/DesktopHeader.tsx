import React from 'react';
import { 
  Search, 
  FolderArchive, 
  Settings, 
  Command, 
  ShieldCheck, 
  Lock,
  Sparkles
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AppTranslationStrings } from '../../utils/appTranslations';

interface DesktopHeaderProps {
  onOpenCommandPalette: () => void;
  onOpenVault: () => void;
  onOpenSettings: () => void;
  vaultCount: number;
  translations: AppTranslationStrings;
  onReturnHome: () => void;
  activeTool: string;
}

export const DesktopHeader: React.FC<DesktopHeaderProps> = ({
  onOpenCommandPalette,
  onOpenVault,
  onOpenSettings,
  vaultCount,
  translations,
  onReturnHome,
  activeTool
}) => {
  const { lang, theme, isRtl } = useApp();
  const isAr = lang === 'ar';

  const isHomeView = activeTool === 'none' || activeTool === 'favorites_page';

  return (
    <header 
      className={`h-16 px-6 lg:px-8 border-b flex items-center justify-between shadow-xs transition-colors shrink-0 ${
        isHomeView ? 'sticky top-0 z-40 backdrop-blur-md ' : ''
      }${
        theme === 'dark' 
          ? `${isHomeView ? 'bg-stone-950/95' : 'bg-stone-950'} border-stone-850` 
          : `${isHomeView ? 'bg-white/95' : 'bg-white'} border-brand-300`
      }`}
      id="desktop-global-header"
    >
      {/* Brand & Suite Emblem */}
      <div className="flex items-center gap-3">
        <div 
          onClick={onReturnHome}
          className="cursor-pointer flex items-center gap-2.5 group select-none"
          title="MusnadPDF Desktop"
        >
          <img
            src="/logo.png"
            alt="MusnadPDF"
            className="w-10 h-10 object-contain shrink-0 transition-transform duration-200 group-hover:scale-105 dark:drop-shadow-[0_0_8px_rgba(255,255,255,0.25)]"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black tracking-tight text-stone-900 dark:text-stone-100 font-sans leading-none" dir="ltr">
                Musnad<span className="text-brand-600 dark:text-brand-400">PDF</span>
              </h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider bg-brand-100 dark:bg-stone-800 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-stone-700">
                Desktop Suite
              </span>
            </div>
            <p className="text-[10px] text-stone-400 font-medium mt-0.5">
              {translations.slogan}
            </p>
          </div>
        </div>
      </div>

      {/* Global Command Center Search Trigger */}
      <div className="flex-1 max-w-lg mx-6">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl border text-xs cursor-pointer transition-all shadow-2xs ${
            theme === 'dark'
              ? 'bg-stone-900 hover:bg-stone-850 border-stone-800 text-stone-400 hover:border-brand-500'
              : 'bg-stone-50 hover:bg-white border-brand-200 text-stone-500 hover:border-brand-400'
          }`}
          id="desktop-header-command-trigger"
        >
          <div className="flex items-center gap-2.5">
            <Search className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <span className="font-medium">
              {isAr ? 'ابحث عن أداة أو اضغط ⌘K للتشغيل السريع...' : 'Type to search any tool or press ⌘K...'}
            </span>
          </div>
          <kbd className="px-2 py-0.5 rounded text-[10px] font-mono border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-500 font-bold">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Right Controls: Mode Toggle, Vault, Settings */}
      <div className="flex items-center gap-3">
        {/* Privacy reassurance badge */}
        <div className="hidden xl:flex items-center gap-1.5 text-xs text-stone-500 bg-brand-50/60 dark:bg-stone-900 border border-brand-200 dark:border-stone-800 px-3 py-1.5 rounded-xl">
          <Lock className="w-3.5 h-3.5 text-emerald-500" />
          <span>{translations.featureSecure}</span>
        </div>

        {/* Saved Files Vault Button */}
        <button
          type="button"
          onClick={onOpenVault}
          className={`px-3 py-1.5 rounded-xl border transition duration-200 cursor-pointer flex items-center gap-2 ${
            theme === 'dark' 
              ? 'border-stone-700 bg-stone-850 hover:bg-stone-800 text-stone-200' 
              : 'border-brand-300 bg-brand-50 hover:bg-brand-100 text-stone-700'
          }`}
          title={isAr ? 'خزينة الملفات المعالجة' : 'Document Vault'}
          id="desktop-vault-header-button"
        >
          <FolderArchive className="w-4 h-4 text-brand-500" />
          <span className="text-xs font-bold hidden md:inline">
            {isAr ? 'الخزينة' : 'Vault'}
          </span>
          {vaultCount > 0 && (
            <span className="bg-brand-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
              {vaultCount}
            </span>
          )}
        </button>

        {/* Settings Button */}
        <button
          type="button"
          onClick={onOpenSettings}
          className={`p-2 rounded-xl border transition duration-200 cursor-pointer flex items-center justify-center ${
            theme === 'dark' 
              ? 'border-stone-700 bg-stone-850 hover:bg-stone-800 text-stone-200' 
              : 'border-brand-300 bg-brand-50 hover:bg-brand-100 text-stone-700'
          }`}
          title={translations.settingsTitle}
          id="desktop-settings-header-button"
        >
          <Settings className="w-4 h-4 hover:rotate-45 transition-transform duration-300" />
        </button>
      </div>
    </header>
  );
};

export default DesktopHeader;
