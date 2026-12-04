import React, { useState } from 'react';

interface InkPenIconProps {
  className?: string;
}

/**
 * Authentic, realistic luxury fountain ink pen (قلم حبر حقيقي كلاسيكي فاخر)
 * Uses high-resolution realistic transparent photo with realistic curved vector fallback.
 */
export const InkPenIcon: React.FC<InkPenIconProps> = ({ className = 'w-7 h-7 sm:w-8 sm:h-8 md:w-9 md:h-9 lg:w-10 lg:h-10' }) => {
  const [useFallback, setUseFallback] = useState(false);

  if (!useFallback) {
    return (
      <img
        src="/real_pen.png"
        alt="قلم حبر حقيقي"
        referrerPolicy="no-referrer"
        onError={() => setUseFallback(true)}
        className={`${className} object-contain transition-transform duration-200 drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)] dark:drop-shadow-[0_4px_16px_rgba(255,255,255,0.18)] pointer-events-none select-none`}
        draggable={false}
      />
    );
  }

  // Organic curved realistic vector fallback (no geometric polygons, pure curves)
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} transition-transform duration-200 drop-shadow-[0_4px_12px_rgba(0,0,0,0.4)] dark:drop-shadow-[0_4px_16px_rgba(255,255,255,0.15)]`}
    >
      <defs>
        {/* Glossy Black Lacquer Barrel Gradient */}
        <linearGradient id="lacquerBarrel" x1="20" y1="20" x2="85" y2="85" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2c2b29" />
          <stop offset="35%" stopColor="#121212" />
          <stop offset="70%" stopColor="#383838" />
          <stop offset="100%" stopColor="#0d0d0d" />
        </linearGradient>

        {/* Polished Chrome / Silver Metal Gradient */}
        <linearGradient id="chromeBand" x1="30" y1="30" x2="70" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e2e8f0" />
          <stop offset="30%" stopColor="#94a3b8" />
          <stop offset="60%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>

        {/* Realistic Fountain Pen Nib Gradient */}
        <linearGradient id="realNib" x1="12" y1="88" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="25%" stopColor="#f8fafc" />
          <stop offset="55%" stopColor="#94a3b8" />
          <stop offset="85%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
      </defs>

      {/* --- Main Pen Barrel (Smoothly curved, glossy cylindrical body) --- */}
      <path
        d="M52 42 C64 30 74 20 84 10 C87 7 91 8 93 11 C95 14 94 18 91 21 C81 31 71 41 59 53 Z"
        fill="url(#lacquerBarrel)"
        stroke="#1a1a1a"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Glossy cylindrical light reflection streak along the barrel */}
      <path
        d="M55 41 C66 30 75 21 85 11 C87 9 88 10 88 12 C78 22 69 31 58 43 Z"
        fill="#ffffff"
        opacity="0.35"
      />

      {/* --- Chrome Clip (Attached to the cap/barrel) --- */}
      <path
        d="M87 13 C83 17 76 25 74 29 C73 31 71 31 70 30 C71 27 79 19 84 14 Z"
        fill="url(#chromeBand)"
        stroke="#475569"
        strokeWidth="0.8"
      />
      <circle cx="70" cy="30" r="1.6" fill="#f8fafc" stroke="#475569" strokeWidth="0.6" />

      {/* --- Ornamental Metallic Center Ring --- */}
      <path
        d="M50 44 C53 41 56 38 57 39 C59 41 62 44 63 46 C64 47 62 49 61 50 C58 53 52 51 50 44 Z"
        fill="url(#chromeBand)"
        stroke="#475569"
        strokeWidth="0.9"
      />

      {/* --- Ergonomic Pen Grip Section (Curved waist) --- */}
      <path
        d="M42 52 C44 50 48 46 51 43 C54 46 56 48 57 49 C55 52 52 55 49 57 C46 55 44 53 42 52 Z"
        fill="url(#lacquerBarrel)"
        stroke="#1a1a1a"
        strokeWidth="1"
      />

      {/* --- Authentic Curved Fountain Pen Nib (سن القلم الكلاسيكي الفاخر) --- */}
      <path
        d="M44 56 C39 61 31 65 24 73 C20 78 17 84 15 88 C15 89 16 89 17 88 C21 86 27 83 32 79 C40 72 44 64 48 60 Z"
        fill="url(#realNib)"
        stroke="#334155"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Classic Breather Hole on the Nib */}
      <circle cx="28" cy="74" r="2.2" fill="#0f172a" />

      {/* Laser-cut Ink Slit from breather hole to iridium tip */}
      <path
        d="M28 74 L15.5 88"
        stroke="#0f172a"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Fine Nib Engraving Scrollwork */}
      <path
        d="M32 68 C31 72 29 76 33 78"
        stroke="#64748b"
        strokeWidth="0.8"
        fill="none"
      />
      <path
        d="M26 62 C29 65 33 66 36 68"
        stroke="#64748b"
        strokeWidth="0.8"
        fill="none"
      />

      {/* Tiny Fresh Ink Drop At The Nib Tip */}
      <circle cx="13" cy="91" r="2.2" fill="#09090b" />
    </svg>
  );
};
