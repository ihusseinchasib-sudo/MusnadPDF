import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export { pdfWorkerUrl };

export function initPdfWorker() {
  try {
    // Check if executing inside a Web Worker thread (e.g. pdfRender.worker or pdfConverter.worker)
    const isWorkerThread = typeof window === 'undefined' || 
                           (typeof self !== 'undefined' && typeof (self as any).WorkerGlobalScope !== 'undefined');

    if (isWorkerThread) {
      // Inside a Web Worker, pdfjs executes directly on this worker thread.
      // Setting workerSrc to empty prevents pdfjs from attempting to spawn nested workers or dynamic imports.
      pdfjsLib.GlobalWorkerOptions.workerSrc = '';
    } else if (pdfWorkerUrl) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    } else if (typeof window !== 'undefined' && window.location) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = `${window.location.origin}/pdf.worker.min.mjs`;
    } else {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '';
    }
  } catch (e) {
    console.warn('Local pdf.worker setup notice:', e);
  }
}

// Auto-initialize workerSrc upon import
initPdfWorker();



