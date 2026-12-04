import React, { useState, useEffect, useRef } from 'react';
import { Search, X, ArrowRight, CornerDownLeft, Command, Sparkles } from 'lucide-react';
import { ToolDefinition, ToolId } from '../../types/tools';
import { useApp } from '../../context/AppContext';
import { AppTranslationStrings } from '../../utils/appTranslations';

interface DesktopCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  tools: ToolDefinition[];
  translations: AppTranslationStrings;
  onSelectTool: (toolId: ToolId) => void;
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

export const DesktopCommandPalette: React.FC<DesktopCommandPaletteProps> = ({
  isOpen,
  onClose,
  tools,
  translations,
  onSelectTool
}) => {
  const { lang, isRtl, theme } = useApp();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const isAr = lang === 'ar';

  // Filter tools based on query
  const filteredTools = tools.filter((tool) => {
    if (!query.trim()) return true;
    const norm = normalizeSearch(query);
    const title = normalizeSearch(translations[tool.titleKey] || '');
    const desc = normalizeSearch(translations[tool.descKey] || '');
    const id = normalizeSearch(tool.id);
    return title.includes(norm) || desc.includes(norm) || id.includes(norm);
  });

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Keep selected index in bounds
  useEffect(() => {
    if (selectedIndex >= filteredTools.length) {
      setSelectedIndex(Math.max(0, filteredTools.length - 1));
    }
  }, [filteredTools.length, selectedIndex]);

  // Handle keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredTools.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filteredTools.length) % Math.max(1, filteredTools.length));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredTools[selectedIndex]) {
          onSelectTool(filteredTools[selectedIndex].id);
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, filteredTools, onSelectTool, onClose]);

  // Scroll active item into view
  useEffect(() => {
    if (listRef.current) {
      const activeElement = listRef.current.children[selectedIndex] as HTMLElement;
      if (activeElement) {
        activeElement.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[120] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-stone-950/60 backdrop-blur-md animate-fade-in"
      onClick={onClose}
      id="desktop-command-palette-overlay"
    >
      <div 
        className={`w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[75vh] animate-scale-in ${
          theme === 'dark' 
            ? 'bg-stone-900 border-stone-800 text-stone-100' 
            : 'bg-white border-brand-300 text-stone-900'
        }`}
        onClick={(e) => e.stopPropagation()}
        dir={isRtl ? 'rtl' : 'ltr'}
        id="desktop-command-palette-card"
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-stone-200 dark:border-stone-800">
          <Search className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder={isAr ? 'ابحث عن أداة أو عملية (دمج، ضغط، حماية، تحرير، تحويل...)' : 'Search any tool or action (merge, compress, edit, convert)...'}
            className="w-full bg-transparent text-sm sm:text-base focus:outline-none placeholder-stone-400 font-medium"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg text-stone-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono border border-stone-300 dark:border-stone-700 bg-stone-100 dark:bg-stone-800 text-stone-500">
            Esc
          </kbd>
        </div>

        {/* Tools Results List */}
        <div 
          ref={listRef} 
          className="flex-1 overflow-y-auto p-2 space-y-1 divide-y divide-transparent"
        >
          {filteredTools.length === 0 ? (
            <div className="p-8 text-center text-stone-400 text-xs sm:text-sm">
              {isAr ? 'لم يتم العثور على أداة مطابقة لبحثك' : 'No matching tools found'}
            </div>
          ) : (
            filteredTools.map((tool, idx) => {
              const Icon = tool.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={tool.id}
                  onClick={() => {
                    onSelectTool(tool.id);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-brand-500 text-white shadow-xs'
                      : 'hover:bg-stone-100 dark:hover:bg-stone-800/80 text-stone-700 dark:text-stone-300'
                  }`}
                  id={`command-tool-${tool.id}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected 
                        ? 'bg-white/20 text-white' 
                        : `${tool.colorClass}`
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs sm:text-sm font-bold truncate ${
                          isSelected ? 'text-white' : 'text-stone-900 dark:text-stone-100'
                        }`}>
                          {translations[tool.titleKey]}
                        </span>
                        {tool.isBeta && (
                          <span className={`text-[9px] px-1 py-0.2 rounded border font-mono ${
                            isSelected 
                              ? 'bg-white/20 border-white/30 text-white' 
                              : 'bg-stone-100 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-500'
                          }`}>
                            Beta
                          </span>
                        )}
                      </div>
                      <p className={`text-[11px] truncate max-w-md ${
                        isSelected ? 'text-white/80' : 'text-stone-400'
                      }`}>
                        {translations[tool.descKey]}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isSelected && (
                      <kbd className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-white/20 text-white font-mono">
                        <CornerDownLeft className="w-3 h-3" />
                        <span>Enter</span>
                      </kbd>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts info */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-stone-200 dark:border-stone-800 text-[11px] text-stone-400 bg-stone-50/50 dark:bg-stone-950/50">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 font-mono text-[9px]">↑</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 font-mono text-[9px]">↓</kbd>
              <span>{isAr ? 'للتنقل' : 'Navigate'}</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 font-mono text-[9px]">↵</kbd>
              <span>{isAr ? 'للتشغيل الفوري' : 'Launch'}</span>
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-brand-500" />
            <span>{isAr ? 'تشغيل محلي وفوري (0ms)' : '100% In-Browser 0ms'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DesktopCommandPalette;
