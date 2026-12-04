import React from 'react';
import { ShieldCheck, Keyboard, Smartphone, BookOpen } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { GUIDES_HUB_SEO, SITE_LAST_UPDATED } from '../../data/guidesCatalog';

interface DesktopStatusBarProps {
  onOpenShortcuts: () => void;
  toolsCount: number;
  onNavigateGuides?: (slug?: string | null) => void;
}

export const DesktopStatusBar: React.FC<DesktopStatusBarProps> = ({
  onOpenShortcuts,
  toolsCount,
  onNavigateGuides,
}) => {
  const { lang, theme, setDeviceMode } = useApp();
  const isAr = lang === 'ar';

  return (
    <footer 
      className={`min-h-9 py-1.5 px-4 sm:px-8 border-t text-[11px] flex flex-wrap items-center justify-between gap-2 transition-colors shrink-0 ${
        theme === 'dark' 
          ? 'bg-stone-950 border-stone-850 text-stone-400' 
          : 'bg-white border-brand-300 text-stone-600'
      }`}
      id="desktop-system-status-bar"
    >
      {/* Left: Engine & Local Status */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="font-semibold text-stone-800 dark:text-stone-200">
            {isAr ? 'المحرك المحلي جاهز' : 'Local Engine Ready'}
          </span>
        </div>

        <div className="hidden md:flex items-center gap-1.5 text-stone-400">
          <span>·</span>
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>{isAr ? 'خصوصية تامة بدون سحاب' : 'Client-Side Only'}</span>
        </div>

        <div className="hidden lg:flex items-center gap-1.5 text-stone-400">
          <span>·</span>
          <span>{isAr ? `${toolsCount} أداة مجهزة فورياً (0ms)` : `${toolsCount} Tools Ready (0ms)`}</span>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 text-stone-400">
          <span>·</span>
          <span>
            {isAr ? 'تحديث:' : 'Updated:'}{' '}
            <time dateTime={SITE_LAST_UPDATED}>{SITE_LAST_UPDATED}</time>
          </span>
        </div>
      </div>

      {/* Right: Guides, Shortcuts & Mobile mode switch */}
      <div className="flex items-center flex-wrap gap-3">
        <a
          href={`/${GUIDES_HUB_SEO.slug}`}
          onClick={(e) => {
            if (onNavigateGuides) {
              e.preventDefault();
              onNavigateGuides(null);
            }
          }}
          className="flex items-center gap-1 hover:text-brand-600 dark:hover:text-brand-400 font-medium cursor-pointer transition-colors"
          id="status-bar-guides-link"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>{isAr ? GUIDES_HUB_SEO.shortTitleAr : GUIDES_HUB_SEO.shortTitleEn}</span>
        </a>

        <span className="text-stone-300 dark:text-stone-700">|</span>

        <button
          type="button"
          onClick={onOpenShortcuts}
          className="flex items-center gap-1 hover:text-stone-900 dark:hover:text-stone-200 cursor-pointer transition-colors"
          title={isAr ? 'اختصارات لوحة المفاتيح' : 'Keyboard shortcuts'}
        >
          <Keyboard className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isAr ? 'الاختصارات' : 'Shortcuts'}</span>
          <kbd className="px-1 py-0.2 rounded text-[9px] font-mono bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700">?</kbd>
        </button>

        <span className="text-stone-300 dark:text-stone-700">|</span>

        {/* Switch back to Mobile View button */}
        <button
          type="button"
          onClick={() => setDeviceMode('mobile')}
          className="flex items-center gap-1 hover:text-brand-600 dark:hover:text-brand-400 font-medium cursor-pointer transition-colors"
          title={isAr ? 'التبديل إلى وضع الهاتف الكلاسيكي' : 'Switch to mobile layout'}
          id="status-bar-mobile-switch"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{isAr ? 'وضع الهاتف' : 'Mobile View'}</span>
        </button>
      </div>
    </footer>
  );
};

export default DesktopStatusBar;
