import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export interface FaqAccordionItem {
  q: string;
  a: string;
}

interface FaqAccordionProps {
  title?: string;
  items: FaqAccordionItem[];
  compact?: boolean;
  id?: string;
}

export const FaqAccordion: React.FC<FaqAccordionProps> = ({
  title,
  items,
  compact = false,
  id = 'musnad-faq-accordion',
}) => {
  const { lang, theme, isRtl } = useApp();
  const isAr = lang === 'ar';
  const [openIndices, setOpenIndices] = useState<Record<number, boolean>>({});

  if (!items || items.length === 0) return null;

  const toggleItem = (idx: number) => {
    setOpenIndices((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  const containerClass =
    theme === 'dark'
      ? 'bg-stone-900/80 border-stone-800 text-stone-100'
      : 'bg-white border-brand-200 text-stone-800';

  const rowClass =
    theme === 'dark'
      ? 'border-stone-800 hover:bg-stone-950/60'
      : 'border-brand-100 hover:bg-brand-50/40';

  return (
    <section
      id={id}
      dir={isRtl ? 'rtl' : 'ltr'}
      aria-label={title || (isAr ? 'الأسئلة الشائعة' : 'Frequently Asked Questions')}
      className={`w-full rounded-2xl border shadow-xs overflow-hidden ${containerClass}`}
    >
      <div
        className={`flex items-center justify-between gap-2 border-b ${
          theme === 'dark' ? 'border-stone-800 bg-stone-950/40' : 'border-brand-100 bg-brand-50/40'
        } ${compact ? 'px-4 py-3' : 'px-5 py-3.5'}`}
      >
        <h2
          className={`font-bold flex items-center gap-2 ${
            compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
          } text-stone-900 dark:text-stone-100`}
        >
          <HelpCircle className="w-4 h-4 text-brand-500 shrink-0" />
          <span>{title || (isAr ? 'الأسئلة الشائعة' : 'Frequently Asked Questions')}</span>
        </h2>
        <span className="text-[11px] font-semibold text-stone-400 dark:text-stone-500">
          {items.length}
        </span>
      </div>

      <div className="divide-y divide-stone-200/70 dark:divide-stone-800/80">
        {items.map((item, idx) => {
          const isOpen = Boolean(openIndices[idx]);
          return (
            <div key={idx} className={`transition-colors ${rowClass}`}>
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`${id}-answer-${idx}`}
                  onClick={() => toggleItem(idx)}
                  className={`w-full flex items-center justify-between gap-3 text-start cursor-pointer focus:outline-none ${
                    compact ? 'px-4 py-3 text-xs sm:text-[13px]' : 'px-5 py-3.5 text-xs sm:text-sm'
                  } font-bold text-stone-900 dark:text-stone-100`}
                >
                  <span className="leading-snug">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-brand-500 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </h3>
              {isOpen && (
                <div
                  id={`${id}-answer-${idx}`}
                  className={`${
                    compact ? 'px-4 pb-3.5 text-[11px] sm:text-xs' : 'px-5 pb-4 text-xs sm:text-sm'
                  } text-stone-600 dark:text-stone-300 leading-relaxed animate-fade-in`}
                >
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default FaqAccordion;
