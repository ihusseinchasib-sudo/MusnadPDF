import React from 'react';

interface CreatePdfIconProps {
  className?: string;
  size?: number;
  color?: string;
}

/**
 * Dedicated professional icon for "Create PDF Document" (إنشاء ملف PDF).
 * Features an elegant document page with a precision folded corner,
 * drafted text layout lines, and a sleek stylus/pen drafting a new PDF.
 */
export const CreatePdfIcon: React.FC<CreatePdfIconProps> = ({
  className = '',
  size,
  color,
}) => {
  const hasDimensionInClass = /w-|h-/.test(className);
  const effectiveSize = size || (hasDimensionInClass ? undefined : 24);
  const strokeColor = color || 'currentColor';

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
        className="w-full h-full overflow-visible"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Document Sheet with Top-Right Folded Corner */}
        <path
          d="M14 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V8L14 2Z"
          stroke={strokeColor}
          fill="currentColor"
          fillOpacity="0.08"
        />

        {/* Folded Corner Flap */}
        <path
          d="M14 2V8H20"
          stroke={strokeColor}
          fill="currentColor"
          fillOpacity="0.18"
        />

        {/* Document Content Lines */}
        <line x1="8" y1="12" x2="13" y2="12" stroke={strokeColor} strokeWidth="1.8" />
        <line x1="8" y1="16" x2="12" y2="16" stroke={strokeColor} strokeWidth="1.8" />

        {/* Precision Drafting Pen / Stylus creating the document */}
        <g className="transform transition-transform duration-300 group-hover:scale-105">
          {/* Pen Barrel & Nib */}
          <path
            d="M19.8 12.2L21.3 13.7C21.7 14.1 21.7 14.7 21.3 15.1L16.2 20.2L13.5 20.5L13.8 17.8L18.9 12.7C19.3 12.3 19.9 12.3 20.3 12.7"
            stroke={strokeColor}
            fill="currentColor"
            fillOpacity="0.25"
            strokeWidth="1.6"
          />
          <path
            d="M18.2 13.4L20.1 15.3"
            stroke={strokeColor}
            strokeWidth="1.5"
          />
        </g>
      </svg>
    </span>
  );
};
