import React, { useState, useEffect, useRef } from 'react';
import { Languages } from 'lucide-react';
import { 
  getIntroProgressPhrase, 
  getTranslationWaitPhrases, 
  formatProgressPercent 
} from '../data/translationPhrases';
import { useApp } from '../context/AppContext';

interface TranslationProgressCardProps {
  targetPercent: number;
  isCompleted?: boolean;
  isRtl: boolean;
}

export const TranslationProgressCard: React.FC<TranslationProgressCardProps> = ({
  targetPercent,
  isCompleted = false,
  isRtl
}) => {
  const { lang } = useApp();
  // Steady, continuous 0.01+ visual progress
  const [visualPercent, setVisualPercent] = useState<number>(0);
  
  // Current entertaining phrase below progress bar
  const [currentPhrase, setCurrentPhrase] = useState<string>(() => getIntroProgressPhrase(lang));
  const [phraseKey, setPhraseKey] = useState<number>(0);

  // History of recently displayed phrase indices (max 20) to prevent repeating
  // any phrase until at least 20 other phrases have been shown.
  const recentHistoryRef = useRef<number[]>([]);

  // 1. Smooth, continuous progress animation advancing on each 0.01+ increment
  useEffect(() => {
    let animFrame: number;
    let lastTick = performance.now();

    const updateProgress = (now: number) => {
      const delta = now - lastTick;

      // Update every ~25ms
      if (delta >= 25) {
        lastTick = now;
        setVisualPercent(prev => {
          if (isCompleted) {
            if (prev >= 100) return 100;
            // Quick smooth wrap-up to 100.0%
            const next = prev + 0.35;
            return next >= 100 ? 100 : Number(next.toFixed(2));
          }

          const target = Math.min(99.4, Math.max(1, targetPercent));

          if (prev < target) {
            // If lagging behind target milestone, advance smoothly
            const diff = target - prev;
            const step = diff > 15 ? 0.06 : diff > 5 ? 0.03 : 0.01;
            const next = prev + step;
            return Number(Math.min(target, next).toFixed(2));
          } else {
            // Steadily creep forward by 0.01 every tick so the bar never freezes
            if (prev < 99.2) {
              const next = prev + 0.01;
              return Number(next.toFixed(2));
            }
            return prev;
          }
        });
      }

      animFrame = requestAnimationFrame(updateProgress);
    };

    animFrame = requestAnimationFrame(updateProgress);
    return () => cancelAnimationFrame(animFrame);
  }, [targetPercent, isCompleted]);

  // 2. Phrase cycling logic:
  // - First phrase stays for exactly 4.5 seconds (4500ms)
  // - Subsequent phrases stay for 3 to 5 seconds (randomized)
  // - A phrase cannot repeat until at least 20 other phrases have been shown
  useEffect(() => {
    let timer: NodeJS.Timeout;
    const waitPhrases = getTranslationWaitPhrases(lang);

    const scheduleNextPhrase = (delayMs: number) => {
      timer = setTimeout(() => {
        // Pool of available phrases: indices not in the last 20 shown
        const recent = recentHistoryRef.current;
        const total = waitPhrases.length;
        const candidates: number[] = [];

        for (let i = 0; i < total; i++) {
          if (!recent.includes(i)) {
            candidates.push(i);
          }
        }

        // Fallback in edge cases
        const pool = candidates.length > 0 ? candidates : Array.from({ length: total }, (_, i) => i);
        const chosenIndex = pool[Math.floor(Math.random() * pool.length)];

        // Update history: keep only the last 20
        recent.push(chosenIndex);
        if (recent.length > 20) {
          recent.shift();
        }

        setCurrentPhrase(waitPhrases[chosenIndex]);
        setPhraseKey(k => k + 1);

        // Subsequent phrases stay 3 to 5 seconds (3000ms - 5000ms)
        const nextDurationMs = Math.floor(Math.random() * 2000) + 3000;
        scheduleNextPhrase(nextDurationMs);
      }, delayMs);
    };

    // First phrase: 4.5 seconds
    scheduleNextPhrase(4500);

    return () => {
      clearTimeout(timer);
    };
  }, [lang]);

  const formattedPercentage = formatProgressPercent(visualPercent);

  return (
    <div 
      className="p-6 sm:p-8 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl text-center shadow-sm space-y-5 max-w-md mx-auto relative"
      id="translation-progress-card"
    >
      <div className="w-12 h-12 mx-auto bg-brand-50 dark:bg-stone-800 rounded-xl flex items-center justify-center text-brand-600 dark:text-brand-400 animate-pulse shadow-2xs">
        <Languages className="w-6 h-6 animate-spin" style={{ animationDuration: '4s' }} />
      </div>

      {/* Progress Bar & Formatted Percentage (00.0%) */}
      <div className="space-y-2">
        <div className="flex justify-between items-center text-xs font-semibold text-stone-600 dark:text-stone-300 px-1">
          <span>{isRtl ? 'تقدم الترجمة' : 'Progress'}</span>
          <span 
            className="text-brand-600 dark:text-brand-400 font-mono text-sm tracking-wider font-bold"
            id="translation-progress-percentage-display"
          >
            {formattedPercentage}
          </span>
        </div>

        {/* Progress Bar advancing smoothly on each 0.01+ increment */}
        <div className="w-full h-2.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden p-0.5 border border-stone-200/50 dark:border-stone-700/50">
          <div 
            className="h-full bg-brand-600 rounded-full transition-[width] duration-75 ease-linear"
            style={{ width: `${visualPercent}%` }}
            id="translation-progress-bar-fill"
          />
        </div>
      </div>

      {/* Entertaining Phrases Display */}
      <div className="space-y-1.5 pt-1 min-h-[72px] flex flex-col items-center justify-center">
        <p className="text-xs font-bold text-stone-700 dark:text-stone-300">
          {isRtl ? 'قد يأخذ هذا بعض الوقت' : 'This may take some time'}
        </p>
        <p 
          key={phraseKey}
          className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed max-w-xs transition-opacity duration-300 animate-fade-in"
          id="translation-random-phrase-text"
        >
          {currentPhrase}
        </p>
      </div>
    </div>
  );
};
