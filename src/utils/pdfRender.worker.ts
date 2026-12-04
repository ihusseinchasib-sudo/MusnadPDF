import * as pdfjsLib from 'pdfjs-dist';
import { initPdfWorker } from './pdfWorkerSetup';

// Configure PDF.js workerSrc safely
initPdfWorker();

// Inter-process BroadcastChannel for background communication with Service Worker & UI
let bgChannel: BroadcastChannel | null = null;
if (typeof BroadcastChannel !== 'undefined') {
  try {
    bgChannel = new BroadcastChannel('sanad-pdf-bg-channel');
  } catch (err) {
    console.warn('BroadcastChannel init in worker skipped:', err);
  }
}

// Helper to convert OffscreenCanvas to JPEG dataURL in worker environment
async function offscreenToDataUrl(canvas: OffscreenCanvas, quality = 0.75): Promise<string> {
  if ('convertToBlob' in canvas) {
    const blob = await (canvas as any).convertToBlob({ type: 'image/jpeg', quality });
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } else {
    throw new Error('convertToBlob not supported on OffscreenCanvas');
  }
}

self.onmessage = async (e: MessageEvent) => {
  const { type, payload } = e.data;

  if (type === 'render_pages') {
    const {
      arrayBuffer,
      maxWidth = 360,
      quality = 0.75,
      existingPages = [],
      toolId = 'none',
      fileName = 'document.pdf'
    } = payload;

    let loadingTask: any = null;
    let pdf: any = null;

    try {
      // Notify Service Worker to acquire background Web Lock so tab backgrounding won't freeze task
      if (bgChannel) {
        bgChannel.postMessage({
          type: 'START_BACKGROUND_JOB',
          jobId: fileName,
          toolId,
          timestamp: Date.now()
        });
      }

      // Fast PDF document initialization with optimized CMap and chunk settings
      try {
        loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(arrayBuffer),
          disableAutoFetch: false,
          disableStream: true,
          cMapUrl: '/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/standard_fonts/',
          rangeChunkSize: 131072
        });
        pdf = await loadingTask.promise;
      } catch (docErr: any) {
        console.warn('Worker PDF load notice, resetting workerSrc and retrying:', docErr);
        pdfjsLib.GlobalWorkerOptions.workerSrc = '';
        loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(arrayBuffer),
          disableAutoFetch: false,
          disableStream: true,
          cMapUrl: '/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/standard_fonts/',
          rangeChunkSize: 131072
        });
        pdf = await loadingTask.promise;
      }
      const totalPages = pdf.numPages;
      const renderedPages: string[] = new Array(totalPages);

      // Pre-fill existing rendered pages if resuming from session recovery
      let completedCount = 0;
      for (let idx = 0; idx < totalPages; idx++) {
        if (existingPages[idx] && existingPages[idx] !== 'FALLBACK_MAIN_THREAD') {
          renderedPages[idx] = existingPages[idx];
          completedCount++;
        }
      }

      // Initial progress report for document parse phase
      const initialPct = Math.round((completedCount / totalPages) * 100);
      self.postMessage({
        type: 'render_progress',
        payload: { current: completedCount, total: totalPages, percentage: initialPct }
      });

      if (bgChannel) {
        bgChannel.postMessage({
          type: 'JOB_PROGRESS',
          payload: { current: completedCount, total: totalPages, percentage: initialPct, fileName, toolId }
        });
      }

      // Adaptive batch rendering: Process pages in conservative batches to maintain memory stability
      const BATCH_SIZE = totalPages > 50 ? 2 : totalPages > 20 ? 3 : 4;

      for (let i = 1; i <= totalPages; i += BATCH_SIZE) {
        const batchIndices: number[] = [];
        for (let j = i; j < i + BATCH_SIZE && j <= totalPages; j++) {
          batchIndices.push(j);
        }

        await Promise.all(
          batchIndices.map(async (pageNum) => {
            const pageIndex = pageNum - 1;

            // Skip page if already loaded from session cache
            if (renderedPages[pageIndex] && renderedPages[pageIndex] !== 'FALLBACK_MAIN_THREAD') {
              return;
            }

            try {
              const page = await pdf.getPage(pageNum);
              const unscaledViewport = page.getViewport({ scale: 1.0 });

              // Crisp, ultra-fast preview scaling (max width ~320px)
              const scale = Math.min(1.0, Math.max(0.5, 320 / unscaledViewport.width));
              const viewport = page.getViewport({ scale });

              let dataUrl = '';

              if (typeof OffscreenCanvas !== 'undefined') {
                const canvas = new OffscreenCanvas(Math.floor(viewport.width), Math.floor(viewport.height));
                const context = canvas.getContext('2d', { alpha: false, willReadFrequently: false });

                if (context) {
                  const renderContext = {
                    canvasContext: context,
                    viewport: viewport
                  };
                  await page.render(renderContext).promise;
                  dataUrl = await offscreenToDataUrl(canvas, 0.7);
                }
              }

              if (!dataUrl) {
                dataUrl = 'FALLBACK_MAIN_THREAD';
              }

              renderedPages[pageIndex] = dataUrl;

              if (page.cleanup) {
                page.cleanup();
              }
            } catch (pageErr) {
              console.error(`Worker error rendering page ${pageNum}:`, pageErr);
              renderedPages[pageIndex] = 'FALLBACK_MAIN_THREAD';
            } finally {
              completedCount++;
              const percentage = Math.round((completedCount / totalPages) * 100);

              // Send page rendered notification to main thread & BroadcastChannel
              const msgPayload = {
                current: completedCount,
                total: totalPages,
                percentage,
                pageIndex,
                dataUrl: renderedPages[pageIndex],
                fileName,
                toolId
              };

              self.postMessage({ type: 'render_progress', payload: msgPayload });

              if (bgChannel) {
                bgChannel.postMessage({ type: 'PAGE_RENDERED', payload: msgPayload });
              }
            }
          })
        );

        // Micro-yield to keep worker thread loop fluid
        await new Promise((resolve) => setTimeout(resolve, 0));
      }

      self.postMessage({
        type: 'render_complete',
        payload: {
          pages: renderedPages,
          totalPages
        }
      });

      if (bgChannel) {
        bgChannel.postMessage({
          type: 'JOB_COMPLETE',
          payload: { fileName, toolId, totalPages }
        });
      }

    } catch (err: any) {
      console.error('Worker PDF rendering error:', err);
      self.postMessage({
        type: 'render_error',
        payload: { message: err.message || 'Error rendering PDF in worker thread' }
      });
    } finally {
      if (pdf) {
        try {
          if (pdf.cleanup) pdf.cleanup();
          if (pdf.destroy) pdf.destroy();
        } catch {}
      }
      if (loadingTask && loadingTask.destroy) {
        try { loadingTask.destroy(); } catch {}
      }
    }
  }
};
