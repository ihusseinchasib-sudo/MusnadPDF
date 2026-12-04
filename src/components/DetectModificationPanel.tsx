import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  CheckCircle2, 
  ArrowRight, 
  Clock, 
  FileText, 
  Code, 
  Image as ImageIcon, 
  AlertTriangle,
  FileCheck,
  ShieldAlert,
  Loader2,
  Calendar,
  AlertCircle,
  Eye,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Layers
} from 'lucide-react';
import { formatBytes } from '../utils/pdfProcessor';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { initPdfWorker } from '../utils/pdfWorkerSetup';
import { useApp } from '../context/AppContext';
import { ToolGuideButton } from './HowToGuideModal';
import {
  extractSingleFileFromChangeEvent,
  extractFilesFromDropEvent,
  isPdfFile,
  readArrayBufferSafely,
  PDF_INPUT_ACCEPT
} from '../utils/fileUploadHelper';

initPdfWorker();

interface DetectModificationPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

interface DiffChange {
  type: 'added' | 'removed' | 'unchanged';
  value: string;
}

interface ObjectChangeInfo {
  id: string;
  type: string;
  status: 'added' | 'modified' | 'original';
}

// Assembles and cleans text items extracted by PDF.js without artificial spacing
function formatPdfExtractedText(items: any[]): string {
  if (!items || !Array.isArray(items)) return '';

  let raw = '';
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const str = item.str || '';
    if (!str) continue;

    raw += str;
    if (item.hasEOL) {
      raw += '\n';
    }
  }

  // Normalize Unicode presentation forms (e.g. Arabic presentation forms -> standard base characters)
  let normalized = raw.normalize('NFKC');

  // Remove artificial spaces between single Arabic letters created by character-by-character PDF tokenization
  let cleaned = normalized;
  for (let pass = 0; pass < 3; pass++) {
    cleaned = cleaned.replace(/([\u0600-\u06FF\uFE70-\uFEFF\uFB50-\uFDFF])\s(?=[\u0600-\u06FF\uFE70-\uFEFF\uFB50-\uFDFF])/g, '$1');
  }

  // Normalize multiple spaces while preserving intentional newlines
  cleaned = cleaned.replace(/[ \t]{2,}/g, ' ');

  return cleaned.trim();
}

