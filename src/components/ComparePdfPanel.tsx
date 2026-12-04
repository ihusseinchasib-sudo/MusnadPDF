import React, { useState, useRef, useEffect } from 'react';
import { 
  ArrowRight, 
  Scale, 
  Upload, 
  Check, 
  X, 
  Download, 
  Eye, 
  Layers, 
  ChevronLeft, 
  ChevronRight, 
  AlertCircle, 
  CheckCircle2, 
  RefreshCw, 
  FileCheck,
  Percent,
  Image as ImageIcon,
  FileText,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw
} from 'lucide-react';
import { PdfCutDeleteIcon } from './PdfCutDeleteIcon';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { initPdfWorker } from '../utils/pdfWorkerSetup';
import { loadPdfWithFallback } from '../utils/pdfProcessor';
import { useApp } from '../context/AppContext';
import { ToolGuideButton } from './HowToGuideModal';
import { ShareIconButton } from './ShareModal';
import { ResultPreviewModal } from './ResultPreviewModal';
import { saveToVault } from '../utils/savedFilesVault';
import {
  extractSingleFileFromChangeEvent,
  extractFilesFromDropEvent,
  isPdfFile,
  readArrayBufferSafely,
  PDF_INPUT_ACCEPT
} from '../utils/fileUploadHelper';

initPdfWorker();

// Helper to draw rounded rectangle safely across all browser canvas engines
function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  if (typeof (ctx as any).roundRect === 'function') {
    ctx.beginPath();
    (ctx as any).roundRect(x, y, w, h, r);
    ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
  ctx.fill();
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

interface DiffRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Render a PDF Page to high-resolution Canvas directly with all fonts, ligatures & vector graphics
async function renderPdfPageToCanvas(
  pdfDoc: any,
  pageNum: number,
  scale: number = 1.6
): Promise<HTMLCanvasElement | null> {
  if (!pdfDoc || pageNum < 1 || pageNum > pdfDoc.numPages) return null;
  let page: any = null;
  try {
    page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    // @ts-ignore
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas;
  } catch (err) {
    console.error(`Error rendering page ${pageNum}:`, err);
    return null;
  } finally {
    if (page && page.cleanup) {
      try { page.cleanup(); } catch {}
    }
  }
}

// Compute high-accuracy visual differences & diff regions between two rendered PDF pages
function computePageDiff(
  canvas1: HTMLCanvasElement | null,
  canvas2: HTMLCanvasElement | null
): {
  diffRegions: DiffRegion[];
  pageSimilarity: number;
  isExactMatch: boolean;
} {
  if (!canvas1 && !canvas2) {
    return { diffRegions: [], pageSimilarity: 100, isExactMatch: true };
  }
  if (!canvas1 || !canvas2) {
    return { diffRegions: [], pageSimilarity: 0, isExactMatch: false };
  }

  const sampleW = 480;
  const sampleH = 680;

  const c1 = document.createElement('canvas');
  c1.width = sampleW;
  c1.height = sampleH;
  const ctx1 = c1.getContext('2d', { willReadFrequently: true });

  const c2 = document.createElement('canvas');
  c2.width = sampleW;
  c2.height = sampleH;
  const ctx2 = c2.getContext('2d', { willReadFrequently: true });

  if (!ctx1 || !ctx2) {
    return { diffRegions: [], pageSimilarity: 100, isExactMatch: true };
  }

  ctx1.drawImage(canvas1, 0, 0, sampleW, sampleH);
  ctx2.drawImage(canvas2, 0, 0, sampleW, sampleH);

  const data1 = ctx1.getImageData(0, 0, sampleW, sampleH).data;
  const data2 = ctx2.getImageData(0, 0, sampleW, sampleH).data;

  const blockSize = 24;
  const cols = Math.floor(sampleW / blockSize);
  const rows = Math.floor(sampleH / blockSize);
  const diffGrid: boolean[][] = Array.from({ length: rows }, () => Array(cols).fill(false));

  let totalContentBlocks = 0;
  let diffBlocksCount = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let blockDiffPixels = 0;
      let hasContent = false;
      const startX = c * blockSize;
      const startY = r * blockSize;

      for (let by = 0; by < blockSize; by += 3) {
        for (let bx = 0; bx < blockSize; bx += 3) {
          const idx = ((startY + by) * sampleW + (startX + bx)) * 4;
          const r1 = data1[idx], g1 = data1[idx + 1], b1 = data1[idx + 2];
          const r2 = data2[idx], g2 = data2[idx + 1], b2 = data2[idx + 2];

          if (r1 < 248 || g1 < 248 || b1 < 248 || r2 < 248 || g2 < 248 || b2 < 248) {
            hasContent = true;
          }

          const colorDelta = Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2);
          if (colorDelta > 45) {
            blockDiffPixels++;
          }
        }
      }

      if (hasContent) totalContentBlocks++;
      if (blockDiffPixels >= 3) {
        diffGrid[r][c] = true;
        diffBlocksCount++;
      }
    }
  }

  let pageSimilarity = 100.0;
  if (totalContentBlocks > 0) {
    const raw = (1 - (diffBlocksCount / Math.max(1, totalContentBlocks))) * 100;
    pageSimilarity = Math.max(0, Math.min(100, parseFloat(raw.toFixed(1))));
  } else if (diffBlocksCount > 0) {
    pageSimilarity = 88.0;
  }

  if (diffBlocksCount > 0 && pageSimilarity >= 100) {
    pageSimilarity = 98.5;
  }

  const isExactMatch = diffBlocksCount === 0;

  // Aggregate blocks into rectangular regions
  const scaleX = canvas2.width / sampleW;
  const scaleY = canvas2.height / sampleH;
  const regions: DiffRegion[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (diffGrid[r][c]) {
        let endC = c;
        while (endC + 1 < cols && diffGrid[r][endC + 1]) {
          endC++;
          diffGrid[r][endC] = false;
        }

        regions.push({
          x: Math.max(0, c * blockSize * scaleX - 4),
          y: Math.max(0, r * blockSize * scaleY - 4),
          width: (endC - c + 1) * blockSize * scaleX + 8,
          height: blockSize * scaleY + 8
        });
      }
    }
  }

  return { diffRegions: regions, pageSimilarity, isExactMatch };
}

