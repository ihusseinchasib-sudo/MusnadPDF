import React, { useState } from 'react';
import { 
  Heart, 
  ArrowRight, 
  LayoutGrid, 
  List, 
  Search, 
  X, 
  Sparkles,
  SlidersHorizontal
} from 'lucide-react';
import { ToolDefinition, ToolId, ToolCategoryId } from '../../types/tools';
import { useApp } from '../../context/AppContext';
import { AppTranslationStrings } from '../../utils/appTranslations';
import { getToolSeoById } from '../../data/seoCatalog';

interface DesktopToolsGridProps {
  tools: ToolDefinition[];
  translations: AppTranslationStrings;
  activeCategory: ToolCategoryId;
  onSelectCategory: (cat: ToolCategoryId) => void;
  onSelectTool: (toolId: ToolId) => void;
  favorites: string[];
  onToggleFavorite: (toolId: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

function normalizeSearch(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '');
}

export const DesktopToolsGrid: React.FC<DesktopToolsGridProps> = ({
  tools,
  translations,
  activeCategory,
  onSelectCategory,
  onSelectTool,
  favorites,
  onToggleFavorite,
  searchQuery,
  onSearchChange
}) => {
  const { lang, isRtl, theme } = useApp();
  const [viewMode, setViewMode] = useState<'grid' | 'compact'>('grid');

  const isAr = lang === 'ar';

  // Filter tools by activeCategory and searchQuery
  const filteredTools = tools.filter((tool) => {
    // Category filter
    if (activeCategory === 'favorites') {
      if (!favorites.includes(tool.id)) return false;
    } else if (activeCategory !== 'all') {
      if (tool.category !== activeCategory) return false;
    }

    // Search query filter
    if (!searchQuery.trim()) return true;
    const query = normalizeSearch(searchQuery);
    const title = normalizeSearch(translations[tool.titleKey] || '');
    const desc = normalizeSearch(translations[tool.descKey] || '');
    return title.includes(query) || desc.includes(query) || tool.id.includes(query);
  });

  return (
    <div className="space-y-4 flex-1 flex flex-col" id="desktop-tools-canvas">
      {/* Top Filter and View Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-2 border-b border-stone-200 dark:border-stone-800">
        {/* Search input in canvas */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 left-3 rtl:right-3 rtl:left-auto text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={isAr ? 'فلترة الأدوات بالاسم أو الوظيفة...' : 'Filter tools by name or purpose...'}
            className={`w-full pl-9 pr-8 rtl:pr-9 rtl:pl-8 py-2 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 transition-all ${
              theme === 'dark'
                ? 'bg-stone-900 border-stone-800 text-stone-100 placeholder-stone-500'
                : 'bg-white border-brand-300 text-stone-800 placeholder-stone-400'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute top-1/2 -translate-y-1/2 right-2.5 rtl:left-2.5 rtl:right-auto text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Counter and View Switcher */}
        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <div className="text-xs text-stone-500 dark:text-stone-400 font-medium">
            {isAr ? (
              <span>يظهر <strong>{filteredTools.length}</strong> من {tools.length} أداة</span>
            ) : (
              <span>Showing <strong>{filteredTools.length}</strong> of {tools.length} tools</span>
            )}
          </div>

          {/* View mode toggle: Grid vs Compact */}
          <div className="flex items-center p-0.5 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-stone-800 text-brand-600 dark:text-brand-400 shadow-xs'
                  : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
              }`}
              title={isAr ? 'عرض شبكي' : 'Grid view'}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compact')}
              className={`p-1.5 rounded-md transition cursor-pointer ${
                viewMode === 'compact'
                  ? 'bg-white dark:bg-stone-800 text-brand-600 dark:text-brand-400 shadow-xs'
                  : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
              }`}
              title={isAr ? 'عرض مضغوط' : 'Compact list view'}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Grid Display */}
      {filteredTools.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed rounded-2xl border-stone-200 dark:border-stone-800 my-4">
          <SlidersHorizontal className="w-12 h-12 text-stone-300 dark:text-stone-700 mb-3" />
          <h4 className="text-sm font-bold text-stone-700 dark:text-stone-300">
            {isAr ? 'لا توجد أدوات مطابقة لهذا الفلتر' : 'No tools found matching this criteria'}
          </h4>
          <p className="text-xs text-stone-400 mt-1 max-w-xs">
            {isAr ? 'جرب البحث بكلمات أخرى أو اختر تصنيفاً مختلفاً من القائمة الجانبية.' : 'Try searching for different terms or reset category filters.'}
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectCategory('all');
              onSearchChange('');
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold transition cursor-pointer"
          >
            {isAr ? 'إعادة ضبط العرض' : 'Reset filters'}
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        /* Widescreen 3 to 4 Column Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" id="desktop-tools-grid">
          {filteredTools.map((tool) => {
            const IconComponent = tool.icon;
            const isFav = favorites.includes(tool.id);

            return (
              <div
                key={tool.id}
                onClick={() => onSelectTool(tool.id)}
                className={`group relative rounded-2xl border p-4 sm:p-5 flex flex-col justify-between transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-1 ${
                  theme === 'dark'
                    ? 'bg-stone-900 border-stone-800 hover:border-brand-500 hover:bg-stone-850'
                    : 'bg-white border-brand-300 hover:border-brand-500 hover:bg-stone-50/50'
                }`}
                id={`desktop-card-${tool.id}`}
              >
                {/* Favorite Heart Trigger on Card */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(tool.id);
                  }}
                  className={`absolute top-3 ${isRtl ? 'left-3' : 'right-3'} p-1.5 rounded-lg transition-colors cursor-pointer z-10 ${
                    isFav
                      ? 'text-red-500'
                      : 'text-stone-300 dark:text-stone-600 hover:text-stone-500 dark:hover:text-stone-400'
                  }`}
                  title={isFav ? (isAr ? 'إزالة من المفضلة' : 'Remove favorite') : (isAr ? 'إضافة إلى المفضلة' : 'Add favorite')}
                >
                  <Heart className={`w-4 h-4 ${isFav ? 'fill-red-500 scale-110' : ''}`} />
                </button>

                {/* Top Section: Icon & Header */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs transition-transform group-hover:scale-105 ${tool.colorClass}`}>
                      <IconComponent className="w-5 h-5" />
                    </div>

                    <div className="min-w-0 pr-6 rtl:pr-0 rtl:pl-6">
                      <div className="flex items-center gap-1.5">
                        <h4 className={`text-sm font-bold truncate transition-colors ${
                          theme === 'dark' 
                            ? 'text-stone-100 group-hover:text-brand-400' 
                            : 'text-stone-900 group-hover:text-brand-600'
                        }`}>
                          {translations[tool.titleKey]}
                        </h4>
                        {tool.isBeta && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded font-semibold bg-stone-100 dark:bg-stone-800 text-stone-500 border border-stone-200 dark:border-stone-700">
                            Beta
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400 line-clamp-2 min-h-[2.5rem]">
                    {translations[tool.descKey]}
                  </p>
                </div>

                {/* Bottom Action Footer */}
                <div className="pt-3 mt-2 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between">
                  <span className="text-[10px] text-stone-400 font-mono">
                    {tool.id}
                  </span>
                  
                  <a
                    href={`/${getToolSeoById(tool.id)?.slug || tool.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onSelectTool(tool.id);
                    }}
                    className="flex items-center gap-1 text-xs font-bold text-brand-600 dark:text-brand-400 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 transition-transform"
                  >
                    <span>{translations.openTool || (isAr ? 'تشغيل' : 'Open')}</span>
                    <ArrowRight className={`w-3.5 h-3.5 ${isRtl ? 'rotate-180' : ''}`} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Compact List View */
        <div className="rounded-2xl border divide-y divide-stone-200 dark:divide-stone-800 overflow-hidden bg-white dark:bg-stone-900 border-brand-300 dark:border-stone-800 shadow-xs" id="desktop-tools-compact">
          {filteredTools.map((tool) => {
            const IconComponent = tool.icon;
            const isFav = favorites.includes(tool.id);

            return (
              <div
                key={tool.id}
                onClick={() => onSelectTool(tool.id)}
                className="group flex items-center justify-between p-3 sm:px-4 sm:py-3 hover:bg-stone-50 dark:hover:bg-stone-850 cursor-pointer transition-colors"
                id={`desktop-compact-${tool.id}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tool.colorClass}`}>
                    <IconComponent className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 group-hover:text-brand-500">
                        {translations[tool.titleKey]}
                      </h4>
                      {tool.isBeta && (
                        <span className="text-[9px] px-1 py-0.2 rounded font-semibold bg-stone-100 dark:bg-stone-800 text-stone-500 border border-stone-200 dark:border-stone-700">
                          Beta
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-400 truncate max-w-lg">
                      {translations[tool.descKey]}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(tool.id);
                    }}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      isFav
                        ? 'text-red-500'
                        : 'text-stone-300 dark:text-stone-600 hover:text-stone-500'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isFav ? 'fill-red-500' : ''}`} />
                  </button>

                  <a
                    href={`/${getToolSeoById(tool.id)?.slug || tool.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onSelectTool(tool.id);
                    }}
                    className="px-3 py-1 rounded-lg border border-brand-200 dark:border-stone-700 bg-brand-50/60 dark:bg-stone-800 text-[11px] font-bold text-brand-600 dark:text-brand-400 group-hover:bg-brand-500 group-hover:text-white transition-colors flex items-center gap-1"
                  >
                    <span>{translations.openTool || (isAr ? 'فتح' : 'Open')}</span>
                    <ArrowRight className={`w-3 h-3 ${isRtl ? 'rotate-180' : ''}`} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DesktopToolsGrid;
