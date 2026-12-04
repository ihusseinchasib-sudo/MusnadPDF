import React from 'react';

interface PdfCutDeleteIconProps {
  className?: string;
  isCutting?: boolean; // active deleting animation state
  size?: number;
  color?: string; // calm, neutral tone (defaults to currentColor)
  scissorsColor?: string; // backward compatibility
  docColor?: string; // backward compatibility
}

/**
 * Trash Can icon with an open lid next to it (سلة مهملات بغطاء مفتوح وبجانبها الغطاء).
 * Designed with calm, non-screaming neutral tones (never harsh red).
 */
export const PdfCutDeleteIcon: React.FC<PdfCutDeleteIconProps> = ({
  className = '',
  isCutting = false,
  size,
  color,
}) => {
  const hasDimensionInClass = /w-|h-/.test(className);
  const effectiveSize = size || (hasDimensionInClass ? undefined : 18);

  // Filter out any harsh reds
  const isHarshRed = (c?: string) => {
    if (!c) return false;
    const lower = c.toLowerCase();
    return (
      lower.includes('e11d48') ||
      lower.includes('ef4444') ||
      lower.includes('f43f5e') ||
      lower.includes('dc2626') ||
      lower.includes('b91c1c') ||
      lower.includes('red') ||
      lower.includes('rose')
    );
  };

  const finalColor = color && !isHarshRed(color) ? color : 'currentColor';

  return (
    <span
      className={`relative inline-flex items-center justify-center select-none overflow-visible shrink-0 ${className}`}
      style={effectiveSize ? { width: effectiveSize, height: effectiveSize } : undefined}
    >
      <svg
        viewBox="0 0 24 24"
        width={effectiveSize ? effectiveSize : '100%'}
        height={effectiveSize ? effectiveSize : '100%'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible w-full h-full"
      >
        {/* ================= OPEN LID BESIDE THE CAN ================= */}
        {/* Tilted open to the side, with the handle clearly visible */}
        <g
          className="transition-transform duration-300 ease-out"
          style={{
            transform: isCutting
              ? 'rotate(-45deg) translate(-1px, -2px)'
              : 'rotate(-30deg)',
            transformOrigin: '5px 9.5px',
          }}
        >
          {/* Lid Handle / Grip */}
          <path
            d="M9.5 9.5 V7 C9.5 6.3 10.1 5.7 10.8 5.7 H13.2 C13.9 5.7 14.5 6.3 14.5 7 V9.5"
            stroke={finalColor}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Lid Flat Plate */}
          <path
            d="M4.5 9.5 H17.5"
            stroke={finalColor}
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Lid Bottom Bevel / Lip */}
          <path
            d="M5.5 9.5 L6.2 10.6 H15.8 L16.5 9.5"
            stroke={finalColor}
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="currentColor"
            fillOpacity="0.14"
          />
        </g>

        {/* ================= TRASH CAN BODY ================= */}
        {/* Top Rim of the Can (Open Mouth Oval) */}
        <ellipse
          cx="12"
          cy="9.5"
          rx="5.8"
          ry="1.4"
          stroke={finalColor}
          strokeWidth="1.5"
          fill="currentColor"
          fillOpacity="0.16"
        />

        {/* Can Bucket Walls & Base */}
        <path
          d="M6.6 9.5 L7.8 19.3 C7.9 20.3 8.7 21 9.7 21 H14.3 C15.1 21 15.9 20.3 16 19.3 L17.4 9.5"
          stroke={finalColor}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="currentColor"
          fillOpacity="0.06"
        />

        {/* Vertical Flutes / Ribs on the bin front */}
        <line
          x1="9.8"
          y1="12.5"
          x2="10"
          y2="18.2"
          stroke={finalColor}
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeOpacity="0.5"
        />
        <line
          x1="12"
          y1="12.5"
          x2="12"
          y2="18.2"
          stroke={finalColor}
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeOpacity="0.5"
        />
        <line
          x1="14.2"
          y1="12.5"
          x2="14"
          y2="18.2"
          stroke={finalColor}
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeOpacity="0.5"
        />
      </svg>
    </span>
  );
};