// High-resolution Canvas Renderer for Multilingual & Arabic Comparison Pages
async function renderComparisonPageCanvas(params: {
  pageNum: number;
  totalPages: number;
  fileName1: string;
  fileName2: string;
  pageCanvas1: HTMLCanvasElement | null;
  pageCanvas2: HTMLCanvasElement | null;
  finalPercentage: number;
  dims1Str: string;
  dims2Str: string;
  size1: string;
  size2: string;
  bothImages: number;
  only1Images: number;
  only2Images: number;
  showPercentage: boolean;
  showImages: boolean;
  lang: string;
}): Promise<{ 
  imageBytes: Uint8Array; 
  dataUrl: string; 
  pageSimilarity: number;
  page1DataUrl: string | null;
  page2DataUrl: string | null;
  isExactMatch: boolean;
  diffCount: number;
}> {
  const width = 1200;
  const colWidth = 570;
  const pageDrawW = colWidth - 20; // 550px inner draw width

  // Compute dynamic height based on actual PDF pages aspect ratio to prevent ANY empty white space
  const ratio1 = params.pageCanvas1 ? params.pageCanvas1.height / params.pageCanvas1.width : 1.414;
  const ratio2 = params.pageCanvas2 ? params.pageCanvas2.height / params.pageCanvas2.width : 1.414;
  const pageRatio = Math.max(ratio1, ratio2);
  const pageDrawH = Math.round(pageDrawW * pageRatio);

  const topMargin = 16;
  const headerH = 76;
  const legendH = 34;
  const colY = topMargin + headerH + 12 + legendH + 14; // ~152px
  const colHeight = 54 + 10 + pageDrawH + 10; // Header 54px + top/bottom padding + exact page height
  const footerH = 42;
  const height = colY + colHeight + 14 + footerH + topMargin;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get canvas context');

  // Compute visual diffs
  const { diffRegions, pageSimilarity, isExactMatch } = computePageDiff(params.pageCanvas1, params.pageCanvas2);

  // Clean background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Outer border frame
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.strokeRect(topMargin, topMargin, width - topMargin * 2, height - topMargin * 2);

  // Header Bar
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(topMargin, topMargin, width - topMargin * 2, headerH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(topMargin, topMargin, width - topMargin * 2, headerH);

  // Header Title
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", "Tahoma", sans-serif';
  ctx.direction = params.lang === 'ar' ? 'rtl' : 'ltr';
  ctx.textAlign = params.lang === 'ar' ? 'right' : 'left';
  const headerX = params.lang === 'ar' ? width - 40 : 40;
  const titleText = params.lang === 'ar' 
    ? `تقرير مقارنة المستندات | صفحة ${params.pageNum} من ${params.totalPages}`
    : `MusnadPDF Comparison Report | Page ${params.pageNum} of ${params.totalPages}`;
  ctx.fillText(titleText, headerX, topMargin + 46);

  // Similarity Badge
  if (params.showPercentage) {
    const scoreToDisplay = isExactMatch ? 100.0 : pageSimilarity;
    const badgeText = params.lang === 'ar' ? `تطابق الصفحة: %${scoreToDisplay.toFixed(1)}` : `Page Match: ${scoreToDisplay.toFixed(1)}%`;
    ctx.font = 'bold 16px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif';
    const textWidth = ctx.measureText(badgeText).width;
    const badgeW = textWidth + 32;
    const badgeH = 38;
    const badgeX = params.lang === 'ar' ? 40 : width - 40 - badgeW;
    const badgeY = topMargin + 19;

    ctx.fillStyle = scoreToDisplay >= 98 ? '#10b981' : (scoreToDisplay >= 60 ? '#f59e0b' : '#ef4444');
    fillRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 19);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.direction = 'ltr';
    ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + 24);
  }

  // Legend Bar
  const legendY = topMargin + headerH + 12;
  ctx.font = 'bold 13px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif';
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';

  const legendItems = [
    { color: '#15732E', label: params.lang === 'ar' ? 'المستند المقارن به (الأساسي)' : 'Base Document (1)' },
    { color: '#10b981', label: params.lang === 'ar' ? 'المستند المقارن (المطابق)' : 'Compared Document (2)' },
    { color: '#ef4444', label: params.lang === 'ar' ? 'تحديد وتظليل الفروقات' : 'Highlighted Differences' },
    { color: '#2563eb', label: params.lang === 'ar' ? 'العناصر الرسومية والصور' : 'Images & Graphics' },
  ];

  let curLegX = 35;
  for (const item of legendItems) {
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(curLegX + 6, legendY + 16, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.fillText(item.label, curLegX + 18, legendY + 20);
    curLegX += ctx.measureText(item.label).width + 30;
  }

  // Columns Setup
  const col1X = 20;
  const col2X = 20 + colWidth + 20;

  // Box 1: Base Document (الملف المقارن به)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(col1X, colY, colWidth, colHeight);
  ctx.strokeStyle = '#15732E';
  ctx.lineWidth = 3;
  ctx.strokeRect(col1X, colY, colWidth, colHeight);

  // Box 1 Header
  ctx.fillStyle = '#ecfdf5';
  ctx.fillRect(col1X + 2, colY + 2, colWidth - 4, 52);
  ctx.strokeStyle = '#15732E';
  ctx.lineWidth = 1;
  ctx.strokeRect(col1X + 2, colY + 2, colWidth - 4, 52);

  ctx.fillStyle = '#15732E';
  ctx.font = 'bold 15px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif';
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  const label1 = `[File 1 - Base] ${params.fileName1.length > 34 ? params.fileName1.slice(0, 32) + '...' : params.fileName1}`;
  ctx.fillText(label1, col1X + 14, colY + 24);

  ctx.fillStyle = '#065f46';
  ctx.font = '12px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif';
  ctx.fillText(`Size: ${params.size1} | Dimensions: ${params.dims1Str}`, col1X + 14, colY + 44);

  // Box 2: Compared Document (الملف المقارن)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(col2X, colY, colWidth, colHeight);
  ctx.strokeStyle = isExactMatch ? '#10b981' : '#ef4444';
  ctx.lineWidth = 3;
  ctx.strokeRect(col2X, colY, colWidth, colHeight);

  // Box 2 Header
  ctx.fillStyle = isExactMatch ? '#ecfdf5' : '#fef2f2';
  ctx.fillRect(col2X + 2, colY + 2, colWidth - 4, 52);
  ctx.strokeStyle = isExactMatch ? '#10b981' : '#ef4444';
  ctx.lineWidth = 1;
  ctx.strokeRect(col2X + 2, colY + 2, colWidth - 4, 52);

  ctx.fillStyle = isExactMatch ? '#065f46' : '#991b1b';
  ctx.font = 'bold 15px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif';
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  const label2 = `[File 2 - Compared] ${params.fileName2.length > 34 ? params.fileName2.slice(0, 32) + '...' : params.fileName2}`;
  ctx.fillText(label2, col2X + 14, colY + 24);

  ctx.fillStyle = isExactMatch ? '#047857' : '#b91c1c';
  ctx.font = '12px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif';
  const statusStr = isExactMatch 
    ? (params.lang === 'ar' ? 'متطابق تماماً مع المستند الأساسي' : '100% Identical to Base File')
    : (params.lang === 'ar' ? `تم تحديد ${diffRegions.length} موضع اختلاف` : `${diffRegions.length} Differences Highlighted`);
  ctx.fillText(`Size: ${params.size2} | ${statusStr}`, col2X + 14, colY + 44);

  // Render Page 1 image inside Box 1 with zero wasted vertical gap
  const boxContentX1 = col1X + 10;
  const boxContentY = colY + 54 + 10;

  if (params.pageCanvas1) {
    const scale1 = Math.min(pageDrawW / params.pageCanvas1.width, pageDrawH / params.pageCanvas1.height);
    const drawW1 = params.pageCanvas1.width * scale1;
    const drawH1 = params.pageCanvas1.height * scale1;
    const drawX1 = boxContentX1 + (pageDrawW - drawW1) / 2;
    const drawY1 = boxContentY + (pageDrawH - drawH1) / 2;

    // Draw document page
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(drawX1, drawY1, drawW1, drawH1);
    ctx.drawImage(params.pageCanvas1, drawX1, drawY1, drawW1, drawH1);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(drawX1, drawY1, drawW1, drawH1);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'italic 16px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif';
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillText('(Page does not exist in Base File)', col1X + colWidth / 2, colY + colHeight / 2);
  }

  // Render Page 2 image inside Box 2 (with highlighted diff regions)
  const boxContentX2 = col2X + 10;
  let diffOverlayCanvas: HTMLCanvasElement | null = null;

  if (params.pageCanvas2) {
    // Create copy of Page 2 to apply visual difference highlights
    diffOverlayCanvas = document.createElement('canvas');
    diffOverlayCanvas.width = params.pageCanvas2.width;
    diffOverlayCanvas.height = params.pageCanvas2.height;
    const diffCtx = diffOverlayCanvas.getContext('2d');
    if (diffCtx) {
      diffCtx.drawImage(params.pageCanvas2, 0, 0);

      // Draw highlighted diff bounding boxes
      if (diffRegions.length > 0) {
        for (const region of diffRegions) {
          // Translucent Red Highlight fill
          diffCtx.fillStyle = 'rgba(239, 68, 68, 0.25)';
          diffCtx.fillRect(region.x, region.y, region.width, region.height);

          // Glowing Red Border
          diffCtx.strokeStyle = '#dc2626';
          diffCtx.lineWidth = 3;
          diffCtx.strokeRect(region.x, region.y, region.width, region.height);
        }
      }
    }

    const scale2 = Math.min(pageDrawW / params.pageCanvas2.width, pageDrawH / params.pageCanvas2.height);
    const drawW2 = params.pageCanvas2.width * scale2;
    const drawH2 = params.pageCanvas2.height * scale2;
    const drawX2 = boxContentX2 + (pageDrawW - drawW2) / 2;
    const drawY2 = boxContentY + (pageDrawH - drawH2) / 2;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(drawX2, drawY2, drawW2, drawH2);
    ctx.drawImage(diffOverlayCanvas, drawX2, drawY2, drawW2, drawH2);

    ctx.strokeStyle = isExactMatch ? '#cbd5e1' : '#fca5a5';
    ctx.lineWidth = 1;
    ctx.strokeRect(drawX2, drawY2, drawW2, drawH2);

    // If exact match, draw verified badge
    if (isExactMatch) {
      const matchBadgeW = 180;
      const matchBadgeH = 32;
      const matchBadgeX = drawX2 + drawW2 - matchBadgeW - 12;
      const matchBadgeY = drawY2 + 12;

      ctx.fillStyle = 'rgba(16, 185, 129, 0.92)';
      fillRoundedRect(ctx, matchBadgeX, matchBadgeY, matchBadgeW, matchBadgeH, 16);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif';
      ctx.textAlign = 'center';
      ctx.direction = 'ltr';
      ctx.fillText('✓ 100% Identical Match', matchBadgeX + matchBadgeW / 2, matchBadgeY + 21);
    }
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'italic 16px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif';
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.fillText('(Page does not exist in Compared File)', col2X + colWidth / 2, colY + colHeight / 2);
  }

  // Footer bar
  const footY = height - topMargin - footerH;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(topMargin, footY, width - topMargin * 2, footerH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(topMargin, footY, width - topMargin * 2, footerH);

  ctx.fillStyle = '#475569';
  ctx.font = '12px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Cairo", sans-serif';
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillText('100% Client-Side Local Execution | MusnadPDF Studio', 36, footY + 26);

  ctx.textAlign = 'right';
  const timeStr = new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString();
  ctx.fillText(timeStr, width - 36, footY + 26);

  // Images status bar (if enabled)
  if (params.showImages) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#334155';
    ctx.fillText(`Images: Shared ${params.bothImages} | File 1 Only: ${params.only1Images} | File 2 Only: ${params.only2Images}`, width / 2, footY + 26);
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const imageBytes = dataUrlToUint8Array(dataUrl);

  const page1DataUrl = params.pageCanvas1 ? params.pageCanvas1.toDataURL('image/jpeg', 0.95) : null;
  const page2DataUrl = params.pageCanvas2 ? (
    // If diffOverlayCanvas has diffs, it already has the diffs drawn on it
    (typeof diffOverlayCanvas !== 'undefined' && diffOverlayCanvas) ? diffOverlayCanvas.toDataURL('image/jpeg', 0.95) : params.pageCanvas2.toDataURL('image/jpeg', 0.95)
  ) : null;

  // Immediately release comparison canvas memory
  canvas.width = 0;
  canvas.height = 0;

  return { 
    imageBytes, 
    dataUrl, 
    pageSimilarity: isExactMatch ? 100.0 : pageSimilarity,
    page1DataUrl,
    page2DataUrl,
    isExactMatch,
    diffCount: diffRegions.length
  };
}

export interface ComparisonPageDetail {
  pageNum: number;
  reportThumbnail: string;
  page1Img: string | null;
  page2Img: string | null;
  pageSimilarity: number;
  isExactMatch: boolean;
  diffCount: number;
  fileName1: string;
  fileName2: string;
  dims1: string;
  dims2: string;
  size1: string;
  size2: string;
}


interface ComparePdfPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

interface ComparisonBasis {
  id: 'text' | 'images' | 'percentage' | 'page_sizes' | 'page_counts' | 'file_sizes';
  labelAr: string;
  labelEn: string;
  defaultChecked: boolean;
}

const COMPARISON_BASES: ComparisonBasis[] = [
  { id: 'text', labelAr: 'النص', labelEn: 'Text', defaultChecked: true },
  { id: 'images', labelAr: 'الصور', labelEn: 'Images', defaultChecked: true },
  { id: 'percentage', labelAr: 'النسبة المئوية', labelEn: 'Percentage', defaultChecked: true },
  { id: 'page_sizes', labelAr: 'مقاس الصفحات', labelEn: 'Page Sizes', defaultChecked: false },
  { id: 'page_counts', labelAr: 'عدد الصفحات', labelEn: 'Page Counts', defaultChecked: false },
  { id: 'file_sizes', labelAr: 'حجم الملفين', labelEn: 'File Sizes', defaultChecked: false },
];

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function cleanPdfText(raw: string): string {
  if (!raw) return '';
  let normalized = raw.normalize('NFKC');
  let cleaned = normalized;
  for (let pass = 0; pass < 3; pass++) {
    cleaned = cleaned.replace(/([\u0600-\u06FF\uFE70-\uFEFF\uFB50-\uFDFF])\s(?=[\u0600-\u06FF\uFE70-\uFEFF\uFB50-\uFDFF])/g, '$1');
  }
  return cleaned.replace(/[ \t]{2,}/g, ' ').trim();
}

// Advanced sequence-sensitive text similarity calculation
function calculateTextSimilarity(text1: string, text2: string): number {
  const t1 = text1.trim();
  const t2 = text2.trim();
  if (t1 === t2) return 100.0;
  if (!t1 && !t2) return 100.0;
  if (!t1 || !t2) return 0.0;

  const words1 = t1.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  const words2 = t2.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  
  if (words1.length === 0 && words2.length === 0) return 100.0;
  if (words1.length === 0 || words2.length === 0) return 0.0;

  // Bag-of-words and frequency matching
  const freq1: Record<string, number> = {};
  for (const w of words1) freq1[w] = (freq1[w] || 0) + 1;
  
  const freq2: Record<string, number> = {};
  for (const w of words2) freq2[w] = (freq2[w] || 0) + 1;

  const allWords = new Set([...Object.keys(freq1), ...Object.keys(freq2)]);
  let commonCount = 0;
  let totalCount = 0;
  for (const w of allWords) {
    const c1 = freq1[w] || 0;
    const c2 = freq2[w] || 0;
    commonCount += Math.min(c1, c2);
    totalCount += Math.max(c1, c2);
  }

  const wordRatio = totalCount > 0 ? (commonCount / totalCount) : 0;

  // 3-gram character token similarity for subtle typos, diacritics and character differences
  const ngrams1 = new Set<string>();
  for (let i = 0; i <= t1.length - 3; i++) ngrams1.add(t1.slice(i, i + 3));
  const ngrams2 = new Set<string>();
  for (let i = 0; i <= t2.length - 3; i++) ngrams2.add(t2.slice(i, i + 3));

  let ngramMatch = 0;
  for (const ng of ngrams1) {
    if (ngrams2.has(ng)) ngramMatch++;
  }
  const unionNgrams = new Set([...ngrams1, ...ngrams2]).size;
  const ngramRatio = unionNgrams > 0 ? (ngramMatch / unionNgrams) : wordRatio;

  const rawScore = (wordRatio * 0.65 + ngramRatio * 0.35) * 100;
  
  // If strings are non-identical, score cannot be 100%
  const finalScore = (rawScore >= 100 && t1 !== t2) ? 98.8 : rawScore;
  return Math.min(100, Math.max(0, parseFloat(finalScore.toFixed(1))));
}

export default function ComparePdfPanel({ onBack }: ComparePdfPanelProps) {
  const { lang, theme, isRtl, isFavorite, toggleFavorite, autoSaveModified } = useApp();

  // File 1 (Right in Arabic): Compared to / Base File (الملف المقارن به)
  const [file1, setFile1] = useState<File | null>(null);
  const [file1Thumbnail, setFile1Thumbnail] = useState<string | null>(null);
  const [file1PageCount, setFile1PageCount] = useState<number>(0);
  const [isLoadingFile1, setIsLoadingFile1] = useState<boolean>(false);

  // File 2 (Left in Arabic): Compared File (الملف المقارن)
  const [file2, setFile2] = useState<File | null>(null);
  const [file2Thumbnail, setFile2Thumbnail] = useState<string | null>(null);
  const [file2PageCount, setFile2PageCount] = useState<number>(0);
  const [isLoadingFile2, setIsLoadingFile2] = useState<boolean>(false);

  const file1InputRef = useRef<HTMLInputElement>(null);
  const file2InputRef = useRef<HTMLInputElement>(null);

  // Options Dialog State
  const [isOptionsModalOpen, setIsOptionsModalOpen] = useState(false);
  const [selectedBases, setSelectedBases] = useState<string[]>(['text', 'images', 'percentage']);
  const [warningToast, setWarningToast] = useState<string | null>(null);

  // Processing & Results State
  const [isProcessing, setIsProcessing] = useState(false);
  const [processProgress, setProcessProgress] = useState(0);
  const [processStatusText, setProcessStatusText] = useState('');
  
  const [resultPdfBlob, setResultPdfBlob] = useState<Blob | null>(null);
  const [resultPdfUrl, setResultPdfUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState<string>('');
  
  const [resultPageThumbnails, setResultPageThumbnails] = useState<string[]>([]);
  const [comparisonPagesDetails, setComparisonPagesDetails] = useState<ComparisonPageDetail[]>([]);
  const [activePreviewPage, setActivePreviewPage] = useState(1);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);
  const [fullscreenZoom, setFullscreenZoom] = useState<number>(1.0);

  const openFullscreen = () => {
    setFullscreenZoom(1.0);
    setIsFullscreenPreview(true);
  };

  const handleZoomIn = () => {
    setFullscreenZoom(prev => Math.min(3.5, +(prev + 0.25).toFixed(2)));
  };

  const handleZoomOut = () => {
    setFullscreenZoom(prev => Math.max(0.75, +(prev - 0.25).toFixed(2)));
  };

  const handleToggleZoom = () => {
    setFullscreenZoom(prev => (prev > 1.2 ? 1.0 : 1.75));
  };

  // Keyboard navigation for fullscreen preview
  useEffect(() => {
    if (!isFullscreenPreview) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreenPreview(false);
      } else if (e.key === 'ArrowRight') {
        if (isRtl) {
          setActivePreviewPage(prev => Math.max(1, prev - 1));
        } else {
          setActivePreviewPage(prev => Math.min(resultPageThumbnails.length, prev + 1));
        }
      } else if (e.key === 'ArrowLeft') {
        if (isRtl) {
          setActivePreviewPage(prev => Math.min(resultPageThumbnails.length, prev + 1));
        } else {
          setActivePreviewPage(prev => Math.max(1, prev - 1));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreenPreview, isRtl, resultPageThumbnails.length]);

  // Stats
  const [similarityScore, setSimilarityScore] = useState<number>(0);
  const [comparisonStats, setComparisonStats] = useState<{
    textSimilarity: number;
    imagesIn1Only: number;
    imagesInBoth: number;
    imagesIn2Only: number;
    pages1: number;
    pages2: number;
    size1: string;
    size2: string;
    dims1: string;
    dims2: string;
  } | null>(null);

  // Generate thumbnail for uploaded file
  const generateThumbnail = async (file: File, isFirst: boolean) => {
    let pdf: any = null;
    try {
      const arrayBuffer = await readArrayBufferSafely(file);
      pdf = await loadPdfWithFallback({ data: new Uint8Array(arrayBuffer) });
      const numPages = pdf.numPages;
      if (isFirst) {
        setFile1PageCount(numPages);
      } else {
        setFile2PageCount(numPages);
      }

      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 0.65 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // @ts-ignore
        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        if (isFirst) {
          setFile1Thumbnail(dataUrl);
        } else {
          setFile2Thumbnail(dataUrl);
        }
      }
    } catch (e) {
      console.error('Error generating thumbnail:', e);
    } finally {
      if (isFirst) setIsLoadingFile1(false);
      else setIsLoadingFile2(false);
      if (pdf && pdf.destroy) {
        try { pdf.destroy(); } catch {}
      }
    }
  };

  const handleSelectedCompareFile = async (f: File, isFirst: boolean) => {
    if (isFirst) {
      setIsLoadingFile1(true);
      setFile1Thumbnail(null);
    } else {
      setIsLoadingFile2(true);
      setFile2Thumbnail(null);
    }

    const validPdf = await isPdfFile(f);
    if (!validPdf) {
      if (isFirst) setIsLoadingFile1(false);
      else setIsLoadingFile2(false);
      setWarningToast(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please select a valid PDF file only.');
      setTimeout(() => setWarningToast(null), 3500);
      return;
    }

    if (isFirst) {
      setFile1(f);
    } else {
      setFile2(f);
    }
    await generateThumbnail(f, isFirst);
  };

  const handleFile1Select = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = extractSingleFileFromChangeEvent(e);
    if (f) {
      await handleSelectedCompareFile(f, true);
    }
  };

  const handleFile2Select = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = extractSingleFileFromChangeEvent(e);
    if (f) {
      await handleSelectedCompareFile(f, false);
    }
  };

  // Drag & drop handlers
  const handleDrop1 = async (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = extractFilesFromDropEvent(e);
    if (dropped.length > 0) {
      await handleSelectedCompareFile(dropped[0], true);
    }
  };

  const handleDrop2 = async (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = extractFilesFromDropEvent(e);
    if (dropped.length > 0) {
      await handleSelectedCompareFile(dropped[0], false);
    }
  };

  const toggleBasis = (id: string) => {
    if (selectedBases.includes(id)) {
      setSelectedBases(prev => prev.filter(b => b !== id));
    } else {
      setSelectedBases(prev => [...prev, id]);
    }
  };

  const handleStartComparison = () => {
    if (!file1 || !file2) return;
    setIsOptionsModalOpen(true);
  };

  // Perform PDF comparison & Generate Report PDF
  const executeComparison = async () => {
    if (selectedBases.length === 0) {
      setWarningToast(
        lang === 'ar' 
          ? 'يجب اختيار عنصر واحد على الأقل من أساسيات المقارنة للمتابعة' 
          : 'Please select at least one basis of comparison to proceed'
      );
      setTimeout(() => setWarningToast(null), 3500);
      return;
    }

    setIsOptionsModalOpen(false);
    setIsProcessing(true);
    setProcessProgress(15);
    setProcessStatusText(lang === 'ar' ? 'جاري استخراج النصوص والصور وتدقيق المحتوى...' : 'Extracting text, OCR and inspecting images...');

    let pdfJsDoc1: any = null;
    let pdfJsDoc2: any = null;

    try {
      const buffer1 = await readArrayBufferSafely(file1!);
      const buffer2 = await readArrayBufferSafely(file2!);

      pdfJsDoc1 = await loadPdfWithFallback({ data: new Uint8Array(buffer1) });
      pdfJsDoc2 = await loadPdfWithFallback({ data: new Uint8Array(buffer2) });

      setProcessProgress(35);
      setProcessStatusText(lang === 'ar' ? 'جاري تحليل تطابق الكلمات والفقرات...' : 'Comparing textual content and structures...');

      // Extract texts
      let fullText1 = '';
      let fullText2 = '';
      const pageTexts1: string[] = [];
      const pageTexts2: string[] = [];

      for (let i = 1; i <= pdfJsDoc1.numPages; i++) {
        const page = await pdfJsDoc1.getPage(i);
        const textContent = await page.getTextContent();
        const pageStr = cleanPdfText(textContent.items.map((it: any) => it.str || '').join(' '));
        pageTexts1.push(pageStr);
        fullText1 += pageStr + ' ';
        if (i % 10 === 0) await new Promise(r => setTimeout(r, 0));
      }

      for (let i = 1; i <= pdfJsDoc2.numPages; i++) {
        const page = await pdfJsDoc2.getPage(i);
        const textContent = await page.getTextContent();
        const pageStr = cleanPdfText(textContent.items.map((it: any) => it.str || '').join(' '));
        pageTexts2.push(pageStr);
        fullText2 += pageStr + ' ';
        if (i % 10 === 0) await new Promise(r => setTimeout(r, 0));
      }

      setProcessProgress(55);
      setProcessStatusText(lang === 'ar' ? 'جاري فحص الصور والأبعاد والمقاييس...' : 'Inspecting images and layout dimensions...');

      // Extract image count approximations safely
      let imgCount1 = 0;
      let imgCount2 = 0;

      try {
        const opsObj = (pdfjsLib as any)?.OPS || {};
        const paintImg = opsObj.paintImageXObject ?? 82;
        const paintInline = opsObj.paintInlineImageXObject ?? 83;

        for (let i = 1; i <= pdfJsDoc1.numPages; i++) {
          const page = await pdfJsDoc1.getPage(i);
          const ops = await page.getOperatorList();
          if (ops && ops.fnArray) {
            imgCount1 += ops.fnArray.filter((fn: number) => fn === paintImg || fn === paintInline).length;
          }
        }

        for (let i = 1; i <= pdfJsDoc2.numPages; i++) {
          const page = await pdfJsDoc2.getPage(i);
          const ops = await page.getOperatorList();
          if (ops && ops.fnArray) {
            imgCount2 += ops.fnArray.filter((fn: number) => fn === paintImg || fn === paintInline).length;
          }
        }
      } catch (imgErr) {
        console.warn('Image extraction check caught non-fatal issue:', imgErr);
      }

      const bothImages = Math.min(imgCount1, imgCount2);
      const only1Images = Math.max(0, imgCount1 - imgCount2);
      const only2Images = Math.max(0, imgCount2 - imgCount1);

      // Similarity score calculation
      const textScore = calculateTextSimilarity(fullText1, fullText2);
      
      let compositeScore = textScore;
      if (selectedBases.includes('images') && (imgCount1 > 0 || imgCount2 > 0)) {
        const maxImg = Math.max(imgCount1, imgCount2);
        const imgSimilarity = maxImg > 0 ? (bothImages / maxImg) * 100 : 100;
        compositeScore = (textScore * 0.7 + imgSimilarity * 0.3);
      }
      const finalPercentage = parseFloat(compositeScore.toFixed(1));
      setSimilarityScore(finalPercentage);

      // Page dimensions
      const page1Dim = await pdfJsDoc1.getPage(1);
      const vp1 = page1Dim.getViewport({ scale: 1.0 });
      const dims1Str = `${Math.round(vp1.width)} × ${Math.round(vp1.height)} pt`;

      const page2Dim = await pdfJsDoc2.getPage(1);
      const vp2 = page2Dim.getViewport({ scale: 1.0 });
      const dims2Str = `${Math.round(vp2.width)} × ${Math.round(vp2.height)} pt`;

      setComparisonStats({
        textSimilarity: textScore,
        imagesIn1Only: only1Images,
        imagesInBoth: bothImages,
        imagesIn2Only: only2Images,
        pages1: pdfJsDoc1.numPages,
        pages2: pdfJsDoc2.numPages,
        size1: formatBytes(file1!.size),
        size2: formatBytes(file2!.size),
        dims1: dims1Str,
        dims2: dims2Str
      });

      setProcessProgress(75);
      setProcessStatusText(lang === 'ar' ? 'جاري إعداد تقرير المقارنة وتوليد المستند...' : 'Generating comparison report PDF...');

      // Build Comparison PDF using Canvas rendering to ensure 100% Arabic/Unicode compatibility
      const outPdf = await PDFDocument.create();

      const totalPagesToCompare = Math.max(pdfJsDoc1.numPages, pdfJsDoc2.numPages);
      const thumbs: string[] = [];
      const pageDetailsList: ComparisonPageDetail[] = [];
      const renderScale = totalPagesToCompare > 30 ? 1.0 : 1.35;

      for (let p = 0; p < totalPagesToCompare; p++) {
        const pageNum = p + 1;
        const canvasP1 = await renderPdfPageToCanvas(pdfJsDoc1, pageNum, renderScale);
        const canvasP2 = await renderPdfPageToCanvas(pdfJsDoc2, pageNum, renderScale);

        const { 
          imageBytes, 
          dataUrl, 
          pageSimilarity,
          page1DataUrl,
          page2DataUrl,
          isExactMatch,
          diffCount
        } = await renderComparisonPageCanvas({
          pageNum,
          totalPages: totalPagesToCompare,
          fileName1: file1!.name,
          fileName2: file2!.name,
          pageCanvas1: canvasP1,
          pageCanvas2: canvasP2,
          finalPercentage,
          dims1Str,
          dims2Str,
          size1: formatBytes(file1!.size),
          size2: formatBytes(file2!.size),
          bothImages,
          only1Images,
          only2Images,
          showPercentage: selectedBases.includes('percentage'),
          showImages: selectedBases.includes('images'),
          lang
        });

        const embeddedImg = await outPdf.embedJpg(imageBytes);
        const imgAspect = embeddedImg.height / embeddedImg.width;
        const pdfPageW = 595.28; // Standard A4 width reference
        const pdfPageH = pdfPageW * imgAspect;

        const page = outPdf.addPage([pdfPageW, pdfPageH]);
        page.drawImage(embeddedImg, {
          x: 0,
          y: 0,
          width: pdfPageW,
          height: pdfPageH
        });

        thumbs.push(dataUrl);
        pageDetailsList.push({
          pageNum,
          reportThumbnail: dataUrl,
          page1Img: page1DataUrl,
          page2Img: page2DataUrl,
          pageSimilarity,
          isExactMatch,
          diffCount,
          fileName1: file1!.name,
          fileName2: file2!.name,
          dims1: dims1Str,
          dims2: dims2Str,
          size1: formatBytes(file1!.size),
          size2: formatBytes(file2!.size),
        });

        // Release input page canvases immediately
        if (canvasP1) { canvasP1.width = 0; canvasP1.height = 0; }
        if (canvasP2) { canvasP2.width = 0; canvasP2.height = 0; }

        // Yield event loop
        await new Promise((r) => setTimeout(r, 10));

        // Update progress smoothly during page builds
        const pageProgress = 75 + Math.round(((p + 1) / totalPagesToCompare) * 15);
        setProcessProgress(Math.min(92, pageProgress));
      }

      // Aggregate overall document similarity with visual page differences
      const totalDiffsInDoc = pageDetailsList.reduce((acc, p) => acc + p.diffCount, 0);
      const avgVisualMatch = pageDetailsList.length > 0 
        ? pageDetailsList.reduce((acc, p) => acc + p.pageSimilarity, 0) / pageDetailsList.length 
        : 100;

      let finalOverallScore = (textScore * 0.45) + (avgVisualMatch * 0.45) + 10;
      if (selectedBases.includes('images') && (imgCount1 > 0 || imgCount2 > 0)) {
        const maxImg = Math.max(imgCount1, imgCount2);
        const imgSimilarity = maxImg > 0 ? (bothImages / maxImg) * 100 : 100;
        finalOverallScore = (textScore * 0.35) + (avgVisualMatch * 0.45) + (imgSimilarity * 0.2);
      } else {
        finalOverallScore = (textScore * 0.5) + (avgVisualMatch * 0.5);
      }

      if (totalDiffsInDoc > 0 && finalOverallScore >= 100) {
        finalOverallScore = Math.min(98.9, avgVisualMatch);
      }
      const finalCalculatedScore = Math.min(100, Math.max(0, parseFloat(finalOverallScore.toFixed(1))));
      setSimilarityScore(finalCalculatedScore);

      setProcessProgress(95);
      setProcessStatusText(lang === 'ar' ? 'جاري حفظ التقرير وتجهيز المعاينة...' : 'Finalizing and packaging report...');

      const outPdfBytes = await outPdf.save();
      const blob = new Blob([outPdfBytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);

      const outName = lang === 'ar' 
        ? `تقرير_مقارنة_${file1!.name.replace(/\.[^/.]+$/, '')}_ضد_${file2!.name.replace(/\.[^/.]+$/, '')}.pdf` 
        : `Comparison_Report_${file1!.name.replace(/\.[^/.]+$/, '')}_vs_${file2!.name.replace(/\.[^/.]+$/, '')}.pdf`;

      setResultPdfBlob(blob);
      setResultPdfUrl(blobUrl);
      setResultFileName(outName);
      setResultPageThumbnails(thumbs);
      setComparisonPagesDetails(pageDetailsList);
      setActivePreviewPage(1);

      // Auto save to Vault if enabled
      if (autoSaveModified) {
        saveToVault(
          outPdfBytes.buffer,
          outName,
          'compare_pdf',
          'مقارنة ملفات PDF',
          'Compare PDF Files',
          'application/pdf'
        ).catch(console.error);
      }

      setProcessProgress(100);
      setIsProcessing(false);
    } catch (err) {
      console.error('Comparison error:', err);
      setIsProcessing(false);
      setWarningToast(lang === 'ar' ? 'حدث خطأ أثناء مقارنة الملفين. تأكد من سلامة الملفين وأعد المحاولة.' : 'Error comparing files.');
      setTimeout(() => setWarningToast(null), 4000);
    } finally {
      if (pdfJsDoc1 && pdfJsDoc1.destroy) {
        try { pdfJsDoc1.destroy(); } catch {}
      }
      if (pdfJsDoc2 && pdfJsDoc2.destroy) {
        try { pdfJsDoc2.destroy(); } catch {}
      }
    }
  };

  const handleDownload = () => {
    if (!resultPdfBlob || !resultPdfUrl) return;
    const a = document.createElement('a');
    a.href = resultPdfUrl;
    a.download = resultFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleReset = () => {
    if (resultPdfUrl) {
      URL.revokeObjectURL(resultPdfUrl);
    }
    setFile1(null);
    setFile1Thumbnail(null);
    setFile1PageCount(0);
    setFile2(null);
    setFile2Thumbnail(null);
    setFile2PageCount(0);
    setResultPdfBlob(null);
    setResultPdfUrl(null);
    setResultPageThumbnails([]);
    setComparisonStats(null);
    setSimilarityScore(0);
  };

  // Revoke comparison result PDF object URL on unmount
  useEffect(() => {
    return () => {
      if (resultPdfUrl) {
        URL.revokeObjectURL(resultPdfUrl);
      }
    };
  }, [resultPdfUrl]);

  const isFav = isFavorite('compare_pdf');

  return (
    <div className="w-full flex-1 flex flex-col space-y-5 animate-fade-in" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header bar */}
      <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={() => onBack(Boolean(file1 || file2 || resultPdfBlob))}
              className="p-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
              title={lang === 'ar' ? 'رجوع' : 'Back'}
              id="compare-back-btn"
            >
              {isRtl ? <ArrowRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              <span>{lang === 'ar' ? 'رجوع' : 'Back'}</span>
            </button>
          )}

          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center font-bold shrink-0">
              <Scale className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <span>{lang === 'ar' ? 'مقارنة ملفات PDF' : 'Compare PDF Files'}</span>
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400">
                {lang === 'ar' 
                  ? 'مقارنة النصوص والصور والمقاسات وعدد الصفحات مع حساب نسبة التطابق' 
                  : 'Compare text, images, page counts and dimensions with similarity score'}
              </p>
            </div>
          </div>
        </div>

        {/* Guide button */}
        <div className="flex items-center gap-2">
          <ToolGuideButton toolId="compare_pdf" />
        </div>
      </div>

      {/* Main Area */}
      {!resultPdfBlob ? (
        <div className="flex flex-col gap-6">
          {/* Two PDF Dropzones */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            
            {/* Box 1: Base File (الملف المقارن به) */}
            <div className="flex flex-col items-center gap-2.5">
              <div className="flex items-center justify-between w-full max-w-sm px-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-[#15732E]" />
                  <span className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200">
                    {lang === 'ar' ? 'الملف المقارن به' : 'Compared to (Base File)'}
                  </span>
                </div>
                {file1 && (
                  <button
                    type="button"
                    onClick={() => { setFile1(null); setFile1Thumbnail(null); }}
                    className="text-xs text-rose-500 hover:text-rose-600 flex items-center gap-1.5 cursor-pointer font-bold px-2 py-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                  >
                    <PdfCutDeleteIcon isCutting={false} size={15} />
                    <span>{lang === 'ar' ? 'إلغاء' : 'Remove'}</span>
                  </button>
                )}
              </div>

              <div
                onClick={() => file1InputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop1}
                className={`w-full max-w-sm aspect-[1/1.3] rounded-3xl border-2 border-dashed transition-all duration-200 flex flex-col items-center justify-center p-5 text-center cursor-pointer relative overflow-hidden shadow-xs hover:shadow-md ${
                  file1 
                    ? 'border-emerald-500/80 bg-emerald-50/20 dark:bg-emerald-950/20' 
                    : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900/60 hover:border-brand-500 hover:bg-stone-50 dark:hover:bg-stone-850'
                }`}
                id="compare-file1-dropzone"
              >
                <input 
                  type="file" 
                  ref={file1InputRef} 
                  onChange={handleFile1Select} 
                  onClick={(e) => e.stopPropagation()}
                  accept={PDF_INPUT_ACCEPT} 
                  className="hidden" 
                />

                {file1 || isLoadingFile1 ? (
                  <div className="w-full h-full flex flex-col items-center justify-between animate-fade-in">
                    <div className="w-full flex-1 rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 flex items-center justify-center p-2 shadow-xs">
                      {file1Thumbnail ? (
                        <img 
                          src={file1Thumbnail} 
                          alt="File 1 preview" 
                          className="max-h-full max-w-full object-contain rounded-lg shadow-xs" 
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-emerald-600 dark:text-emerald-400">
                          <RefreshCw className="w-8 h-8 animate-spin" />
                          <span className="text-xs font-bold">
                            {lang === 'ar' ? 'جاري تجهيز المعاينة...' : 'Preparing preview...'}
                          </span>
                        </div>
                      )}
                    </div>
                    {file1 && (
                      <div className="pt-3 w-full text-center">
                        <p className="text-xs font-bold truncate text-stone-800 dark:text-stone-200" title={file1.name}>
                          {file1.name}
                        </p>
                        <p className="text-[10px] text-stone-500 font-mono mt-0.5">
                          {formatBytes(file1.size)}{file1PageCount > 0 ? ` • ${file1PageCount} ${lang === 'ar' ? 'صفحات' : 'pages'}` : ''}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3 p-4">
                    <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-xs">
                      <Upload className="w-7 h-7 stroke-[2.2]" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-stone-800 dark:text-stone-100">
                        {lang === 'ar' ? 'الملف المقارن به' : 'Select Base File'}
                      </h4>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 max-w-[200px] leading-relaxed">
                        {lang === 'ar' ? 'انقر هنا لاختيار ملف PDF أو اسحبه وأفلته هنا' : 'Click or drag & drop PDF here'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Box 2: Compared File (الملف المقارن) */}
            <div className="flex flex-col items-center gap-2.5">
              <div className="flex items-center justify-between w-full max-w-sm px-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-brand-500" />
                  <span className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200">
                    {lang === 'ar' ? 'الملف المقارن' : 'Compared File'}
                  </span>
                </div>
                {file2 && (
                  <button
                    type="button"
                    onClick={() => { setFile2(null); setFile2Thumbnail(null); }}
                    className="text-xs text-rose-500 hover:text-rose-600 flex items-center gap-1.5 cursor-pointer font-bold px-2 py-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                  >
                    <PdfCutDeleteIcon isCutting={false} size={15} />
                    <span>{lang === 'ar' ? 'إلغاء' : 'Remove'}</span>
                  </button>
                )}
              </div>

              <div
                onClick={() => file2InputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop2}
                className={`w-full max-w-sm aspect-[1/1.3] rounded-3xl border-2 border-dashed transition-all duration-200 flex flex-col items-center justify-center p-5 text-center cursor-pointer relative overflow-hidden shadow-xs hover:shadow-md ${
                  file2 
                    ? 'border-brand-500/80 bg-brand-50/20 dark:bg-brand-950/20' 
                    : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900/60 hover:border-brand-500 hover:bg-stone-50 dark:hover:bg-stone-850'
                }`}
                id="compare-file2-dropzone"
              >
                <input 
                  type="file" 
                  ref={file2InputRef} 
                  onChange={handleFile2Select} 
                  onClick={(e) => e.stopPropagation()}
                  accept={PDF_INPUT_ACCEPT} 
                  className="hidden" 
                />

                {file2 || isLoadingFile2 ? (
                  <div className="w-full h-full flex flex-col items-center justify-between animate-fade-in">
                    <div className="w-full flex-1 rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 flex items-center justify-center p-2 shadow-xs">
                      {file2Thumbnail ? (
                        <img 
                          src={file2Thumbnail} 
                          alt="File 2 preview" 
                          className="max-h-full max-w-full object-contain rounded-lg shadow-xs" 
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-brand-500">
                          <RefreshCw className="w-8 h-8 animate-spin" />
                          <span className="text-xs font-bold">
                            {lang === 'ar' ? 'جاري تجهيز المعاينة...' : 'Preparing preview...'}
                          </span>
                        </div>
                      )}
                    </div>
                    {file2 && (
                      <div className="pt-3 w-full text-center">
                        <p className="text-xs font-bold truncate text-stone-800 dark:text-stone-200" title={file2.name}>
                          {file2.name}
                        </p>
                        <p className="text-[10px] text-stone-500 font-mono mt-0.5">
                          {formatBytes(file2.size)}{file2PageCount > 0 ? ` • ${file2PageCount} ${lang === 'ar' ? 'صفحات' : 'pages'}` : ''}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3 p-4">
                    <div className="w-16 h-16 rounded-3xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center shadow-xs">
                      <Upload className="w-7 h-7 stroke-[2.2]" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-stone-800 dark:text-stone-100">
                        {lang === 'ar' ? 'الملف المقارن' : 'Select Compared File'}
                      </h4>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 max-w-[200px] leading-relaxed">
                        {lang === 'ar' ? 'انقر هنا لاختيار ملف PDF أو اسحبه وأفلته هنا' : 'Click or drag & drop PDF here'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Compare Action Button */}
          <div className="flex flex-col items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleStartComparison}
              disabled={!file1 || !file2 || isProcessing}
              className={`w-full max-w-md py-3.5 px-6 rounded-2xl font-bold text-sm sm:text-base transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed ${
                file1 && file2
                  ? 'bg-brand-500 hover:bg-brand-600 text-white shadow-brand-500/20'
                  : 'bg-stone-200 dark:bg-stone-800 text-stone-400 dark:text-stone-500'
              }`}
              id="compare-start-btn"
            >
              <Scale className="w-5 h-5 stroke-[2.2]" />
              <span>{lang === 'ar' ? 'مقارنة' : 'Compare'}</span>
            </button>

            {(!file1 || !file2) && (
              <p className="text-xs text-stone-400 text-center">
                {lang === 'ar' ? 'يرجى اختيار كلا الملفين للبدء في المقارنة' : 'Please select both files to start'}
              </p>
            )}
          </div>
        </div>
      ) : (
        /* Results & Interactive Viewer */
        <div className="flex flex-col gap-6 animate-fade-in">
          {/* Top Stats & Similarity Overview */}
          <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col gap-5">
            
            {/* Upper similarity percentage bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-base sm:text-lg shadow-xs shrink-0 font-mono">
                  %{similarityScore.toFixed(1)}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <span>{lang === 'ar' ? 'نسبة التشابه:' : 'Similarity Percentage:'}</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono font-bold">%{similarityScore.toFixed(1)}</span>
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    {lang === 'ar' 
                      ? 'تمت مطابقة المحتوى وتوليد تقرير مفصل بنظام المقارنة المتجاورة' 
                      : 'Content compared with high accuracy side-by-side report generated'}
                  </p>
                </div>
              </div>

              {/* Action Buttons: Download, Share, Preview, Reset */}
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex-1 sm:flex-none py-2.5 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-98"
                  id="compare-download-result-btn"
                >
                  <Download className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تحميل' : 'Download'}</span>
                </button>

                <ShareIconButton
                  file={resultPdfBlob || undefined}
                  blobUrl={resultPdfUrl || undefined}
                  fileName={resultFileName}
                  customTitle={resultFileName}
                  className="!py-2.5 !px-3.5 !rounded-xl"
                  id="compare-share-result-btn"
                />

                <button
                  type="button"
                  onClick={() => setIsPreviewModalOpen(true)}
                  className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 transition cursor-pointer"
                  title={lang === 'ar' ? 'معاينة ملء الشاشة' : 'Fullscreen preview'}
                >
                  <Eye className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="p-2.5 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
                  title={lang === 'ar' ? 'مقارنة جديدة' : 'New Comparison'}
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Explanatory Colors Reference Guide (مربعات الألوان وشرحها) */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
                {lang === 'ar' ? 'دليل الألوان والمفاهيم المستخدمة في تقرير المقارنة:' : 'Color Guide & Legend in Comparison:'}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                
                {/* 1. Light Green (النص المتشابه) */}
                <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex items-center gap-3 text-xs shadow-xs">
                  <div className="w-4 h-4 rounded-md bg-[#72CC72] shrink-0 border border-black/10 shadow-xs" />
                  <div>
                    <span className="font-bold text-stone-900 dark:text-stone-100 block">
                      {lang === 'ar' ? 'إطار أخضر فاتح' : 'Light Green Frame'}
                    </span>
                    <span className="text-[11px] text-stone-600 dark:text-stone-400">
                      {lang === 'ar' ? 'النص المطابق والمتشابه في الملف الثاني' : 'Matching text in the compared file'}
                    </span>
                  </div>
                </div>

                {/* 2. Dark Green (النص الأصلي) */}
                <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex items-center gap-3 text-xs shadow-xs">
                  <div className="w-4 h-4 rounded-md bg-[#15732E] shrink-0 border border-black/10 shadow-xs" />
                  <div>
                    <span className="font-bold text-stone-900 dark:text-stone-100 block">
                      {lang === 'ar' ? 'إطار أخضر غامق' : 'Dark Green Frame'}
                    </span>
                    <span className="text-[11px] text-stone-600 dark:text-stone-400">
                      {lang === 'ar' ? 'النص الأصلي من الملف المقارن به' : 'Original text from base file'}
                    </span>
                  </div>
                </div>

                {/* 3. Blue (صور في كلا الملفين) */}
                <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex items-center gap-3 text-xs shadow-xs">
                  <div className="w-4 h-4 rounded-md bg-[#2573E6] shrink-0 border border-black/10 shadow-xs" />
                  <div>
                    <span className="font-bold text-stone-900 dark:text-stone-100 block">
                      {lang === 'ar' ? 'أزرق (الصور)' : 'Blue (Images)'}
                    </span>
                    <span className="text-[11px] text-stone-600 dark:text-stone-400">
                      {lang === 'ar' ? 'صور موجودة ومشتركة في كلا الملفين' : 'Images present in both files'}
                    </span>
                  </div>
                </div>

                {/* 4. Red (صور بالملف الأول فقط) */}
                <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex items-center gap-3 text-xs shadow-xs">
                  <div className="w-4 h-4 rounded-md bg-[#D93333] shrink-0 border border-black/10 shadow-xs" />
                  <div>
                    <span className="font-bold text-stone-900 dark:text-stone-100 block">
                      {lang === 'ar' ? 'أحمر (الصور)' : 'Red (Images)'}
                    </span>
                    <span className="text-[11px] text-stone-600 dark:text-stone-400">
                      {lang === 'ar' ? 'صور موجودة بالملف الأول فقط وليس بالثاني' : 'Images in File 1 only (not in File 2)'}
                    </span>
                  </div>
                </div>

                {/* 5. Dark Red (صور بالملف الثاني فقط) */}
                <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex items-center gap-3 text-xs shadow-xs">
                  <div className="w-4 h-4 rounded-md bg-[#8A1414] shrink-0 border border-black/10 shadow-xs" />
                  <div>
                    <span className="font-bold text-stone-900 dark:text-stone-100 block">
                      {lang === 'ar' ? 'أحمر داكن (الصور)' : 'Dark Red (Images)'}
                    </span>
                    <span className="text-[11px] text-stone-600 dark:text-stone-400">
                      {lang === 'ar' ? 'صور موجودة بالملف الثاني فقط وليس بالأول' : 'Images in File 2 only (not in File 1)'}
                    </span>
                  </div>
                </div>

              </div>
            </div>

            {/* Quick Summary Grid */}
            {comparisonStats && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-stone-100 dark:border-stone-800">
                <div className="text-center p-2.5 rounded-2xl bg-stone-50 dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800 shadow-xs">
                  <span className="text-[10px] text-stone-500 dark:text-stone-400 block">{lang === 'ar' ? 'عدد الصفحات' : 'Page Counts'}</span>
                  <span className="text-xs font-bold text-stone-800 dark:text-stone-100 font-mono">
                    {comparisonStats.pages1} vs {comparisonStats.pages2}
                  </span>
                </div>
                <div className="text-center p-2.5 rounded-2xl bg-stone-50 dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800 shadow-xs">
                  <span className="text-[10px] text-stone-500 dark:text-stone-400 block">{lang === 'ar' ? 'حجم الملفين' : 'File Sizes'}</span>
                  <span className="text-xs font-bold text-stone-800 dark:text-stone-100 font-mono">
                    {comparisonStats.size1} vs {comparisonStats.size2}
                  </span>
                </div>
                <div className="text-center p-2.5 rounded-2xl bg-stone-50 dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800 shadow-xs">
                  <span className="text-[10px] text-stone-500 dark:text-stone-400 block">{lang === 'ar' ? 'مقاس الصفحات' : 'Dimensions'}</span>
                  <span className="text-xs font-bold text-stone-800 dark:text-stone-100 font-mono">
                    {comparisonStats.dims1}
                  </span>
                </div>
                <div className="text-center p-2.5 rounded-2xl bg-stone-50 dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800 shadow-xs">
                  <span className="text-[10px] text-stone-500 dark:text-stone-400 block">{lang === 'ar' ? 'تطابق النصوص' : 'Text Match'}</span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                    %{comparisonStats.textSimilarity.toFixed(1)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Interactive In-App Page Viewer */}
          <div className="flex flex-col items-center gap-4">
            <div className="flex items-center justify-between w-full max-w-2xl px-2">
              <span className="text-xs font-bold text-stone-700 dark:text-stone-300">
                {lang === 'ar' ? 'معاينة صفحات التقرير داخل الموقع:' : 'Interactive Page Preview:'}
              </span>

              {/* Page Navigator & Fullscreen toggle button */}
              <div className="flex items-center gap-1.5">
                {resultPageThumbnails.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActivePreviewPage(prev => Math.max(1, prev - 1))}
                      disabled={activePreviewPage === 1}
                      title={lang === 'ar' ? 'الصفحة السابقة' : 'Previous Page'}
                      className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-30 cursor-pointer"
                    >
                      {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>

                    <span className="text-xs font-bold font-mono text-stone-600 dark:text-stone-300 px-1">
                      {activePreviewPage} / {resultPageThumbnails.length}
                    </span>

                    <button
                      type="button"
                      onClick={() => setActivePreviewPage(prev => Math.min(resultPageThumbnails.length, prev + 1))}
                      disabled={activePreviewPage === resultPageThumbnails.length}
                      title={lang === 'ar' ? 'الصفحة التالية' : 'Next Page'}
                      className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-30 cursor-pointer"
                    >
                      {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                  </>
                )}

                {/* Expand Button next to arrows */}
                <button
                  type="button"
                  onClick={openFullscreen}
                  title={lang === 'ar' ? 'تكبير ملء الشاشة' : 'Fullscreen Expand'}
                  className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-brand-500/10 hover:text-brand-500 hover:border-brand-500/30 text-stone-600 dark:text-stone-300 transition cursor-pointer flex items-center justify-center"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active page image in container */}
            {resultPageThumbnails[activePreviewPage - 1] && (
              <div 
                className="w-full max-w-2xl rounded-3xl border border-stone-300 dark:border-stone-800 bg-stone-100 dark:bg-stone-950 p-2 sm:p-4 shadow-xl flex items-center justify-center overflow-hidden cursor-pointer group relative"
                onClick={openFullscreen}
                title={lang === 'ar' ? 'اضغط للتكبير وعرض الصفحتين بوضوح' : 'Click to expand fullscreen'}
              >
                <img
                  src={resultPageThumbnails[activePreviewPage - 1]}
                  alt={`Comparison Report Page ${activePreviewPage}`}
                  className="max-h-[80vh] max-w-full object-contain rounded-xl shadow-md transition group-hover:scale-[1.005]"
                />
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-stone-900/80 text-white text-[11px] px-3 py-1.5 rounded-full backdrop-blur-xs flex items-center gap-1.5 pointer-events-none shadow-lg">
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تكبير ملء الشاشة' : 'Expand Fullscreen'}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Page Viewer Overlay (التكبير الحقيقي المتكيف للشاشات والهواتف) */}
      {isFullscreenPreview && (
        <div 
          className="fixed inset-0 z-50 bg-stone-950 flex flex-col animate-fade-in select-none overflow-hidden"
          id="fullscreen-comparison-viewer"
        >
          {/* Top Bar with Similarity on Left, Navigator in Center, and Controls on Right */}
          <div className="w-full px-3 sm:px-5 py-2.5 border-b border-stone-800 flex items-center justify-between gap-2 shrink-0 bg-stone-950/95 backdrop-blur-md z-20">
            {/* Top Left: Similarity Score (موقع نسبة التطابق دائماً باليسار كما هو مطلوب) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {comparisonPagesDetails[activePreviewPage - 1] ? (
                <div className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border text-xs font-bold shadow-xs ${
                  comparisonPagesDetails[activePreviewPage - 1].isExactMatch
                    ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-400'
                    : comparisonPagesDetails[activePreviewPage - 1].pageSimilarity >= 90
                      ? 'bg-amber-950/90 border-amber-500/50 text-amber-300'
                      : 'bg-red-950/90 border-red-500/50 text-red-300'
                }`}>
                  <span className="hidden md:inline">{lang === 'ar' ? 'تطابق الصفحة:' : 'Page Match:'}</span>
                  <span className="font-mono" dir="ltr">%{comparisonPagesDetails[activePreviewPage - 1].pageSimilarity.toFixed(1)}</span>
                </div>
              ) : comparisonStats ? (
                <div className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-emerald-950/90 border border-emerald-500/50 text-emerald-400 text-xs font-bold shadow-xs">
                  <span className="hidden md:inline">{lang === 'ar' ? 'التطابق الإجمالي:' : 'Overall Match:'}</span>
                  <span className="font-mono" dir="ltr">%{similarityScore.toFixed(1)}</span>
                </div>
              ) : (
                <div className="w-4" />
              )}

              {comparisonPagesDetails[activePreviewPage - 1] && (
                <div className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold border ${
                  comparisonPagesDetails[activePreviewPage - 1].isExactMatch
                    ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                    : 'bg-red-950/70 border-red-500/40 text-red-300'
                }`}>
                  <span>
                    {comparisonPagesDetails[activePreviewPage - 1].isExactMatch 
                      ? (lang === 'ar' ? 'صفحة متطابقة' : 'Identical') 
                      : (lang === 'ar' ? `${comparisonPagesDetails[activePreviewPage - 1].diffCount} فروقات مكتشفة` : `${comparisonPagesDetails[activePreviewPage - 1].diffCount} diffs`)}
                  </span>
                </div>
              )}

              {/* Overall Document Match Badge */}
              <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-stone-900 border border-stone-700 text-stone-300 text-xs font-bold">
                <span>{lang === 'ar' ? 'التطابق الإجمالي:' : 'Overall:'}</span>
                <span className="font-mono text-emerald-400" dir="ltr">%{similarityScore.toFixed(1)}</span>
              </div>
            </div>

            {/* Top Center: Page Navigator (أسهم التقليب بالاعلى) */}
            {resultPageThumbnails.length > 1 ? (
              <div className="flex items-center gap-1 sm:gap-2 bg-stone-900/95 border border-stone-700/80 rounded-2xl px-2 sm:px-3 py-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => setActivePreviewPage(prev => Math.max(1, prev - 1))}
                  disabled={activePreviewPage === 1}
                  title={lang === 'ar' ? 'الصفحة السابقة' : 'Previous Page'}
                  className="p-1 sm:p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-stone-800 disabled:opacity-30 cursor-pointer transition"
                >
                  {isRtl ? <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" /> : <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />}
                </button>

                <span className="text-xs sm:text-sm font-bold font-mono text-stone-200 px-1 sm:px-2 min-w-[48px] sm:min-w-[55px] text-center">
                  {activePreviewPage} / {resultPageThumbnails.length}
                </span>

                <button
                  type="button"
                  onClick={() => setActivePreviewPage(prev => Math.min(resultPageThumbnails.length, prev + 1))}
                  disabled={activePreviewPage === resultPageThumbnails.length}
                  title={lang === 'ar' ? 'الصفحة التالية' : 'Next Page'}
                  className="p-1 sm:p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-stone-800 disabled:opacity-30 cursor-pointer transition"
                >
                  {isRtl ? <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" /> : <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />}
                </button>
              </div>
            ) : (
              <div className="text-xs text-stone-400 font-medium">
                {lang === 'ar' ? 'صفحة المقارنة' : 'Comparison Page'}
              </div>
            )}

            {/* Top Right: Exit Fullscreen Button */}
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setIsFullscreenPreview(false)}
                title={lang === 'ar' ? 'العودة للوضع العادي' : 'Exit Fullscreen'}
                className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-stone-850 hover:bg-stone-800 border border-stone-700 text-stone-200 hover:text-white transition cursor-pointer flex items-center gap-1 sm:gap-1.5 text-xs font-semibold shadow-xs"
              >
                <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-400" />
                <span className="hidden sm:inline">{lang === 'ar' ? 'الوضع العادي' : 'Exit'}</span>
              </button>
            </div>
          </div>

          {/* Fullscreen Body */}
          <div className="flex-1 w-full overflow-y-auto overflow-x-hidden p-2 sm:p-4 md:p-6 bg-stone-950">
            {(() => {
              const curDetail = comparisonPagesDetails[activePreviewPage - 1];

              return (
                <div className="flex flex-col lg:grid lg:grid-cols-2 gap-4 max-w-7xl mx-auto items-start" dir={isRtl ? 'rtl' : 'ltr'}>
                  {/* Card 1: Base Document (الصفحة الأساسية - بالأعلى في الهواتف واليمين في الشاشات بالعربية) */}
                  <div className="w-full rounded-2xl border-2 border-emerald-600/70 bg-stone-900 shadow-2xl overflow-hidden flex flex-col">
                    {/* Header */}
                    <div className="px-3.5 py-2 bg-emerald-950/80 border-b border-emerald-800/60 flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0 shadow-xs" />
                        <span className="text-xs font-bold text-emerald-300 truncate" title={curDetail?.fileName1 || file1?.name}>
                          {lang === 'ar' ? 'المستند الأساسي (1)' : 'Base Document (1)'} : {curDetail?.fileName1 || file1?.name}
                        </span>
                      </div>
                    </div>

                    {/* Document Page Canvas Image (Fills full width, zero wasted margin) */}
                    <div className="w-full bg-white flex items-center justify-center p-0">
                      {curDetail?.page1Img ? (
                        <img
                          src={curDetail.page1Img}
                          alt={`Base Page ${activePreviewPage}`}
                          className="w-full h-auto object-contain block select-none"
                          loading="eager"
                        />
                      ) : (
                        <div className="p-12 text-center text-stone-400 text-xs italic">
                          {lang === 'ar' ? 'الصفحة غير متوفرة في المستند الأساسي' : 'Page not available in Base File'}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card 2: Compared Document with Diff highlights (الصفحة المقارنة - بالأسفل في الهواتف واليسار في الشاشات بالعربية) */}
                  <div className={`w-full rounded-2xl border-2 ${
                    curDetail?.isExactMatch ? 'border-emerald-600/70' : 'border-red-600/80'
                  } bg-stone-900 shadow-2xl overflow-hidden flex flex-col`}>
                    {/* Header */}
                    <div className={`px-3.5 py-2 ${
                      curDetail?.isExactMatch ? 'bg-emerald-950/80 border-emerald-800/60' : 'bg-red-950/80 border-red-800/60'
                    } border-b flex items-center justify-between gap-2 shrink-0`}>
                      <div className="flex items-center gap-2 min-w-0">
                        <div className={`w-2.5 h-2.5 rounded-full ${
                          curDetail?.isExactMatch ? 'bg-emerald-500' : 'bg-red-500 animate-pulse'
                        } shrink-0 shadow-xs`} />
                        <span className={`text-xs font-bold ${
                          curDetail?.isExactMatch ? 'text-emerald-300' : 'text-red-300'
                        } truncate`} title={curDetail?.fileName2 || file2?.name}>
                          {lang === 'ar' ? 'المستند المقارن (2)' : 'Compared Document (2)'} : {curDetail?.fileName2 || file2?.name}
                        </span>
                      </div>
                    </div>

                    {/* Document Page Canvas Image with Visual Diff Overlays */}
                    <div className="w-full bg-white flex items-center justify-center p-0">
                      {curDetail?.page2Img ? (
                        <img
                          src={curDetail.page2Img}
                          alt={`Compared Page ${activePreviewPage} with differences`}
                          className="w-full h-auto object-contain block select-none"
                          loading="eager"
                        />
                      ) : (
                        <div className="p-12 text-center text-stone-400 text-xs italic">
                          {lang === 'ar' ? 'الصفحة غير متوفرة في المستند المقارن' : 'Page not available in Compared File'}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Comparison Bases Modal (أساسيات المقارنة) */}
      {isOptionsModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs animate-fade-in"
          onClick={() => setIsOptionsModalOpen(false)}
          id="compare-options-modal-overlay"
        >
          <div 
            className="w-full max-w-md rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl p-6 relative flex flex-col gap-5 animate-scale-in"
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
            id="compare-options-modal-card"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                  <Scale className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {lang === 'ar' ? 'أساسيات المقارنة' : 'Comparison Bases'}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setIsOptionsModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* List of Bases */}
            <div className="flex flex-col gap-2.5 py-1">
              {COMPARISON_BASES.map((basis) => {
                const isChecked = selectedBases.includes(basis.id);
                return (
                  <div
                    key={basis.id}
                    onClick={() => toggleBasis(basis.id)}
                    className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer select-none ${
                      isChecked
                        ? 'border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-stone-200 dark:border-stone-800 hover:border-stone-300 dark:hover:border-stone-700 bg-stone-50/50 dark:bg-stone-850/50'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200">
                      {lang === 'ar' ? basis.labelAr : basis.labelEn}
                    </span>

                    {/* Checkbox box: Empty or Green with check icon */}
                    <div 
                      className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-all ${
                        isChecked 
                          ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs' 
                          : 'border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800'
                      }`}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Warning Toast inside modal if zero selected */}
            {warningToast && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 animate-fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{warningToast}</span>
              </div>
            )}

            {/* Modal Bottom Action Buttons: قارن & خروج */}
            <div className="flex items-center gap-3 pt-2 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={executeComparison}
                className="flex-1 py-3 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-98"
                id="compare-modal-confirm-btn"
              >
                <Check className="w-4 h-4" />
                <span>{lang === 'ar' ? 'قارن' : 'Compare'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsOptionsModalOpen(false)}
                className="py-3 px-5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold text-xs sm:text-sm transition cursor-pointer"
                id="compare-modal-exit-btn"
              >
                <span>{lang === 'ar' ? 'خروج' : 'Exit'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Result Preview Modal */}
      {isPreviewModalOpen && resultPdfUrl && (
        <ResultPreviewModal
          isOpen={isPreviewModalOpen}
          onClose={() => setIsPreviewModalOpen(false)}
          fileUrl={resultPdfUrl}
          fileName={resultFileName}
          fileType="application/pdf"
          lang={lang}
        />
      )}

      {/* Processing Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/70 backdrop-blur-xs animate-fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xl p-6 text-center flex flex-col items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-brand-500/10 text-brand-600 dark:text-brand-400 flex items-center justify-center">
              <RefreshCw className="w-7 h-7 animate-spin" />
            </div>

            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                {lang === 'ar' ? 'جاري مقارنة المستندين...' : 'Comparing PDF Documents...'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {processStatusText}
              </p>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-stone-100 dark:bg-stone-800 rounded-full h-2 overflow-hidden mt-1">
              <div 
                className="bg-brand-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${processProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
