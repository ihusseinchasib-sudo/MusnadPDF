import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  ShieldAlert, 
  Upload, 
  FileText, 
  ArrowRight, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  Plus, 
  Trash2, 
  Copy, 
  Download, 
  RotateCcw, 
  ZoomIn, 
  ZoomOut, 
  Maximize, 
  Square, 
  Circle, 
  Triangle, 
  RectangleHorizontal,
  X,
  AlertTriangle,
  Lock,
  Layers,
  Save,
  CheckCircle2,
  ExternalLink,
  Eye,
  ShieldCheck,
  Bookmark,
  CheckSquare
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument } from 'pdf-lib';
import { useApp } from '../context/AppContext';
import { isRTL } from '../utils/appTranslations';
import { initPdfWorker } from '../utils/pdfWorkerSetup';
import { saveToVault } from '../utils/savedFilesVault';
import { formatBytes } from '../utils/pdfProcessor';
import { ToolGuideButton } from './HowToGuideModal';
import {
  extractSingleFileFromChangeEvent,
  extractFilesFromDropEvent,
  isPdfFile,
  readArrayBufferSafely,
  PDF_INPUT_ACCEPT
} from '../utils/fileUploadHelper';

initPdfWorker();

interface ContentProtectionPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

export type RedactionShapeType = 'rectangle' | 'square' | 'circle' | 'triangle';

export type RedactionColor = '#000000' | '#FFFFFF' | '#4B5563' | '#DC2626';

export interface RedactionMask {
  id: string;
  shapeType: RedactionShapeType;
  color: string;
  // Normalized coordinates (percentage of page width & height: 0 to 100)
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
}

export interface SavedProtectionShape {
  id: string;
  shapeType: RedactionShapeType;
  color: string;
  widthPct: number;
  heightPct: number;
  createdAt: number;
}

const AVAILABLE_SHAPES: { id: RedactionShapeType; nameAr: string; nameEn: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'rectangle', nameAr: 'مستطيل', nameEn: 'Rectangle', icon: RectangleHorizontal },
  { id: 'square', nameAr: 'مربع', nameEn: 'Square', icon: Square },
  { id: 'circle', nameAr: 'دائرة', nameEn: 'Circle', icon: Circle },
  { id: 'triangle', nameAr: 'مثلث', nameEn: 'Triangle', icon: Triangle },
];

const AVAILABLE_COLORS: { color: RedactionColor; nameAr: string; nameEn: string; borderClass: string }[] = [
  { color: '#000000', nameAr: 'أسود', nameEn: 'Black', borderClass: 'border-stone-800' },
  { color: '#FFFFFF', nameAr: 'أبيض', nameEn: 'White', borderClass: 'border-stone-300' },
  { color: '#4B5563', nameAr: 'رمادي', nameEn: 'Gray', borderClass: 'border-stone-600' },
  { color: '#DC2626', nameAr: 'أحمر', nameEn: 'Red', borderClass: 'border-red-600' },
];

