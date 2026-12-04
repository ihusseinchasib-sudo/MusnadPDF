export interface PDFFile {
  id: string;
  file: File;
  name: string;
  size: string;
  order: number;
  pageCount: number;
  thumbnailUrl: string | null;
  pdfVersion?: string | null;
}

export type SplitOption = 'equal_halves' | 'custom_page' | 'page_range' | 'each_page_half';

export interface SplitResultFile {
  name: string;
  blobUrl: string;
  thumbnailUrl: string | null;
  size: string;
  pagesLabel?: string;
}

export interface SplitResult {
  file1: SplitResultFile | null;
  file2: SplitResultFile | null;
  mode?: SplitOption;
}

export interface MergeResult {
  name: string;
  blobUrl: string;
  thumbnailUrl: string | null;
  size: string;
}
