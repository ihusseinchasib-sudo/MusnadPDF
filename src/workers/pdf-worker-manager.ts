/**
 * MusnadPDF - Background PDF Worker Manager (pdf-worker-manager.ts)
 * 
 * Provides an asynchronous, Promise-based TypeScript manager to orchestrate background
 * Web Worker processing for PDF files. Prevents main-thread UI freezing and enables
 * parallel execution even during browser tab minimization.
 * 
 * 100% Local, zero server dependencies, with robust error handling and memory management.
 */

import type {
  PdfWorkerAction,
  PdfWorkerRequest,
  PdfWorkerResponse,
  PdfWorkerProgressMessage,
  PdfWorkerSuccessMessage,
  PdfWorkerErrorMessage,
} from './pdf.worker';

export type { PdfWorkerAction };

export interface PdfProcessOptions {
  quality?: 'low' | 'medium' | 'high';
  rotationAngle?: number;
  targetPages?: number[];
  pageIndices?: number[];
  watermarkText?: string;
  watermarkOpacity?: number;
  watermarkSize?: number;
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string[];
  producer?: string;
  customData?: Record<string, any>;
  /** Timeout in milliseconds (default: 120,000 ms / 2 minutes) */
  timeoutMs?: number;
  /** Whether to transfer the buffer for zero-copy performance (clears original buffer) */
  transferBuffer?: boolean;
}

export interface PdfProgressEvent {
  percent: number;
  stage: string;
  details?: string;
}

export interface PdfProcessResult {
  /** Resulting PDF document as binary ArrayBuffer */
  buffer: ArrayBuffer;
  /** Number of pages in the output document */
  pageCount?: number;
  /** Processing and compression statistics */
  metadata?: {
    originalSize: number;
    processedSize: number;
    compressionRatio?: number;
    title?: string;
  };
}

interface PendingTask {
  id: string;
  resolve: (result: PdfProcessResult) => void;
  reject: (error: Error) => void;
  onProgress?: (progress: PdfProgressEvent) => void;
  timeoutTimer?: ReturnType<typeof setTimeout>;
}

export class PdfWorkerManager {
  private static instance: PdfWorkerManager | null = null;
  private worker: Worker | null = null;
  private pendingTasks: Map<string, PendingTask> = new Map();
  private taskIdCounter = 0;
  private isTerminated = false;

  /**
   * Get or create a shared singleton instance of the worker manager
   */
  public static getInstance(): PdfWorkerManager {
    if (!PdfWorkerManager.instance || PdfWorkerManager.instance.isTerminated) {
      PdfWorkerManager.instance = new PdfWorkerManager();
    }
    return PdfWorkerManager.instance;
  }

  /**
   * Create an independent worker manager instance
   */
  constructor() {
    this.initWorker();
  }

  /**
   * Initializes or recreates the Web Worker thread
   */
  private initWorker(): void {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      console.warn('[PdfWorkerManager] Web Workers are not supported in this runtime.');
      return;
    }

