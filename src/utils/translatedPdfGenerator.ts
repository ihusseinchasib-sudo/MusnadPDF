/**
 * Translated PDF Document Generator
 * Renders translated pages to high-resolution canvas and compiles them into a crisp PDF using pdf-lib
 */

import { PDFDocument } from 'pdf-lib';

export interface TranslatedPageData {
  pageNumber: number;
  originalText: string;
  translatedText: string;
  width?: number;
  height?: number;
  engineVersion?: string;
  translationStatus?: 'success' | 'failed' | 'untranslated';
  diagnostics?: {
    extractionMs?: number;
    ocrUsed?: boolean;
    translationMs?: number;
    charCount?: number;
  };
}

/**
 * Splits text into wrapped lines for Canvas 2D
 */
function getCanvasWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    if (!word) continue;
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

/**
 * Generates a translated PDF Document from array of page texts
 */
export async function generateTranslatedPdfDoc(
  pages: TranslatedPageData[],
  targetLang: 'ar' | 'en',
  title: string = 'Translated Document'
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();

  // A4 standard points: 595.28 x 841.89
  const defaultPtWidth = 595.28;
  const defaultPtHeight = 841.89;
  const scale = 2.0; // High DPI for crystal crisp text

  for (let i = 0; i < pages.length; i++) {
    const pageData = pages[i];
    const ptWidth = pageData.width || defaultPtWidth;
    const ptHeight = pageData.height || defaultPtHeight;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(ptWidth * scale);
    canvas.height = Math.round(ptHeight * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    // Background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const isRtl = targetLang === 'ar';
    const margin = 44 * scale;
    const contentWidth = canvas.width - (margin * 2);

    // Main Text Rendering (pure content without unsolicited headers, lines, footers or watermarks)
    const fontSize = 13.5 * scale;
    const lineHeight = 24 * scale;
    const paragraphSpacing = 14 * scale;

    ctx.font = `${fontSize}px "Noto Sans Arabic", "Cairo", "Tajawal", "Segoe UI", Tahoma, Arial, sans-serif`;
    ctx.fillStyle = '#1c1917';
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = isRtl ? 'right' : 'left';

    let currentY = margin;
    const maxY = canvas.height - margin;

    const textToRender = pageData.translatedText.trim() || (isRtl ? '[صفحة فارغة أو لا تحتوي نصوصاً مقروءة]' : '[Empty page or no legible text]');
    const rawParagraphs = textToRender.split('\n');

    let activeCanvas = canvas;
    let activeCtx = ctx;

    const commitCanvasPage = async (c: HTMLCanvasElement) => {
      const imageBytes = await new Promise<Uint8Array>((resolve, reject) => {
        c.toBlob(async (blob) => {
          if (!blob) {
            reject(new Error('Failed to create blob from page canvas'));
            return;
          }
          try {
            const buf = await blob.arrayBuffer();
            resolve(new Uint8Array(buf));
          } catch (e) {
            reject(e);
          }
        }, 'image/png');
      });

      const embeddedImage = await pdfDoc.embedPng(imageBytes);
      const newPage = pdfDoc.addPage([ptWidth, ptHeight]);
      newPage.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width: ptWidth,
        height: ptHeight
      });
    };

    for (const rawP of rawParagraphs) {
      const trimmed = rawP.trim();
      if (!trimmed) {
        currentY += lineHeight * 0.5;
        continue;
      }

      // Check if heading or section
      const isShortHeading = trimmed.length < 50 && !trimmed.endsWith('.') && !trimmed.endsWith('،');
      if (isShortHeading) {
        activeCtx.font = `bold ${fontSize * 1.1}px "Noto Sans Arabic", "Cairo", "Tajawal", "Segoe UI", Tahoma, Arial, sans-serif`;
        activeCtx.fillStyle = '#1c1917';
      } else {
        activeCtx.font = `${fontSize}px "Noto Sans Arabic", "Cairo", "Tajawal", "Segoe UI", Tahoma, Arial, sans-serif`;
        activeCtx.fillStyle = '#292524';
      }

      const lines = getCanvasWrappedLines(activeCtx, trimmed, contentWidth);
      for (const line of lines) {
        // If current canvas is filled, commit it and start an overflow continuation page
        if (currentY + lineHeight > maxY) {
          await commitCanvasPage(activeCanvas);
          
          // Create new continuation canvas
          const nextCanvas = document.createElement('canvas');
          nextCanvas.width = Math.round(ptWidth * scale);
          nextCanvas.height = Math.round(ptHeight * scale);
          const nextCtx = nextCanvas.getContext('2d');
          if (nextCtx) {
            nextCtx.fillStyle = '#FFFFFF';
            nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
            nextCtx.direction = isRtl ? 'rtl' : 'ltr';
            nextCtx.textAlign = isRtl ? 'right' : 'left';
            nextCtx.font = `${fontSize}px "Noto Sans Arabic", "Cairo", "Tajawal", "Segoe UI", Tahoma, Arial, sans-serif`;
            nextCtx.fillStyle = '#292524';
            activeCanvas = nextCanvas;
            activeCtx = nextCtx;
          }
          currentY = margin;
        }

        const textX = isRtl ? activeCanvas.width - margin : margin;
        activeCtx.fillText(line, textX, currentY + fontSize);
        currentY += lineHeight;
      }
      currentY += paragraphSpacing;
    }

    // Commit final canvas for this page
    await commitCanvasPage(activeCanvas);
  }

  return await pdfDoc.save();
}
