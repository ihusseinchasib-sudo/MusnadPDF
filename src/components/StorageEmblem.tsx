import React from 'react';
import { HardDrive } from 'lucide-react';

interface StorageEmblemProps {
  size?: number;
  className?: string;
}

/**
 * Modern, clean, industry-standard storage icon.
 */
export function StorageEmblem({ size = 22, className = '' }: StorageEmblemProps) {
  return (
    <HardDrive 
      size={size} 
      className={`shrink-0 text-stone-700 dark:text-stone-300 ${className}`} 
      aria-hidden="true" 
    />
  );
}
