import React, { useState, useEffect, useRef } from 'react';

interface LoadingScreenProps {
  onComplete: () => void;
}

export default function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [isFadingOut, setIsFadingOut] = useState(false);

  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    // Smooth progress progression
    const timer1 = setTimeout(() => setProgress(35), 100);
    const timer2 = setTimeout(() => setProgress(70), 400);
    const timer3 = setTimeout(() => setProgress(95), 800);
    const timer4 = setTimeout(() => {
      setProgress(100);
      setTimeout(() => {
        setIsFadingOut(true);
        setTimeout(() => {
          if (onCompleteRef.current) {
            onCompleteRef.current();
          }
        }, 350);
      }, 250);
    }, 1200);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center p-6 bg-stone-50 dark:bg-stone-950 text-stone-800 dark:text-stone-200 transition-opacity duration-350 ease-out ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      dir="rtl"
    >
      <div className="relative w-full max-w-xs flex flex-col items-center text-center">
        {/* MusnadPDF Brand Emblem */}
        <img
          src="/logo.png"
          alt="MusnadPDF"
          className="w-16 h-16 sm:w-20 sm:h-20 object-contain mb-3 dark:drop-shadow-[0_0_10px_rgba(255,255,255,0.24)]"
        />
        {/* Clean, Harmonious Brand Title: MusnadPDF Only */}
        <h1 
          className="text-3xl sm:text-4xl font-black tracking-tight text-stone-900 dark:text-stone-100 mb-1 select-none font-sans"
          dir="ltr"
        >
          Musnad<span className="text-brand-600 dark:text-brand-400">PDF</span>
        </h1>
        <p className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 font-medium mb-6">
          معالجة وتحرير مستندات PDF محلياً
        </p>

        {/* Minimal Smooth Progress Bar */}
        <div className="w-full space-y-2">
          <div className="h-1.5 w-full bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-brand-500 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-stone-400 dark:text-stone-500 font-mono px-0.5">
            <span>جارٍ البدء...</span>
            <span>{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

