import React from 'react';
import { 
  LayoutGrid, 
  Heart, 
  FileEdit, 
  Layers, 
  ArrowLeftRight, 
  ShieldCheck, 
  Sliders, 
  FolderArchive,
  Command,
  Zap,
  Lock,
  Sparkles,
  HelpCircle
} from 'lucide-react';
import { ToolCategoryId, TOOL_CATEGORIES } from '../../types/tools';
import { useApp } from '../../context/AppContext';

interface DesktopSidebarProps {
  activeCategory: ToolCategoryId;
  onSelectCategory: (categoryId: ToolCategoryId) => void;
  favoritesCount: number;
  vaultCount: number;
  onOpenVault: () => void;
  onOpenCommandPalette: () => void;
  onOpenShortcutsHelp: () => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeCategory,
  onSelectCategory,
  favoritesCount,
  vaultCount,
  onOpenVault,
  onOpenCommandPalette,
  onOpenShortcutsHelp
}) => {
  const { lang, theme } = useApp();
  const isAr = lang === 'ar';

  const CATEGORY_ITEMS: Array<{
    id: ToolCategoryId;
    titleAr: string;
    titleEn: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'all', titleAr: 'كافة الأدوات', titleEn: 'All Tools', icon: LayoutGrid, count: 27 },
    { id: 'favorites', titleAr: 'المفضلة', titleEn: 'Favorites', icon: Heart, count: favoritesCount },
    { id: 'create_edit', titleAr: 'إنشاء وتعديل', titleEn: 'Create & Edit', icon: FileEdit, count: 3 },
    { id: 'organize', titleAr: 'تنظيم ودمج', titleEn: 'Organize & Merge', icon: Layers, count: 6 },
    { id: 'convert', titleAr: 'تحويل وتصدير', titleEn: 'Convert & Export', icon: ArrowLeftRight, count: 5 },
    { id: 'security', titleAr: 'أمان وخصوصية', titleEn: 'Security & Privacy', icon: ShieldCheck, count: 6 },
    { id: 'utilities', titleAr: 'تنسيق وترقيم', titleEn: 'Formatting & Tools', icon: Sliders, count: 7 }
  ];

  return (
    <aside 
      className={`w-64 shrink-0 rounded-2xl border p-4 flex flex-col justify-between shadow-xs transition-colors ${
        theme === 'dark' 
          ? 'bg-stone-900 border-stone-800 text-stone-200' 
          : 'bg-white border-brand-300 text-stone-800'
      }`}
      id="desktop-navigation-sidebar"
    >
      <div className="space-y-6">
        {/* Quick Command Launcher button in sidebar */}
        <div>
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
              theme === 'dark'
                ? 'bg-stone-850 hover:bg-stone-800 border-stone-700/80 text-stone-300'
                : 'bg-brand-50/70 hover:bg-brand-100 border-brand-300 text-stone-700'
            }`}
            id="sidebar-command-trigger"
          >
            <div className="flex items-center gap-2">
              <Command className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <span>{isAr ? 'لوحة الأوامر السريعة' : 'Quick Command'}</span>
            </div>
            <kbd className="px-1.5 py-0.5 rounded text-[10px] font-mono border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-500">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Categories Section */}
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-bold text-stone-400 uppercase tracking-wider">
            {isAr ? 'تصنيفات الأدوات' : 'Tool Categories'}
          </div>

          {CATEGORY_ITEMS.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium cursor-pointer transition-all ${
                  isActive
                    ? 'bg-brand-500 text-white font-bold shadow-xs'
                    : 'hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300'
                }`}
                id={`sidebar-cat-${cat.id}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-stone-500 dark:text-stone-400'}`} />
                  <span className="truncate">{isAr ? cat.titleAr : cat.titleEn}</span>
                </div>
                {cat.count !== undefined && (
                  <span className={`text-[10px] px-2 py-0.2 rounded-full font-mono ${
                    isActive 
                      ? 'bg-white/25 text-white font-bold' 
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-400'
                  }`}>
                    {cat.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Local Document Vault direct shortcut */}
        <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
          <button
            type="button"
            onClick={onOpenVault}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
              theme === 'dark'
                ? 'hover:bg-stone-800 text-stone-300'
                : 'hover:bg-brand-50 text-stone-700'
            }`}
            id="sidebar-vault-button"
          >
            <div className="flex items-center gap-2.5">
              <FolderArchive className="w-4 h-4 text-brand-500" />
              <span>{isAr ? 'خزينة الملفات المحفوظة' : 'Document Vault'}</span>
            </div>
            {vaultCount > 0 && (
              <span className="text-[10px] px-2 py-0.2 rounded-full bg-brand-500 text-white font-bold font-mono">
                {vaultCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Sidebar Footer: Security & Guarantee */}
      <div className="pt-6 space-y-3">
        <div className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${
          theme === 'dark' 
            ? 'bg-stone-950/70 border-stone-800/80 text-stone-400' 
            : 'bg-brand-50/70 border-brand-200 text-stone-600'
        }`}>
          <div className="flex items-center gap-1.5 font-bold text-stone-900 dark:text-stone-200">
            <Lock className="w-3.5 h-3.5 text-emerald-500" />
            <span>{isAr ? 'خصوصية فائقة بدون سحاب' : '100% In-Browser Engine'}</span>
          </div>
          <p className="leading-relaxed text-[10px]">
            {isAr ? 'لا تخرج ملفاتك إطلاقاً من جهاز الكمبيوتر الخاص بك، جميع المعالجات محلية بالكامل.' : 'Files never leave your local computer. Full offline-capable WebAssembly.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenShortcutsHelp}
          className="w-full flex items-center justify-center gap-1.5 text-[11px] text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 py-1 cursor-pointer transition-colors"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>{isAr ? 'دليل اختصارات لوحة المفاتيح' : 'Keyboard Shortcuts'}</span>
        </button>
      </div>
    </aside>
  );
};

export default DesktopSidebar;
