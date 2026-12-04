import React from 'react';

interface HoopoeBirdSvgProps {
  className?: string;
  size?: number | string;
}

export const HoopoeBirdSvg: React.FC<HoopoeBirdSvgProps> = ({
  className = '',
  size = 120
}) => {
  return (
    <img
      src="/logo.png"
      alt="MusnadPDF"
      width={size}
      height={size}
      className={`object-contain select-none ${className}`}
      id="hoopoe-mascot-svg-graphic"
      draggable={false}
    />
  );
};