type HandlePosition = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export default function ContentProtectionPanel({ onBack }: ContentProtectionPanelProps) {
  const { lang, theme } = useApp();
  const isRtl = isRTL(lang);

  // File state
  const [file, setFile] = useState<File | null>(null);
  const [pdfDoc, setPdfDoc] = useState<any | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<{ width: number; height: number }>({ width: 595, height: 842 });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);

  // Masks per page: pageNumber (1-indexed) -> RedactionMask[]
  const [pageMasks, setPageMasks] = useState<Record<number, RedactionMask[]>>({});
  const [selectedMaskId, setSelectedMaskId] = useState<string | null>(null);

  // Floating Modal for "إضافة حماية"
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [modalShape, setModalShape] = useState<RedactionShapeType>('rectangle');
  const [modalColor, setModalColor] = useState<RedactionColor>('#000000');

  // Saved Shapes for Quick Use (Max 25, persisted in localStorage across sessions and files)
  const [savedShapes, setSavedShapes] = useState<SavedProtectionShape[]>(() => {
    try {
      const stored = localStorage.getItem('musnad_saved_protection_shapes');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed.slice(0, 25);
      }
    } catch (e) {
      console.warn('Failed to parse saved shapes:', e);
    }
    return [];
  });
  const [showSavedShapesModal, setShowSavedShapesModal] = useState<boolean>(false);
  const [selectedSavedIds, setSelectedSavedIds] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState<{ text: string; type?: 'info' | 'warn' | 'success' } | null>(null);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  // Zoom & Viewport Scale
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [fitMode, setFitMode] = useState<'fit-width' | 'fit-screen' | 'custom'>('fit-screen');

  // Export State
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
  const [exportResult, setExportResult] = useState<{
    blobUrl: string;
    fileName: string;
    fileSize: string;
    bytes: Uint8Array;
  } | null>(null);

  // Drag & Transform Tracking
  const isDraggingRef = useRef<boolean>(false);
  const isResizingRef = useRef<HandlePosition | null>(null);
  const dragStartPosRef = useRef<{ x: number; y: number; maskXPct: number; maskYPct: number; maskWPct: number; maskHPct: number }>({
    x: 0,
    y: 0,
    maskXPct: 0,
    maskYPct: 0,
    maskWPct: 0,
    maskHPct: 0,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<any>(null);

  // Calculate total masks count across all pages
  const totalMasksCount = Object.values(pageMasks).reduce((acc, list) => acc + (list?.length || 0), 0);
  const hasWork = totalMasksCount > 0 || file !== null;

  const processSelectedPdf = async (selectedFile: File) => {
    setIsLoadingPdf(true);
    setErrorMsg(null);
    try {
      const validPdf = await isPdfFile(selectedFile);
      if (!validPdf) {
        setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please select a valid PDF file only.');
        return;
      }

      setPageMasks({});
      setSelectedMaskId(null);
      setExportResult(null);

      const arrayBuffer = await readArrayBufferSafely(selectedFile);
      const loadedPdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
      setFile(selectedFile);
      setPdfDoc(loadedPdf);
      setTotalPages(loadedPdf.numPages);
      setCurrentPage(1);

      // Get first page dimensions
      const firstPage = await loadedPdf.getPage(1);
      const viewport = firstPage.getViewport({ scale: 1.0 });
      setPageSize({ width: viewport.width, height: viewport.height });
    } catch (err: any) {
      console.error('Failed to load PDF:', err);
      setFile(null);
      setErrorMsg(lang === 'ar' ? 'تعذر فتح ملف PDF. قد يكون تالفاً أو محمياً بكلمة مرور.' : 'Failed to open PDF file.');
    } finally {
      setIsLoadingPdf(false);
    }
  };

  // Handle file upload
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = extractSingleFileFromChangeEvent(e);
    if (!selectedFile) return;
    await processSelectedPdf(selectedFile);
  };

  const handleDropPdf = async (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = extractFilesFromDropEvent(e);
    if (dropped.length > 0) {
      await processSelectedPdf(dropped[0]);
    }
  };

  // Render current PDF page to canvas
  const renderCurrentPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current || !containerRef.current) return;

    try {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }

      const page = await pdfDoc.getPage(currentPage);
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Determine display scale
      const containerWidth = containerRef.current.clientWidth || 800;
      const unscaledViewport = page.getViewport({ scale: 1.0 });
      setPageSize({ width: unscaledViewport.width, height: unscaledViewport.height });

      let baseScale = 1.0;
      if (fitMode === 'fit-screen') {
        const availableHeight = (window.innerHeight || 800) - 260;
        const scaleW = (containerWidth - 40) / unscaledViewport.width;
        const scaleH = availableHeight / unscaledViewport.height;
        baseScale = Math.min(scaleW, scaleH, 1.4);
      } else if (fitMode === 'fit-width') {
        baseScale = (containerWidth - 40) / unscaledViewport.width;
      } else {
        baseScale = zoomScale;
      }

      // Render at higher DPI for crystal crisp viewing
      const dpr = Math.min(window.devicePixelRatio || 1, 2.0);
      const effectiveScale = baseScale * zoomScale;
      const viewport = page.getViewport({ scale: effectiveScale * dpr });

      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.style.width = `${viewport.width / dpr}px`;
      canvas.style.height = `${viewport.height / dpr}px`;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const renderContext = {
        canvasContext: ctx,
        viewport: viewport,
      };

      const task = page.render(renderContext);
      renderTaskRef.current = task;
      await task.promise;
    } catch (err: any) {
      if (err.name !== 'RenderingCancelledException') {
        console.error('Page render error:', err);
      }
    }
  }, [pdfDoc, currentPage, zoomScale, fitMode]);

  useEffect(() => {
    renderCurrentPage();
  }, [renderCurrentPage]);

  // Add new mask from modal
  const handleAddMask = () => {
    const newId = `mask_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    
    // Default initial sizes as percentage of page width/height
    let initW = 28;
    let initH = 8;
    if (modalShape === 'square') {
      initW = 18;
      initH = 18 * (pageSize.width / pageSize.height);
    } else if (modalShape === 'circle') {
      initW = 20;
      initH = 20 * (pageSize.width / pageSize.height);
    } else if (modalShape === 'triangle') {
      initW = 24;
      initH = 20;
    }

    // Center in page
    const initX = Math.max(5, (100 - initW) / 2);
    const initY = Math.max(5, (100 - initH) / 2);

    const newMask: RedactionMask = {
      id: newId,
      shapeType: modalShape,
      color: modalColor,
      xPct: initX,
      yPct: initY,
      widthPct: initW,
      heightPct: initH,
    };

    setPageMasks((prev) => {
      const currentList = prev[currentPage] || [];
      return {
        ...prev,
        [currentPage]: [...currentList, newMask],
      };
    });

    setSelectedMaskId(newId);
    setShowAddModal(false);
  };

  // Delete selected mask
  const handleDeleteSelectedMask = () => {
    if (!selectedMaskId) return;
    setPageMasks((prev) => {
      const currentList = prev[currentPage] || [];
      return {
        ...prev,
        [currentPage]: currentList.filter((m) => m.id !== selectedMaskId),
      };
    });
    setSelectedMaskId(null);
  };

  // Duplicate mask on current page
  const handleDuplicateMask = (mask: RedactionMask) => {
    const newId = `mask_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newX = Math.min(95 - mask.widthPct, mask.xPct + 3);
    const newY = Math.min(95 - mask.heightPct, mask.yPct + 3);

    const duplicated: RedactionMask = {
      ...mask,
      id: newId,
      xPct: newX,
      yPct: newY,
    };

    setPageMasks((prev) => ({
      ...prev,
      [currentPage]: [...(prev[currentPage] || []), duplicated],
    }));
    setSelectedMaskId(newId);

    setToastMsg({
      text: lang === 'ar' ? 'تم نسخ الشكل في الصفحة' : 'Shape duplicated on page',
      type: 'success',
    });
  };

  // Duplicate selected mask from properties bar
  const handleDuplicateSelectedMask = () => {
    if (!selectedMaskId) return;
    const currentList = pageMasks[currentPage] || [];
    const target = currentList.find((m) => m.id === selectedMaskId);
    if (target) {
      handleDuplicateMask(target);
    }
  };

  // Save shape preset for quick use (Max 25 limit)
  const handleSaveShapePreset = (mask: RedactionMask) => {
    if (savedShapes.length >= 25) {
      setToastMsg({
        text: lang === 'ar'
          ? 'وصلت إلى الحد الأقصى للأشكال المحفوظة (25 شكلاً). يرجى حذف بعض الأشكال لإضافة أشكال جديدة.'
          : 'You have reached the maximum limit of saved shapes (25 shapes). Please remove some shapes to add new ones.',
        type: 'warn',
      });
      return;
    }

    const newPreset: SavedProtectionShape = {
      id: `saved_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      shapeType: mask.shapeType,
      color: mask.color,
      widthPct: mask.widthPct,
      heightPct: mask.heightPct,
      createdAt: Date.now(),
    };

    const updated = [newPreset, ...savedShapes].slice(0, 25);
    setSavedShapes(updated);
    try {
      localStorage.setItem('musnad_saved_protection_shapes', JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to persist saved shapes:', e);
    }

    setToastMsg({
      text: lang === 'ar' ? 'تم حفظ الشكل للاستخدام السريع بنجاح' : 'Shape saved for quick use successfully',
      type: 'success',
    });
  };

  // Apply saved preset to current page
  const handleApplySavedShape = (preset: SavedProtectionShape) => {
    const newId = `mask_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const initX = Math.max(5, (100 - preset.widthPct) / 2);
    const initY = Math.max(5, (100 - preset.heightPct) / 2);

    const newMask: RedactionMask = {
      id: newId,
      shapeType: preset.shapeType,
      color: preset.color,
      xPct: initX,
      yPct: initY,
      widthPct: preset.widthPct,
      heightPct: preset.heightPct,
    };

    setPageMasks((prev) => ({
      ...prev,
      [currentPage]: [...(prev[currentPage] || []), newMask],
    }));
    setSelectedMaskId(newId);

    setToastMsg({
      text: lang === 'ar' ? 'تمت إضافة الشكل المحفوظ إلى الصفحة' : 'Saved shape added to current page',
      type: 'success',
    });
  };

  // Delete individual saved shape
  const handleDeleteSavedShape = (id: string) => {
    const updated = savedShapes.filter((s) => s.id !== id);
    setSavedShapes(updated);
    try {
      localStorage.setItem('musnad_saved_protection_shapes', JSON.stringify(updated));
    } catch (e) {}
    setSelectedSavedIds((prev) => prev.filter((i) => i !== id));
    if (updated.length === 0) {
      setShowSavedShapesModal(false);
    }
  };

  // Delete multiple selected saved shapes
  const handleDeleteSelectedSavedShapes = () => {
    if (selectedSavedIds.length === 0) return;
    const updated = savedShapes.filter((s) => !selectedSavedIds.includes(s.id));
    setSavedShapes(updated);
    try {
      localStorage.setItem('musnad_saved_protection_shapes', JSON.stringify(updated));
    } catch (e) {}
    setSelectedSavedIds([]);
    if (updated.length === 0) {
      setShowSavedShapesModal(false);
    }
    setToastMsg({
      text: lang === 'ar' ? 'تم حذف الأشكال المحددة' : 'Selected shapes deleted',
      type: 'info',
    });
  };

  // Clear all saved shapes
  const handleClearAllSavedShapes = () => {
    setSavedShapes([]);
    try {
      localStorage.removeItem('musnad_saved_protection_shapes');
    } catch (e) {}
    setSelectedSavedIds([]);
    setShowSavedShapesModal(false);
  };

  // Change color of selected mask
  const handleChangeSelectedColor = (color: string) => {
    if (!selectedMaskId) return;
    setPageMasks((prev) => {
      const currentList = prev[currentPage] || [];
      return {
        ...prev,
        [currentPage]: currentList.map((m) => (m.id === selectedMaskId ? { ...m, color } : m)),
      };
    });
  };

  // Clear all masks on current page
  const handleClearCurrentPageMasks = () => {
    setPageMasks((prev) => ({
      ...prev,
      [currentPage]: [],
    }));
    setSelectedMaskId(null);
  };

  // Drag & Move Mask Handlers
  const handleMaskMouseDown = (e: React.MouseEvent | React.TouchEvent, mask: RedactionMask) => {
    e.stopPropagation();
    if ('cancelable' in e && e.cancelable) {
      e.preventDefault();
    }
    setSelectedMaskId(mask.id);
    isDraggingRef.current = true;
    isResizingRef.current = null;

    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;

    dragStartPosRef.current = {
      x: clientX,
      y: clientY,
      maskXPct: mask.xPct,
      maskYPct: mask.yPct,
      maskWPct: mask.widthPct,
      maskHPct: mask.heightPct,
    };
  };

  // Resize Handle MouseDown
  const handleHandleMouseDown = (e: React.MouseEvent | React.TouchEvent, handle: HandlePosition, mask: RedactionMask) => {
    e.stopPropagation();
    if ('cancelable' in e && e.cancelable) {
      e.preventDefault();
    }
    isDraggingRef.current = false;
    isResizingRef.current = handle;

    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;

    dragStartPosRef.current = {
      x: clientX,
      y: clientY,
      maskXPct: mask.xPct,
      maskYPct: mask.yPct,
      maskWPct: mask.widthPct,
      maskHPct: mask.heightPct,
    };
  };

  // Global mouse move and mouse up listeners for smooth 60fps interaction
  useEffect(() => {
    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      if (!isDraggingRef.current && !isResizingRef.current) return;
      
      // Prevent browser screen scrolling / refresh while manipulating shapes
      if (e.cancelable) {
        e.preventDefault();
      }

      if (!canvasRef.current) return;

      const overlay = canvasRef.current;
      const rect = overlay.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const clientX = 'touches' in e ? (e as TouchEvent).touches[0].clientX : (e as MouseEvent).clientX;
      const clientY = 'touches' in e ? (e as TouchEvent).touches[0].clientY : (e as MouseEvent).clientY;

      const deltaXPct = ((clientX - dragStartPosRef.current.x) / rect.width) * 100;
      const deltaYPct = ((clientY - dragStartPosRef.current.y) / rect.height) * 100;

      if (isDraggingRef.current && selectedMaskId) {
        // Move mask
        setPageMasks((prev) => {
          const list = prev[currentPage] || [];
          return {
            ...prev,
            [currentPage]: list.map((m) => {
              if (m.id !== selectedMaskId) return m;
              const newX = Math.max(0, Math.min(100 - m.widthPct, dragStartPosRef.current.maskXPct + deltaXPct));
              const newY = Math.max(0, Math.min(100 - m.heightPct, dragStartPosRef.current.maskYPct + deltaYPct));
              return { ...m, xPct: newX, yPct: newY };
            }),
          };
        });
      } else if (isResizingRef.current && selectedMaskId) {
        const handle = isResizingRef.current;
        const minPctW = (8 / rect.width) * 100;
        const minPctH = (8 / rect.height) * 100;

        setPageMasks((prev) => {
          const list = prev[currentPage] || [];
          return {
            ...prev,
            [currentPage]: list.map((m) => {
              if (m.id !== selectedMaskId) return m;
              let { maskXPct, maskYPct, maskWPct, maskHPct } = dragStartPosRef.current;
              let newX = maskXPct;
              let newY = maskYPct;
              let newW = maskWPct;
              let newH = maskHPct;

              // East/West horizontal sizing
              if (handle.includes('e')) {
                newW = Math.max(minPctW, Math.min(100 - maskXPct, maskWPct + deltaXPct));
              }
              if (handle.includes('w')) {
                const proposedW = maskWPct - deltaXPct;
                if (proposedW >= minPctW) {
                  newX = Math.max(0, maskXPct + deltaXPct);
                  newW = maskWPct + (maskXPct - newX);
                } else {
                  newW = minPctW;
                  newX = maskXPct + maskWPct - minPctW;
                }
              }

              // North/South vertical sizing
              if (handle.includes('s')) {
                newH = Math.max(minPctH, Math.min(100 - maskYPct, maskHPct + deltaYPct));
              }
              if (handle.includes('n')) {
                const proposedH = maskHPct - deltaYPct;
                if (proposedH >= minPctH) {
                  newY = Math.max(0, maskYPct + deltaYPct);
                  newH = maskHPct + (maskYPct - newY);
                } else {
                  newH = minPctH;
                  newY = maskYPct + maskHPct - minPctH;
                }
              }

              return {
                ...m,
                xPct: Math.max(0, Math.min(100, newX)),
                yPct: Math.max(0, Math.min(100, newY)),
                widthPct: Math.max(minPctW, newW),
                heightPct: Math.max(minPctH, newH),
              };
            }),
          };
        });
      }
    };

    const handlePointerUp = () => {
      isDraggingRef.current = false;
      isResizingRef.current = null;
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('touchmove', handlePointerMove, { passive: false });
    window.addEventListener('touchend', handlePointerUp);

    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerUp);
    };
  }, [currentPage, selectedMaskId]);

  // Keyboard navigation & deletion
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showAddModal) {
        if (e.key === 'Escape') setShowAddModal(false);
        return;
      }

      if (e.key === 'Escape') {
        setSelectedMaskId(null);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedMaskId && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
          handleDeleteSelectedMask();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedMaskId, showAddModal]);

  // ==========================================
  // TRUE SECURITY REDACTION & FLATTENING ENGINE
  // ==========================================
  const handleExportProtectedPdf = async () => {
    if (!pdfDoc || !file) return;

    try {
      setIsExporting(true);
      setErrorMsg(null);
      setExportProgress({ current: 0, total: totalPages });

      // Create new clean PDF Document
      const newPdfDoc = await PDFDocument.create();

      // High quality render scale (2.5x standard DPI for razor-sharp vector-grade rasterization)
      const renderScale = 2.5;

      for (let p = 1; p <= totalPages; p++) {
        setExportProgress({ current: p, total: totalPages });

        const page = await pdfDoc.getPage(p);
        const viewport = page.getViewport({ scale: renderScale });
        const unscaledViewport = page.getViewport({ scale: 1.0 });

        // Offscreen high-res canvas for baking
        const offCanvas = document.createElement('canvas');
        offCanvas.width = viewport.width;
        offCanvas.height = viewport.height;
        const offCtx = offCanvas.getContext('2d');
        if (!offCtx) continue;

        // 1. Render base PDF page
        await page.render({
          canvasContext: offCtx,
          viewport: viewport,
        }).promise;

        // 2. TRUE DESTRUCTION / REDACTION: Burn masks directly into pixel buffer
        const masksForPage = pageMasks[p] || [];
        for (const mask of masksForPage) {
          const x = (mask.xPct / 100) * viewport.width;
          const y = (mask.yPct / 100) * viewport.height;
          const w = (mask.widthPct / 100) * viewport.width;
          const h = (mask.heightPct / 100) * viewport.height;

          offCtx.save();
          offCtx.fillStyle = mask.color;

          if (mask.shapeType === 'rectangle' || mask.shapeType === 'square') {
            offCtx.fillRect(x, y, w, h);
          } else if (mask.shapeType === 'circle') {
            offCtx.beginPath();
            offCtx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
            offCtx.fill();
          } else if (mask.shapeType === 'triangle') {
            offCtx.beginPath();
            offCtx.moveTo(x + w / 2, y);
            offCtx.lineTo(x + w, y + h);
            offCtx.lineTo(x, y + h);
            offCtx.closePath();
            offCtx.fill();
          }
          offCtx.restore();
        }

        // 3. Convert flattened image into JPEG/PNG blob
        const imgDataUrl = offCanvas.toDataURL('image/jpeg', 0.95);
        const imgBytes = await fetch(imgDataUrl).then((r) => r.arrayBuffer());

        const embeddedImage = await newPdfDoc.embedJpg(imgBytes);

        // 4. Add page matching original point dimensions (e.g. 595 x 842 pt for A4)
        const newPage = newPdfDoc.addPage([unscaledViewport.width, unscaledViewport.height]);
        newPage.drawImage(embeddedImage, {
          x: 0,
          y: 0,
          width: unscaledViewport.width,
          height: unscaledViewport.height,
        });
      }

      // Save pristine PDF
      const pdfBytes = await newPdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);

      const originalName = file.name.replace(/\.pdf$/i, '');
      const protectedFileName = `${originalName}_protected.pdf`;

      // Auto save to vault
      try {
        await saveToVault(
          pdfBytes,
          protectedFileName,
          'protect_content',
          'حماية المحتوى',
          'Content Protection',
          'application/pdf'
        );
      } catch (vaultErr) {
        console.warn('Vault auto-save warning:', vaultErr);
      }

      setExportResult({
        blobUrl,
        fileName: protectedFileName,
        fileSize: formatBytes(pdfBytes.byteLength),
        bytes: pdfBytes,
      });
    } catch (err: any) {
      console.error('Export protection error:', err);
      setErrorMsg(lang === 'ar' ? 'حدث خطأ أثناء معالجة وحماية المستند.' : 'An error occurred during export.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadResult = () => {
    if (!exportResult) return;
    const a = document.createElement('a');
    a.href = exportResult.blobUrl;
    a.download = exportResult.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const currentList = pageMasks[currentPage] || [];
  const selectedMask = currentList.find((m) => m.id === selectedMaskId);

  return (
    <div className="w-full flex-1 flex flex-col min-h-0 bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 animate-fade-in relative pb-8" id="content-protection-panel">
      {/* Top Header / Action Toolbar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 shadow-xs px-3 sm:px-6 py-2.5 sm:py-3 transition-colors">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 flex-wrap">
          
          {/* Left / Start: Back & Tool Info */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onBack?.(hasWork)}
              className="p-2 rounded-xl border border-stone-200 dark:border-stone-700/70 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition cursor-pointer flex items-center justify-center shadow-2xs"
              title={lang === 'ar' ? 'الرجوع للرئيسية' : 'Return Home'}
              id="protection-back-btn"
            >
              <ArrowRight className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
            </button>

            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-brand-500" />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 tracking-tight" id="protection-tool-title">
                    {lang === 'ar' ? 'حماية المحتوى' : 'Content Protection'}
                  </h1>
                  {totalMasksCount > 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                      {totalMasksCount} {lang === 'ar' ? 'قناع حماية' : 'masks'}
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-stone-500 dark:text-stone-400 hidden md:block">
                  {lang === 'ar' ? 'طمس وحجب البيانات الحساسة مع دمج ومحو حقيقي للنص والصور' : 'True permanent redaction & content destruction'}
                </p>
              </div>
            </div>
          </div>

          {/* Center & Actions: If file is loaded */}
          {file && (
            <div className="flex items-center gap-2 flex-wrap">
              {/* PRIMARY FEATURE 1: إضافة حماية */}
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="px-3 sm:px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition cursor-pointer shadow-sm hover:shadow-md active:scale-98"
                id="btn-add-protection"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>{lang === 'ar' ? 'إضافة حماية' : 'Add Protection'}</span>
              </button>

              {/* SAVED SHAPES BUTTON: Only displayed when savedShapes.length > 0 */}
              {savedShapes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSavedShapesModal(true)}
                  className="px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-amber-50 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-stone-700 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition cursor-pointer shadow-2xs active:scale-98"
                  title={lang === 'ar' ? 'الأشكال المحفوظة للاستخدام السريع' : 'Saved Shapes for Quick Use'}
                  id="btn-saved-shapes-toolbar"
                >
                  <Bookmark className="w-3.5 h-3.5 fill-amber-500/20 text-amber-600 dark:text-amber-400" />
                  <span className="hidden sm:inline">{lang === 'ar' ? 'الأشكال المحفوظة' : 'Saved Shapes'}</span>
                  <span className="w-4.5 h-4.5 rounded-full bg-amber-600 text-white text-[10px] flex items-center justify-center font-bold">
                    {savedShapes.length}
                  </span>
                </button>
              )}

              {/* Page Navigator Controls */}
              {totalPages > 1 && (
                <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (currentPage > 1) {
                        setCurrentPage((p) => p - 1);
                        setSelectedMaskId(null);
                      }
                    }}
                    disabled={currentPage <= 1}
                    className="p-1.5 rounded-lg hover:bg-stone-200 dark:hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-transparent transition cursor-pointer"
                    title={lang === 'ar' ? 'الصفحة السابقة' : 'Previous Page'}
                    id="btn-prev-page"
                  >
                    {isRtl ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                  </button>

                  <span className="text-xs font-semibold px-2 text-stone-700 dark:text-stone-300">
                    {currentPage} / {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      if (currentPage < totalPages) {
                        setCurrentPage((p) => p + 1);
                        setSelectedMaskId(null);
                      }
                    }}
                    disabled={currentPage >= totalPages}
                    className="p-1.5 rounded-lg hover:bg-stone-200 dark:hover:bg-stone-700 disabled:opacity-40 disabled:hover:bg-transparent transition cursor-pointer"
                    title={lang === 'ar' ? 'الصفحة التالية' : 'Next Page'}
                    id="btn-next-page"
                  >
                    {isRtl ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              )}

              {/* PRIMARY FEATURE 2: تصدير */}
              <button
                type="button"
                onClick={handleExportProtectedPdf}
                disabled={isExporting}
                className="px-3 sm:px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition cursor-pointer shadow-sm hover:shadow-md"
                id="btn-export-pdf"
              >
                {isExporting ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {isExporting
                    ? (lang === 'ar' ? `جاري الحماية (${exportProgress.current}/${exportProgress.total})...` : `Protecting (${exportProgress.current}/${exportProgress.total})...`)
                    : (lang === 'ar' ? 'تصدير' : 'Export')}
                </span>
              </button>
            </div>
          )}

          {/* Right Tools: Guide & Guide Button */}
          <div className="flex items-center gap-1.5">
            <ToolGuideButton toolId="protect" />
          </div>
        </div>
      </header>

      {/* Main Workspace Body */}
      <main className="max-w-7xl mx-auto w-full flex-1 flex flex-col p-3 sm:p-6" ref={containerRef}>
        
        {/* Upload State / Empty State */}
        {!file && isLoadingPdf ? (
          <div className="flex-1 flex flex-col items-center justify-center my-auto py-12 animate-fade-in">
            <div className="w-full max-w-xl mx-auto border-2 border-dashed border-brand-400 bg-white dark:bg-stone-900 rounded-3xl p-10 text-center flex flex-col items-center gap-4 shadow-sm">
              <div className="w-12 h-12 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm font-bold text-stone-700 dark:text-stone-200">
                {lang === 'ar' ? 'جاري قراءة وتجهيز صفحات الـ PDF...' : 'Reading and preparing PDF pages...'}
              </p>
            </div>
          </div>
        ) : !file && (
          <div className="flex-1 flex flex-col items-center justify-center my-auto py-12 animate-fade-in">
            {errorMsg && (
              <div className="w-full max-w-xl mb-4 p-3 bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 rounded-xl flex items-center gap-2 text-xs font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDropPdf}
              onClick={() => fileInputRef.current?.click()}
              className="w-full max-w-xl mx-auto border-2 border-dashed border-stone-300 dark:border-stone-700 hover:border-brand-500 dark:hover:border-brand-400 bg-white dark:bg-stone-900 rounded-3xl p-8 sm:p-12 text-center cursor-pointer transition-[border-color,background-color] shadow-sm hover:shadow-md group flex flex-col items-center gap-4"
              id="protection-upload-dropzone"
            >
              <div className="w-16 h-16 rounded-2xl bg-brand-50 dark:bg-stone-800 text-brand-500 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                <ShieldAlert className="w-8 h-8 text-brand-500" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base sm:text-lg font-bold text-stone-800 dark:text-stone-200">
                  {lang === 'ar' ? 'اختر ملف PDF لتطبيق حماية المحتوى' : 'Select a PDF File for Content Protection'}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto leading-relaxed">
                  {lang === 'ar'
                    ? 'سيتم تحميل صفحات المستند كاملة بحجم الشاشة للتحكم بحجب النصوص والبيانات الحساسة بأشكال وألوان مخصصة مع محو تام للطبقات.'
                    : 'Pages will load fit to screen to redact and destroy sensitive data with customized shapes and colors.'}
                </p>
              </div>

              <div className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-bold text-xs sm:text-sm shadow-xs transition">
                <Upload className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تصفح الملفات من جهازك' : 'Browse PDF File'}</span>
              </div>

              <div className="flex items-center gap-4 text-[11px] text-stone-400 pt-2 border-t border-stone-100 dark:border-stone-800/80 w-full justify-center">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  {lang === 'ar' ? 'معالجة محلية آمنة 100%' : '100% Local & Secure'}
                </span>
                <span>•</span>
                <span>{lang === 'ar' ? 'طمس حقيقي مدمج' : 'True Flattened Redaction'}</span>
              </div>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              onClick={(e) => e.stopPropagation()}
              accept={PDF_INPUT_ACCEPT}
              className="hidden"
            />
          </div>
        )}

        {/* Active PDF Editor Workspace */}
        {file && (
          <div className="flex-1 flex flex-col items-center gap-4 w-full">
            
            {/* Secondary Floating Sub-Toolbar for Selection Actions & Zoom */}
            <div className="w-full max-w-4xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-2 px-3 flex items-center justify-between gap-3 flex-wrap shadow-xs">
              
              {/* Selected Shape Quick Properties */}
              <div className="flex items-center gap-2 flex-wrap min-h-[32px]">
                {selectedMask ? (
                  <>
                    <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      {lang === 'ar' ? 'العنصر المحدد:' : 'Selected:'}
                    </span>

                    {/* Color Swatches */}
                    <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 rounded-lg p-1">
                      {AVAILABLE_COLORS.map((c) => (
                        <button
                          key={c.color}
                          type="button"
                          onClick={() => handleChangeSelectedColor(c.color)}
                          className={`w-5 h-5 rounded-md border transition cursor-pointer flex items-center justify-center ${c.borderClass} ${
                            selectedMask.color === c.color ? 'ring-2 ring-amber-500 ring-offset-1 scale-110' : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: c.color }}
                          title={lang === 'ar' ? c.nameAr : c.nameEn}
                        >
                          {selectedMask.color === c.color && (
                            <Check className={`w-3 h-3 ${c.color === '#FFFFFF' ? 'text-stone-900' : 'text-white'}`} />
                          )}
                        </button>
                      ))}
                    </div>

                    {/* Duplicate Button */}
                    <button
                      type="button"
                      onClick={handleDuplicateSelectedMask}
                      className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                      title={lang === 'ar' ? 'مضاعفة الشكل' : 'Duplicate Shape'}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{lang === 'ar' ? 'مضاعفة' : 'Duplicate'}</span>
                    </button>

                    {/* Delete Selected Button */}
                    <button
                      type="button"
                      onClick={handleDeleteSelectedMask}
                      className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                      title={lang === 'ar' ? 'حذف الشكل المحدد' : 'Delete Selected Shape'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{lang === 'ar' ? 'حذف' : 'Delete'}</span>
                    </button>
                  </>
                ) : (
                  <div className="text-[11px] text-stone-400 dark:text-stone-500 font-medium">
                    {lang === 'ar' ? `الصفحة ${currentPage} من ${totalPages}` : `Page ${currentPage} of ${totalPages}`}
                  </div>
                )}
              </div>

              {/* Viewport Zoom & Page Controls */}
              <div className="flex items-center gap-1.5 ms-auto">
                {/* Clear Page Masks */}
                {currentList.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearCurrentPageMasks}
                    className="p-1.5 px-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-[11px] font-semibold text-stone-600 dark:text-stone-300 transition cursor-pointer"
                    title={lang === 'ar' ? 'مسح كل أقنعة هذه الصفحة' : 'Clear this page masks'}
                  >
                    {lang === 'ar' ? 'مسح أقنعة الصفحة' : 'Clear Page'}
                  </button>
                )}

                <div className="h-4 w-px bg-stone-200 dark:bg-stone-700 mx-1" />

                {/* Zoom Out */}
                <button
                  type="button"
                  onClick={() => {
                    setFitMode('custom');
                    setZoomScale((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))));
                  }}
                  className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition cursor-pointer"
                  title={lang === 'ar' ? 'تصغير' : 'Zoom Out'}
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>

                <span className="text-[11px] font-mono font-bold text-stone-600 dark:text-stone-300 min-w-[40px] text-center">
                  {Math.round(zoomScale * 100)}%
                </span>

                {/* Zoom In */}
                <button
                  type="button"
                  onClick={() => {
                    setFitMode('custom');
                    setZoomScale((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))));
                  }}
                  className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition cursor-pointer"
                  title={lang === 'ar' ? 'تكبير' : 'Zoom In'}
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>

                {/* Fit to Screen */}
                <button
                  type="button"
                  onClick={() => {
                    setFitMode('fit-screen');
                    setZoomScale(1.0);
                  }}
                  className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition cursor-pointer"
                  title={lang === 'ar' ? 'ملاءمة الشاشة' : 'Fit Screen'}
                >
                  <Maximize className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Canvas Interactive Viewport with 4-Way Panning & Scrolling */}
            <div 
              className="relative w-full flex-1 overflow-auto p-4 sm:p-6 min-h-[420px] max-h-[calc(100vh-210px)] select-none bg-stone-100/50 dark:bg-stone-950/30 rounded-2xl border border-stone-200/80 dark:border-stone-800/80 touch-pan-x touch-pan-y"
              onClick={() => setSelectedMaskId(null)}
              id="protection-canvas-viewport"
            >
              <div className="min-w-fit min-h-fit w-full h-full flex items-center justify-center m-auto">
                <div 
                  className="relative bg-white shadow-2xl rounded-sm border border-stone-300 dark:border-stone-700 transition-shadow shrink-0 m-auto"
                  style={{
                    width: canvasRef.current?.style.width || 'auto',
                    height: canvasRef.current?.style.height || 'auto',
                  }}
                  onClick={(e) => {
                    if (e.target === e.currentTarget || e.target === canvasRef.current) {
                      setSelectedMaskId(null);
                    }
                  }}
                >
                  {/* PDF Background Canvas */}
                  <canvas 
                    ref={canvasRef} 
                    className="block pointer-events-auto cursor-crosshair"
                  />

                  {/* Overlaid Redaction Shapes on Current Page */}
                  {currentList.map((mask) => {
                    const isSelected = mask.id === selectedMaskId;
                    const showMidHandles = mask.widthPct >= 10 && mask.heightPct >= 8;
                    
                    return (
                      <div
                        key={mask.id}
                        onMouseDown={(e) => handleMaskMouseDown(e, mask)}
                        onTouchStart={(e) => handleMaskMouseDown(e, mask)}
                        className={`absolute cursor-move touch-none transition-shadow ${
                          isSelected ? 'ring-2 ring-amber-500 ring-offset-1 shadow-lg z-20' : 'z-10 hover:ring-1 hover:ring-amber-400'
                        }`}
                        style={{
                          left: `${mask.xPct}%`,
                          top: `${mask.yPct}%`,
                          width: `${mask.widthPct}%`,
                          height: `${mask.heightPct}%`,
                          backgroundColor: mask.shapeType === 'triangle' ? 'transparent' : mask.color,
                          borderRadius: mask.shapeType === 'circle' ? '9999px' : '0px',
                          touchAction: 'none',
                        }}
                      >
                        {/* Triangle SVG Rendering */}
                        {mask.shapeType === 'triangle' && (
                          <svg className="w-full h-full block" viewBox="0 0 100 100" preserveAspectRatio="none">
                            <polygon points="50,0 100,100 0,100" fill={mask.color} />
                          </svg>
                        )}

                        {/* Transform Handles (Pure White with Amber Border) */}
                        {isSelected && (
                          <>
                            {/* NW Handle */}
                            <div
                              onMouseDown={(e) => handleHandleMouseDown(e, 'nw', mask)}
                              onTouchStart={(e) => handleHandleMouseDown(e, 'nw', mask)}
                              className="absolute -top-1.5 -left-1.5 w-2.5 h-2.5 bg-white border-2 border-amber-600 rounded-full cursor-nwse-resize shadow-xs z-30 touch-none after:absolute after:-inset-2.5 after:content-['']"
                            />
                            {/* NE Handle */}
                            <div
                              onMouseDown={(e) => handleHandleMouseDown(e, 'ne', mask)}
                              onTouchStart={(e) => handleHandleMouseDown(e, 'ne', mask)}
                              className="absolute -top-1.5 -right-1.5 w-2.5 h-2.5 bg-white border-2 border-amber-600 rounded-full cursor-nesw-resize shadow-xs z-30 touch-none after:absolute after:-inset-2.5 after:content-['']"
                            />
                            {/* SE Handle */}
                            <div
                              onMouseDown={(e) => handleHandleMouseDown(e, 'se', mask)}
                              onTouchStart={(e) => handleHandleMouseDown(e, 'se', mask)}
                              className="absolute -bottom-1.5 -right-1.5 w-2.5 h-2.5 bg-white border-2 border-amber-600 rounded-full cursor-nwse-resize shadow-xs z-30 touch-none after:absolute after:-inset-2.5 after:content-['']"
                            />
                            {/* SW Handle */}
                            <div
                              onMouseDown={(e) => handleHandleMouseDown(e, 'sw', mask)}
                              onTouchStart={(e) => handleHandleMouseDown(e, 'sw', mask)}
                              className="absolute -bottom-1.5 -left-1.5 w-2.5 h-2.5 bg-white border-2 border-amber-600 rounded-full cursor-nesw-resize shadow-xs z-30 touch-none after:absolute after:-inset-2.5 after:content-['']"
                            />

                            {/* Middle Side Handles - Rendered if shape is spacious enough */}
                            {showMidHandles && (
                              <>
                                {/* N Handle */}
                                <div
                                  onMouseDown={(e) => handleHandleMouseDown(e, 'n', mask)}
                                  onTouchStart={(e) => handleHandleMouseDown(e, 'n', mask)}
                                  className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-white border-2 border-amber-600 rounded-full cursor-ns-resize shadow-xs z-30 touch-none after:absolute after:-inset-2 after:content-['']"
                                />
                                {/* E Handle */}
                                <div
                                  onMouseDown={(e) => handleHandleMouseDown(e, 'e', mask)}
                                  onTouchStart={(e) => handleHandleMouseDown(e, 'e', mask)}
                                  className="absolute top-1/2 -translate-y-1/2 -right-1.5 w-2.5 h-2.5 bg-white border-2 border-amber-600 rounded-full cursor-ew-resize shadow-xs z-30 touch-none after:absolute after:-inset-2 after:content-['']"
                                />
                                {/* S Handle */}
                                <div
                                  onMouseDown={(e) => handleHandleMouseDown(e, 's', mask)}
                                  onTouchStart={(e) => handleHandleMouseDown(e, 's', mask)}
                                  className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-white border-2 border-amber-600 rounded-full cursor-ns-resize shadow-xs z-30 touch-none after:absolute after:-inset-2 after:content-['']"
                                />
                                {/* W Handle */}
                                <div
                                  onMouseDown={(e) => handleHandleMouseDown(e, 'w', mask)}
                                  onTouchStart={(e) => handleHandleMouseDown(e, 'w', mask)}
                                  className="absolute top-1/2 -translate-y-1/2 -left-1.5 w-2.5 h-2.5 bg-white border-2 border-amber-600 rounded-full cursor-ew-resize shadow-xs z-30 touch-none after:absolute after:-inset-2 after:content-['']"
                                />
                              </>
                            )}

                            {/* Mini Shape Floating Toolbar: Copy & Save Preset Buttons */}
                            <div
                              className={`absolute ${
                                mask.yPct < 10 ? 'top-full mt-2' : '-top-8'
                              } start-0 flex items-center gap-1 bg-stone-900/95 text-white rounded-lg p-1 shadow-lg border border-stone-700/80 z-40 touch-none select-none pointer-events-auto`}
                              onMouseDown={(e) => e.stopPropagation()}
                              onTouchStart={(e) => e.stopPropagation()}
                              onClick={(e) => e.stopPropagation()}
                            >
                              {/* 1. Copy / Duplicate on same page */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDuplicateMask(mask);
                                }}
                                title={lang === 'ar' ? 'نسخ هذا الشكل في الصفحة' : 'Duplicate shape on page'}
                                className="w-5.5 h-5.5 flex items-center justify-center rounded-md hover:bg-stone-700 active:scale-90 text-stone-200 hover:text-white transition cursor-pointer"
                                id={`btn-copy-shape-${mask.id}`}
                              >
                                <Copy className="w-3 h-3" />
                              </button>

                              {/* 2. Save Preset for Quick Use across files */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSaveShapePreset(mask);
                                }}
                                title={lang === 'ar' ? 'حفظ هذا الشكل للاستخدام السريع' : 'Save shape for quick use'}
                                className="w-5.5 h-5.5 flex items-center justify-center rounded-md hover:bg-stone-700 active:scale-90 text-amber-400 hover:text-amber-300 transition cursor-pointer"
                                id={`btn-save-shape-preset-${mask.id}`}
                              >
                                <Bookmark className="w-3 h-3 fill-amber-400/20" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

          </div>
        )}

      </main>

      {/* ========================================================================= */}
      {/* FLOATING MODAL: إضافة حماية (Add Protection Shape & Color Selector)       */}
      {/* ========================================================================= */}
      {showAddModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4 animate-fade-in"
          id="add-protection-modal-overlay"
          onClick={() => setShowAddModal(false)}
        >
          <div 
            className="w-full max-w-md bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 shadow-2xl space-y-6 relative animate-scale-in"
            id="add-protection-modal-card"
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-stone-100 dark:bg-stone-800 text-brand-500 flex items-center justify-center font-bold">
                  <ShieldAlert className="w-5 h-5 text-brand-500" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    {lang === 'ar' ? 'إضافة حماية جديدة' : 'Add Protection'}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {lang === 'ar' ? 'اختر الشكل واللون لحجب ومحو البيانات الحساسة:' : 'Select shape and color to cover sensitive data:'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1. Shape Selection (الشكل: مستطيل، مربع، دائرة، مثلث) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                {lang === 'ar' ? 'الشكل (Shape):' : 'Shape:'}
              </label>
              <div className="grid grid-cols-4 gap-2">
                {AVAILABLE_SHAPES.map((s) => {
                  const Icon = s.icon;
                  const isSelected = modalShape === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setModalShape(s.id)}
                      className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition cursor-pointer text-center ${
                        isSelected
                          ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-500 text-amber-700 dark:text-amber-300 ring-2 ring-amber-500/20 font-bold'
                          : 'border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800/60 text-stone-600 dark:text-stone-400'
                      }`}
                    >
                      <Icon className="w-6 h-6" />
                      <span className="text-[11px]">{lang === 'ar' ? s.nameAr : s.nameEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Color Selection (اللون: أسود، أبيض، رمادي، أحمر) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-stone-700 dark:text-stone-300 block">
                {lang === 'ar' ? 'اللون (Color):' : 'Color:'}
              </label>
              <div className="grid grid-cols-4 gap-2">
                {AVAILABLE_COLORS.map((c) => {
                  const isSelected = modalColor === c.color;
                  return (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() => setModalColor(c.color)}
                      className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1.5 transition cursor-pointer ${
                        isSelected
                          ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 ring-2 ring-amber-500/20 font-bold text-amber-700 dark:text-amber-300'
                          : 'border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800/60 text-stone-600 dark:text-stone-400'
                      }`}
                    >
                      <div 
                        className={`w-7 h-7 rounded-xl border flex items-center justify-center shadow-2xs ${c.borderClass}`}
                        style={{ backgroundColor: c.color }}
                      >
                        {isSelected && (
                          <Check className={`w-4 h-4 ${c.color === '#FFFFFF' ? 'text-stone-900' : 'text-white'}`} />
                        )}
                      </div>
                      <span className="text-[11px]">{lang === 'ar' ? c.nameAr : c.nameEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Preview Box */}
            <div className="p-4 rounded-2xl bg-stone-100 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700/60 flex items-center justify-center min-h-[70px]">
              <div
                className="transition-all shadow-xs"
                style={{
                  width: modalShape === 'rectangle' ? '90px' : modalShape === 'square' ? '50px' : modalShape === 'circle' ? '50px' : '60px',
                  height: modalShape === 'rectangle' ? '36px' : modalShape === 'square' ? '50px' : modalShape === 'circle' ? '50px' : '50px',
                  backgroundColor: modalShape === 'triangle' ? 'transparent' : modalColor,
                  borderRadius: modalShape === 'circle' ? '9999px' : '0px',
                  border: modalColor === '#FFFFFF' ? '1px solid #d6d3d1' : 'none',
                }}
              >
                {modalShape === 'triangle' && (
                  <svg className="w-full h-full block" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <polygon points="50,0 100,100 0,100" fill={modalColor} stroke={modalColor === '#FFFFFF' ? '#d6d3d1' : 'none'} />
                  </svg>
                )}
              </div>
            </div>

            {/* 3. Action Buttons at Bottom: إضافة / رجوع */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-5 py-2 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-300 transition cursor-pointer"
                id="modal-btn-cancel"
              >
                {lang === 'ar' ? 'رجوع' : 'Cancel'}
              </button>

              <button
                type="button"
                onClick={handleAddMask}
                className="px-6 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition cursor-pointer shadow-sm flex items-center gap-1.5"
                id="modal-btn-add"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>{lang === 'ar' ? 'إضافة' : 'Add'}</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* FLOATING MODAL: الأشكال المحفوظة للاستخدام السريع (Saved Shapes Modal)        */}
      {/* ========================================================================= */}
      {showSavedShapesModal && savedShapes.length > 0 && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4 animate-fade-in"
          id="saved-shapes-modal-overlay"
          onClick={() => setShowSavedShapesModal(false)}
        >
          <div 
            className="w-full max-w-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5 relative animate-scale-in max-h-[90vh] flex flex-col"
            id="saved-shapes-modal-card"
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3.5 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                  <Bookmark className="w-5 h-5 fill-amber-500/20" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                      {lang === 'ar' ? 'الأشكال المحفوظة للاستخدام السريع' : 'Saved Shapes for Quick Use'}
                    </h3>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 font-bold">
                      {savedShapes.length}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {lang === 'ar'
                      ? 'انقر على أي شكل لإدراجه فوراً في الصفحة الحالية:'
                      : 'Click any shape to instantly insert it into the current page:'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSavedShapesModal(false)}
                className="p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Bulk Selection & Actions Bar */}
            <div className="flex items-center justify-between gap-2 text-xs flex-wrap shrink-0 bg-stone-50 dark:bg-stone-800/50 p-2.5 rounded-2xl border border-stone-200/80 dark:border-stone-700/60">
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 font-medium text-stone-700 dark:text-stone-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={savedShapes.length > 0 && selectedSavedIds.length === savedShapes.length}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedSavedIds(savedShapes.map((s) => s.id));
                      } else {
                        setSelectedSavedIds([]);
                      }
                    }}
                    className="rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                  />
                  <span>{lang === 'ar' ? 'تحديد الكل' : 'Select All'}</span>
                </label>

                {selectedSavedIds.length > 0 && (
                  <span className="text-stone-400 dark:text-stone-500 text-[11px]">
                    ({selectedSavedIds.length} {lang === 'ar' ? 'محدد' : 'selected'})
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedSavedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteSelectedSavedShapes}
                    className="px-3 py-1 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 font-bold transition cursor-pointer flex items-center gap-1 text-xs"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{lang === 'ar' ? `حذف المحدد (${selectedSavedIds.length})` : `Delete Selected (${selectedSavedIds.length})`}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleClearAllSavedShapes}
                  className="text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 text-xs font-medium hover:underline transition cursor-pointer"
                >
                  {lang === 'ar' ? 'مسح الكل' : 'Clear All'}
                </button>
              </div>
            </div>

            {/* Max Limit Warning (Only shown if at 25 limit) */}
            {savedShapes.length >= 25 && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {lang === 'ar'
                    ? 'وصلت إلى الحد الأقصى للأشكال المحفوظة (25 شكلاً). يرجى حذف بعض الأشكال لإضافة أشكال جديدة.'
                    : 'You reached the maximum limit of saved shapes (25 shapes). Please delete some to add new ones.'}
                </span>
              </div>
            )}

            {/* Saved Shapes Grid List */}
            <div className="flex-1 overflow-y-auto min-h-[180px] max-h-[380px] pr-1 space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {savedShapes.map((shape) => {
                  const isChecked = selectedSavedIds.includes(shape.id);
                  const shapeDef = AVAILABLE_SHAPES.find((s) => s.id === shape.shapeType);
                  const colorDef = AVAILABLE_COLORS.find((c) => c.color === shape.color);

                  return (
                    <div
                      key={shape.id}
                      className={`relative group p-3 rounded-2xl border transition-all flex flex-col items-center justify-between gap-2.5 select-none ${
                        isChecked
                          ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/40 ring-1 ring-amber-500'
                          : 'border-stone-200 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-500/50 bg-white dark:bg-stone-800/60 hover:shadow-xs'
                      }`}
                    >
                      {/* Checkbox for Multi-Select (Top Start) */}
                      <div className="absolute top-2 start-2 z-10">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            e.stopPropagation();
                            if (e.target.checked) {
                              setSelectedSavedIds((prev) => [...prev, shape.id]);
                            } else {
                              setSelectedSavedIds((prev) => prev.filter((i) => i !== shape.id));
                            }
                          }}
                          className="rounded border-stone-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                        />
                      </div>

                      {/* Delete Individual Button (Top End) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSavedShape(shape.id);
                        }}
                        title={lang === 'ar' ? 'حذف هذا الشكل' : 'Delete shape'}
                        className="absolute top-2 end-2 p-1 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 transition cursor-pointer z-10 opacity-70 group-hover:opacity-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      {/* Clickable Card Body: Applies to Current Page */}
                      <div
                        onClick={() => handleApplySavedShape(shape)}
                        className="w-full flex-1 flex flex-col items-center justify-center pt-5 pb-1 cursor-pointer"
                      >
                        {/* Shape Preview Graphic */}
                        <div className="w-20 h-12 flex items-center justify-center">
                          <div
                            className="shadow-2xs transition-transform group-hover:scale-105"
                            style={{
                              width: shape.shapeType === 'rectangle' ? '46px' : shape.shapeType === 'triangle' ? '36px' : '32px',
                              height: shape.shapeType === 'rectangle' ? '22px' : '32px',
                              backgroundColor: shape.shapeType === 'triangle' ? 'transparent' : shape.color,
                              borderRadius: shape.shapeType === 'circle' ? '9999px' : '0px',
                              border: shape.color === '#FFFFFF' ? '1px solid #d6d3d1' : 'none',
                            }}
                          >
                            {shape.shapeType === 'triangle' && (
                              <svg className="w-full h-full block" viewBox="0 0 100 100" preserveAspectRatio="none">
                                <polygon points="50,0 100,100 0,100" fill={shape.color} stroke={shape.color === '#FFFFFF' ? '#d6d3d1' : 'none'} />
                              </svg>
                            )}
                          </div>
                        </div>

                        {/* Shape Name & Color Label */}
                        <div className="text-center mt-1">
                          <p className="text-[11px] font-bold text-stone-700 dark:text-stone-200">
                            {lang === 'ar' ? (shapeDef?.nameAr || 'شكل') : (shapeDef?.nameEn || 'Shape')}
                          </p>
                          <p className="text-[10px] text-stone-400 dark:text-stone-500">
                            {lang === 'ar' ? (colorDef?.nameAr || '') : (colorDef?.nameEn || '')}
                          </p>
                        </div>
                      </div>

                      {/* Quick Add Button */}
                      <button
                        type="button"
                        onClick={() => handleApplySavedShape(shape)}
                        className="w-full py-1 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 text-[11px] font-bold transition cursor-pointer flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{lang === 'ar' ? 'إدراج للصفحة' : 'Insert to Page'}</span>
                      </button>

                    </div>
                  );
                })}
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800 shrink-0">
              <button
                type="button"
                onClick={() => setShowSavedShapesModal(false)}
                className="px-5 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300 transition cursor-pointer"
              >
                {lang === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* FLOATING TOAST NOTIFICATION                                               */}
      {/* ========================================================================= */}
      {toastMsg && (
        <div 
          className="fixed bottom-6 start-1/2 -translate-x-1/2 z-50 max-w-md w-auto px-4 py-2.5 rounded-2xl shadow-xl border backdrop-blur-md flex items-center gap-2.5 animate-slide-up text-xs font-bold"
          style={{
            backgroundColor: toastMsg.type === 'warn' ? 'rgba(245, 158, 11, 0.95)' : toastMsg.type === 'info' ? 'rgba(30, 41, 59, 0.95)' : 'rgba(22, 101, 52, 0.95)',
            color: '#FFFFFF',
            borderColor: toastMsg.type === 'warn' ? '#d97706' : toastMsg.type === 'info' ? '#334155' : '#15803d',
          }}
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          {toastMsg.type === 'warn' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-200" />
          ) : toastMsg.type === 'info' ? (
            <Bookmark className="w-4 h-4 shrink-0 text-stone-300" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-200" />
          )}
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* EXPORT SUCCESS RESULT MODAL                                               */}
      {/* ========================================================================= */}
      {exportResult && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4 animate-fade-in"
          onClick={() => setExportResult(null)}
        >
          <div 
            className="w-full max-w-md bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 shadow-2xl space-y-5 text-center relative animate-scale-in"
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
          >
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                {lang === 'ar' ? 'تمت حماية وتصدير المستند بنجاح!' : 'PDF Protected & Exported Successfully!'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed max-w-sm mx-auto">
                {lang === 'ar'
                  ? 'تم محو النصوص والصور تحت مناطق الحماية نهائياً ودمج الأشكال في طبقات الملف لحماية قصوى لا يمكن استرجاعها.'
                  : 'Sensitive data has been permanently destroyed and flattened into the PDF raster layer for maximum security.'}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/60 text-xs flex items-center justify-between text-stone-600 dark:text-stone-300">
              <div className="flex items-center gap-2 truncate">
                <FileText className="w-4 h-4 text-stone-400 shrink-0" />
                <span className="truncate font-semibold">{exportResult.fileName}</span>
              </div>
              <span className="font-bold shrink-0">{exportResult.fileSize}</span>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExportResult(null)}
                className="flex-1 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-300 transition cursor-pointer"
              >
                {lang === 'ar' ? 'إغلاق' : 'Close'}
              </button>

              <button
                type="button"
                onClick={handleDownloadResult}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer shadow-sm flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>{lang === 'ar' ? 'تحميل الملف المحمي' : 'Download Protected PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
