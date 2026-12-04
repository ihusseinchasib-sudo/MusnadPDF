import React, { useRef, useCallback } from 'react';
import { Search, X, ChevronUp, ChevronDown } from 'lucide-react';

export interface SmartSearchInputProps {
  query: string;
  matchCount: number;
  currentMatchIndex: number;
  isRtl?: boolean;
  placeholder?: string;
  onQueryChange: (newQuery: string) => void;
  onPrevMatch: () => void;
  onNextMatch: () => void;
  onClear: () => void;
  className?: string;
}

/**
 * SmartSearchInput
 * Production-ready, touch-resilient search input optimized for mobile browsers (iOS Safari, Android Chrome).
 * 
 * Guarantees:
 * 1. Native mobile keyboard reliably attaches via explicit ref focus and touch isolation.
 * 2. Stops event propagation on all touch/pointer/mouse events to prevent parent toolbar unmount/re-render.
 * 3. Mobile HTML attributes (inputMode="search", enterKeyHint="search", type="search").
 * 4. Keyboard Enter / Shift+Enter navigation.
 */
export const SmartSearchInput: React.FC<SmartSearchInputProps> = ({
  query,
  matchCount,
  currentMatchIndex,
  isRtl = true,
  placeholder,
  onQueryChange,
  onPrevMatch,
  onNextMatch,
  onClear,
  className = ''
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  // Explicit focus trigger on touch/click to guarantee OS virtual keyboard attachment
  const handleTouchEnd = useCallback((e: React.TouchEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (inputRef.current && document.activeElement !== inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  const handleClick = useCallback((e: React.MouseEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (inputRef.current && document.activeElement !== inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) {
        onPrevMatch();
      } else {
        onNextMatch();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClear();
      inputRef.current?.blur();
    }
  }, [onPrevMatch, onNextMatch, onClear]);

  const defaultPlaceholder = isRtl ? 'بحث ذكي...' : 'Smart search...';

  return (
    <div
      className={`flex items-center gap-1.5 md:gap-1 bg-stone-50 dark:bg-stone-950 p-1 md:p-0.5 rounded-xl md:rounded-lg border border-stone-200/60 dark:border-stone-800 ${className}`}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{ touchAction: 'manipulation' }}
    >
      {/* Search Input Container */}
      <div 
        className="flex items-center gap-1 bg-stone-100/90 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 px-1.5 h-6 md:h-5.5 rounded-md shadow-2xs transition-colors focus-within:border-brand-500 dark:focus-within:border-brand-400 focus-within:ring-1 focus-within:ring-brand-500/20"
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          inputRef.current?.focus();
        }}
      >
        <Search className="w-3.5 h-3.5 md:w-3 md:h-3 text-amber-500 shrink-0 select-none pointer-events-none" />
        
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          tabIndex={0}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={handleTouchEnd}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={handleClick}
          onFocus={(e) => {
            e.stopPropagation();
          }}
          onBlur={(e) => {
            e.stopPropagation();
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || defaultPlaceholder}
          className="h-full bg-transparent border-0 text-[11px] md:text-[10px] focus:outline-none w-24 sm:w-40 md:w-36 text-stone-800 dark:text-stone-100 placeholder:text-stone-400 font-medium"
        />

        {query && (
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onClear();
              inputRef.current?.focus();
            }}
            className="p-0.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer rounded transition-colors"
            title={isRtl ? 'مسح البحث' : 'Clear search'}
            aria-label={isRtl ? 'مسح البحث' : 'Clear search'}
          >
            <X className="w-3 h-3 md:w-2.5 md:h-2.5" />
          </button>
        )}
      </div>

      {/* Match Count Badge or 'لا توجد' (Not Found) */}
      {query.trim() !== '' && (
        matchCount === 0 ? (
          <span className="px-2 py-0.5 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-[10px] md:text-[9px] font-bold rounded-md whitespace-nowrap animate-fade-in shadow-2xs select-none">
            {isRtl ? 'لا توجد' : 'Not found'}
          </span>
        ) : (
          <span 
            className="px-2 py-0.5 bg-yellow-300 dark:bg-yellow-950/70 text-yellow-950 dark:text-yellow-300 border border-yellow-500 dark:border-yellow-700 text-[10px] md:text-[9px] font-bold font-mono rounded-md whitespace-nowrap animate-fade-in shadow-2xs select-none"
            title={isRtl ? `المطابقة ${currentMatchIndex + 1} من ${matchCount}` : `Match ${currentMatchIndex + 1} of ${matchCount}`}
          >
            {matchCount > 1 ? `${currentMatchIndex + 1} / ${matchCount}` : `${matchCount}`}
          </span>
        )
      )}

      {/* Navigation Arrows: Up (^) and Down (v) */}
      <div className="flex items-center gap-0.5 select-none">
        <button
          type="button"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onPrevMatch();
          }}
          disabled={matchCount === 0}
          className={`w-6 h-6 md:w-5.5 md:h-5.5 flex items-center justify-center border text-[11px] font-bold transition rounded-md ${
            matchCount > 0
              ? 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border-stone-300 dark:border-stone-700 cursor-pointer active:scale-95 shadow-2xs'
              : 'bg-stone-50 dark:bg-stone-900/50 text-stone-300 dark:text-stone-700 border-stone-200 dark:border-stone-800 cursor-not-allowed opacity-40'
          }`}
          title={isRtl ? 'المطابقة السابقة للأعلى (^)' : 'Previous match (^)'}
          aria-label={isRtl ? 'المطابقة السابقة للأعلى' : 'Previous match'}
        >
          <ChevronUp className="w-3.5 h-3.5 md:w-3 md:h-3" />
        </button>

        <button
          type="button"
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onNextMatch();
          }}
          disabled={matchCount === 0}
          className={`w-6 h-6 md:w-5.5 md:h-5.5 flex items-center justify-center border text-[11px] font-bold transition rounded-md ${
            matchCount > 0
              ? 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border-stone-300 dark:border-stone-700 cursor-pointer active:scale-95 shadow-2xs'
              : 'bg-stone-50 dark:bg-stone-900/50 text-stone-300 dark:text-stone-700 border-stone-200 dark:border-stone-800 cursor-not-allowed opacity-40'
          }`}
          title={isRtl ? 'المطابقة التالية للأسفل (v)' : 'Next match (v)'}
          aria-label={isRtl ? 'المطابقة التالية للأسفل' : 'Next match'}
        >
          <ChevronDown className="w-3.5 h-3.5 md:w-3 md:h-3" />
        </button>
      </div>
    </div>
  );
};
