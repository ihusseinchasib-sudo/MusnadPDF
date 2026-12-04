import React, { useState, useRef, useEffect } from 'react';
import { 
  getPenFirst12Phrases, 
  getPenRandomPhrases 
} from '../data/penPhrases';
import { useApp } from '../context/AppContext';
import { InkPenIcon } from './InkPenIcon';

interface PenMascotProps {
  className?: string;
}

export const PenMascot: React.FC<PenMascotProps> = ({ className = '' }) => {
  const { lang } = useApp();
  // Click counter persisted for the session
  const [clickCount, setClickCount] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem('pen_click_count');
      return saved ? parseInt(saved, 10) : 0;
    } catch {
      return 0;
    }
  });

  // Current message displayed in the bubble
  const [currentMessage, setCurrentMessage] = useState<string | null>(null);
  const [bubbleKey, setBubbleKey] = useState<number>(0);
  const [isWiggling, setIsWiggling] = useState<boolean>(false);

  // History of the last 20 random phrase indices (no phrase can repeat until 20 other phrases pass)
  const recentRandomIndicesRef = useRef<number[]>([]);

  // Auto-dismiss timer ref
  const dismissTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Save clickCount in session
  useEffect(() => {
    try {
      sessionStorage.setItem('pen_click_count', clickCount.toString());
    } catch {
      // Ignore storage errors
    }
  }, [clickCount]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();

    // Gentle press feedback without shifting the anchor position
    setIsWiggling(true);
    setTimeout(() => setIsWiggling(false), 220);

    const nextCount = clickCount + 1;
    setClickCount(nextCount);

    let nextPhrase: string;
    const first12List = getPenFirst12Phrases(lang);
    const randomList = getPenRandomPhrases(lang);

    if (nextCount <= 12) {
      // First 12 clicks: exact sequential progression (index 0 to 11)
      nextPhrase = first12List[nextCount - 1] || first12List[0];
    } else {
      // 13th click and onwards: Randomly select from randomList
      // Rule 1: The first 12 phrases will NEVER repeat
      // Rule 2: A chosen phrase will not repeat until at least 20 other phrases have been shown
      const recent = recentRandomIndicesRef.current;
      const total = randomList.length;

      // Filter candidates that are NOT in the last 20 shown
      const candidates: number[] = [];
      for (let i = 0; i < total; i++) {
        if (!recent.includes(i)) {
          candidates.push(i);
        }
      }

      // Safe fallback if total <= 20
      const pool = candidates.length > 0 ? candidates : Array.from({ length: total }, (_, i) => i);
      const chosenIndex = pool[Math.floor(Math.random() * pool.length)];

      // Push to recent history and shift once length exceeds 20
      recent.push(chosenIndex);
      if (recent.length > 20) {
        recent.shift();
      }

      nextPhrase = randomList[chosenIndex];
    }

    setCurrentMessage(nextPhrase);
    setBubbleKey(prev => prev + 1);

    // Auto-dismiss bubble after 6 seconds of inactivity
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = setTimeout(() => {
      setCurrentMessage(null);
    }, 6000);
  };

  return (
    <div 
      className={`fixed bottom-3.5 right-3.5 sm:bottom-5 sm:right-5 md:bottom-6 md:right-6 z-40 select-none pointer-events-none ${className}`}
      id="pen-mascot-container"
      dir="rtl"
    >
      <div className="relative pointer-events-auto flex flex-col items-end">
        {/* Speech Bubble: strictly absolutely positioned ABOVE the Pen, compact and responsive */}
        {currentMessage && (
          <div 
            key={bubbleKey}
            className="absolute bottom-full right-0 mb-1.5 sm:mb-2 w-max max-w-[130px] sm:max-w-[155px] md:max-w-[180px] lg:max-w-[200px] px-2 py-1 sm:px-2.5 sm:py-1.5 md:px-3 md:py-1.5 rounded-lg sm:rounded-xl md:rounded-2xl bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border border-stone-200/90 dark:border-stone-700/90 shadow-md transition-all duration-200 animate-in fade-in zoom-in-95 pointer-events-none"
            id="pen-speech-bubble"
          >
            {/* Phrase text - responsive across mobile, tablet, laptop and desktop */}
            <p className="text-[9.5px] sm:text-[10.5px] md:text-[11.5px] lg:text-xs font-medium text-stone-800 dark:text-stone-100 text-center leading-tight sm:leading-snug md:leading-normal break-words">
              {currentMessage}
            </p>

            {/* Bubble pointer tail pointing down directly to the pen */}
            <div 
              className="absolute -bottom-1 right-2.5 sm:right-3.5 md:right-4 w-1.5 h-1.5 sm:w-2 sm:h-2 rotate-45 bg-white dark:bg-stone-900 border-r border-b border-stone-200/90 dark:border-stone-700/90" 
            />
          </div>
        )}

        {/* The Ink Pen Mascot: natural, balanced responsive size across devices */}
        <button
          onClick={handleClick}
          type="button"
          id="pen-mascot-button"
          aria-label="قلم الحبر"
          className={`relative p-0 bg-transparent border-0 outline-none cursor-pointer select-none transition-transform duration-200 block ${
            isWiggling ? 'scale-90 rotate-[-8deg]' : 'hover:scale-110 active:scale-95'
          }`}
          title="انقر على القلم"
        >
          <InkPenIcon className="w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 lg:w-10 lg:h-10" />
        </button>
      </div>
    </div>
  );
};

// Also export as HoopoeMascot for backwards compatibility
export const HoopoeMascot = PenMascot;