    try {
      // Modern Vite / Webpack 5 standard Web Worker instantiation
      this.worker = new Worker(
        new URL('./pdf.worker.ts', import.meta.url),
        { type: 'module' }
      );

      this.isTerminated = false;

      // Handle incoming messages from worker
      this.worker.onmessage = (event: MessageEvent<PdfWorkerResponse>) => {
        this.handleWorkerMessage(event.data);
      };

      // Handle worker runtime crashes
      this.worker.onerror = (errorEvent: ErrorEvent) => {
        console.error('[PdfWorkerManager] Web Worker fatal error:', errorEvent);
        const errMsg = errorEvent.message || 'خطأ غير معروف في خيط معالجة الـ PDF في الخلفية';
        this.rejectAllTasks(new Error(`[Worker Crash]: ${errMsg}`));
        this.restart();
      };

      // Handle serialization or message delivery errors
      this.worker.onmessageerror = (event: MessageEvent) => {
        console.error('[PdfWorkerManager] Message serialization error:', event);
        this.rejectAllTasks(new Error('فشل نقل أو تسلسل بيانات ملف الـ PDF بين الخيوط'));
      };

    } catch (err) {
      console.error('[PdfWorkerManager] Failed to instantiate Web Worker:', err);
    }
  }

  /**
   * Route incoming responses from the background worker
   */
  private handleWorkerMessage(response: PdfWorkerResponse): void {
    if (!response || !response.id) return;

    const task = this.pendingTasks.get(response.id);
    if (!task) return;

    switch (response.type) {
      case 'PROGRESS': {
        if (task.onProgress) {
          task.onProgress({
            percent: response.percent,
            stage: response.stage,
            details: response.details,
          });
        }
        break;
      }

      case 'SUCCESS': {
        this.clearTaskTimeout(task);
        this.pendingTasks.delete(response.id);

        task.resolve({
          buffer: response.resultBuffer,
          pageCount: response.pageCount,
          metadata: response.metadata,
        });
        break;
      }

      case 'ERROR': {
        this.clearTaskTimeout(task);
        this.pendingTasks.delete(response.id);

        const error = new Error(response.error || 'فشلت معالجة ملف الـ PDF في الخلفية');
        task.reject(error);
        break;
      }
    }
  }

  /**
   * Main API: Dispatches a PDF file to the background worker and awaits result via Promise.
   * 
   * @param input PDF file as ArrayBuffer, Uint8Array, Blob, or File
   * @param action Operation type ('compress' | 'rotate' | 'split' | 'watermark' | 'metadata' | 'repair' | 'custom')
   * @param options Configuration options for the operation
   * @param onProgress Optional callback for real-time progress updates (0 - 100%)
   * @returns Promise resolving to the processed PDF result containing the output ArrayBuffer
   */
  public async processPdf(
    input: ArrayBuffer | Uint8Array | Blob | File,
    action: PdfWorkerAction,
    options: PdfProcessOptions = {},
    onProgress?: (progress: PdfProgressEvent) => void
  ): Promise<PdfProcessResult> {
    // Ensure worker is running
    if (!this.worker || this.isTerminated) {
      this.initWorker();
    }

    if (!this.worker) {
      throw new Error('تعذر تهيئة مشغل معالجة PDF في الخلفية (Web Worker غير متاح).');
    }

    // Convert input to pure ArrayBuffer safely handling byteOffset and slices
    let arrayBuffer: ArrayBuffer;
    if (input instanceof ArrayBuffer) {
      arrayBuffer = options.transferBuffer ? input : input.slice(0);
    } else if (input instanceof Uint8Array) {
      arrayBuffer = (input.byteOffset === 0 && input.byteLength === input.buffer.byteLength)
        ? (options.transferBuffer ? input.buffer : input.buffer.slice(0))
        : input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
    } else if (typeof Blob !== 'undefined' && input instanceof Blob) {
      arrayBuffer = await input.arrayBuffer();
    } else {
      throw new TypeError('نوع بيانات الإدخال غير صالح (يجب أن يكون ArrayBuffer أو Uint8Array أو Blob).');
    }

    const taskId = `pdf_task_${Date.now()}_${++this.taskIdCounter}`;
    const timeoutMs = options.timeoutMs ?? 120_000;

    return new Promise<PdfProcessResult>((resolve, reject) => {
      const task: PendingTask = {
        id: taskId,
        resolve,
        reject,
        onProgress,
      };

      // Set watchdog timeout to prevent promises from hanging indefinitely
      if (timeoutMs > 0) {
        task.timeoutTimer = setTimeout(() => {
          this.pendingTasks.delete(taskId);
          reject(new Error(`تجاوزت عملية معالجة ملف الـ PDF الحد الأقصى للوقت المسموح (${Math.round(timeoutMs / 1000)} ثانية).`));
        }, timeoutMs);
      }

      this.pendingTasks.set(taskId, task);

      const requestPayload: PdfWorkerRequest = {
        id: taskId,
        action,
        fileBuffer: arrayBuffer,
        options,
      };

      try {
        // Use Transferable if requested, with automatic fallback if buffer cannot be transferred
        if (options.transferBuffer) {
          try {
            this.worker!.postMessage(requestPayload, [arrayBuffer]);
          } catch {
            this.worker!.postMessage(requestPayload);
          }
        } else {
          this.worker!.postMessage(requestPayload);
        }
      } catch (err: any) {
        this.clearTaskTimeout(task);
        this.pendingTasks.delete(taskId);
        reject(new Error(`فشل إرسال بيانات الملف إلى خيط الخلفية: ${err?.message || err}`));
      }
    });
  }

  /**
   * Convenience helper to directly retrieve the output ArrayBuffer
   */
  public async processPdfToBuffer(
    input: ArrayBuffer | Uint8Array | Blob | File,
    action: PdfWorkerAction,
    options?: PdfProcessOptions,
    onProgress?: (progress: PdfProgressEvent) => void
  ): Promise<ArrayBuffer> {
    const result = await this.processPdf(input, action, options, onProgress);
    return result.buffer;
  }

  /**
   * Reject all pending tasks with a specific error
   */
  private rejectAllTasks(error: Error): void {
    this.pendingTasks.forEach((task) => {
      this.clearTaskTimeout(task);
      task.reject(error);
    });
    this.pendingTasks.clear();
  }

  /**
   * Clear task timeout timer
   */
  private clearTaskTimeout(task: PendingTask): void {
    if (task.timeoutTimer) {
      clearTimeout(task.timeoutTimer);
      task.timeoutTimer = undefined;
    }
  }

  /**
   * Get the count of currently executing tasks
   */
  public getPendingTasksCount(): number {
    return this.pendingTasks.size;
  }

  /**
   * Check if the worker is actively busy with tasks
   */
  public isBusy(): boolean {
    return this.pendingTasks.size > 0;
  }

  /**
   * Restart the Web Worker (terminates active thread and spins up a clean fresh one)
   */
  public restart(): void {
    this.terminate();
    this.initWorker();
  }

  /**
   * Terminate the Web Worker immediately to release RAM memory and background execution
   */
  public terminate(): void {
    if (this.worker) {
      this.rejectAllTasks(new Error('تم إنهاء خيط المعالجة بالخلفية (Worker Terminated) لتحرير موارد الذاكرة.'));
      this.worker.terminate();
      this.worker = null;
    }
    this.isTerminated = true;
  }
}

// Export default singleton instance
export const defaultPdfWorkerManager = PdfWorkerManager.getInstance();
