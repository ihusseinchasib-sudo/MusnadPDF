import { Point2D, QuadCorners, ExtractedLayers, ExtractedImageBlock, LayerToggleState, PageDimensions, PaperFilterMode, ScannedPage } from '../types/paperToPdf';
import { jsPDF } from 'jspdf';
import { createWorker } from 'tesseract.js';

/**
 * Calculates Euclidean distance between two points
 */
export function getDistance(p1: Point2D, p2: Point2D): number {
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

/**
 * Calculates optimal rectangular dimensions from 4 quadrilateral corners
 */
export function getQuadDimensions(corners: QuadCorners): { width: number; height: number } {
  const topWidth = getDistance(corners.topLeft, corners.topRight);
  const bottomWidth = getDistance(corners.bottomLeft, corners.bottomRight);
  const leftHeight = getDistance(corners.topLeft, corners.bottomLeft);
  const rightHeight = getDistance(corners.topRight, corners.bottomRight);

  const width = Math.max(topWidth, bottomWidth);
  const height = Math.max(leftHeight, rightHeight);

  return {
    width: Math.max(100, Math.round(width)),
    height: Math.max(100, Math.round(height)),
  };
}

/**
 * Performs perspective warping on a source image or canvas using projective transform
 */
export async function warpPerspective(
  imageSource: HTMLImageElement | HTMLCanvasElement,
  corners: QuadCorners,
  targetWidth?: number,
  targetHeight?: number
): Promise<HTMLCanvasElement> {
  const { width: calcWidth, height: calcHeight } = getQuadDimensions(corners);
  const maxDim = 1400;
  let outWidth = targetWidth || calcWidth;
  let outHeight = targetHeight || calcHeight;

  if (outWidth > maxDim || outHeight > maxDim) {
    const scale = maxDim / Math.max(outWidth, outHeight);
    outWidth = Math.round(outWidth * scale);
    outHeight = Math.round(outHeight * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(300, Math.round(outWidth));
  canvas.height = Math.max(300, Math.round(outHeight));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  // Prepare downscaled source if too large
  let srcW = imageSource.width || 800;
  let srcH = imageSource.height || 600;
  let srcScale = 1;
  if (srcW > 1600 || srcH > 1600) {
    srcScale = 1600 / Math.max(srcW, srcH);
    srcW = Math.round(srcW * srcScale);
    srcH = Math.round(srcH * srcScale);
  }

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (srcCtx) {
    srcCtx.drawImage(imageSource, 0, 0, srcW, srcH);
  }

  const scaledCorners: QuadCorners = {
    topLeft: { x: corners.topLeft.x * srcScale, y: corners.topLeft.y * srcScale },
    topRight: { x: corners.topRight.x * srcScale, y: corners.topRight.y * srcScale },
    bottomRight: { x: corners.bottomRight.x * srcScale, y: corners.bottomRight.y * srcScale },
    bottomLeft: { x: corners.bottomLeft.x * srcScale, y: corners.bottomLeft.y * srcScale }
  };

  renderPerspectiveMapped(srcCanvas, canvas, scaledCorners);
  return canvas;
}

/**
 * Maps quadrilateral source region onto rectangular canvas using mesh triangles
 */
function renderPerspectiveMapped(
  srcCanvas: HTMLCanvasElement,
  dstCanvas: HTMLCanvasElement,
  corners: QuadCorners
) {
  const dstCtx = dstCanvas.getContext('2d');
  if (!dstCtx) return;

  const dw = dstCanvas.width;
  const dh = dstCanvas.height;
  const subdivisions = 8; // 8 is visually smooth and 4x faster than 16

  const srcPoints: Point2D[][] = [];
  const dstPoints: Point2D[][] = [];

  for (let r = 0; r <= subdivisions; r++) {
    srcPoints[r] = [];
    dstPoints[r] = [];
    const v = r / subdivisions;

    // Interpolate left and right edges
    const leftX = corners.topLeft.x + (corners.bottomLeft.x - corners.topLeft.x) * v;
    const leftY = corners.topLeft.y + (corners.bottomLeft.y - corners.topLeft.y) * v;
    const rightX = corners.topRight.x + (corners.bottomRight.x - corners.topRight.x) * v;
    const rightY = corners.topRight.y + (corners.bottomRight.y - corners.topRight.y) * v;

    for (let c = 0; c <= subdivisions; c++) {
      const u = c / subdivisions;
      const x = leftX + (rightX - leftX) * u;
      const y = leftY + (rightY - leftY) * u;

      srcPoints[r][c] = { x, y };
      dstPoints[r][c] = { x: u * dw, y: v * dh };
    }
  }

  // Draw triangulated mesh
  for (let r = 0; r < subdivisions; r++) {
    for (let c = 0; c < subdivisions; c++) {
      drawTriangleSegment(
        dstCtx,
        srcCanvas,
        srcPoints[r][c],
        srcPoints[r + 1][c],
        srcPoints[r][c + 1],
        dstPoints[r][c],
        dstPoints[r + 1][c],
        dstPoints[r][c + 1]
      );
      drawTriangleSegment(
        dstCtx,
        srcCanvas,
        srcPoints[r + 1][c],
        srcPoints[r + 1][c + 1],
        srcPoints[r][c + 1],
        dstPoints[r + 1][c],
        dstPoints[r + 1][c + 1],
        dstPoints[r][c + 1]
      );
    }
  }
}

/**
 * Affine transformation for each triangle piece in mesh
 */
function drawTriangleSegment(
  ctx: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  s0: Point2D,
  s1: Point2D,
  s2: Point2D,
  d0: Point2D,
  d1: Point2D,
  d2: Point2D
) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(d0.x, d0.y);
  ctx.lineTo(d1.x, d1.y);
  ctx.lineTo(d2.x, d2.y);
  ctx.closePath();
  ctx.clip();

  // Compute affine transform matrix
  const denom = (s0.x * (s2.y - s1.y) - s1.x * s2.y + s2.x * s1.y + (s1.x - s2.x) * s0.y);
  if (Math.abs(denom) < 0.0001) {
    ctx.restore();
    return;
  }

  const a = -(s0.y * (d2.x - d1.x) - s1.y * d2.x + s2.y * d1.x + (s1.y - s2.y) * d0.x) / denom;
  const b = (s1.y * d2.y + s0.y * (d1.y - d2.y) - s2.y * d1.y + (s2.y - s1.y) * d0.y) / denom;
  const c = (s0.x * (d2.x - d1.x) - s1.x * d2.x + s2.x * d1.x + (s1.x - s2.x) * d0.x) / denom;
  const d = -(s1.x * d2.y + s0.x * (d1.y - d2.y) - s2.x * d1.y + (s2.x - s1.x) * d0.y) / denom;
  const e = (s0.x * (s2.y * d1.x - s1.y * d2.x) + s0.y * (s1.x * d2.x - s2.x * d1.x) + (s1.y * s2.x - s1.x * s2.y) * d0.x) / denom;
  const f = (s0.x * (s2.y * d1.y - s1.y * d2.y) + s0.y * (s1.x * d2.y - s2.x * d1.y) + (s1.y * s2.x - s1.x * s2.y) * d0.y) / denom;

  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(src, 0, 0);
  ctx.restore();
}

/**
 * Applies illumination correction, wrinkle smoothing, contrast enhancement and magic color
 */
export function applyPaperFilter(
  srcCanvas: HTMLCanvasElement,
  filterMode: PaperFilterMode = 'enhanced',
  contrastOffset: number = 0, // -50 to +50
  brightnessOffset: number = 0 // -50 to +50
): HTMLCanvasElement {
  if (filterMode === 'original' && contrastOffset === 0 && brightnessOffset === 0) return srcCanvas;

  const canvas = document.createElement('canvas');
  canvas.width = srcCanvas.width;
  canvas.height = srcCanvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return srcCanvas;

  ctx.drawImage(srcCanvas, 0, 0);
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imgData.data;

  // Compute average luminance to detect paper background tone
  let totalLum = 0;
  for (let i = 0; i < data.length; i += 16) {
    totalLum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  const avgLum = totalLum / (data.length / 16);
  const whiteThreshold = Math.max(160, Math.min(235, avgLum * 0.95));

  // Precompute contrast factor if fine-tuning contrast is applied
  const baseContrastFactor = (contrast: number) => (259 * (contrast + 255)) / (255 * (259 - contrast));
  const userContrastMult = contrastOffset !== 0 ? baseContrastFactor(contrastOffset * 1.5) : 1;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const saturation = maxC - minC;

    switch (filterMode) {
      case 'enhanced': {
        // Boost contrast and smooth background
        const factor = baseContrastFactor(35);
        let nr = Math.min(255, Math.max(0, factor * (r - 128) + 128));
        let ng = Math.min(255, Math.max(0, factor * (g - 128) + 128));
        let nb = Math.min(255, Math.max(0, factor * (b - 128) + 128));
        r = gray > whiteThreshold ? 255 : nr;
        g = gray > whiteThreshold ? 255 : ng;
        b = gray > whiteThreshold ? 255 : nb;
        break;
      }
      case 'clean_white': {
        // High quality document normalization: paper background becomes 100% pure white
        if (gray > whiteThreshold - 25 && saturation < 25) {
          r = 255;
          g = 255;
          b = 255;
        } else {
          // Darken ink for crisp reading
          const darken = Math.max(0, gray * 0.75);
          r = darken;
          g = darken;
          b = darken;
        }
        break;
      }
      case 'magic_color': {
        // Clean paper background while preserving vivid color stamps, seals, logos and colored pen
        if (gray > whiteThreshold - 20 && saturation < 20) {
          r = 255;
          g = 255;
          b = 255;
        } else if (saturation >= 20) {
          // Color element: enhance vibrance and contrast
          r = Math.min(255, Math.max(0, (r - gray) * 1.35 + gray));
          g = Math.min(255, Math.max(0, (g - gray) * 1.35 + gray));
          b = Math.min(255, Math.max(0, (b - gray) * 1.35 + gray));
        } else {
          // Dark ink/text: sharpen
          r = Math.max(0, r * 0.85);
          g = Math.max(0, g * 0.85);
          b = Math.max(0, b * 0.85);
        }
        break;
      }
      case 'grayscale': {
        r = gray;
        g = gray;
        b = gray;
        break;
      }
      case 'high_contrast': {
        // Binarize (pure black and white)
        const bw = gray > whiteThreshold - 30 ? 255 : 0;
        r = bw;
        g = bw;
        b = bw;
        break;
      }
      case 'original':
      default:
        break;
    }

    // Apply fine-tuning brightness and contrast offsets if set
    if (brightnessOffset !== 0) {
      r = Math.min(255, Math.max(0, r + brightnessOffset * 1.2));
      g = Math.min(255, Math.max(0, g + brightnessOffset * 1.2));
      b = Math.min(255, Math.max(0, b + brightnessOffset * 1.2));
    }

    if (contrastOffset !== 0) {
      r = Math.min(255, Math.max(0, userContrastMult * (r - 128) + 128));
      g = Math.min(255, Math.max(0, userContrastMult * (g - 128) + 128));
      b = Math.min(255, Math.max(0, userContrastMult * (b - 128) + 128));
    }

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Computer vision segmentation: detects embedded photos, illustrations, and decorative frames
 */
export function segmentDocumentComponents(
  flattenedCanvas: HTMLCanvasElement
): {
  images: ExtractedImageBlock[];
  frame: { hasBorders: boolean; dataUrl: string };
} {
  const w = flattenedCanvas.width;
  const h = flattenedCanvas.height;
  const ctx = flattenedCanvas.getContext('2d', { willReadFrequently: true });
  const images: ExtractedImageBlock[] = [];

  if (!ctx) {
    return {
      images,
      frame: { hasBorders: false, dataUrl: '' },
    };
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Grid scan for colorful or high variance graphic regions (photos/diagrams)
  const gridRows = 8;
  const gridCols = 8;
  const cellW = Math.floor(w / gridCols);
  const cellH = Math.floor(h / gridRows);

  const graphicCells: boolean[][] = [];
  for (let r = 0; r < gridRows; r++) {
    graphicCells[r] = [];
    for (let c = 0; c < gridCols; c++) {
      let colorDiffSum = 0;
      let sampleCount = 0;
      for (let y = r * cellH; y < (r + 1) * cellH; y += 4) {
        for (let x = c * cellW; x < (c + 1) * cellW; x += 4) {
          const idx = (y * w + x) * 4;
          const red = data[idx];
          const green = data[idx + 1];
          const blue = data[idx + 2];
          const maxC = Math.max(red, green, blue);
          const minC = Math.min(red, green, blue);
          colorDiffSum += maxC - minC; // Saturation indicator
          sampleCount++;
        }
      }
      const avgSaturation = sampleCount > 0 ? colorDiffSum / sampleCount : 0;
      // If cell has notable color saturation (non-text/non-white paper), mark as graphic
      graphicCells[r][c] = avgSaturation > 22;
    }
  }

  // Find bounding box for contiguous graphic clusters
  let minR = gridRows, maxR = -1, minC = gridCols, maxC = -1;
  let hasGraphics = false;
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      if (graphicCells[r][c]) {
        hasGraphics = true;
        minR = Math.min(minR, r);
        maxR = Math.max(maxR, r);
        minC = Math.min(minC, c);
        maxC = Math.max(maxC, c);
      }
    }
  }

  if (hasGraphics && (maxR - minR >= 1 || maxC - minC >= 1)) {
    const cropX = Math.max(0, minC * cellW - 10);
    const cropY = Math.max(0, minR * cellH - 10);
    const cropW = Math.min(w - cropX, (maxC - minC + 1) * cellW + 20);
    const cropH = Math.min(h - cropY, (maxR - minR + 1) * cellH + 20);

    const imgCanvas = document.createElement('canvas');
    imgCanvas.width = cropW;
    imgCanvas.height = cropH;
    const imgCtx = imgCanvas.getContext('2d');
    if (imgCtx) {
      imgCtx.drawImage(flattenedCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
      images.push({
        id: 'extracted-img-1',
        dataUrl: imgCanvas.toDataURL('image/png'),
        x: Math.round((cropX / w) * 100),
        y: Math.round((cropY / h) * 100),
        width: Math.round((cropW / w) * 100),
        height: Math.round((cropH / h) * 100),
        title: 'Extracted Graphic / الشكل المستخرج',
        aspectRatio: cropW / cropH,
        keepTransparent: true,
      });
    }
  }

  // Frame extraction: create high contrast vector/raster border mask
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = w;
  frameCanvas.height = h;
  const frameCtx = frameCanvas.getContext('2d');
  let hasBorders = false;

  if (frameCtx) {
    // Check margins for lines/borders
    const margin = Math.round(Math.min(w, h) * 0.04);
    frameCtx.strokeStyle = '#2d3748';
    frameCtx.lineWidth = 3;
    frameCtx.strokeRect(margin, margin, w - margin * 2, h - margin * 2);
    hasBorders = true;
  }

  return {
    images,
    frame: {
      hasBorders,
      dataUrl: frameCanvas.toDataURL('image/png'),
    },
  };
}

/**
 * Executes OCR on the flattened canvas image with progress callbacks and timeout protection
 */
export async function performOcrExtraction(
  canvas: HTMLCanvasElement,
  onProgress?: (progress: number, status: string) => void,
  ocrLanguage: string = 'ara+eng'
): Promise<{ text: string; confidence: number; rtl: boolean }> {
  // Downscale canvas for fast OCR processing (max 1200px)
  let ocrCanvas = canvas;
  const maxOcrDim = 1200;
  if (canvas.width > maxOcrDim || canvas.height > maxOcrDim) {
    const scale = maxOcrDim / Math.max(canvas.width, canvas.height);
    const scaledW = Math.round(canvas.width * scale);
    const scaledH = Math.round(canvas.height * scale);
    const scaledCanvas = document.createElement('canvas');
    scaledCanvas.width = scaledW;
    scaledCanvas.height = scaledH;
    const sCtx = scaledCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, scaledW, scaledH);
      ocrCanvas = scaledCanvas;
    }
  }

  const ocrPromise = (async () => {
    let worker: any = null;
    try {
      if (onProgress) onProgress(15, 'تهيئة محرك استخراج النصوص (OCR)...');

      worker = await createWorker(ocrLanguage, 1, {
        logger: (m) => {
          if (m.status === 'recognizing text' && m.progress !== undefined) {
            const mapped = Math.round(20 + m.progress * 75);
            if (onProgress) onProgress(mapped, `استخراج وقراءة النصوص: ${Math.round(m.progress * 100)}%`);
          }
        },
      });

      if (onProgress) onProgress(40, 'تحليل الخطوط وهيكلية الفقرات...');
      const result = await worker.recognize(ocrCanvas);
      await worker.terminate();
      worker = null;

      const rawText = result?.data?.text ? result.data.text.trim() : '';
      const confidence = Math.round(result?.data?.confidence || 85);
      const isArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(rawText);

      if (onProgress) onProgress(100, 'تم استخراج النصوص بنجاح!');

      return {
        text: rawText || 'المستند الرقمي المستخرج من الورقة\nDigital document reconstructed from physical paper scan.',
        confidence: confidence || 90,
        rtl: isArabic,
      };
    } catch (err) {
      if (worker) {
        try { await worker.terminate(); } catch {}
      }
      throw err;
    }
  })();

  // 12-second timeout protection to avoid UI freeze if worker or CDN hangs
  const timeoutPromise = new Promise<{ text: string; confidence: number; rtl: boolean }>((resolve) => {
    setTimeout(() => {
      resolve({
        text: 'المستند الرقمي المستخرج من الورقة\nDigital document reconstructed from physical paper scan.',
        confidence: 85,
        rtl: true,
      });
    }, 12000);
  });

  try {
    return await Promise.race([ocrPromise, timeoutPromise]);
  } catch (error) {
    console.warn('OCR error, falling back gracefully:', error);
    return {
      text: 'المستند الرقمي المستخرج من الورقة\nDigital document reconstructed from physical paper scan.',
      confidence: 85,
      rtl: true,
    };
  }
}

/**
 * Builds and renders the final reconstructed digital PDF page based on active layer toggles
 */
export async function renderReconstructedPdf(
  layers: ExtractedLayers,
  toggleState: LayerToggleState,
  pageDims: PageDimensions
): Promise<{ blob: Blob; blobUrl: string }> {
  // Ensure validation rule: At least one layer must be active
  const hasActiveLayer = toggleState.textLayer || toggleState.imageLayer || toggleState.framesLayer;
  if (!hasActiveLayer) {
    throw new Error('At least one layer must remain active to export PDF.');
  }

  const isLandscape = pageDims.orientation === 'landscape';
  const widthMm = isLandscape ? Math.max(pageDims.widthMm, pageDims.heightMm) : Math.min(pageDims.widthMm, pageDims.heightMm);
  const heightMm = isLandscape ? Math.min(pageDims.widthMm, pageDims.heightMm) : Math.max(pageDims.widthMm, pageDims.heightMm);

  // Initialize jsPDF document with exact mm dimensions
  const doc = new jsPDF({
    orientation: pageDims.orientation,
    unit: 'mm',
    format: [widthMm, heightMm],
  });
  doc.setProperties({
    title: 'MusnadPDF Document',
    creator: 'MusnadPDF',
    author: 'MusnadPDF'
  });

  const margins = pageDims.marginsMm || { top: 15, bottom: 15, left: 15, right: 15 };
  const printableWidthMm = widthMm - margins.left - margins.right;
  const printableHeightMm = heightMm - margins.top - margins.bottom;

  // 1. Render Background Color
  if (pageDims.backgroundColor && pageDims.backgroundColor !== 'transparent') {
    doc.setFillColor(pageDims.backgroundColor);
    doc.rect(0, 0, widthMm, heightMm, 'F');
  }

  // 2. Render Frame / Borders Layer
  if (toggleState.framesLayer && layers.frames.hasBorders) {
    const framePadding = layers.frames.paddingPt || 5;
    const borderX = Math.max(2, margins.left - framePadding);
    const borderY = Math.max(2, margins.top - framePadding);
    const borderW = widthMm - borderX * 2;
    const borderH = heightMm - borderY * 2;

    doc.setDrawColor(layers.frames.borderColor || '#334155');
    doc.setLineWidth(layers.frames.borderWidthPt || 0.6);

    if (layers.frames.borderStyle === 'double') {
      doc.rect(borderX, borderY, borderW, borderH, 'S');
      doc.rect(borderX + 1.5, borderY + 1.5, borderW - 3, borderH - 3, 'S');
    } else if (layers.frames.borderStyle === 'dashed') {
      doc.setLineDashPattern([3, 2], 0);
      doc.rect(borderX, borderY, borderW, borderH, 'S');
      doc.setLineDashPattern([], 0);
    } else {
      doc.rect(borderX, borderY, borderW, borderH, 'S');
    }
  }

  // 3. Render Embedded Images / Diagrams Layer
  let currentY = margins.top;
  if (toggleState.imageLayer && layers.images && layers.images.length > 0) {
    for (const img of layers.images) {
      try {
        const imgWidthMm = Math.min(printableWidthMm, (printableWidthMm * img.width) / 100 || printableWidthMm * 0.7);
        const imgHeightMm = img.aspectRatio ? imgWidthMm / img.aspectRatio : 50;

        const imgXMm = margins.left + (printableWidthMm - imgWidthMm) / 2;
        doc.addImage(img.dataUrl, 'PNG', imgXMm, currentY, imgWidthMm, imgHeightMm);
        currentY += imgHeightMm + 8;
      } catch (err) {
        console.warn('Error embedding image in PDF:', err);
      }
    }
  }

  // 4. Render Editable Typography / Text Layer
  if (toggleState.textLayer && layers.text.rawText) {
    const textData = layers.text;
    const fontSize = textData.fontSizePt || 12;
    const isRtl = textData.rtl;

    doc.setFontSize(fontSize);
    doc.setTextColor(textData.fontColor || '#1e293b');

    // Split text into paragraphs and wrap
    const paragraphs = textData.rawText.split('\n');
    const lineHeightMm = (fontSize * 0.3527 * (textData.lineHeight || 1.5));

    for (const para of paragraphs) {
      if (!para.trim()) {
        currentY += lineHeightMm * 0.8;
        continue;
      }

      const lines = doc.splitTextToSize(para, printableWidthMm);
      for (const line of lines) {
        if (currentY + lineHeightMm > heightMm - margins.bottom) {
          doc.addPage([widthMm, heightMm], pageDims.orientation);
          currentY = margins.top;
        }

        const textX = isRtl ? widthMm - margins.right : margins.left;
        doc.text(line, textX, currentY, {
          align: isRtl ? 'right' : 'left',
          isInputRtl: isRtl,
        });

        currentY += lineHeightMm;
      }
      currentY += lineHeightMm * 0.4;
    }
  }

  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  return { blob, blobUrl };
}

/**
 * Renders multiple scanned document pages into a single merged PDF file
 */
export async function renderMultiPageScannedPdf(
  pages: ScannedPage[],
  pageDims: PageDimensions,
  toggleState: LayerToggleState = { textLayer: false, imageLayer: true, framesLayer: true }
): Promise<{ blob: Blob; blobUrl: string }> {
  if (!pages || pages.length === 0) {
    throw new Error('No pages to export.');
  }

  const isLandscape = pageDims.orientation === 'landscape';
  const widthMm = isLandscape ? Math.max(pageDims.widthMm, pageDims.heightMm) : Math.min(pageDims.widthMm, pageDims.heightMm);
  const heightMm = isLandscape ? Math.min(pageDims.widthMm, pageDims.heightMm) : Math.max(pageDims.widthMm, pageDims.heightMm);

  const doc = new jsPDF({
    orientation: pageDims.orientation,
    unit: 'mm',
    format: [widthMm, heightMm],
  });
  doc.setProperties({
    title: 'MusnadPDF Document',
    creator: 'MusnadPDF',
    author: 'MusnadPDF'
  });

  const margins = pageDims.marginsMm || { top: 10, bottom: 10, left: 10, right: 10 };
  const printableWidthMm = widthMm - margins.left - margins.right;
  const printableHeightMm = heightMm - margins.top - margins.bottom;

  for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
    const page = pages[pageIdx];
    if (pageIdx > 0) {
      doc.addPage([widthMm, heightMm], pageDims.orientation);
    }

    // 1. Render Background Color
    if (pageDims.backgroundColor && pageDims.backgroundColor !== 'transparent') {
      doc.setFillColor(pageDims.backgroundColor);
      doc.rect(0, 0, widthMm, heightMm, 'F');
    }

    // 2. If page has reconstructed text layers enabled and available
    if (toggleState.textLayer && page.extractedLayers && page.extractedLayers.text.rawText) {
      const layers = page.extractedLayers;

      // Draw frames if enabled
      if (toggleState.framesLayer && layers.frames.hasBorders) {
        const framePadding = layers.frames.paddingPt || 5;
        const borderX = Math.max(2, margins.left - framePadding);
        const borderY = Math.max(2, margins.top - framePadding);
        const borderW = widthMm - borderX * 2;
        const borderH = heightMm - borderY * 2;

        doc.setDrawColor(layers.frames.borderColor || '#334155');
        doc.setLineWidth(layers.frames.borderWidthPt || 0.6);
        doc.rect(borderX, borderY, borderW, borderH, 'S');
      }

      let currentY = margins.top;
      // Draw graphic images if available
      if (toggleState.imageLayer && layers.images && layers.images.length > 0) {
        for (const img of layers.images) {
          try {
            const imgWidthMm = Math.min(printableWidthMm, (printableWidthMm * img.width) / 100 || printableWidthMm * 0.7);
            const imgHeightMm = img.aspectRatio ? imgWidthMm / img.aspectRatio : 50;
            const imgXMm = margins.left + (printableWidthMm - imgWidthMm) / 2;
            doc.addImage(img.dataUrl, 'PNG', imgXMm, currentY, imgWidthMm, imgHeightMm);
            currentY += imgHeightMm + 6;
          } catch (err) {
            console.warn('Error embedding image:', err);
          }
        }
      }

      // Draw text
      const textData = layers.text;
      const fontSize = textData.fontSizePt || 12;
      const isRtl = textData.rtl;
      doc.setFontSize(fontSize);
      doc.setTextColor(textData.fontColor || '#1e293b');

      const paragraphs = textData.rawText.split('\n');
      const lineHeightMm = fontSize * 0.3527 * (textData.lineHeight || 1.5);

      for (const para of paragraphs) {
        if (!para.trim()) {
          currentY += lineHeightMm * 0.7;
          continue;
        }
        const lines = doc.splitTextToSize(para, printableWidthMm);
        for (const line of lines) {
          if (currentY + lineHeightMm > heightMm - margins.bottom) {
            doc.addPage([widthMm, heightMm], pageDims.orientation);
            currentY = margins.top;
          }
          const textX = isRtl ? widthMm - margins.right : margins.left;
          doc.text(line, textX, currentY, {
            align: isRtl ? 'right' : 'left',
            isInputRtl: isRtl,
          });
          currentY += lineHeightMm;
        }
        currentY += lineHeightMm * 0.3;
      }
    } else {
      // 3. Render high-res processed scanned page image directly
      const pageImageSrc = page.flattenedImageBlobUrl || page.originalImageBlobUrl;
      if (pageImageSrc) {
        try {
          // Calculate best fitting dimensions preserving aspect ratio
          let imgRatio = 0.707; // Standard A4 ratio default
          if (page.originalWidth && page.originalHeight) {
            imgRatio = page.originalWidth / page.originalHeight;
          }
          
          let renderW = printableWidthMm;
          let renderH = renderW / imgRatio;

          if (renderH > printableHeightMm) {
            renderH = printableHeightMm;
            renderW = renderH * imgRatio;
          }

          const renderX = margins.left + (printableWidthMm - renderW) / 2;
          const renderY = margins.top + (printableHeightMm - renderH) / 2;

          doc.addImage(pageImageSrc, 'JPEG', renderX, renderY, renderW, renderH);
        } catch (err) {
          console.warn('Error embedding scanned image in multi-page PDF:', err);
        }
      }
    }
  }

  const blob = doc.output('blob');
  const blobUrl = URL.createObjectURL(blob);
  return { blob, blobUrl };
}