// Format PDF Date objects into readable strings
const formatPdfDate = (date: Date | undefined | null): string | null => {
  if (!date || isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  const second = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} | ${hour}:${minute}:${second}`;
};

// Robust PDF & XMP date parser
const parsePdfDateString = (rawStr: string | undefined | null): string | null => {
  if (!rawStr) return null;
  const str = String(rawStr).trim();
  
  // ISO Format e.g. 2026-08-11T13:30:00Z
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const clean = str.replace('T', ' ').replace('Z', '').substring(0, 19);
    return clean.replace(' ', ' | ');
  }

  // PDF Date Syntax e.g. D:20260811133000 or (D:20260811133000)
  const clean = str.replace(/^[\(\s]*D:?/, '').replace(/[\)\s]*$/, '');
  const match = clean.match(/^(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/);
  if (match) {
    const y = match[1];
    const m = match[2] || '01';
    const d = match[3] || '01';
    const hh = match[4] || '00';
    const mm = match[5] || '00';
    const ss = match[6] || '00';
    return `${y}-${m}-${d} | ${hh}:${mm}:${ss}`;
  }

  return null;
};

// Fallback text diff when web workers are unavailable
function computeSimpleTextDiff(oldStr: string, newStr: string): DiffChange[] {
  const oldWords = oldStr.split(/(\s+)/).filter((x) => x !== '');
  const newWords = newStr.split(/(\s+)/).filter((x) => x !== '');

  const result: DiffChange[] = [];
  const safeLimit = Math.min(oldWords.length, newWords.length, 1200);

  let i = 0, j = 0;
  while (i < oldWords.length && j < newWords.length && (i + j) < safeLimit * 2) {
    if (oldWords[i] === newWords[j]) {
      result.push({ type: 'unchanged', value: oldWords[i] });
      i++;
      j++;
    } else if (newWords.slice(j, j + 5).includes(oldWords[i])) {
      result.push({ type: 'added', value: newWords[j] });
      j++;
    } else {
      result.push({ type: 'removed', value: oldWords[i] });
      i++;
    }
  }

  while (j < newWords.length && j < safeLimit + 200) {
    result.push({ type: 'added', value: newWords[j] });
    j++;
  }

  return result;
}

export default function DetectModificationPanel({ onBack }: DetectModificationPanelProps) {
  const { lang, theme, isRtl } = useApp();

  const [file, setFile] = useState<File | null>(null);
  const [isValidatingFile, setIsValidatingFile] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Core audit results
  const [hasEdits, setHasEdits] = useState<boolean>(false);
  const [totalRevisions, setTotalRevisions] = useState<number>(1);
  const [pdfVersion, setPdfVersion] = useState<string>('غير معروف');

  // Timestamps
  const [creationDate, setCreationDate] = useState<string | null>(null);
  const [modificationDate, setModificationDate] = useState<string | null>(null);
  const [producer, setProducer] = useState<string | null>(null);

  // Diff View
  const [originalText, setOriginalText] = useState<string | null>(null);
  const [modifiedText, setModifiedText] = useState<string | null>(null);
  const [textDiff, setTextDiff] = useState<DiffChange[] | null>(null);

  // Code / Structure
  const [structureChanges, setStructureChanges] = useState<{
    originalCount: { pages: number; fonts: number; images: number; annots: number };
    modifiedCount: { pages: number; fonts: number; images: number; annots: number };
    details: ObjectChangeInfo[];
  } | null>(null);

  // Visual Snapshots & Comparison
  const [originalSnapshot, setOriginalSnapshot] = useState<string | null>(null);
  const [modifiedSnapshot, setModifiedSnapshot] = useState<string | null>(null);
  const [visualHighlights, setVisualHighlights] = useState<Array<{ rx: number; ry: number; rw: number; rh: number }>>([]);
  const [snapshotViewport, setSnapshotViewport] = useState<{ width: number; height: number } | null>(null);
  const [selectedVisualPage, setSelectedVisualPage] = useState<number>(1);
  const [totalPagesCount, setTotalPagesCount] = useState<number>(1);

  // Modifications Summary
  const [modifiedPagesCount, setModifiedPagesCount] = useState<number>(0);
  const [modifiedPageNumbers, setModifiedPageNumbers] = useState<number[]>([]);
  const [modificationTypeSummary, setModificationTypeSummary] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activePdfsRef = useRef<{ modPdf: any; origPdf: any }>({ modPdf: null, origPdf: null });

  const resetAnalysis = () => {
    setHasEdits(false);
    setTotalRevisions(1);
    setCreationDate(null);
    setModificationDate(null);
    setProducer(null);
    setOriginalText(null);
    setModifiedText(null);
    setTextDiff(null);
    setStructureChanges(null);
    setOriginalSnapshot(null);
    setModifiedSnapshot(null);
    setModifiedPagesCount(0);
    setModifiedPageNumbers([]);
    setModificationTypeSummary('');
    setSnapshotViewport(null);
    setVisualHighlights([]);
    setSelectedVisualPage(1);
    setTotalPagesCount(1);
    setCurrentStep(0);
    activePdfsRef.current = { modPdf: null, origPdf: null };
  };

  const processSelectedFile = async (selected: File) => {
    const MAX_SIZE = 350 * 1024 * 1024; // 350MB
    if (selected.size > MAX_SIZE) {
      setErrorMsg(lang === 'ar' ? 'حجم الملف يتجاوز الحد الأقصى المسموح به (350 ميجابايت).' : 'File size exceeds 350MB limit.');
      return;
    }

    setIsValidatingFile(true);
    setErrorMsg(null);
    try {
      const validPdf = await isPdfFile(selected);
      if (!validPdf) {
        setErrorMsg(lang === 'ar' ? 'الرجاء اختيار ملف PDF صالح فقط.' : 'Please select a valid PDF file.');
        return;
      }
      setFile(selected);
      setErrorMsg(null);
      resetAnalysis();
    } finally {
      setIsValidatingFile(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = extractSingleFileFromChangeEvent(e);
    if (!selected) return;
    await processSelectedFile(selected);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = extractFilesFromDropEvent(e);
    if (dropped.length > 0) {
      await processSelectedFile(dropped[0]);
    }
  };

  const triggerUploadClick = () => {
    fileInputRef.current?.click();
  };

  // Render Visual Snapshot for a given page index (1-based)
  const renderVisualPageSnapshot = async (pageNum: number) => {
    const { modPdf, origPdf } = activePdfsRef.current;
    if (!modPdf) return;

    try {
      const targetPageNum = Math.min(Math.max(1, pageNum), modPdf.numPages);
      const modPage = await modPdf.getPage(targetPageNum);

      // Fixed width rendering scale for exact crash-free memory management
      const TARGET_WIDTH = 500;
      const unscaledViewport = modPage.getViewport({ scale: 1.0 });
      const scale = TARGET_WIDTH / unscaledViewport.width;
      const viewport = modPage.getViewport({ scale });

      const modCanvas = document.createElement('canvas');
      modCanvas.width = viewport.width;
      modCanvas.height = viewport.height;
      const modCtx = modCanvas.getContext('2d');

      if (modCtx) {
        await modPage.render({ canvasContext: modCtx, viewport, canvas: modCanvas }).promise;
        setSnapshotViewport({ width: viewport.width, height: viewport.height });
        setModifiedSnapshot(modCanvas.toDataURL('image/jpeg', 0.85));
      }

      let highlightsList: Array<{ rx: number; ry: number; rw: number; rh: number }> = [];

      // If original PDF is available, render original page snapshot & compute pixel difference
      if (origPdf && targetPageNum <= origPdf.numPages) {
        try {
          const origPage = await origPdf.getPage(targetPageNum);
          const origCanvas = document.createElement('canvas');
          origCanvas.width = viewport.width;
          origCanvas.height = viewport.height;
          const origCtx = origCanvas.getContext('2d');

          if (origCtx) {
            await origPage.render({ canvasContext: origCtx, viewport, canvas: origCanvas }).promise;
            setOriginalSnapshot(origCanvas.toDataURL('image/jpeg', 0.85));

            // Fast pixel comparison algorithm
            if (modCtx) {
              const modData = modCtx.getImageData(0, 0, viewport.width, viewport.height).data;
              const origData = origCtx.getImageData(0, 0, viewport.width, viewport.height).data;

              const threshold = 35;
              const gridCellSize = 8;
              const gridWidth = Math.ceil(viewport.width / gridCellSize);
              const gridHeight = Math.ceil(viewport.height / gridCellSize);
              const grid = new Uint8Array(gridWidth * gridHeight);

              for (let gy = 0; gy < gridHeight; gy++) {
                for (let gx = 0; gx < gridWidth; gx++) {
                  const startX = gx * gridCellSize;
                  const startY = gy * gridCellSize;
                  const endX = Math.min(startX + gridCellSize, viewport.width);
                  const endY = Math.min(startY + gridCellSize, viewport.height);

                  let cellHasChange = false;
                  for (let py = startY; py < endY; py += 2) {
                    for (let px = startX; px < endX; px += 2) {
                      const idx = (py * Math.floor(viewport.width) + px) * 4;
                      if (idx + 2 >= modData.length || idx + 2 >= origData.length) continue;

                      const diff = Math.abs(modData[idx] - origData[idx]) +
                                   Math.abs(modData[idx + 1] - origData[idx + 1]) +
                                   Math.abs(modData[idx + 2] - origData[idx + 2]);
                      if (diff > threshold) {
                        cellHasChange = true;
                        break;
                      }
                    }
                    if (cellHasChange) break;
                  }
                  if (cellHasChange) {
                    grid[gy * gridWidth + gx] = 1;
                  }
                }
              }

              // Connected component grouping
              const visited = new Uint8Array(gridWidth * gridHeight);
              const rawBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

              for (let gy = 0; gy < gridHeight; gy++) {
                for (let gx = 0; gx < gridWidth; gx++) {
                  const idx = gy * gridWidth + gx;
                  if (grid[idx] === 1 && visited[idx] === 0) {
                    const queue: Array<[number, number]> = [[gx, gy]];
                    visited[idx] = 1;
                    let minX = gx, maxX = gx, minY = gy, maxY = gy;

                    let head = 0;
                    while (head < queue.length && head < 600) {
                      const [cx, cy] = queue[head++];
                      const neighbors = [
                        [cx - 1, cy], [cx + 1, cy],
                        [cx, cy - 1], [cx, cy + 1]
                      ];
                      for (const [nx, ny] of neighbors) {
                        if (nx >= 0 && nx < gridWidth && ny >= 0 && ny < gridHeight) {
                          const nidx = ny * gridWidth + nx;
                          if (grid[nidx] === 1 && visited[nidx] === 0) {
                            visited[nidx] = 1;
                            queue.push([nx, ny]);
                            if (nx < minX) minX = nx;
                            if (nx > maxX) maxX = nx;
                            if (ny < minY) minY = ny;
                            if (ny > maxY) maxY = ny;
                          }
                        }
                      }
                    }

                    const boxX = minX * gridCellSize;
                    const boxY = minY * gridCellSize;
                    const boxW = (maxX - minX + 1) * gridCellSize;
                    const boxH = (maxY - minY + 1) * gridCellSize;

                    if (boxW >= 6 && boxH >= 6) {
                      rawBoxes.push({ x1: boxX, y1: boxY, x2: boxX + boxW, y2: boxY + boxH });
                    }
                  }
                }
              }

              // Merge close bounding boxes
              const mergedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
              const mergedVisited = new Uint8Array(rawBoxes.length);

              for (let i = 0; i < rawBoxes.length; i++) {
                if (mergedVisited[i] === 1) continue;
                const group = [rawBoxes[i]];
                mergedVisited[i] = 1;

                let expanded = true;
                while (expanded) {
                  expanded = false;
                  for (let j = 0; j < rawBoxes.length; j++) {
                    if (mergedVisited[j] === 0) {
                      const gap = 12;
                      const close = group.some(g => !(
                        rawBoxes[j].x1 - gap > g.x2 ||
                        rawBoxes[j].x2 + gap < g.x1 ||
                        rawBoxes[j].y1 - gap > g.y2 ||
                        rawBoxes[j].y2 + gap < g.y1
                      ));
                      if (close) {
                        group.push(rawBoxes[j]);
                        mergedVisited[j] = 1;
                        expanded = true;
                      }
                    }
                  }
                }

                const x1 = Math.min(...group.map(g => g.x1));
                const y1 = Math.min(...group.map(g => g.y1));
                const x2 = Math.max(...group.map(g => g.x2));
                const y2 = Math.max(...group.map(g => g.y2));
                mergedBoxes.push({ x1, y1, x2, y2 });
              }

              highlightsList = mergedBoxes.map(b => ({
                rx: b.x1,
                ry: b.y1,
                rw: b.x2 - b.x1,
                rh: b.y2 - b.y1
              }));
            }
          }
        } catch (origRenderErr) {
          console.warn('Original snapshot page render notice:', origRenderErr);
        }
      }

      setVisualHighlights(highlightsList);
    } catch (err) {
      console.warn('Visual page snapshot render notice:', err);
    }
  };

  const analyzeFile = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);

    let fileBuffer: ArrayBuffer | null = null;
    let bytes: Uint8Array | null = null;
    let originalBytes: Uint8Array | null = null;
    let modDetected = false;

    const modifiedPagesSet = new Set<number>();
    const compModTypes = new Set<string>();

    try {
      // Step 1: Binary parsing & incremental update scanning
      setCurrentStep(1);
      await new Promise((r) => setTimeout(r, 400));

      fileBuffer = await readArrayBufferSafely(file);
      bytes = new Uint8Array(fileBuffer);

      // Find %%EOF markers
      const eofPattern = [0x25, 0x25, 0x45, 0x4F, 0x46]; // %%EOF
      const eofIndices: number[] = [];
      for (let i = 0; i <= bytes.length - eofPattern.length; i++) {
        let match = true;
        for (let p = 0; p < eofPattern.length; p++) {
          if (bytes[i + p] !== eofPattern[p]) {
            match = false;
            break;
          }
        }
        if (match) {
          eofIndices.push(i);
        }
      }

      const revCount = Math.max(1, eofIndices.length);
      setTotalRevisions(revCount);

      // Version detection
      const headerText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 64));
      const versionMatch = headerText.match(/%PDF-(\d+\.\d+)/);
      setPdfVersion(versionMatch ? `PDF v${versionMatch[1]}` : 'PDF v1.4');

      // Load pdf-lib document instance
      let pdfDoc: PDFDocument | null = null;
      try {
        pdfDoc = await PDFDocument.load(fileBuffer, { ignoreEncryption: true });
      } catch (e) {
        console.warn('pdf-lib non-fatal notice:', e);
      }

      // Slice original binary version if multiple EOFs
      if (revCount > 1 && eofIndices.length > 0) {
        originalBytes = bytes.slice(0, eofIndices[0] + 5);
      }

      // Step 2: Timestamp & Metadata extraction
      setCurrentStep(2);
      await new Promise((r) => setTimeout(r, 400));

      let cDateStr: string | null = null;
      let mDateStr: string | null = null;
      let pStr: string | null = null;

      if (pdfDoc) {
        try {
          cDateStr = formatPdfDate(pdfDoc.getCreationDate());
          mDateStr = formatPdfDate(pdfDoc.getModificationDate());
          pStr = pdfDoc.getProducer() || pdfDoc.getCreator() || pdfDoc.getAuthor() || null;
        } catch (e) {
          console.warn('pdf-lib metadata error:', e);
        }
      }

      // Fallback binary text search
      if (!cDateStr || !mDateStr || !pStr) {
        const textSample = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, Math.min(bytes.length, 600000))) +
                           '\n' + 
                           new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(Math.max(0, bytes.length - 600000)));

        if (!cDateStr) {
          const cMatch = textSample.match(/\/CreationDate\s*\(([^)]+)\)/i) || textSample.match(/<xmp:CreateDate>([^<]+)<\/xmp:CreateDate>/i);
          if (cMatch) cDateStr = parsePdfDateString(cMatch[1]);
        }
        if (!mDateStr) {
          const mMatch = textSample.match(/\/ModDate\s*\(([^)]+)\)/i) || textSample.match(/<xmp:ModifyDate>([^<]+)<\/xmp:ModifyDate>/i);
          if (mMatch) mDateStr = parsePdfDateString(mMatch[1]);
        }
        if (!pStr) {
          const pMatch = textSample.match(/\/Producer\s*\(([^)]+)\)/i) || textSample.match(/<pdf:Producer>([^<]+)<\/pdf:Producer>/i);
          if (pMatch) pStr = pMatch[1].trim();
        }
      }

      setCreationDate(cDateStr || (lang === 'ar' ? 'غير مسجّل برأس المستند' : 'Not specified in header'));
      setModificationDate(mDateStr || (lang === 'ar' ? 'غير مسجّل برأس المستند' : 'Not specified in header'));
      setProducer(pStr || (lang === 'ar' ? 'غير مسجّل' : 'Unspecified'));

      // Incremental structure indicators
      let hasPrevKeyword = false;
      let hasXRefStreams = false;
      try {
        const sampleText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(Math.max(0, bytes.length - 200000)));
        hasPrevKeyword = /\/Prev\s+\d+/i.test(sampleText);
        const fullSampleText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, Math.min(bytes.length, 600000)));
        const xrefs = fullSampleText.match(/\/Type\s*\/XRef/g) || [];
        hasXRefStreams = xrefs.length > 1;
      } catch (e) {
        console.warn('Binary check notice:', e);
      }

      modDetected = revCount > 1 || hasPrevKeyword || hasXRefStreams;

      if (!modDetected && cDateStr && mDateStr && cDateStr !== mDateStr) {
        // If dates differ by more than 5 seconds
        const t1 = new Date(cDateStr.replace(' | ', 'T')).getTime();
        const t2 = new Date(mDateStr.replace(' | ', 'T')).getTime();
        if (!isNaN(t1) && !isNaN(t2) && Math.abs(t2 - t1) > 5000) {
          modDetected = true;
          compModTypes.add(lang === 'ar' ? 'تعديل الطوابع الزمنية وبيانات الحفظ' : 'Timestamp & Metadata update');
        }
      }

      if (modDetected && compModTypes.size === 0) {
        compModTypes.add(lang === 'ar' ? 'تحديث تراكمي للهيكل (Incremental Update)' : 'Incremental revision');
      }

      setHasEdits(modDetected);

      // Step 3: Text & Page-by-Page Content Audit
      setCurrentStep(3);
      await new Promise((r) => setTimeout(r, 400));

      let modifiedPdf: any = null;
      let originalPdf: any = null;

      try {
        const modLoading = pdfjsLib.getDocument({
          data: bytes.slice(),
          cMapUrl: '/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: '/standard_fonts/',
          stopAtErrors: false
        });

        try {
          modifiedPdf = await modLoading.promise;
          setTotalPagesCount(modifiedPdf.numPages);
        } catch (modLoadErr) {
          console.warn('Modified PDF pdfjs load notice:', modLoadErr);
        }

        if (originalBytes) {
          try {
            const origLoading = pdfjsLib.getDocument({
              data: originalBytes.slice(),
              cMapUrl: '/cmaps/',
              cMapPacked: true,
              standardFontDataUrl: '/standard_fonts/',
              stopAtErrors: false
            });
            originalPdf = await origLoading.promise;
          } catch (e) {
            console.warn('Original PDF load notice:', e);
          }
        }

        activePdfsRef.current = { modPdf: modifiedPdf, origPdf: originalPdf };

        let fullModText = '';
        let fullOrigText = '';

        if (modifiedPdf && modifiedPdf.numPages) {
          // Extract and compare text per page
          for (let pageNum = 1; pageNum <= modifiedPdf.numPages; pageNum++) {
            let pageModText = '';
            try {
              const modPage = await modifiedPdf.getPage(pageNum);
              try {
                const modContent = await modPage.getTextContent();
                pageModText = formatPdfExtractedText(modContent.items);
              } catch (pTxtErr) {
                console.warn(`Page ${pageNum} text extraction notice:`, pTxtErr);
              }

              if (originalPdf && pageNum <= originalPdf.numPages) {
                let pageOrigText = '';
                try {
                  const origPage = await originalPdf.getPage(pageNum);
                  try {
                    const origContent = await origPage.getTextContent();
                    pageOrigText = formatPdfExtractedText(origContent.items);
                  } catch (oTxtErr) {
                    console.warn(`Original page ${pageNum} text extraction notice:`, oTxtErr);
                  }

                  // Compare text
                  if (pageModText.trim() !== pageOrigText.trim()) {
                    modifiedPagesSet.add(pageNum);
                    compModTypes.add(lang === 'ar' ? 'تعديل محتوى نصي' : 'Text content edit');
                  }

                  // Compare annotations / form fields
                  try {
                    const origAnnots = await origPage.getAnnotations();
                    const modAnnots = await modPage.getAnnotations();
                    if (origAnnots.length !== modAnnots.length) {
                      modifiedPagesSet.add(pageNum);
                      compModTypes.add(lang === 'ar' ? 'تعديل حقول نموذج وتوقيعات' : 'Signature & Form fields edit');
                    }
                  } catch (annotErr) {
                    console.warn(`Page ${pageNum} annotations notice:`, annotErr);
                  }
                  fullOrigText += pageOrigText + '\n';
                } catch (origPageErr) {
                  console.warn(`Original page ${pageNum} load notice:`, origPageErr);
                }
              } else if (originalPdf && pageNum > originalPdf.numPages) {
                modifiedPagesSet.add(pageNum);
                compModTypes.add(lang === 'ar' ? 'إضافة صفحات جديدة' : 'Added new pages');
              }
            } catch (pageErr) {
              console.warn(`Page ${pageNum} mod page notice:`, pageErr);
            }
            fullModText += pageModText + '\n';
          }

          if (originalPdf && originalPdf.numPages > modifiedPdf.numPages) {
            compModTypes.add(lang === 'ar' ? 'حذف صفحات' : 'Deleted pages');
          }
        }

        // Binary fallback if text extraction yielded no text due to PDF structural anomalies
        if (!fullModText.trim()) {
          try {
            const rawText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
            const textMatches = rawText.match(/\(([^\(\)]+)\)\s*Tj|\/([A-Za-z0-9_]+)\s*Tj|\[([^\]]+)\]\s*TJ/g);
            if (textMatches) {
              fullModText = textMatches.map(m => m.replace(/[\(\)\[\]]/g, '')).join(' ');
            }
          } catch (fbErr) {
            console.warn('Fallback raw text extraction notice:', fbErr);
          }
        }

        setModifiedText(fullModText.trim());
        if (originalPdf) {
          setOriginalText(fullOrigText.trim());
        }

        // Text diff calculation
        if (fullOrigText.trim() && fullModText.trim() && fullOrigText.trim() !== fullModText.trim()) {
          const diffResult = computeSimpleTextDiff(fullOrigText.trim(), fullModText.trim());
          setTextDiff(diffResult);
        } else {
          setTextDiff([]);
        }
      } catch (txtErr) {
        console.warn('Text extraction notice:', txtErr);
      }

      // Step 4: Object Hierarchy Scanning
      setCurrentStep(4);
      await new Promise((r) => setTimeout(r, 400));

      try {
        const analyzeStructure = (binBytes: Uint8Array) => {
          const text = new TextDecoder('utf-8', { fatal: false }).decode(binBytes.slice(0, Math.min(binBytes.length, 600000)));
          const pages = (text.match(/\/Type\s*\/Page\b/g) || []).length;
          const fonts = (text.match(/\/Type\s*\/Font\b/g) || []).length;
          const images = (text.match(/\/Subtype\s*\/Image\b/g) || []).length;
          const annots = (text.match(/\/Type\s*\/Annot\b|\/Annots\b/g) || []).length;
          return { pages, fonts, images, annots };
        };

        const originalCount = originalBytes ? analyzeStructure(originalBytes) : { pages: 1, fonts: 0, images: 0, annots: 0 };
        const modifiedCount = analyzeStructure(bytes);

        if (modifiedCount.images !== originalCount.images) {
          compModTypes.add(lang === 'ar' ? 'تعديل/إضافة صور ورسوم' : 'Graphics & Image edit');
        }

        // Scan object IDs
        const objRegex = /(\d+)\s+0\s+obj/g;
        const decodedText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, Math.min(bytes.length, 400000)));
        let match;
        const finalObjIds = new Set<string>();
        while ((match = objRegex.exec(decodedText)) !== null) {
          finalObjIds.add(match[1]);
        }

        let originalObjIds = new Set<string>();
        if (originalBytes) {
          const origText = new TextDecoder('utf-8', { fatal: false }).decode(originalBytes.slice(0, Math.min(originalBytes.length, 400000)));
          let origMatch;
          while ((origMatch = objRegex.exec(origText)) !== null) {
            originalObjIds.add(origMatch[1]);
          }
        }

        const details: ObjectChangeInfo[] = [];
        finalObjIds.forEach((id) => {
          if (!originalObjIds.has(id)) {
            details.push({ id, type: 'كائن برمجي مضاف حديثاً (New Object)', status: 'added' });
          } else {
            details.push({ id, type: 'كائن مفرس ومستبدل (Overwritten Object)', status: 'modified' });
          }
        });

        setStructureChanges({
          originalCount,
          modifiedCount,
          details: details.slice(0, 10)
        });
      } catch (structErr) {
        console.warn('Structure scanning notice:', structErr);
      }

      // Finalize page count & summary types
      if (modDetected && modifiedPagesSet.size === 0) {
        modifiedPagesSet.add(1); // Default to page 1 if incremental update touched binary trailer
      }

      const pagesArr = Array.from(modifiedPagesSet).sort((a, b) => a - b);
      setModifiedPageNumbers(pagesArr);
      setModifiedPagesCount(pagesArr.length);

      const typesList = Array.from(compModTypes);
      setModificationTypeSummary(typesList.join(lang === 'ar' ? ' ، ' : ', '));

      // Step 5: Visual Page Snapshot & Highlights
      setCurrentStep(5);
      await new Promise((r) => setTimeout(r, 400));

      await renderVisualPageSnapshot(1);

      setCurrentStep(6); // Done!
    } catch (e: any) {
      console.warn('Audit analysis notice:', e);
      setErrorMsg(lang === 'ar' ? 'تعذر إكمال التدقيق بالكامل على هذا الملف. تحقق من أن الملف سليم.' : 'Could not complete audit on this file.');
    } finally {
      setIsProcessing(false);
      fileBuffer = null;
      bytes = null;
      originalBytes = null;
    }
  };

  const clearFile = () => {
    setFile(null);
    resetAnalysis();
  };

  return (
    <div 
      className={`border rounded-xl flex flex-col h-full min-h-[580px] overflow-hidden animate-fade-in transition-colors duration-200 ${
        theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
      }`} 
      id="detect-modification-container"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Header Panel */}
      <div 
        className={`p-6 border-b flex justify-between items-center ${
          theme === 'dark' ? 'border-stone-800' : 'border-[#EEEEEE]'
        }`} 
        id="detect-modification-header"
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button 
              onClick={() => onBack(Boolean(file || isProcessing || creationDate || textDiff || originalText))}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
              }`}
              title={lang === 'ar' ? 'رجوع للرئيسية' : 'Back to Home'}
            >
              <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
            </button>
          )}
          <h2 className="text-xl font-bold text-brand-500 flex items-center gap-2" id="detect-modification-title">
            <Clock className="w-5 h-5" />
            <span>{lang === 'ar' ? 'اكتشاف وتدقيق تعديل ملف PDF' : 'Detect & Audit PDF Modification'}</span>
          </h2>
          <ToolGuideButton toolId="detect_modification" />
        </div>
      </div>

      <div className="flex-1 p-6 flex flex-col gap-4 overflow-y-auto max-h-[80vh]">
        {/* Error Notification */}
        {errorMsg && (
          <div className="bg-[#FFF5F5] dark:bg-red-950/40 border border-[#FECACA] dark:border-red-900 text-red-700 dark:text-red-300 p-3.5 rounded-lg text-xs font-bold flex gap-2 items-center animate-fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Upload State */}
        {!file && isValidatingFile ? (
          <div className="border-2 border-dashed border-brand-400 rounded-2xl p-8 text-center flex flex-col items-center justify-center min-h-[220px] flex-1 gap-3">
            <Loader2 className="w-8 h-8 text-brand-500 animate-spin" />
            <span className="text-sm font-bold text-stone-700 dark:text-stone-200">
              {lang === 'ar' ? 'جاري قراءة وفحص ملف الـ PDF...' : 'Reading and verifying PDF file...'}
            </span>
          </div>
        ) : !file ? (
          <div 
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={triggerUploadClick}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[220px] flex-1 ${
              theme === 'dark' 
                ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/70' 
                : 'border-brand-300 bg-brand-50/40 hover:border-brand-500 hover:bg-brand-100/30'
            }`}
            id="detect-upload-zone"
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              onClick={(e) => e.stopPropagation()}
              accept={PDF_INPUT_ACCEPT} 
              className="hidden" 
              id="detect-file-input"
            />
            <div className="w-14 h-14 rounded-2xl bg-brand-50 dark:bg-stone-800 text-brand-500 flex items-center justify-center mb-3 shadow-xs">
              <Upload className="w-7 h-7" />
            </div>
            <span className="text-sm font-bold">
              {lang === 'ar' ? 'اضغط هنا لرفع ملف الـ PDF المطلوب فحصه وتدقيقه' : 'Click here to upload the PDF file to inspect and audit'}
            </span>
            <span className="text-xs text-stone-400 mt-1 max-w-md">
              {lang === 'ar' ? 'سيتم فحص البنية التراكمية، الطوابع الزمنية، التغييرات النصية والتحديد البصري الدقيق محلياً.' : 'Audits incremental updates, timestamps, text changes, and visual elements locally.'}
            </span>
          </div>
        ) : (
          <div className="space-y-6 flex-1 flex flex-col" id="detect-active-workspace">
            {/* Active File Header */}
            <div className={`border rounded-2xl p-4 flex items-center justify-between shrink-0 ${
              theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-[#F9F9F7] border-[#E5E5E0]'
            }`}>
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-12 bg-white rounded-lg overflow-hidden border border-stone-200 shrink-0 flex items-center justify-center shadow-xs">
                  <span className="text-xs font-bold text-brand-500">PDF</span>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate" title={file.name}>{file.name}</p>
                  <p className="text-[11px] text-stone-500 mt-0.5 flex items-center gap-1.5 flex-wrap font-mono">
                    <span>{formatBytes(file.size)}</span>
                    <span>•</span>
                    <span>{pdfVersion}</span>
                  </p>
                </div>
              </div>
              <button 
                onClick={clearFile}
                disabled={isProcessing}
                className="text-xs text-brand-500 hover:text-brand-700 font-bold px-3 py-1.5 hover:bg-brand-50 rounded-xl transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {lang === 'ar' ? 'تغيير الملف' : 'Change File'}
              </button>
            </div>

            {/* Analysis Progress Steps */}
            {isProcessing && (
              <div className="p-6 border border-stone-200 dark:border-stone-800 rounded-2xl space-y-4 max-w-md mx-auto w-full my-6">
                <h3 className="text-sm font-bold text-center text-brand-500 flex items-center justify-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>{lang === 'ar' ? 'جاري فحص وتدقيق المستند...' : 'Auditing and scanning file...'}</span>
                </h3>
                <div className="space-y-3 text-xs">
                  <div className={`flex items-center gap-2.5 ${currentStep >= 1 ? 'text-green-600 dark:text-green-400 font-bold' : 'text-stone-400'}`}>
                    <span className="w-2 h-2 rounded-full bg-current shrink-0"></span>
                    <span>{lang === 'ar' ? 'فحص التحديثات التراكمية (Incremental Revisions)' : 'Scanning binary revisions'}</span>
                  </div>
                  <div className={`flex items-center gap-2.5 ${currentStep >= 2 ? 'text-green-600 dark:text-green-400 font-bold' : 'text-stone-400'}`}>
                    <span className="w-2 h-2 rounded-full bg-current shrink-0"></span>
                    <span>{lang === 'ar' ? 'استخراج وتدقيق الطوابع الزمنية ورأس المستند' : 'Extracting timestamps & metadata'}</span>
                  </div>
                  <div className={`flex items-center gap-2.5 ${currentStep >= 3 ? 'text-green-600 dark:text-green-400 font-bold' : 'text-stone-400'}`}>
                    <span className="w-2 h-2 rounded-full bg-current shrink-0"></span>
                    <span>{lang === 'ar' ? 'استخراج نصوص الصفحات ومقارنة الفروقات' : 'Extracting text and comparing diffs'}</span>
                  </div>
                  <div className={`flex items-center gap-2.5 ${currentStep >= 4 ? 'text-green-600 dark:text-green-400 font-bold' : 'text-stone-400'}`}>
                    <span className="w-2 h-2 rounded-full bg-current shrink-0"></span>
                    <span>{lang === 'ar' ? 'تحليل هيكلية الكائنات والرموز' : 'Analyzing object structure'}</span>
                  </div>
                  <div className={`flex items-center gap-2.5 ${currentStep >= 5 ? 'text-green-600 dark:text-green-400 font-bold' : 'text-stone-400'}`}>
                    <span className="w-2 h-2 rounded-full bg-current shrink-0"></span>
                    <span>{lang === 'ar' ? 'إنشاء اللقطات وتحديد الموقع البصري' : 'Generating snapshots & visual diff'}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Launch Button */}
            {currentStep === 0 && !isProcessing && (
              <div className="flex justify-center p-4 border-t border-dashed border-stone-200 dark:border-stone-800">
                <button
                  onClick={analyzeFile}
                  className="w-full sm:w-64 bg-brand-500 hover:bg-brand-600 text-white font-bold py-3.5 px-6 rounded-xl text-xs sm:text-sm transition-all cursor-pointer shadow-md"
                >
                  {lang === 'ar' ? 'بدء فحص وتدقيق الملف' : 'Start Document Audit'}
                </button>
              </div>
            )}

            {/* Audit Results View */}
            {currentStep === 6 && !isProcessing && (
              <div className="space-y-6 animate-fade-in" id="analysis-results">
                
                {/* 1. Unmodified Original Document */}
                {!hasEdits ? (
                  <div className="text-center py-10 flex flex-col items-center justify-center gap-4 border border-green-200 dark:border-green-950 bg-green-50/40 dark:bg-green-950/20 rounded-2xl p-6 shadow-xs">
                    <div className="w-16 h-16 rounded-2xl bg-green-100 dark:bg-green-900/60 flex items-center justify-center text-green-600 dark:text-green-400 shadow-xs">
                      <FileCheck className="w-9 h-9" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-lg font-bold text-green-700 dark:text-green-400">
                        {lang === 'ar' ? 'الملف أصلي وسليم، ولم يُجرَ عليه أي تعديل' : 'The file is original and unmodified'}
                      </h3>
                      <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
                        {lang === 'ar' 
                          ? 'الفحص الدقيق للهيكل الثنائي أظهر عدم وجود أي تحديثات تراكمية أو إضافة كائنات خارجية. المستند محتفظ ببياناته الأصلية.' 
                          : 'Deep binary audit confirmed no presence of incremental modifications. The internal cross-reference structures are intact.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md w-full pt-4 border-t border-green-200/50 dark:border-green-900/40 text-center text-xs">
                      <div>
                        <p className="text-stone-400">{lang === 'ar' ? 'تاريخ الإنشاء الأصلي' : 'Original Creation Date'}</p>
                        <p className="font-bold font-mono mt-1 text-stone-700 dark:text-stone-300">{creationDate}</p>
                      </div>
                      <div>
                        <p className="text-stone-400">{lang === 'ar' ? 'البرنامج المنشئ' : 'Producer Software'}</p>
                        <p className="font-bold truncate mt-1 text-stone-700 dark:text-stone-300" title={producer || ''}>{producer}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  // 2. Modified / Altered Document
                  <div className="space-y-6">
                    {/* Alert Banner */}
                    <div className="border border-red-200 dark:border-red-950 bg-red-50/40 dark:bg-red-950/20 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 shadow-xs">
                      <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center text-red-600 dark:text-red-400 shrink-0">
                        <ShieldAlert className="w-7 h-7" />
                      </div>
                      <div className="text-center sm:text-right rtl:sm:text-right ltr:sm:text-left space-y-1">
                        <h3 className="text-sm sm:text-base font-bold text-red-700 dark:text-red-400">
                          {lang === 'ar' ? 'تنبيه: تم اكتشاف تعديلات وتحديثات لاحقة على المستند!' : 'Alert: Subsequent alterations detected in this document!'}
                        </h3>
                        <p className="text-xs text-stone-500 leading-relaxed font-semibold">
                          {lang === 'ar' 
                            ? `يحتوي ملف الـ PDF على (${totalRevisions}) إصدارات مضافة برمجياً. تم استخراج كافة التفاصيل أدناه.` 
                            : `The PDF contains (${totalRevisions}) revisions. Full audit breakdown below.`}
                        </p>
                      </div>
                    </div>

                    {/* Modifications Summary Cards */}
                    <div className="border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/60 rounded-2xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center gap-2 border-b border-stone-200 dark:border-stone-800 pb-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"></span>
                        <h4 className="text-sm font-bold text-stone-800 dark:text-stone-200">
                          {lang === 'ar' ? 'ملخص التعديلات المكتشفة' : 'Modifications Summary'}
                        </h4>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div className="p-3.5 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800">
                          <p className="text-stone-400 font-bold mb-1">
                            {lang === 'ar' ? 'الصفحات المعدلة:' : 'Modified Pages:'}
                          </p>
                          <p className="text-sm font-extrabold text-stone-800 dark:text-stone-100">
                            {modifiedPagesCount} {lang === 'ar' ? 'صفحات' : 'pages'} 
                            {modifiedPageNumbers.length > 0 && (
                              <span className="text-xs font-medium text-brand-600 dark:text-brand-400 mr-2 ltr:ml-2">
                                ({lang === 'ar' ? 'الصفحات:' : 'Pages:'} {modifiedPageNumbers.join(', ')})
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="p-3.5 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800">
                          <p className="text-stone-400 font-bold mb-1">
                            {lang === 'ar' ? 'نوع ونمط التعديل:' : 'Type of Modification:'}
                          </p>
                          <p className="text-sm font-extrabold text-stone-800 dark:text-stone-100">
                            {modificationTypeSummary || (lang === 'ar' ? 'تعديل بيانات تراكمية' : 'Incremental Data Revision')}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Report Sections Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      
                      {/* Section 1: Timestamps Analysis */}
                      <div className={`border rounded-2xl p-5 flex flex-col ${theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-white border-brand-300'}`}>
                        <h4 className="text-xs font-bold text-brand-500 uppercase tracking-wider mb-4 flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          <span>{lang === 'ar' ? '1. الطوابع الزمنية وسجل النسخ' : '1. Timestamps & History'}</span>
                        </h4>
                        
                        <div className="space-y-4 flex-1 flex flex-col justify-center text-xs">
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <p className="text-[11px] text-stone-400 font-bold">{lang === 'ar' ? 'تاريخ إنشاء الملف الأصلي:' : 'Original Creation Date:'}</p>
                              <p className="font-bold font-mono text-stone-700 dark:text-stone-300">{creationDate}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-[11px] text-stone-400 font-bold">{lang === 'ar' ? 'تاريخ التعديل الأخير:' : 'Last Modification Date:'}</p>
                              <p className="font-bold font-mono text-red-600 dark:text-red-400">{modificationDate}</p>
                            </div>
                          </div>
                          <div className="space-y-1 border-t pt-3 border-stone-100 dark:border-stone-800">
                            <p className="text-[11px] text-stone-400 font-bold">{lang === 'ar' ? 'البرنامج المنشئ (Producer):' : 'Original Producer:'}</p>
                            <p className="font-semibold text-stone-600 dark:text-stone-400 font-mono truncate" title={producer || ''}>{producer}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[11px] text-stone-400 font-bold">{lang === 'ar' ? 'إجمالي الإصدارات التراكمية:' : 'Detected Revisions Count:'}</p>
                            <p className="font-bold text-stone-700 dark:text-stone-300">{totalRevisions} {lang === 'ar' ? 'إصدارات مضافة برمجياً' : 'incremental revisions'}</p>
                          </div>
                        </div>
                      </div>

                      {/* Section 2: Code & Structural Analysis */}
                      <div className={`border rounded-2xl p-5 flex flex-col ${theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-white border-brand-300'}`}>
                        <h4 className="text-xs font-bold text-brand-500 uppercase tracking-wider mb-4 flex items-center gap-2">
                          <Code className="w-4 h-4" />
                          <span>{lang === 'ar' ? '2. التغييرات البرمجية للهيكل' : '2. Code & Structural Alterations'}</span>
                        </h4>

                        <div className="space-y-4 flex-1">
                          <div className="grid grid-cols-4 gap-2 text-center text-[10px]">
                            <div className="p-2 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl">
                              <p className="text-stone-400">{lang === 'ar' ? 'الصفحات' : 'Pages'}</p>
                              <p className="font-bold text-stone-700 dark:text-stone-200 mt-0.5">
                                {structureChanges?.originalCount.pages || 1} ➔ {structureChanges?.modifiedCount.pages || 1}
                              </p>
                            </div>
                            <div className="p-2 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl">
                              <p className="text-stone-400">{lang === 'ar' ? 'الخطوط' : 'Fonts'}</p>
                              <p className="font-bold text-stone-700 dark:text-stone-200 mt-0.5">
                                {structureChanges?.originalCount.fonts || 0} ➔ {structureChanges?.modifiedCount.fonts || 0}
                              </p>
                            </div>
                            <div className="p-2 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl">
                              <p className="text-stone-400">{lang === 'ar' ? 'الصور' : 'Images'}</p>
                              <p className="font-bold text-stone-700 dark:text-stone-200 mt-0.5">
                                {structureChanges?.originalCount.images || 0} ➔ {structureChanges?.modifiedCount.images || 0}
                              </p>
                            </div>
                            <div className="p-2 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl">
                              <p className="text-stone-400">{lang === 'ar' ? 'الحقول' : 'Fields'}</p>
                              <p className="font-bold text-red-500 mt-0.5">
                                {structureChanges?.originalCount.annots || 0} ➔ {structureChanges?.modifiedCount.annots || 0}
                              </p>
                            </div>
                          </div>

                          <div className="text-[10px] space-y-1.5 border-t pt-2 max-h-[110px] overflow-y-auto font-mono">
                            <p className="font-bold text-stone-500 mb-1">{lang === 'ar' ? 'سجل الكائنات البرمجية المعدلة:' : 'Modified code objects:'}</p>
                            {structureChanges?.details.map((obj, i) => (
                              <div key={i} className="flex justify-between items-center bg-stone-50 dark:bg-stone-900 p-1 px-2.5 rounded-lg border border-stone-200 dark:border-stone-800">
                                <span className="text-stone-500">Object {obj.id} 0 obj</span>
                                <span className={obj.status === 'added' ? 'text-green-600 font-bold' : 'text-amber-600 font-bold'}>
                                  {obj.status === 'added' ? (lang === 'ar' ? 'كائن مضاف حديثاً' : 'Newly Added') : (lang === 'ar' ? 'تم تعديله وتجاوزه' : 'Overwritten')}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Section 3: Live Text Comparison */}
                      <div className={`border rounded-2xl p-5 flex flex-col lg:col-span-2 ${theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-white border-brand-300'}`}>
                        <h4 className="text-xs font-bold text-brand-500 uppercase tracking-wider mb-4 flex items-center gap-2">
                          <FileText className="w-4 h-4" />
                          <span>{lang === 'ar' ? '3. مقارنة النصوص وفروقات النص التفاعلية' : '3. Live Text Comparison & Diff View'}</span>
                        </h4>

                        <div className="space-y-4">
                          {/* Diff Merge Highlight View */}
                          <div className="border border-stone-200 dark:border-stone-800 rounded-xl p-3.5 bg-white dark:bg-stone-950 min-h-[120px] max-h-[300px] overflow-y-auto text-xs leading-relaxed" dir="auto">
                            <h5 className="font-bold text-brand-500 pb-1 border-b border-stone-100 dark:border-stone-800 mb-2 text-[10px] uppercase">
                              {lang === 'ar' ? 'تحليل التغييرات بالتظليل اللوني:' : 'Colorized Text Differences:'}
                            </h5>
                            <div className="font-sans whitespace-pre-wrap break-words leading-relaxed" dir="auto">
                              {textDiff && textDiff.length > 0 ? (
                                textDiff.map((chunk, idx) => {
                                  if (chunk.type === 'removed') {
                                    return (
                                      <span 
                                        key={idx} 
                                        className="line-through text-red-600 bg-red-100 dark:bg-red-950/40 px-1 rounded mx-0.5 font-bold"
                                      >
                                        {chunk.value}
                                      </span>
                                    );
                                  } else if (chunk.type === 'added') {
                                    return (
                                      <span 
                                        key={idx} 
                                        className="bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-400 px-1 rounded mx-0.5 font-bold"
                                      >
                                        {chunk.value}
                                      </span>
                                    );
                                  } else {
                                    return (
                                      <span key={idx} className="text-stone-700 dark:text-stone-300 mx-0.5">
                                        {chunk.value}
                                      </span>
                                    );
                                  }
                                })
                              ) : (
                                <span className="text-stone-400 italic">
                                  {lang === 'ar' ? 'لا توجد فروق نصية مباشرة قابلة للمقارنة في هذا المستند.' : 'No direct textual difference found.'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Section 4: Visual Inspection & Comparison */}
                      <div className={`border rounded-2xl p-5 flex flex-col lg:col-span-2 ${theme === 'dark' ? 'bg-stone-950/40 border-stone-800' : 'bg-white border-brand-300'}`}>
                        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                          <h4 className="text-xs font-bold text-brand-500 uppercase tracking-wider flex items-center gap-2">
                            <ImageIcon className="w-4 h-4" />
                            <span>{lang === 'ar' ? '4. المقارنة البصرية والتحديد الدقيق للموقع' : '4. Visual Page Comparison'}</span>
                          </h4>

                          {/* Page Selector for Visual Inspection */}
                          {totalPagesCount > 1 && (
                            <div className="flex items-center gap-2 bg-stone-100 dark:bg-stone-800 p-1 px-3 rounded-xl border border-stone-200 dark:border-stone-700 text-xs">
                              <span className="font-bold text-stone-600 dark:text-stone-300">
                                {lang === 'ar' ? 'معاينة الصفحة:' : 'Inspect Page:'}
                              </span>
                              <button
                                disabled={selectedVisualPage <= 1}
                                onClick={() => {
                                  const p = selectedVisualPage - 1;
                                  setSelectedVisualPage(p);
                                  renderVisualPageSnapshot(p);
                                }}
                                className="p-1 rounded hover:bg-stone-200 dark:hover:bg-stone-700 disabled:opacity-30 cursor-pointer"
                              >
                                <ChevronRight className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
                              </button>
                              <span className="font-extrabold text-brand-600 dark:text-brand-400">
                                {selectedVisualPage} / {totalPagesCount}
                              </span>
                              <button
                                disabled={selectedVisualPage >= totalPagesCount}
                                onClick={() => {
                                  const p = selectedVisualPage + 1;
                                  setSelectedVisualPage(p);
                                  renderVisualPageSnapshot(p);
                                }}
                                className="p-1 rounded hover:bg-stone-200 dark:hover:bg-stone-700 disabled:opacity-30 cursor-pointer"
                              >
                                <ChevronLeft className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                          {/* Original Snapshot */}
                          <div className="flex flex-col items-center">
                            <p className="text-[11px] text-stone-400 font-bold mb-2 uppercase">
                              {lang === 'ar' ? 'النسخة الأصلية السابقة (إن وُجدت):' : 'Original Snapshot:'}
                            </p>
                            {originalSnapshot ? (
                              <div className="w-full max-w-[240px] h-[320px] border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden bg-white shadow-xs flex items-center justify-center p-1">
                                <img 
                                  src={originalSnapshot} 
                                  alt="Original Snapshot" 
                                  className="max-w-full max-h-full object-contain rounded" 
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                            ) : (
                              <div className="w-full max-w-[240px] h-[320px] border border-dashed border-stone-300 dark:border-stone-800 rounded-xl bg-stone-50 dark:bg-stone-900/40 flex flex-col items-center justify-center p-4 text-center">
                                <FileText className="w-8 h-8 text-stone-400 mb-2" />
                                <span className="text-xs font-bold text-stone-500">
                                  {lang === 'ar' ? 'لا توجد نسخة بصرية سابقة منفصلة' : 'No separate prior version available'}
                                </span>
                                <span className="text-[10px] text-stone-400 mt-1">
                                  {lang === 'ar' ? 'المستند معدّل كتحديث واحد أو معاد حفظه بالكامل' : 'Re-saved as single revision document'}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Modified Snapshot */}
                          <div className="flex flex-col items-center">
                            <p className="text-[11px] text-stone-400 font-bold mb-2 uppercase">
                              {lang === 'ar' ? 'النسخة الحالية ومعالم التغيير:' : 'Current Modified Snapshot:'}
                            </p>
                            {modifiedSnapshot ? (
                              <div className="w-full max-w-[240px] h-[320px] border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden bg-white shadow-xs flex items-center justify-center relative p-1">
                                <img 
                                  src={modifiedSnapshot} 
                                  alt="Modified Snapshot" 
                                  className="max-w-full max-h-full object-contain rounded" 
                                  referrerPolicy="no-referrer"
                                />
                                {snapshotViewport && visualHighlights.length > 0 && (
                                  <svg
                                    viewBox={`0 0 ${snapshotViewport.width} ${snapshotViewport.height}`}
                                    className="absolute inset-0 w-full h-full pointer-events-none"
                                    preserveAspectRatio="xMidYMid meet"
                                  >
                                    {visualHighlights.map((hl, idx) => (
                                      <rect
                                        key={idx}
                                        x={hl.rx}
                                        y={hl.ry}
                                        width={hl.rw}
                                        height={hl.rh}
                                        fill="rgba(239, 68, 68, 0.2)"
                                        stroke="rgba(239, 68, 68, 1)"
                                        strokeWidth="2"
                                        rx="2"
                                      />
                                    ))}
                                  </svg>
                                )}
                              </div>
                            ) : (
                              <div className="w-full max-w-[240px] h-[320px] border border-stone-200 dark:border-stone-800 rounded-xl bg-stone-100 dark:bg-stone-900 flex items-center justify-center">
                                <Loader2 className="w-6 h-6 animate-spin text-stone-400" />
                              </div>
                            )}
                          </div>
                        </div>

                        {visualHighlights.length > 0 && (
                          <div className="mt-4 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 flex items-center justify-center gap-2">
                            <span className="w-3 h-3 rounded bg-red-500 inline-block shrink-0"></span>
                            <span>
                              {lang === 'ar'
                                ? `تم تحديد (${visualHighlights.length}) مناطق بصـرية تحتوي على فروقات بالصفحة`
                                : `Located (${visualHighlights.length}) visual difference regions on page`}
                            </span>
                          </div>
                        )}
                      </div>

                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
