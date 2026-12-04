import React, { useState, useRef, useEffect } from 'react';
import { 
  ArrowRight, 
  Heart, 
  ChevronDown, 
  Search, 
  Lock, 
  LayoutGrid,
  Check
} from 'lucide-react';
import { ToolDefinition, ToolId } from '../../types/tools';
import { useApp } from '../../context/AppContext';
import { AppTranslationStrings } from '../../utils/appTranslations';

interface DesktopToolWorkspaceHeaderProps {
  activeTool: ToolId;
  tools: ToolDefinition[];
  translations: AppTranslationStrings;
  onExitTool: () => void;
  onSwitchTool: (toolId: ToolId) => void;
}

export const DesktopToolWorkspaceHeader: React.FC<DesktopToolWorkspaceHeaderProps> = ({
  activeTool,
  tools,
  translations,
  onExitTool,
  onSwitchTool
}) => {
  const { lang, isRtl, theme, isFavorite, toggleFavorite } = useApp();
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const switcherRef = useRef<HTMLDivElement>(null);

  const isAr = lang === 'ar';
  const currentTool = tools.find((t) => t.id === activeTool);
  const CurrentIcon = currentTool?.icon || LayoutGrid;

  // Click outside to close switcher
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setIsSwitcherOpen(false);
      }
    };
    if (isSwitcherOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isSwitcherOpen]);

  const filteredTools = tools.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const title = (translations[t.titleKey] || '').toLowerCase();
    return title.includes(q) || t.id.includes(q);
  });

  return (
    <div 
      className={`w-full py-2.5 px-4 sm:px-6 rounded-2xl border mb-6 flex flex-wrap items-center justify-between gap-4 shadow-xs transition-colors ${
        theme === 'dark' 
          ? 'bg-stone-900 border-stone-800 text-stone-100' 
          : 'bg-white border-brand-300 text-stone-900'
      }`}
      id="desktop-tool-workspace-header"
    >
      {/* Breadcrumbs and Quick Tool Switcher */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Back to Home Button */}
        <button
          type="button"
          onClick={onExitTool}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-bold text-stone-600 dark:text-stone-300 transition-colors cursor-pointer shrink-0"
          id="desktop-exit-tool-btn"
          title={isAr ? 'العودة للرئيسية (Esc)' : 'Return Home (Esc)'}
        >
          <ArrowRight className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
          <span>{isAr ? 'الرئيسية' : 'Home'}</span>
          <kbd className="hidden md:inline px-1 py-0.2 rounded text-[9px] font-mono bg-stone-100 dark:bg-stone-800 text-stone-400">
            Esc
          </kbd>
        </button>

        <span className="text-stone-300 dark:text-stone-700 text-sm">/</span>

        {/* Current Tool Badge & Switcher Dropdown */}
        <div ref={switcherRef} className="relative">
          <button
            type="button"
            onClick={() => setIsSwitcherOpen(!isSwitcherOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-brand-300 dark:border-stone-700 hover:bg-brand-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            id="desktop-tool-switcher-btn"
          >
            <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${currentTool?.colorClass || 'bg-brand-500 text-white'}`}>
              <CurrentIcon className="w-3.5 h-3.5" />
            </div>

            <span className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 truncate max-w-[200px] sm:max-w-xs">
              {currentTool ? translations[currentTool.titleKey] : activeTool}
            </span>

            <ChevronDown className={`w-3.5 h-3.5 text-stone-400 transition-transform ${isSwitcherOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Quick Switcher Popover */}
          {isSwitcherOpen && (
            <div 
              className={`absolute top-full mt-2 z-50 w-72 sm:w-80 rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 shadow-2xl p-2 animate-fade-in ${
                isRtl ? 'right-0' : 'left-0'
              }`}
              dir={isRtl ? 'rtl' : 'ltr'}
              id="desktop-tool-switcher-menu"
            >
              <div className="p-2 border-b border-stone-100 dark:border-stone-800">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 left-2.5 rtl:right-2.5 rtl:left-auto text-stone-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isAr ? 'التبديل لأداة أخرى مباشرة...' : 'Switch to another tool...'}
                    autoFocus
                    className="w-full pl-8 pr-3 rtl:pr-8 rtl:pl-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 focus:outline-none"
                  />
                </div>
              </div>

              <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
                {filteredTools.map((t) => {
                  const ToolIcon = t.icon;
                  const isCurrent = t.id === activeTool;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onSwitchTool(t.id);
                        setIsSwitcherOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-2 rounded-xl text-xs transition cursor-pointer text-start ${
                        isCurrent
                          ? 'bg-brand-500 text-white font-bold'
                          : 'hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                          isCurrent ? 'bg-white/20 text-white' : t.colorClass
                        }`}>
                          <ToolIcon className="w-3.5 h-3.5" />
                        </div>
                        <span className="truncate">{translations[t.titleKey]}</span>
                      </div>
                      {isCurrent && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Controls: Privacy badge, Favorite toggle, Desktop Mode Switcher */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Offline Privacy Assurance */}
        <div className="hidden lg:flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 bg-stone-100/80 dark:bg-stone-800/80 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700">
          <Lock className="w-3.5 h-3.5 text-emerald-500" />
          <span>{isAr ? 'معالجة محلية 100%' : '100% In-Browser Engine'}</span>
        </div>

        {/* Favorite Tool Toggle */}
        <button
          type="button"
          onClick={() => toggleFavorite(activeTool)}
          className={`p-2 rounded-xl border transition-colors cursor-pointer flex items-center justify-center ${
            theme === 'dark'
              ? 'border-stone-700 bg-stone-800 hover:bg-stone-700'
              : 'border-brand-300 bg-brand-50 hover:bg-brand-100'
          }`}
          title={isFavorite(activeTool) ? (isAr ? 'إزالة من المفضلة' : 'Remove favorite') : (isAr ? 'إضافة إلى المفضلة' : 'Add favorite')}
          id="desktop-tool-favorite-btn"
        >
          <Heart className={`w-4 h-4 transition-transform ${isFavorite(activeTool) ? 'fill-red-500 text-red-500 scale-110' : 'text-stone-400'}`} />
        </button>
      </div>
    </div>
  );
};

export default DesktopToolWorkspaceHeader;
