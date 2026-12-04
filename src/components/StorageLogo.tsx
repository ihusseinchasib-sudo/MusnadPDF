import React from 'react';
import { HardDrive } from 'lucide-react';

interface StorageLogoProps {
  className?: string;
  size?: number;
}

/**
 * Modern, clean, industry-standard storage icon.
 */
export const StorageLogo: React.FC<StorageLogoProps> = ({ 
  className = 'w-5 h-5', 
  size = 20 
}) => {
  return (
    <HardDrive 
      size={size} 
      className={className} 
      aria-label="Storage Logo" 
    />
  );
};
