import { PageSizeUnit } from '../utils/pdfPageSizes';

export interface Point2D {
  x: number;
  y: number;
}

export interface QuadCorners {
  topLeft: Point2D;
  topRight: Point2D;
  bottomRight: Point2D;
  bottomLeft: Point2D;
}

export type PaperFilterMode = 'original' | 'enhanced' | 'clean_white' | 'magic_color' | 'grayscale' | 'high_contrast';

export interface ScannedPage {
  id: string;
  originalImageBlobUrl: string;
  originalWidth: number;
  originalHeight: number;
  corners: QuadCorners;
  rotationDegrees: number;
  filterMode: PaperFilterMode;
  contrastValue: number; // -50 to +50 (default 0)
  brightnessValue: number; // -50 to +50 (default 0)
  flattenedImageBlobUrl: string | null;
  extractedLayers?: ExtractedLayers | null;
  pageNumber: number;
}

export interface ExtractedImageBlock {
  id: string;
  dataUrl: string;
  x: number; // Percentage 0-100 of page width
  y: number; // Percentage 0-100 of page height
  width: number; // Percentage 0-100
  height: number; // Percentage 0-100
  title?: string;
  aspectRatio: number;
  keepTransparent?: boolean;
}

export interface ExtractedTextData {
  rawText: string;
  paragraphs: string[];
  confidence: number;
  rtl: boolean;
  fontSizePt: number;
  fontFamily: string;
  fontColor: string;
  textAlign: 'right' | 'left' | 'center' | 'justify';
  lineHeight: number;
  isBold?: boolean;
  isItalic?: boolean;
}

export interface ExtractedFrameData {
  dataUrl: string;
  hasBorders: boolean;
  borderStyle: 'solid' | 'double' | 'dashed' | 'ornate' | 'minimal';
  borderColor: string;
  borderWidthPt: number;
  paddingPt: number;
}

export interface ExtractedLayers {
  text: ExtractedTextData;
  images: ExtractedImageBlock[];
  frames: ExtractedFrameData;
}

export interface LayerToggleState {
  textLayer: boolean;
  imageLayer: boolean;
  framesLayer: boolean;
}

export interface PageDimensions {
  presetId: string;
  nameAr: string;
  nameEn: string;
  widthMm: number;
  heightMm: number;
  orientation: 'portrait' | 'landscape';
  unit: PageSizeUnit;
  marginsMm: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  backgroundColor: string;
}

export interface ScannedDocument {
  id: string;
  fileName: string;
  originalImageBlobUrl: string;
  originalWidth: number;
  originalHeight: number;
  corners: QuadCorners;
  rotationDegrees: number;
  filterMode: PaperFilterMode;
  flattenedImageBlobUrl: string | null;
  extractedLayers: ExtractedLayers | null;
  layerToggleState: LayerToggleState;
  pageDimensions: PageDimensions;
  ocrProgress: number;
  isProcessingOcr: boolean;
  pages?: ScannedPage[];
}

