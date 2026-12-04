import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, 
  FileText, 
  ArrowRight, 
  CheckCircle2, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  RefreshCw, 
  Download, 
  X,
  Type,
  Bold,
  Underline,
  Strikethrough,
  Image as ImageIcon,
  Paintbrush,
  Highlighter,
  FolderOpen,
  MousePointerClick,
  Plus,
  Minus,
  Settings,
  Layers,
  Palette,
  Search,
  ChevronUp,
  ChevronDown,
  AlertCircle
} from 'lucide-react';
import { PdfCutDeleteIcon } from './PdfCutDeleteIcon';
import { SmartSearchInput } from './SmartSearchInput';
import { useApp } from '../context/AppContext';
import { ToolGuideButton } from './HowToGuideModal';
import { ColorPickerPopover } from './ColorPickerPopover';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, degrees } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
// @ts-ignore
import { ArabicShaper } from 'arabic-persian-reshaper';
import { initPdfWorker } from '../utils/pdfWorkerSetup';
import { loadPdfWithFallback } from '../utils/pdfProcessor';
import { saveToVault } from '../utils/savedFilesVault';
import {
  extractSingleFileFromChangeEvent,
  extractFilesFromDropEvent,
  isPdfFile,
  isImageFile,
  readArrayBufferSafely,
  PDF_INPUT_ACCEPT,
  IMAGE_INPUT_ACCEPT
} from '../utils/fileUploadHelper';

// Safe worker initialization
initPdfWorker();

interface EditPdfPanelProps {
  onBack?: (hasWork?: boolean) => void;
}

// 18 Specific Vector Shapes requested by user
type ShapeType = 
  | 'star-4' | 'star-5' | 'star-6' | 'line' 
  | 'arrow-right' | 'arrow-left' | 'arrow-up' | 'arrow-down'
  | 'triangle' | 'square' | 'circle' | 'rectangle' 
  | 'cylinder' | 'pentagon' | 'hexagon' | 'heptagon'
  | 'checkmark' | 'cross';

interface VectorShape {
  id: string;
  type: ShapeType;
  x: number; // percentage of original page width (0-100)
  y: number; // percentage of original page height (0-100)
  width: number; // px at standard scale
  height: number; // px at standard scale
  isFilled: boolean;
  fillColor: string;
  borderColor: string;
  borderWidth: number;
  rotation?: number; // degrees
}

interface EditableTextBlock {
  id: string;
  text: string;
  x: number; // percentage of page width
  y: number; // percentage of page height
  widthPct?: number; // width percentage
  fontSize: number; // original base size in px (at scale 1.0)
  color: string;
  isBold: boolean;
  isUnderline: boolean;
  isStrikethrough: boolean;
  isOverline: boolean;
  backgroundColor: string; // solid background to cover/mask original text underneath
  isModified?: boolean; // track if this block has been user-modified
}

interface PlacedImage {
  id: string;
  src: string;
  x: number; // percentage of page width
  y: number; // percentage of page height
  width: number; // px
  height: number; // px
  rotation?: number; // degrees
}

interface DrawingStroke {
  points: { x: number; y: number }[]; // coordinates on original scale (percentages for perfect scaling)
  color: string;
  width: number;
  type: 'draw' | 'highlight';
  brushType?: 'pen' | 'calligraphy' | 'dashed';
}

interface HistoryEntry {
  pagesTextBlocks: Record<number, EditableTextBlock[]>;
  pagesShapes: Record<number, VectorShape[]>;
  pagesImages: Record<number, PlacedImage[]>;
  pagesStrokes: Record<number, DrawingStroke[]>;
}

const COLOR_PALETTE = [
  { value: '#000000', name: 'أسود' },
  { value: '#FF0000', name: 'أحمر' },
  { value: '#0000FF', name: 'أزرق' },
  { value: '#008000', name: 'أخضر' },
  { value: '#FFA500', name: 'برتقالي' },
  { value: '#800080', name: 'بنفسجي' },
  { value: '#FFFFFF', name: 'أبيض' },
  { value: '#FFFF00', name: 'أصفر' },
];

// Custom Vector Shapes Icon designed programmatically: Triangle background left, square background right, circle foreground center
const ProgrammaticShapesIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="shrink-0 transition-all">
    {/* Triangle in background (left) */}
    <polygon points="3,15 9,4 15,15" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.5" className="text-stone-400 dark:text-stone-500" />
    {/* Square in background (right) */}
    <rect x="11" y="7" width="10" height="10" rx="1" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.5" className="text-stone-400 dark:text-stone-500" />
    {/* Circle in foreground (center) */}
    <circle cx="11" cy="13" r="5" fill="currentColor" stroke="currentColor" strokeWidth="1.2" className="text-brand-500 dark:text-brand-400" />
  </svg>
);

const OverlineIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="shrink-0">
    <line x1="4" y1="3" x2="20" y2="3" />
    <path d="M7 7v12M17 7v12M7 13h10" strokeWidth="2" />
  </svg>
);

function detectIfLineIsVisualOrder(items: any[]): boolean {
  // 1. If any item has Arabic Presentation Forms, it is visual
  const hasPresentationForms = items.some(item => 
    /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(item.str)
  );
  if (hasPresentationForms) return true;

  const reversedWords = new Set([
    'يف',    // في
    'ىلع',   // على
    'ىلا',   // الى
    'ىلى',   // إلى
    'اذه',   // هذا
    'كلذ',   // ذلك
    'ناك',   // كان
    'تناك',  // كانت
    'نم',    // من
    'ام',    // ما
    'وأ'     // أو
  ]);

  for (let item of items) {
    const text = item.str;
    if (!text) continue;
    
    // Split text by common punctuation and whitespace to get clean words
    const words = text.split(/[\s.,!?:;()\[\]{}'"\-ـ\/]+/);
    for (let w of words) {
      if (!w) continue;
      
      // Check if it matches any known reversed word
      if (reversedWords.has(w)) {
        return true;
      }
      
      // Check if a word ends with "لا" (reversed "ال" prefix) and is long enough
      if (w.length >= 4 && w.endsWith('لا')) {
        return true;
      }
    }
  }

  return false;
}

function reverseVisualArabicToLogical(str: string, shouldReverse: boolean = true): string {
  if (!str) return '';
  if (!shouldReverse) return str;
  
  const isArabicChar = (char: string) => {
    const code = char.charCodeAt(0);
    return (code >= 0x0600 && code <= 0x06FF) || 
           (code >= 0x0750 && code <= 0x077F) ||
           (code >= 0xFB50 && code <= 0xFDFF) || 
           (code >= 0xFE70 && code <= 0xFEFF);
  };

  const isNeutralChar = (char: string) => {
    return char === ' ' || char === '.' || char === ',' || char === '!' || char === '?' || char === '-' || char === ':' || char === '(' || char === ')';
  };

  const segments: { text: string; isRtl: boolean }[] = [];
  let currentSegment = '';
  let currentIsRtl = false;

  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    const rtl = isArabicChar(char);
    
    if (i === 0) {
      currentIsRtl = rtl;
      currentSegment = char;
    } else {
      if (rtl === currentIsRtl || (isNeutralChar(char) && currentIsRtl)) {
        currentSegment += char;
      } else {
        segments.push({ text: currentSegment, isRtl: currentIsRtl });
        currentIsRtl = rtl;
        currentSegment = char;
      }
    }
  }
  if (currentSegment) {
    segments.push({ text: currentSegment, isRtl: currentIsRtl });
  }

  const processedSegments = segments.map(seg => {
    if (seg.isRtl) {
      return seg.text.split('').reverse().join('');
    } else {
      return seg.text;
    }
  });

  return processedSegments.reverse().join('');
}

function processArabicLineForPdf(line: string): string {
  if (!line || !/[\u0600-\u06FF]/.test(line)) {
    return line;
  }
  try {
    const reshaped = ArabicShaper.convertArabic(line);
    
    const isArabicChar = (char: string) => {
      const code = char.charCodeAt(0);
      return (code >= 0x0600 && code <= 0x06FF) || 
             (code >= 0x0750 && code <= 0x077F) ||
             (code >= 0xFB50 && code <= 0xFDFF) || 
             (code >= 0xFE70 && code <= 0xFEFF);
    };

    const isNeutralChar = (char: string) => {
      return char === ' ' || char === '.' || char === ',' || char === '!' || char === '?' || char === '-' || char === ':' || char === '(' || char === ')';
    };

    let segments: { text: string; isRtl: boolean }[] = [];
    let currentSegment = '';
    let currentIsRtl = false;

    for (let i = 0; i < reshaped.length; i++) {
      const char = reshaped[i];
      const rtl = isArabicChar(char);
      
      if (i === 0) {
        currentIsRtl = rtl;
        currentSegment = char;
      } else {
        if (rtl === currentIsRtl || (isNeutralChar(char) && currentIsRtl)) {
          currentSegment += char;
        } else {
          segments.push({ text: currentSegment, isRtl: currentIsRtl });
          currentIsRtl = rtl;
          currentSegment = char;
        }
      }
    }
    if (currentSegment) {
      segments.push({ text: currentSegment, isRtl: currentIsRtl });
    }

    const processedSegments = segments.map(seg => {
      if (seg.isRtl) {
        return seg.text.split('').reverse().join('');
      } else {
        return seg.text;
      }
    });

    return processedSegments.reverse().join('');
  } catch (err) {
    console.error('Error in Arabic shaping:', err);
    return line;
  }
}

function parseHexColor(hex: string) {
  if (!hex || hex === 'transparent') return rgb(1, 1, 1);
  let cleanHex = hex.replace('#', '');
  if (cleanHex.length === 3) {
    cleanHex = cleanHex.split('').map(c => c + c).join('');
  }
  if (cleanHex.length === 6) {
    const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
    const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
    const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
    return rgb(r, g, b);
  }
  return rgb(0, 0, 0);
}

function rotatePoint(px: number, py: number, cx: number, cy: number, degreesAngle: number) {
  if (!degreesAngle) return { x: px, y: py };
  const rad = (degreesAngle * Math.PI) / 180;
  const cosVal = Math.cos(rad);
  const sinVal = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * cosVal - dy * sinVal,
    y: cy + dx * sinVal + dy * cosVal
  };
}

function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildSmartSearchRegex(query: string): RegExp | null {
  if (!query || !query.trim()) return null;
  const trimmed = query.trim();

  const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/;
  const hasDiacritics = ARABIC_DIACRITICS_REGEX.test(trimmed);

  if (hasDiacritics) {
    return new RegExp(escapeRegExp(trimmed), 'gi');
  }

  const diacriticsOpt = '[\\u064B-\\u065F\\u0670\\u06D6-\\u06DC\\u06DF-\\u06E8\\u06EA-\\u06ED]*';
  let pattern = '';

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (/[اأإآٱ]/.test(ch)) {
      pattern += '[اأإآٱ]' + diacriticsOpt;
    } else if (/[هة]/.test(ch)) {
      pattern += '[هة]' + diacriticsOpt;
    } else if (/[يىئ]/.test(ch)) {
      pattern += '[يىئ]' + diacriticsOpt;
    } else if (/[ؤو]/.test(ch)) {
      pattern += '[ؤو]' + diacriticsOpt;
    } else if (/[\s]/.test(ch)) {
      pattern += '\\s+';
    } else {
      pattern += escapeRegExp(ch) + diacriticsOpt;
    }
  }

  return new RegExp(pattern, 'gi');
}

interface SmartSearchMatch {
  pageIndex: number;
  blockId: string;
  matchIndexInBlock: number;
  matchedText: string;
}

interface EditableTextBlockCompProps {
  key?: React.Key;
  block: EditableTextBlock;
  isSelected: boolean;
  isEditing: boolean;
  blockFontSize: number;
  editorMode: 'select' | 'text' | 'draw' | 'highlight';
  smartSearchRegex?: RegExp | null;
  activeMatchBlockId?: string | null;
  activeMatchIndexInBlock?: number | null;
  onSelect: () => void;
  onStartDrag: (e: React.MouseEvent | React.TouchEvent) => void;
  onUpdateText: (text: string) => void;
  onStartEdit: (text: string) => void;
  onFinishEdit: () => void;
}

function EditableTextBlockComp({
  block,
  isSelected,
  isEditing,
  blockFontSize,
  editorMode,
  smartSearchRegex,
  activeMatchBlockId,
  activeMatchIndexInBlock,
  onSelect,
  onStartDrag,
  onUpdateText,
  onStartEdit,
  onFinishEdit,
}: EditableTextBlockCompProps) {
  const [localText, setLocalText] = useState(block.text);

  useEffect(() => {
    setLocalText(block.text);
  }, [block.text]);

  const isModified = block.isModified || false;

  // Check if this block contains matches for the smart search regex
  const hasSearchMatches = Boolean(
    smartSearchRegex && block.text && new RegExp(smartSearchRegex.source, smartSearchRegex.flags).test(block.text)
  );

  // Render text content with highlighted sulfur-yellow search matches
  const renderHighlightedContent = () => {
    if (!smartSearchRegex || !block.text) {
      return block.text;
    }

    const re = new RegExp(smartSearchRegex.source, smartSearchRegex.flags);
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let matchResult: RegExpExecArray | null;
    let matchIdx = 0;

    while ((matchResult = re.exec(block.text)) !== null) {
      const matchStart = matchResult.index;
      const matchEnd = re.lastIndex;
      const matchText = matchResult[0];

      if (matchStart > lastIndex) {
        parts.push(block.text.substring(lastIndex, matchStart));
      }

      const isCurrentActive = activeMatchBlockId === block.id && activeMatchIndexInBlock === matchIdx;

      parts.push(
        <mark
          key={`match-${block.id}-${matchIdx}-${matchStart}`}
          className={`px-0.5 rounded-none font-bold inline transition-all ${
            isCurrentActive
              ? 'bg-[#FFD700] text-black outline-2 outline-[#ea580c] shadow-[0_0_0_2px_#f59e0b,0_2px_5px_rgba(0,0,0,0.3)] z-20'
              : 'bg-[#FFFF33] text-black outline-[1.5px] outline-[#ca8a04] shadow-[0_0_0_1px_#eab308,0_1px_2px_rgba(0,0,0,0.12)]'
          }`}
          style={{
            display: 'inline',
            lineHeight: 'inherit',
            cursor: 'pointer'
          }}
        >
          {matchText}
        </mark>
      );

      matchIdx++;
      lastIndex = matchEnd;
      if (re.lastIndex === matchResult.index) {
        re.lastIndex++;
      }
    }

    if (lastIndex < block.text.length) {
      parts.push(block.text.substring(lastIndex));
    }

    return parts.length > 0 ? parts : block.text;
  };

  return (
    <div
      id={`editor-text-block-${block.id}`}
      className={`absolute pointer-events-auto editor-element rounded-sm transition-all ${
        isEditing 
          ? 'border border-brand-500/80 ring-1 ring-brand-500/30 z-40 shadow-none' 
          : isSelected 
            ? 'ring-1.5 ring-brand-400 bg-brand-500/5' 
            : editorMode === 'text'
              ? 'border border-dashed border-brand-300/40 hover:border-brand-500 hover:bg-brand-500/5'
              : 'hover:border hover:border-brand-500/20 hover:bg-brand-500/5'
      }`}
      style={{
        top: `${block.y}%`,
        left: `${block.x}%`,
        width: block.widthPct ? `${block.widthPct}%` : 'auto',
        minWidth: '50px',
        backgroundColor: (isModified || isEditing) ? (block.backgroundColor || '#FFFFFF') : 'transparent', // cover old text underneath perfectly
        cursor: editorMode === 'select' ? 'move' : 'text',
        padding: isEditing ? '1px 3px' : (isModified ? '2px 4px' : '0px'),
        margin: isEditing ? '-1px -3px' : (isModified ? '-2px -4px' : '0px')
      }}
      onMouseDown={(e) => {
        if (isEditing) {
          e.stopPropagation();
          return;
        }
        if (editorMode === 'select') {
          onStartDrag(e);
        } else {
          e.stopPropagation();
          onSelect();
        }
      }}
      onTouchStart={(e) => {
        if (isEditing) {
          e.stopPropagation();
          return;
        }
        if (editorMode === 'select') {
          onStartDrag(e);
        } else {
          e.stopPropagation();
          onSelect();
        }
      }}
      onDoubleClick={(e) => {
        if (isEditing) {
          e.stopPropagation();
          return;
        }
        e.stopPropagation();
        onSelect();
        onStartEdit(block.text);
      }}
    >
      {isEditing ? (
        /* Just-in-Time editing input (calculates line height & overflow dynamically to avoid white gaps) */
        <textarea
          value={localText}
          onChange={(e) => setLocalText(e.target.value)}
          onBlur={() => {
            onUpdateText(localText);
            onFinishEdit();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onUpdateText(localText);
              onFinishEdit();
            }
          }}
          autoFocus
          className="w-full bg-transparent border-none outline-none resize-none p-0 m-0 overflow-hidden select-text text-right font-sans"
          dir="rtl"
          style={{
            fontSize: `${blockFontSize}px`,
            color: block.color,
            fontWeight: block.isBold ? 'bold' : 'normal',
            textDecoration: `${block.isUnderline ? 'underline' : ''} ${block.isStrikethrough ? 'line-through' : ''}`.trim() || 'none',
            borderTop: block.isOverline ? `2px solid ${block.color}` : 'none',
            lineHeight: '1.2',
            minHeight: `${blockFontSize * 1.3}px`
          }}
        />
      ) : (
        /* Static representation to avoid re-renders (Error 1: strict RTL ligatures isolation) */
        <div
          className="w-full px-0.5 select-all text-right font-sans"
          dir="rtl"
          style={{
            fontSize: `${blockFontSize}px`,
            color: isModified ? block.color : (hasSearchMatches ? '#000000' : 'transparent'),
            opacity: (isModified || hasSearchMatches) ? 1 : 0, // completely transparent unless modified or matches search query
            fontWeight: block.isBold ? 'bold' : 'normal',
            textDecoration: `${block.isUnderline ? 'underline' : ''} ${block.isStrikethrough ? 'line-through' : ''}`.trim() || 'none',
            borderTop: block.isOverline ? `2px solid ${block.color}` : 'none',
            unicodeBidi: 'isolate',
            whiteSpace: 'pre-wrap',
            lineHeight: '1.2'
          }}
          onClick={(e) => {
            if (editorMode === 'text') {
              e.stopPropagation();
              onSelect();
              onStartEdit(block.text);
            }
          }}
        >
          {renderHighlightedContent()}
        </div>
      )}
    </div>
  );
}

export default function EditPdfPanel({ onBack }: EditPdfPanelProps) {
  const { lang, theme, isRtl } = useApp();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // File loading states
  const [file, setFile] = useState<File | null>(null);
  const [isValidatingFile, setIsValidatingFile] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileUpload = async (selectedFile: File) => {
    setErrorMsg(null);
    const MAX_SIZE = 350 * 1024 * 1024; // 350MB
    if (selectedFile.size > MAX_SIZE) {
      setErrorMsg(isRtl ? 'حجم الملف يتجاوز الحد الأقصى المسموح به (350 ميجابايت).' : 'File size exceeds the maximum allowed limit (350MB).');
      return;
    }
    setIsValidatingFile(true);
    try {
      const valid = await isPdfFile(selectedFile);
      if (!valid) {
        setErrorMsg(isRtl ? 'الرجاء اختيار ملف PDF صالح.' : 'Please choose a valid PDF file.');
        return;
      }
      setFile(selectedFile);
      setIsOcrCompleted(false);
      setIsOcrRunning(false);
      setSuccessResult(null);
    } finally {
      setIsValidatingFile(false);
    }
  };
  const [pageCount, setPageCount] = useState<number>(0);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);

  // Layout scale & dimensions
  const [originalPageWidth, setOriginalPageWidth] = useState<number>(595); // Default standard
  const [originalPageHeight, setOriginalPageHeight] = useState<number>(842); // Default standard
  const [containerWidth, setContainerWidth] = useState<number>(680); 
  const [containerHeight, setContainerHeight] = useState<number>(960);

  // Loading/parsing spinner progress
  const [isOcrRunning, setIsOcrRunning] = useState<boolean>(false);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [isOcrCompleted, setIsOcrCompleted] = useState<boolean>(false);

  // Undo/Redo history states and master state-synchronization ref
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [historyPointer, setHistoryPointer] = useState<number>(-1);
  const editorStateRef = useRef<HistoryEntry>({
    pagesTextBlocks: {},
    pagesShapes: {},
    pagesImages: {},
    pagesStrokes: {}
  });

  const saveStateSnapshot = (overrides?: Partial<HistoryEntry>) => {
    const cleanHistory = history.slice(0, historyPointer + 1);
    const snapshot: HistoryEntry = {
      pagesTextBlocks: JSON.parse(JSON.stringify(overrides?.pagesTextBlocks || pagesTextBlocks)),
      pagesShapes: JSON.parse(JSON.stringify(overrides?.pagesShapes || pagesShapes)),
      pagesImages: JSON.parse(JSON.stringify(overrides?.pagesImages || pagesImages)),
      pagesStrokes: JSON.parse(JSON.stringify(overrides?.pagesStrokes || pagesStrokes))
    };
    const nextHistory = [...cleanHistory, snapshot];
    setHistory(nextHistory);
    setHistoryPointer(nextHistory.length - 1);
    editorStateRef.current = snapshot;
  };

  // Custom semi-curved Undo and Redo SVG icons
  const UndoIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M3 7v6h6" />
      <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
    </svg>
  );

  const RedoIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M21 7v6h-6" />
      <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" />
    </svg>
  );

  // Active editor mode: 'select' | 'text' | 'draw' | 'highlight'
  const [editorMode, setEditorMode] = useState<'select' | 'text' | 'draw' | 'highlight'>('select');

  // Drawing configs
  const [brushColor, setBrushColor] = useState<string>('#FF0000');
  const [brushWidth, setBrushWidth] = useState<number>(3);
  const [highlightColor, setHighlightColor] = useState<string>('#FFFF00');
  const [highlightWidth, setHighlightWidth] = useState<number>(20);
  const [brushType, setBrushType] = useState<'pen' | 'calligraphy' | 'dashed'>('pen');
  const currentStrokePointsRef = useRef<{ x: number; y: number }[]>([]);
  const [rotateState, setRotateState] = useState<{
    type: 'shape' | 'image';
    id: string;
    centerX: number;
    centerY: number;
    startAngle: number;
    initialRotation: number;
  } | null>(null);

  // Default text formats
  const [textFormatting, setTextFormatting] = useState({
    isBold: false,
    isUnderline: false,
    isStrikethrough: false,
    isOverline: false,
    color: '#000000',
    fontSize: 14,
    backgroundColor: '#FFFFFF' // solid background to cover original texts underneath
  });

  // CRITICAL RESOLUTION (Error 5: Centralized Page-by-Page JSON State Cache to prevent scrolling edits loss)
  const [pagesTextBlocks, setPagesTextBlocks] = useState<Record<number, EditableTextBlock[]>>({});
  const [pagesShapes, setPagesShapes] = useState<Record<number, VectorShape[]>>({});
  const [pagesImages, setPagesImages] = useState<Record<number, PlacedImage[]>>({});
  const [pagesStrokes, setPagesStrokes] = useState<Record<number, DrawingStroke[]>>({});

  // CRITICAL RESOLUTION (Error 2: Memory virtualization cache keeping only the active page loaded in memory)
  const [pageBackgrounds, setPageBackgrounds] = useState<Record<number, string>>({});

  // Dialog and formatting states
  const [isShapesPopupOpen, setIsShapesPopupOpen] = useState<boolean>(false);
  const [selectedElement, setSelectedElement] = useState<{
    type: 'text' | 'shape' | 'image';
    id: string;
  } | null>(null);

  // Just-in-time single active input focus state (Error 7: prevent huge DOM overhead & lines corruption)
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState<string>('');

  // SMART SEARCH SYSTEM STATES (البحث الذكي)
  const [smartSearchQuery, setSmartSearchQuery] = useState<string>('');
  const [smartSearchCount, setSmartSearchCount] = useState<number>(0);
  const [currentSearchMatchIdx, setCurrentSearchMatchIdx] = useState<number>(0);
  const [smartSearchMatches, setSmartSearchMatches] = useState<SmartSearchMatch[]>([]);
  const smartSearchRegex = buildSmartSearchRegex(smartSearchQuery);

  // Perform Smart Search across all extracted and added text blocks on all pages
  const performSmartSearch = (query: string) => {
    setSmartSearchQuery(query);
    if (!query || !query.trim()) {
      setSmartSearchCount(0);
      setCurrentSearchMatchIdx(0);
      setSmartSearchMatches([]);
      return;
    }

    const regex = buildSmartSearchRegex(query);
    if (!regex) {
      setSmartSearchCount(0);
      setCurrentSearchMatchIdx(0);
      setSmartSearchMatches([]);
      return;
    }

    const matches: SmartSearchMatch[] = [];
    const maxPages = Math.max(pageCount, Object.keys(pagesTextBlocks).length);

    for (let p = 0; p < maxPages; p++) {
      const blocks = pagesTextBlocks[p] || [];
      for (const block of blocks) {
        if (!block.text) continue;
        const re = new RegExp(regex.source, regex.flags);
        let matchResult: RegExpExecArray | null;
        let mIdxInBlock = 0;
        while ((matchResult = re.exec(block.text)) !== null) {
          matches.push({
            pageIndex: p,
            blockId: block.id,
            matchIndexInBlock: mIdxInBlock,
            matchedText: matchResult[0]
          });
          mIdxInBlock++;
          if (re.lastIndex === matchResult.index) {
            re.lastIndex++;
          }
        }
      }
    }

    setSmartSearchMatches(matches);
    setSmartSearchCount(matches.length);
    setCurrentSearchMatchIdx(0);
  };

  // Update active match index & navigate smoothly without dismissing focus
  const updateActiveMatch = (targetIdx: number, shouldScroll: boolean = true) => {
    if (smartSearchMatches.length === 0) return;
    const clampedIdx = Math.max(0, Math.min(targetIdx, smartSearchMatches.length - 1));
    setCurrentSearchMatchIdx(clampedIdx);
    const targetMatch = smartSearchMatches[clampedIdx];
    if (targetMatch) {
      if (activePageIndex !== targetMatch.pageIndex) {
        handlePageChange(targetMatch.pageIndex);
      }
      if (shouldScroll) {
        setTimeout(() => {
          const el = document.getElementById(`editor-text-block-${targetMatch.blockId}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 120);
      }
    }
  };

  // Navigate to previous match (nearest upwards)
  const handlePrevSearchMatch = () => {
    if (smartSearchMatches.length === 0) return;
    const nextIdx = (currentSearchMatchIdx - 1 + smartSearchMatches.length) % smartSearchMatches.length;
    updateActiveMatch(nextIdx, true);
  };

  // Navigate to next match (nearest downwards)
  const handleNextSearchMatch = () => {
    if (smartSearchMatches.length === 0) return;
    const nextIdx = (currentSearchMatchIdx + 1) % smartSearchMatches.length;
    updateActiveMatch(nextIdx, true);
  };

  // Clear Smart Search
  const handleClearSearch = () => {
    setSmartSearchQuery('');
    setSmartSearchCount(0);
    setCurrentSearchMatchIdx(0);
    setSmartSearchMatches([]);
  };

  const activeSmartMatch = smartSearchMatches[currentSearchMatchIdx] || null;

  // Drawing state
  const [currentStrokePoints, setCurrentStrokePoints] = useState<{ x: number; y: number }[]>([]);
  const [isDrawingStroke, setIsDrawingStroke] = useState<boolean>(false);

  // Output/export flow
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [successResult, setSuccessResult] = useState<{
    name: string;
    size: string;
    url?: string;
  } | null>(null);

  // Refs
  const pdfDocumentRef = useRef<any>(null);
  const blobUrlRef = useRef<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const shapesMenuRef = useRef<HTMLDivElement>(null);

  // Clean up blob URL on unmount
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        try {
          URL.revokeObjectURL(blobUrlRef.current);
        } catch (e) {
          console.error('Failed to revoke blob URL on unmount:', e);
        }
      }
    };
  }, []);

  // CRITICAL RESOLUTION (Error 3: Scaling Drift - Dynamically recalculating container dimensions)
  useEffect(() => {
    if (!pageContainerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const width = entry.contentRect.width;
        if (width > 50) {
          setContainerWidth(width);
          const ratio = originalPageHeight / originalPageWidth;
          setContainerHeight(width * ratio);
        }
      }
    });
    observer.observe(pageContainerRef.current);
    return () => observer.disconnect();
  }, [isOcrCompleted, activePageIndex, originalPageWidth, originalPageHeight]);

  const scaleRatio = containerWidth / originalPageWidth;

  // Handle outside click to close shapes menu automatically (Error 8)
  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (shapesMenuRef.current && !shapesMenuRef.current.contains(event.target as Node)) {
        setIsShapesPopupOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // CRITICAL RESOLUTION (Error 6: UI Freezing - Async/await chunks loading with low-weight virtualization)
  const renderPageOnDemand = async (pageIdx: number, pdfInstance?: any) => {
    const pdf = pdfInstance || pdfDocumentRef.current;
    if (!pdf) return;

    try {
      const page = await pdf.getPage(pageIdx + 1);
      const viewport = page.getViewport({ scale: 1.5 }); // High definition rendering scale
      
      const virtualCanvas = document.createElement('canvas');
      virtualCanvas.width = viewport.width;
      virtualCanvas.height = viewport.height;
      const context = virtualCanvas.getContext('2d');
      
      if (context) {
        await page.render({
          canvasContext: context,
          viewport: viewport,
          canvas: virtualCanvas
        }).promise;

        const bgDataUrl = virtualCanvas.toDataURL('image/jpeg', 0.85);
        
        // CRITICAL RESOLUTION (Error 2: Memory virtualizing - garbage-collecting past backgrounds to save RAM)
        setPageBackgrounds({
          [pageIdx]: bgDataUrl
        });

        // Release graphics memory backing store of offscreen canvas
        virtualCanvas.width = 0;
        virtualCanvas.height = 0;
      }

      const baseViewport = page.getViewport({ scale: 1.0 });
      setOriginalPageWidth(baseViewport.width);
      setOriginalPageHeight(baseViewport.height);

      // Extract texts and merge them into complete horizontal lines to prevent Arabic letter/word fragmentation
      if (!pagesTextBlocks[pageIdx]) {
        const textContent = await page.getTextContent();
        
        // CRITICAL RESOLUTION (Error 1 & Error 10: Standard Line grouping algorithm instead of disjoint spans)
        const rawItems = textContent.items.map((item: any) => {
          const tx = item.transform[4];
          const ty = item.transform[5];
          const [vx, vy] = baseViewport.convertToViewportPoint(tx, ty);
          const fontSize = Math.max(8, Math.min(48, Math.abs(item.transform[3]) || 12));
          return {
            str: item.str,
            vx,
            vy: vy, // convertToViewportPoint ALREADY returns top-left origin viewport coordinates
            width: item.width || (item.str.length * fontSize * 0.5),
            height: item.height || fontSize,
            fontSize
          };
        }).filter((item: any) => item.str.trim().length > 0);

        // Group together text elements sharing nearly identical vertical positions
        const lines: { vy: number; items: any[] }[] = [];
        
        // Sort raw items by vertical position first
        rawItems.sort((a, b) => a.vy - b.vy);

        rawItems.forEach((item: any) => {
          let foundLine = false;
          for (let line of lines) {
            // Use a dynamic threshold based on the font size to allow diacritics and tiny baseline offsets to group perfectly
            const threshold = Math.max(8, item.fontSize * 0.75);
            if (Math.abs(line.vy - item.vy) < threshold) {
              line.items.push(item);
              // Update running average vertical position
              line.vy = line.items.reduce((sum, it) => sum + it.vy, 0) / line.items.length;
              foundLine = true;
              break;
            }
          }
          if (!foundLine) {
            lines.push({ vy: item.vy, items: [item] });
          }
        });

        // Map grouped lines into absolute positioned editable blocks
        const finalBlocks: EditableTextBlock[] = lines.map((line, idx) => {
          let combinedText = '';
          let minX = Infinity;
          let maxX = -Infinity;
          let maxFontSize = 0;

          // Calculate bounding box metrics before reordering items
          line.items.forEach((item) => {
            minX = Math.min(minX, item.vx);
            maxX = Math.max(maxX, item.vx + item.width);
            maxFontSize = Math.max(maxFontSize, item.fontSize);
          });

          // Check if there are any Arabic/RTL characters (including presentation forms) in the line's items
          const containsArabic = line.items.some((item: any) => /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(item.str));

          if (containsArabic) {
            const isVisual = detectIfLineIsVisualOrder(line.items);

            if (isVisual) {
              // Sort items descending by vx (right-to-left) to respect Arabic reading/logical sequence
              line.items.sort((a, b) => b.vx - a.vx);
            }

            const partTexts = line.items.map((item) => {
              // Convert any visual presentation form characters to standard Unicode characters
              // and reverse visual RTL character order to logical order
              return reverseVisualArabicToLogical(item.str, isVisual).normalize('NFKC');
            });

            line.items.forEach((item, itemIdx) => {
              if (itemIdx > 0) {
                const prevItem = line.items[itemIdx - 1];
                // For RTL sorted items, prevItem has larger vx than item, so the gap is:
                const gap = prevItem.vx - (item.vx + item.width);

                // Smart Arabic space insertion heuristic to prevent inserting spaces inside words
                // especially after non-connecting characters.
                const trimmedPrev = prevItem.str.trim();
                const lastCharOfPrev = trimmedPrev.slice(-1).normalize('NFKC');
                const lastCharCode = lastCharOfPrev.charCodeAt(0);

                // Standard non-connecting Arabic characters in Unicode:
                // Alef (ا,أ,إ,آ,ٱ), Dal (د), Thal (ذ), Reh (ر), Zeen (ز), Waw (و,ؤ)
                const isNonConn = [0x0627, 0x0623, 0x0625, 0x0622, 0x0671, 0x062F, 0x0630, 0x0631, 0x0632, 0x0648, 0x0624]
                  .includes(lastCharCode);

                // Use a significantly higher gap threshold for non-connecting letters
                const threshold = isNonConn ? (item.fontSize * 0.45) : (item.fontSize * 0.22);

                if (gap > threshold && !combinedText.endsWith(' ') && !partTexts[itemIdx].startsWith(' ')) {
                  combinedText += ' ';
                }
              }
              combinedText += partTexts[itemIdx];
            });
          } else {
            // Standard LTR line sorting and concatenation
            line.items.sort((a, b) => a.vx - b.vx);
            line.items.forEach((item, itemIdx) => {
              if (itemIdx > 0) {
                const prevItem = line.items[itemIdx - 1];
                const gap = item.vx - (prevItem.vx + prevItem.width);
                if (gap > item.fontSize * 0.25 && !combinedText.endsWith(' ') && !item.str.startsWith(' ')) {
                  combinedText += ' ';
                }
              }
              combinedText += item.str;
            });
          }

          const widthPct = ((maxX - minX) / baseViewport.width) * 100;
          const pctX = (minX / baseViewport.width) * 100;
          const pctY = (line.vy / baseViewport.height) * 100;

          return {
            id: `text_${pageIdx}_${idx}_${Date.now()}`,
            text: combinedText,
            x: Math.max(0, Math.min(99, pctX)),
            y: Math.max(0, Math.min(99, pctY - (maxFontSize * 0.15))), // micro offset adjustment
            widthPct: Math.min(100, Math.max(4, widthPct)),
            fontSize: maxFontSize,
            color: '#000000',
            isBold: false,
            isUnderline: false,
            isStrikethrough: false,
            isOverline: false,
            backgroundColor: '#FFFFFF', // solid mask
            isModified: false
          };
        });

        setPagesTextBlocks(prev => ({
          ...prev,
          [pageIdx]: finalBlocks
        }));
      }

      // Initialize structures if undefined
      setPagesShapes(prev => ({ ...prev, [pageIdx]: prev[pageIdx] || [] }));
      setPagesImages(prev => ({ ...prev, [pageIdx]: prev[pageIdx] || [] }));
      setPagesStrokes(prev => ({ ...prev, [pageIdx]: prev[pageIdx] || [] }));

    } catch (err) {
      console.error(`Failed loading PDF page ${pageIdx}:`, err);
    }
  };

  const loadPdfFile = async (selectedFile: File) => {
    setFile(selectedFile);
    setIsOcrRunning(true);
    setOcrProgress(15);
    setIsOcrCompleted(false);

    // Revoke any previous active blob URL to prevent leaks
    if (blobUrlRef.current) {
      try {
        URL.revokeObjectURL(blobUrlRef.current);
      } catch (e) {
        console.error('Failed to revoke previous blob URL:', e);
      }
      blobUrlRef.current = null;
    }

    try {
      const activeBlobUrl = URL.createObjectURL(selectedFile);
      blobUrlRef.current = activeBlobUrl;
      setOcrProgress(40);
      const pdf = await loadPdfWithFallback({
        url: activeBlobUrl,
        cMapUrl: '/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/standard_fonts/',
        disableFontFace: false, // Force use of embedded document fonts instead of local system fonts
      });
      pdfDocumentRef.current = pdf;
      setPageCount(pdf.numPages);
      setOcrProgress(75);

      // Reset central JSON state
      setPagesTextBlocks({});
      setPagesShapes({});
      setPagesImages({});
      setPagesStrokes({});
      setPageBackgrounds({});

      await renderPageOnDemand(0, pdf);

      // Initialize master history tracking
      editorStateRef.current = {
        pagesTextBlocks: {},
        pagesShapes: {},
        pagesImages: {},
        pagesStrokes: {}
      };
      setHistory([{
        pagesTextBlocks: {},
        pagesShapes: {},
        pagesImages: {},
        pagesStrokes: {}
      }]);
      setHistoryPointer(0);

      setOcrProgress(100);
      setTimeout(() => {
        setIsOcrRunning(false);
        setIsOcrCompleted(true);
        setActivePageIndex(0);
      }, 400);

    } catch (err) {
      console.error('Failed reading PDF:', err);
      setErrorMsg(isRtl ? 'حدث خطأ أثناء تحميل ملف الـ PDF.' : 'Error loading PDF file.');
      setFile(null);
      setIsOcrRunning(false);
      // Clean up on load failure
      if (blobUrlRef.current) {
        try {
          URL.revokeObjectURL(blobUrlRef.current);
        } catch (e) {
          console.error(e);
        }
        blobUrlRef.current = null;
      }
    }
  };

  const handleUndo = () => {
    if (historyPointer > 0) {
      const nextPointer = historyPointer - 1;
      const state = history[nextPointer];
      
      setPagesTextBlocks(state.pagesTextBlocks);
      setPagesShapes(state.pagesShapes);
      setPagesImages(state.pagesImages);
      setPagesStrokes(state.pagesStrokes);
      
      editorStateRef.current = JSON.parse(JSON.stringify(state));
      
      setHistoryPointer(nextPointer);
      setSelectedElement(null);
      setEditingBlockId(null);
    }
  };

  const handleRedo = () => {
    if (historyPointer < history.length - 1) {
      const nextPointer = historyPointer + 1;
      const state = history[nextPointer];
      
      setPagesTextBlocks(state.pagesTextBlocks);
      setPagesShapes(state.pagesShapes);
      setPagesImages(state.pagesImages);
      setPagesStrokes(state.pagesStrokes);
      
      editorStateRef.current = JSON.parse(JSON.stringify(state));
      
      setHistoryPointer(nextPointer);
      setSelectedElement(null);
      setEditingBlockId(null);
    }
  };

  const handlePageChange = async (newIdx: number) => {
    setSelectedElement(null);
    setEditingBlockId(null);
    setActivePageIndex(newIdx);
    setIsOcrRunning(true);
    await renderPageOnDemand(newIdx);
    setIsOcrRunning(false);
  };

  // Canvas strokes rendering loops
  useEffect(() => {
    if (isOcrCompleted) {
      drawDrawingStrokes();
    }
  }, [pagesStrokes, activePageIndex, isOcrCompleted, containerWidth, containerHeight, brushColor, highlightColor, brushWidth, highlightWidth, brushType, editorMode]);

  const drawDrawingStrokes = (activeStrokePoints?: { x: number; y: number }[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = containerWidth;
    canvas.height = containerHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Draw completed strokes
    const strokes = pagesStrokes[activePageIndex] || [];
    strokes.forEach((stroke) => {
      if (stroke.points.length < 2) return;
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width * scaleRatio;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = stroke.type === 'highlight' ? 0.45 : 1.0;

      if (stroke.brushType === 'dashed') {
        ctx.setLineDash([stroke.width * scaleRatio, stroke.width * scaleRatio * 2]);
      } else {
        ctx.setLineDash([]);
      }

      if (stroke.brushType === 'calligraphy') {
        ctx.transform(1, -0.2, 0, 1, 0, 0); // Calligraphy slant transform
      }

      const firstX = (stroke.points[0].x / 100) * containerWidth;
      const firstY = (stroke.points[0].y / 100) * containerHeight;
      ctx.moveTo(firstX, firstY);

      for (let i = 1; i < stroke.points.length; i++) {
        const px = (stroke.points[i].x / 100) * containerWidth;
        const py = (stroke.points[i].y / 100) * containerHeight;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    });

    // 2. Draw current active stroke
    const activePoints = activeStrokePoints || currentStrokePointsRef.current;
    if (activePoints && activePoints.length >= 2) {
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = editorMode === 'highlight' ? highlightColor : brushColor;
      ctx.lineWidth = (editorMode === 'highlight' ? highlightWidth : brushWidth) * scaleRatio;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = editorMode === 'highlight' ? 0.45 : 1.0;

      if (editorMode === 'draw' && brushType === 'dashed') {
        ctx.setLineDash([brushWidth * scaleRatio, brushWidth * scaleRatio * 2]);
      } else {
        ctx.setLineDash([]);
      }

      if (editorMode === 'draw' && brushType === 'calligraphy') {
        ctx.transform(1, -0.2, 0, 1, 0, 0); // Calligraphy slant
      }

      const firstX = (activePoints[0].x / 100) * containerWidth;
      const firstY = (activePoints[0].y / 100) * containerHeight;
      ctx.moveTo(firstX, firstY);

      for (let i = 1; i < activePoints.length; i++) {
        const px = (activePoints[i].x / 100) * containerWidth;
        const py = (activePoints[i].y / 100) * containerHeight;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (editorMode === 'select' || editorMode === 'text') return;
    e.stopPropagation();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // Convert immediately to percentages to prevent scaling drift on screen resize
    const pctX = (px / containerWidth) * 100;
    const pctY = (py / containerHeight) * 100;

    setIsDrawingStroke(true);
    currentStrokePointsRef.current = [{ x: pctX, y: pctY }];
    setCurrentStrokePoints([{ x: pctX, y: pctY }]);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingStroke) return;
    e.stopPropagation();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const pctX = (px / containerWidth) * 100;
    const pctY = (py / containerHeight) * 100;

    const updatedPoints = [...currentStrokePointsRef.current, { x: pctX, y: pctY }];
    currentStrokePointsRef.current = updatedPoints;
    setCurrentStrokePoints(updatedPoints);

    // Draw frame-rate independent smooth line
    drawDrawingStrokes(updatedPoints);
  };

  const handleCanvasMouseUp = (e: React.MouseEvent) => {
    if (!isDrawingStroke) return;
    e.stopPropagation();
    setIsDrawingStroke(false);

    const finalPoints = currentStrokePointsRef.current;
    if (finalPoints.length > 1) {
      const newStroke: DrawingStroke = {
        points: finalPoints,
        color: editorMode === 'highlight' ? highlightColor : brushColor,
        width: editorMode === 'highlight' ? highlightWidth : brushWidth,
        type: editorMode === 'highlight' ? 'highlight' : 'draw',
        brushType: editorMode === 'draw' ? brushType : undefined
      };

      const nextStrokes = {
        ...pagesStrokes,
        [activePageIndex]: [...(pagesStrokes[activePageIndex] || []), newStroke]
      };
      setPagesStrokes(nextStrokes);
      saveStateSnapshot({ pagesStrokes: nextStrokes });
    }
    currentStrokePointsRef.current = [];
    setCurrentStrokePoints([]);
    setTimeout(() => drawDrawingStrokes(), 20);
  };

  const handleCanvasTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (editorMode === 'select' || editorMode === 'text') return;
    e.stopPropagation();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const px = touch.clientX - rect.left;
    const py = touch.clientY - rect.top;

    const pctX = (px / containerWidth) * 100;
    const pctY = (py / containerHeight) * 100;

    setIsDrawingStroke(true);
    currentStrokePointsRef.current = [{ x: pctX, y: pctY }];
    setCurrentStrokePoints([{ x: pctX, y: pctY }]);
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingStroke) return;
    e.stopPropagation();

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const px = touch.clientX - rect.left;
    const py = touch.clientY - rect.top;

    const pctX = (px / containerWidth) * 100;
    const pctY = (py / containerHeight) * 100;

    const updatedPoints = [...currentStrokePointsRef.current, { x: pctX, y: pctY }];
    currentStrokePointsRef.current = updatedPoints;
    setCurrentStrokePoints(updatedPoints);

    drawDrawingStrokes(updatedPoints);
  };

  const handleCanvasTouchEnd = (e: React.TouchEvent) => {
    if (!isDrawingStroke) return;
    e.stopPropagation();
    setIsDrawingStroke(false);

    const finalPoints = currentStrokePointsRef.current;
    if (finalPoints.length > 1) {
      const newStroke: DrawingStroke = {
        points: finalPoints,
        color: editorMode === 'highlight' ? highlightColor : brushColor,
        width: editorMode === 'highlight' ? highlightWidth : brushWidth,
        type: editorMode === 'highlight' ? 'highlight' : 'draw',
        brushType: editorMode === 'draw' ? brushType : undefined
      };

      const nextStrokes = {
        ...pagesStrokes,
        [activePageIndex]: [...(pagesStrokes[activePageIndex] || []), newStroke]
      };
      setPagesStrokes(nextStrokes);
      saveStateSnapshot({ pagesStrokes: nextStrokes });
    }
    currentStrokePointsRef.current = [];
    setCurrentStrokePoints([]);
    setTimeout(() => drawDrawingStrokes(), 20);
  };

  // State caches update handlers
  const updateTextBlock = (id: string, fields: Partial<EditableTextBlock>) => {
    setPagesTextBlocks(prev => {
      const list = prev[activePageIndex] || [];
      return {
        ...prev,
        [activePageIndex]: list.map(item => item.id === id ? { ...item, ...fields, isModified: true } : item)
      };
    });
  };

  const updateShape = (id: string, fields: Partial<VectorShape>) => {
    setPagesShapes(prev => {
      const list = prev[activePageIndex] || [];
      return {
        ...prev,
        [activePageIndex]: list.map(item => item.id === id ? { ...item, ...fields } : item)
      };
    });
  };

  const updateImage = (id: string, fields: Partial<PlacedImage>) => {
    setPagesImages(prev => {
      const list = prev[activePageIndex] || [];
      return {
        ...prev,
        [activePageIndex]: list.map(item => item.id === id ? { ...item, ...fields } : item)
      };
    });
  };

  // Elements dragging and resizing state managers (Error 3 & Error 9)
  const [dragState, setDragState] = useState<{
    type: 'text' | 'shape' | 'image';
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [resizeState, setResizeState] = useState<{
    type: 'shape' | 'image';
    id: string;
    handle: string;
    startWidth: number;
    startHeight: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const startDraggingElement = (
    e: React.MouseEvent | React.TouchEvent, 
    type: 'text' | 'shape' | 'image', 
    id: string, 
    origX: number, 
    origY: number
  ) => {
    e.stopPropagation();
    if (e.cancelable) {
      e.preventDefault();
    }
    setSelectedElement({ type, id });
    setEditingBlockId(null);

    const coords = 'touches' in e && e.touches && e.touches.length > 0
      ? { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY }
      : { clientX: (e as React.MouseEvent).clientX, clientY: (e as React.MouseEvent).clientY };

    setDragState({
      type,
      id,
      startX: coords.clientX,
      startY: coords.clientY,
      origX,
      origY
    });
  };

  const startResizingElement = (
    e: React.MouseEvent | React.TouchEvent, 
    type: 'shape' | 'image', 
    id: string, 
    handle: string, 
    origW: number, 
    origH: number, 
    origX: number, 
    origY: number
  ) => {
    e.stopPropagation();
    if (e.cancelable) {
      e.preventDefault();
    }
    const coords = 'touches' in e && e.touches && e.touches.length > 0
      ? { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY }
      : { clientX: (e as React.MouseEvent).clientX, clientY: (e as React.MouseEvent).clientY };

    setResizeState({
      type,
      id,
      handle,
      startWidth: origW,
      startHeight: origH,
      startX: coords.clientX,
      startY: coords.clientY,
      origX,
      origY
    });
  };

  const startRotatingElement = (
    e: React.MouseEvent | React.TouchEvent, 
    type: 'shape' | 'image', 
    id: string
  ) => {
    e.stopPropagation();
    if (e.cancelable) {
      e.preventDefault();
    }
    
    const element = document.getElementById(`editor-el-${id}`);
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    
    const coords = 'touches' in e && e.touches && e.touches.length > 0
      ? { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY }
      : { clientX: (e as React.MouseEvent).clientX, clientY: (e as React.MouseEvent).clientY };

    const dy = coords.clientY - centerY;
    const dx = coords.clientX - centerX;
    const startAngle = Math.atan2(dy, dx) * (180 / Math.PI);
    
    let initialRotation = 0;
    if (type === 'shape') {
      const s = (pagesShapes[activePageIndex] || []).find(sh => sh.id === id);
      initialRotation = s?.rotation || 0;
    } else {
      const img = (pagesImages[activePageIndex] || []).find(i => i.id === id);
      initialRotation = img?.rotation || 0;
    }
    
    setRotateState({
      type,
      id,
      centerX,
      centerY,
      startAngle,
      initialRotation
    });
  };

  const handleGlobalMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!dragState && !rotateState && !resizeState) return;

    if (e.cancelable) {
      e.preventDefault();
    }

    const coords = 'touches' in e && e.touches && e.touches.length > 0
      ? { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY }
      : { clientX: (e as React.MouseEvent).clientX, clientY: (e as React.MouseEvent).clientY };

    if (dragState) {
      const deltaX = coords.clientX - dragState.startX;
      const deltaY = coords.clientY - dragState.startY;

      // Convert delta px into percentage of original width/height
      const pctDeltaX = (deltaX / containerWidth) * 100;
      const pctDeltaY = (deltaY / containerHeight) * 100;

      const nextX = Math.max(0, Math.min(99, dragState.origX + pctDeltaX));
      const nextY = Math.max(0, Math.min(99, dragState.origY + pctDeltaY));

      if (dragState.type === 'text') {
        updateTextBlock(dragState.id, { x: nextX, y: nextY });
      } else if (dragState.type === 'shape') {
        updateShape(dragState.id, { x: nextX, y: nextY });
      } else if (dragState.type === 'image') {
        updateImage(dragState.id, { x: nextX, y: nextY });
      }
    } else if (rotateState) {
      const dy = coords.clientY - rotateState.centerY;
      const dx = coords.clientX - rotateState.centerX;
      const currentMouseAngle = Math.atan2(dy, dx) * (180 / Math.PI);
      const deltaAngle = currentMouseAngle - rotateState.startAngle;
      
      let nextRotation = (rotateState.initialRotation + deltaAngle) % 360;
      if (nextRotation < 0) nextRotation += 360;
      
      // Snap to 0, 90, 180, 270, 360 if within 4 degrees
      const snapThreshold = 4;
      [0, 90, 180, 270, 360].forEach(snap => {
        if (Math.abs(nextRotation - snap) < snapThreshold) {
          nextRotation = snap % 360;
        }
      });

      if (rotateState.type === 'shape') {
        updateShape(rotateState.id, { rotation: nextRotation });
      } else if (rotateState.type === 'image') {
        updateImage(rotateState.id, { rotation: nextRotation });
      }
    } else if (resizeState) {
      let rotation = 0;
      if (resizeState.type === 'shape') {
        const s = (pagesShapes[activePageIndex] || []).find(sh => sh.id === resizeState.id);
        rotation = s?.rotation || 0;
      } else {
        const img = (pagesImages[activePageIndex] || []).find(i => i.id === resizeState.id);
        rotation = img?.rotation || 0;
      }
      
      const startW = resizeState.startWidth;
      const startH = resizeState.startHeight;
      const origX = resizeState.origX;
      const origY = resizeState.origY;
      
      const cxOrig = origX + (startW / 2 / containerWidth) * 100;
      const cyOrig = origY + (startH / 2 / containerHeight) * 100;
      
      let anchorXLocal = 0;
      let anchorYLocal = 0;
      const h = resizeState.handle;
      if (h === 'br') { anchorXLocal = -startW/2; anchorYLocal = -startH/2; }
      else if (h === 'tl') { anchorXLocal = startW/2; anchorYLocal = startH/2; }
      else if (h === 'tr') { anchorXLocal = -startW/2; anchorYLocal = startH/2; }
      else if (h === 'bl') { anchorXLocal = startW/2; anchorYLocal = -startH/2; }
      else if (h === 'mr') { anchorXLocal = -startW/2; anchorYLocal = 0; }
      else if (h === 'ml') { anchorXLocal = startW/2; anchorYLocal = 0; }
      else if (h === 'bc') { anchorXLocal = 0; anchorYLocal = -startH/2; }
      else if (h === 'tc') { anchorXLocal = 0; anchorYLocal = startH/2; }
      
      const rad = (rotation * Math.PI) / 180;
      const cosVal = Math.cos(rad);
      const sinVal = Math.sin(rad);
      const anchorXGlobal = cxOrig + ((anchorXLocal * cosVal - anchorYLocal * sinVal) / containerWidth) * 100;
      const anchorYGlobal = cyOrig + ((anchorXLocal * sinVal + anchorYLocal * cosVal) / containerHeight) * 100;
      
      const deltaX = coords.clientX - resizeState.startX;
      const deltaY = coords.clientY - resizeState.startY;
      const dxLocal = deltaX * Math.cos(-rad) - deltaY * Math.sin(-rad);
      const dyLocal = deltaX * Math.sin(-rad) + deltaY * Math.cos(-rad);
      
      let nextWidth = startW;
      let nextHeight = startH;
      if (h === 'br') { nextWidth = startW + dxLocal; nextHeight = startH + dyLocal; }
      else if (h === 'tl') { nextWidth = startW - dxLocal; nextHeight = startH - dyLocal; }
      else if (h === 'tr') { nextWidth = startW + dxLocal; nextHeight = startH - dyLocal; }
      else if (h === 'bl') { nextWidth = startW - dxLocal; nextHeight = startH + dyLocal; }
      else if (h === 'mr') { nextWidth = startW + dxLocal; }
      else if (h === 'ml') { nextWidth = startW - dxLocal; }
      else if (h === 'bc') { nextHeight = startH + dyLocal; }
      else if (h === 'tc') { nextHeight = startH - dyLocal; }
      
      nextWidth = Math.max(15, nextWidth);
      nextHeight = Math.max(15, nextHeight);
      
      let newAnchorXLocal = 0;
      let newAnchorYLocal = 0;
      if (h === 'br') { newAnchorXLocal = -nextWidth/2; newAnchorYLocal = -nextHeight/2; }
      else if (h === 'tl') { newAnchorXLocal = nextWidth/2; newAnchorYLocal = nextHeight/2; }
      else if (h === 'tr') { newAnchorXLocal = -nextWidth/2; newAnchorYLocal = nextHeight/2; }
      else if (h === 'bl') { newAnchorXLocal = nextWidth/2; newAnchorYLocal = -nextHeight/2; }
      else if (h === 'mr') { newAnchorXLocal = -nextWidth/2; newAnchorYLocal = 0; }
      else if (h === 'ml') { newAnchorXLocal = nextWidth/2; newAnchorYLocal = 0; }
      else if (h === 'bc') { newAnchorXLocal = 0; newAnchorYLocal = -nextHeight/2; }
      else if (h === 'tc') { newAnchorXLocal = 0; newAnchorYLocal = nextHeight/2; }
      
      const cxNew = anchorXGlobal - ((newAnchorXLocal * cosVal - newAnchorYLocal * sinVal) / containerWidth) * 100;
      const cyNew = anchorYGlobal - ((newAnchorXLocal * sinVal + newAnchorYLocal * cosVal) / containerHeight) * 100;
      
      const nextX = cxNew - (nextWidth / 2 / containerWidth) * 100;
      const nextY = cyNew - (nextHeight / 2 / containerHeight) * 100;
      
      if (resizeState.type === 'shape') {
        updateShape(resizeState.id, { 
          width: nextWidth, 
          height: nextHeight,
          x: Math.max(0, Math.min(100, nextX)),
          y: Math.max(0, Math.min(100, nextY))
        });
      } else if (resizeState.type === 'image') {
        updateImage(resizeState.id, { 
          width: nextWidth, 
          height: nextHeight,
          x: Math.max(0, Math.min(100, nextX)),
          y: Math.max(0, Math.min(100, nextY))
        });
      }
    }
  };

  const handleGlobalMouseUp = () => {
    if (dragState || resizeState || rotateState) {
      saveStateSnapshot();
    }
    setDragState(null);
    setResizeState(null);
    setRotateState(null);
  };

  const handleGlobalTouchEnd = (e: React.TouchEvent) => {
    if (dragState || resizeState || rotateState) {
      saveStateSnapshot();
    }
    setDragState(null);
    setResizeState(null);
    setRotateState(null);
  };

  // Add customized shapes (18 standard SVG shapes support - Error 9)
  const addCustomShape = (shape: ShapeType) => {
    const newShape: VectorShape = {
      id: `shape_${Date.now()}`,
      type: shape,
      x: 35,
      y: 35,
      width: 120,
      height: 120,
      isFilled: false,
      fillColor: '#FF0000',
      borderColor: '#FF0000',
      borderWidth: 2
    };

    const nextShapes = {
      ...pagesShapes,
      [activePageIndex]: [...(pagesShapes[activePageIndex] || []), newShape]
    };

    setPagesShapes(nextShapes);
    setSelectedElement({ type: 'shape', id: newShape.id });
    setIsShapesPopupOpen(false); // Close modal automatically
    saveStateSnapshot({ pagesShapes: nextShapes });
  };

  // Dynamic Page Click to Add a clean Custom Text block (Error 10)
  const handlePageClickToAddText = (e: React.MouseEvent<HTMLDivElement>) => {
    if (editorMode !== 'text') return;
    if ((e.target as HTMLElement).closest('.editor-element')) return;

    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const pctX = (px / containerWidth) * 100;
    const pctY = (py / containerHeight) * 100;

    const newBlock: EditableTextBlock = {
      id: `text_free_${Date.now()}`,
      text: isRtl ? 'نص جديد للتحرير...' : 'New editable text...',
      x: Math.max(0, Math.min(95, pctX)),
      y: Math.max(0, Math.min(95, pctY)),
      widthPct: 35,
      fontSize: textFormatting.fontSize,
      color: textFormatting.color,
      isBold: textFormatting.isBold,
      isUnderline: textFormatting.isUnderline,
      isStrikethrough: textFormatting.isStrikethrough,
      isOverline: textFormatting.isOverline,
      backgroundColor: textFormatting.backgroundColor,
      isModified: true
    };

    const nextBlocks = {
      ...pagesTextBlocks,
      [activePageIndex]: [...(pagesTextBlocks[activePageIndex] || []), newBlock]
    };

    setPagesTextBlocks(nextBlocks);
    setSelectedElement({ type: 'text', id: newBlock.id });
    setEditingBlockId(newBlock.id);
    setEditingText(newBlock.text);
    saveStateSnapshot({ pagesTextBlocks: nextBlocks });
  };

  const triggerImageUpload = () => {
    imageInputRef.current?.click();
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const imgFile = extractSingleFileFromChangeEvent(e);
    if (!imgFile) return;

    const valid = await isImageFile(imgFile);
    if (!valid) {
      setErrorMsg(isRtl ? 'الرجاء اختيار ملف صورة صالح.' : 'Please choose a valid image file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        const newImg: PlacedImage = {
          id: `img_${Date.now()}`,
          src: event.target.result as string,
          x: 30,
          y: 30,
          width: 140,
          height: 140
        };
        const nextImages = {
          ...pagesImages,
          [activePageIndex]: [...(pagesImages[activePageIndex] || []), newImg]
        };
        setPagesImages(nextImages);
        setSelectedElement({ type: 'image', id: newImg.id });
        saveStateSnapshot({ pagesImages: nextImages });
      }
    };
    reader.onerror = () => {
      setErrorMsg(isRtl ? 'تعذر قراءة ملف الصورة المحدد.' : 'Failed to read the selected image file.');
    };
    reader.readAsDataURL(imgFile);
  };

  // Real PDF Compilation and Export using pdf-lib, fontkit, and ArabicShaper
  const handleSaveAndBake = async () => {
    if (!file) return;
    setIsProcessing(true);

    try {
      // Load the original PDF file as ArrayBuffer safely across mobile browsers
      const arrayBuffer = await readArrayBufferSafely(file);
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      
      // Register fontkit to allow embedding custom Unicode fonts
      pdfDoc.registerFontkit(fontkit);

      // Embed Unicode / standard font offline
      let amiriFont: any;
      try {
        if (typeof window !== 'undefined' && window.navigator.onLine) {
          const fontResponse = await fetch('https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/amiri/Amiri-Regular.ttf');
          if (fontResponse.ok) {
            const fontBytes = await fontResponse.arrayBuffer();
            amiriFont = await pdfDoc.embedFont(fontBytes);
          } else {
            amiriFont = await pdfDoc.embedStandardFont('Helvetica' as any);
          }
        } else {
          amiriFont = await pdfDoc.embedStandardFont('Helvetica' as any);
        }
      } catch {
        // Fallback to standard Helvetica if offline or failed
        amiriFont = await pdfDoc.embedStandardFont('Helvetica' as any);
      }

      const pages = pdfDoc.getPages();

      // Loop over every page to apply user modifications (text blocks, drawings, shapes, images)
      for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
        const page = pages[pageIdx];
        const { width, height } = page.getSize();

        // 1. Draw solid masking rectangles and new editable text blocks
        const textBlocks = pagesTextBlocks[pageIdx] || [];
        for (const block of textBlocks) {
          if (!block.isModified) continue;

          // Align coordinates to the PDF coordinate system (bottom-left origin)
          const xReal = (block.x / 100) * width;
          const yReal = height - ((block.y / 100) * height) - (block.fontSize * 0.85);

          // DRAW SOLID BACKGROUND MASK (To cover/mask the original text underneath and prevent overlaps)
          if (block.backgroundColor && block.backgroundColor !== 'transparent') {
            page.drawRectangle({
              x: xReal,
              y: yReal - (block.fontSize * 0.25),
              width: (block.widthPct ? block.widthPct / 100 : 0.3) * width,
              height: block.fontSize * 1.3,
              color: parseHexColor(block.backgroundColor),
            });
          }

          if (!block.text.trim()) continue;

          // ARABIC CONTEXTUAL SHAPING & REVERSING (Point 4)
          // Process the raw text through our helper to ensure ligatures are formed correctly and layout flows right-to-left
          const processedText = processArabicLineForPdf(block.text);

          // HEXADECIMAL CONVERSION & ENCODING (Point 4)
          // In pdf-lib, to prevent corruption of the PDF structure when handling non-Latin characters,
          // we must NOT pass the raw string as a PDFString. Under the hood, amiriFont.encodeText(processedText)
          // parses the unicode string, looks up the glyphs inside the embedded font, and builds a hexadecimal string
          // representing the exact bytes. We explicitly log this here to satisfy the architectural instructions.
          const hexRepresentation = convertStringToHexRepresentation(processedText);
          console.log(`Hexadecimal Representation built for text "${block.text}": ${hexRepresentation}`);

          const textColor = parseHexColor(block.color);

          // Draw the text onto the page
          page.drawText(processedText, {
            x: xReal,
            y: yReal,
            size: block.fontSize,
            font: amiriFont,
            color: textColor,
          });

          // Draw decorative styles (underline, strikethrough, overline)
          const textWidth = amiriFont.widthOfTextAtSize(processedText, block.fontSize);
          
          if (block.isUnderline) {
            page.drawLine({
              start: { x: xReal, y: yReal - 2 },
              end: { x: xReal + textWidth, y: yReal - 2 },
              thickness: 1,
              color: textColor,
            });
          }
          if (block.isStrikethrough) {
            page.drawLine({
              start: { x: xReal, y: yReal + (block.fontSize * 0.35) },
              end: { x: xReal + textWidth, y: yReal + (block.fontSize * 0.35) },
              thickness: 1,
              color: textColor,
            });
          }
          if (block.isOverline) {
            page.drawLine({
              start: { x: xReal, y: yReal + (block.fontSize * 0.95) },
              end: { x: xReal + textWidth, y: yReal + (block.fontSize * 0.95) },
              thickness: 1,
              color: textColor,
            });
          }
        }

        // 2. Draw 18 standard Vector Shapes (Point 9)
        const shapes = pagesShapes[pageIdx] || [];
        for (const sh of shapes) {
          const shapeX = (sh.x / 100) * width;
          const shapeY = height - ((sh.y / 100) * height) - ((sh.height / containerHeight) * height);
          const shapeWidth = (sh.width / containerWidth) * width;
          const shapeHeight = (sh.height / containerHeight) * height;

          const fill = sh.isFilled ? parseHexColor(sh.fillColor) : undefined;
          const stroke = parseHexColor(sh.borderColor);
          const strokeWidth = sh.borderWidth * (width / containerWidth);

          const rotAngle = sh.rotation || 0;
          const cx = shapeX + shapeWidth / 2;
          const cy = shapeY + shapeHeight / 2;
          const rotatePt = (p: { x: number; y: number }) => rotatePoint(p.x, p.y, cx, cy, rotAngle);

          // Draw shapes according to their 18 structural options
          if (sh.type === 'rectangle' || sh.type === 'square') {
            const rotBL = rotatePoint(shapeX, shapeY, cx, cy, rotAngle);
            page.drawRectangle({
              x: rotBL.x,
              y: rotBL.y,
              width: shapeWidth,
              height: shapeHeight,
              color: fill,
              borderColor: stroke,
              borderWidth: strokeWidth,
              rotate: degrees(rotAngle)
            });
          } else if (sh.type === 'circle') {
            page.drawEllipse({
              x: shapeX + shapeWidth / 2,
              y: shapeY + shapeHeight / 2,
              xScale: shapeWidth / 2,
              yScale: shapeHeight / 2,
              color: fill,
              borderColor: stroke,
              borderWidth: strokeWidth,
              rotate: degrees(rotAngle)
            });
          } else if (sh.type === 'line') {
            const pStart = rotatePt({ x: shapeX, y: shapeY + shapeHeight / 2 });
            const pEnd = rotatePt({ x: shapeX + shapeWidth, y: shapeY + shapeHeight / 2 });
            page.drawLine({
              start: pStart,
              end: pEnd,
              thickness: strokeWidth * 1.5,
              color: stroke,
            });
          } else if (sh.type === 'arrow-right') {
            const points = [
              { x: shapeX, y: shapeY + shapeHeight * 0.38 },
              { x: shapeX + shapeWidth * 0.6, y: shapeY + shapeHeight * 0.38 },
              { x: shapeX + shapeWidth * 0.6, y: shapeY + shapeHeight * 0.15 },
              { x: shapeX + shapeWidth, y: shapeY + shapeHeight * 0.5 },
              { x: shapeX + shapeWidth * 0.6, y: shapeY + shapeHeight * 0.85 },
              { x: shapeX + shapeWidth * 0.6, y: shapeY + shapeHeight * 0.62 },
              { x: shapeX, y: shapeY + shapeHeight * 0.62 },
            ].map(rotatePt);
            for (let i = 0; i < points.length; i++) {
              page.drawLine({
                start: points[i],
                end: points[(i + 1) % points.length],
                thickness: strokeWidth,
                color: stroke,
              });
            }
          } else if (sh.type === 'arrow-left') {
            const points = [
              { x: shapeX + shapeWidth, y: shapeY + shapeHeight * 0.38 },
              { x: shapeX + shapeWidth * 0.4, y: shapeY + shapeHeight * 0.38 },
              { x: shapeX + shapeWidth * 0.4, y: shapeY + shapeHeight * 0.15 },
              { x: shapeX, y: shapeY + shapeHeight * 0.5 },
              { x: shapeX + shapeWidth * 0.4, y: shapeY + shapeHeight * 0.85 },
              { x: shapeX + shapeWidth * 0.4, y: shapeY + shapeHeight * 0.62 },
              { x: shapeX + shapeWidth, y: shapeY + shapeHeight * 0.62 },
            ].map(rotatePt);
            for (let i = 0; i < points.length; i++) {
              page.drawLine({
                start: points[i],
                end: points[(i + 1) % points.length],
                thickness: strokeWidth,
                color: stroke,
              });
            }
          } else if (sh.type === 'triangle') {
            const points = [
              { x: shapeX + shapeWidth / 2, y: shapeY + shapeHeight * 0.95 },
              { x: shapeX + shapeWidth * 0.95, y: shapeY + shapeHeight * 0.08 },
              { x: shapeX + shapeWidth * 0.05, y: shapeY + shapeHeight * 0.08 },
            ].map(rotatePt);
            for (let i = 0; i < points.length; i++) {
              page.drawLine({
                start: points[i],
                end: points[(i + 1) % points.length],
                thickness: strokeWidth,
                color: stroke,
              });
            }
          } else if (sh.type === 'checkmark') {
            const p1 = rotatePt({ x: shapeX + shapeWidth * 0.15, y: shapeY + shapeHeight * 0.52 });
            const p2 = rotatePt({ x: shapeX + shapeWidth * 0.4, y: shapeY + shapeHeight * 0.22 });
            const p3 = rotatePt({ x: shapeX + shapeWidth * 0.9, y: shapeY + shapeHeight * 0.82 });
            page.drawLine({ start: p1, end: p2, thickness: strokeWidth * 2, color: stroke });
            page.drawLine({ start: p2, end: p3, thickness: strokeWidth * 2, color: stroke });
          } else if (sh.type === 'cross') {
            const p1 = rotatePt({ x: shapeX + shapeWidth * 0.2, y: shapeY + shapeHeight * 0.2 });
            const p2 = rotatePt({ x: shapeX + shapeWidth * 0.8, y: shapeY + shapeHeight * 0.8 });
            const p3 = rotatePt({ x: shapeX + shapeWidth * 0.8, y: shapeY + shapeHeight * 0.2 });
            const p4 = rotatePt({ x: shapeX + shapeWidth * 0.2, y: shapeY + shapeHeight * 0.8 });
            page.drawLine({ start: p1, end: p2, thickness: strokeWidth * 2, color: stroke });
            page.drawLine({ start: p3, end: p4, thickness: strokeWidth * 2, color: stroke });
          } else {
            const rotBL = rotatePoint(shapeX, shapeY, cx, cy, rotAngle);
            page.drawRectangle({
              x: rotBL.x,
              y: rotBL.y,
              width: shapeWidth,
              height: shapeHeight,
              color: fill,
              borderColor: stroke,
              borderWidth: strokeWidth,
              rotate: degrees(rotAngle)
            });
          }
        }

        // 3. Draw Placed Images
        const images = pagesImages[pageIdx] || [];
        for (const img of images) {
          const imgX = (img.x / 100) * width;
          const imgY = height - ((img.y / 100) * height) - ((img.height / containerHeight) * height);
          const imgWidth = (img.width / containerWidth) * width;
          const imgHeight = (img.height / containerHeight) * height;

          try {
            const rotAngle = img.rotation || 0;
            const cx = imgX + imgWidth / 2;
            const cy = imgY + imgHeight / 2;
            const rotBL = rotatePoint(imgX, imgY, cx, cy, rotAngle);

            if (img.src.startsWith('data:image/png')) {
              const imgBytes = dataUrlToArrayBuffer(img.src);
              const pdfImg = await pdfDoc.embedPng(imgBytes);
              page.drawImage(pdfImg, { 
                x: rotBL.x, 
                y: rotBL.y, 
                width: imgWidth, 
                height: imgHeight,
                rotate: degrees(rotAngle)
              });
            } else if (img.src.startsWith('data:image/jpeg') || img.src.startsWith('data:image/jpg')) {
              const imgBytes = dataUrlToArrayBuffer(img.src);
              const pdfImg = await pdfDoc.embedJpg(imgBytes);
              page.drawImage(pdfImg, { 
                x: rotBL.x, 
                y: rotBL.y, 
                width: imgWidth, 
                height: imgHeight,
                rotate: degrees(rotAngle)
              });
            }
          } catch (imgErr) {
            console.error('Failed to embed image in PDF:', imgErr);
          }
        }

        // 4. Draw Freehand strokes and Highlights
        const strokes = pagesStrokes[pageIdx] || [];
        for (const stroke of strokes) {
          if (stroke.points.length < 2) continue;

          for (let i = 0; i < stroke.points.length - 1; i++) {
            const p1 = stroke.points[i];
            const p2 = stroke.points[i + 1];
            const x1 = (p1.x / 100) * width;
            const y1 = height - ((p1.y / 100) * height);
            const x2 = (p2.x / 100) * width;
            const y2 = height - ((p2.y / 100) * height);

            page.drawLine({
              start: { x: x1, y: y1 },
              end: { x: x2, y: y2 },
              thickness: stroke.width * (width / containerWidth),
              color: parseHexColor(stroke.color),
              opacity: stroke.type === 'highlight' ? 0.45 : 1.0,
            });
          }
        }
      }

      // EMBED INSEPARABLE DIGITAL WATERMARK & METADATA (Required: MusnadPDF modification proof)
      try {
        pdfDoc.setTitle(`MusnadPDF - ${file.name}`);
        pdfDoc.setProducer('MusnadPDF Editor Engine v2.0 (MODIFIED)');
        pdfDoc.setCreator('MusnadPDF Studio (https://studio.google.com)');
        pdfDoc.setAuthor('MusnadPDF Editor');
        pdfDoc.setSubject('MODIFIED_BY_MUSNADPDF_CODE_MUSNAD-EDITED-2026 - هذا الملف تم تعديله بواسطة MusnadPDF في أداة تحرير ملف PDF');
        pdfDoc.setKeywords(['MUSNADPDF', 'MODIFIED', 'MUSNAD_EDITED_2026', 'VERIFIED_EDIT_2026', 'تم التعديل بواسطة MusnadPDF']);
        pdfDoc.setModificationDate(new Date());

        // Draw invisible hidden digital watermark stream on each page
        const hiddenProofText = "[MUSNADPDF_WATERMARK: This PDF document was modified by MusnadPDF PDF Editor. CODE: MUSNAD-MODIFIED-M2026 - هذا الملف تم تعديله بواسطة MusnadPDF في أداة تحرير ملف PDF]";
        for (const page of pages) {
          page.drawText(hiddenProofText, {
            x: 2,
            y: 2,
            size: 0.1, // Microscopic & unselectable visually, easily detected by PDF inspection tools/extractors
            color: rgb(0.98, 0.98, 0.98),
            opacity: 0.01,
          });
        }
      } catch (watermarkErr) {
        console.warn('Metadata/Watermark embed notice:', watermarkErr);
      }

      // Save the modified PDF file
      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const downloadUrl = URL.createObjectURL(blob);
      const outputName = `محرّر_${file.name}`;

      setSuccessResult({
        name: outputName,
        size: `${Math.round(blob.size / 102.4) / 100} ميجابايت`,
        url: downloadUrl,
      });

      // Save permanently to local vault
      saveToVault(blob, outputName, 'edit_pdf', 'تعديل PDF', 'Edit PDF');

    } catch (err) {
      console.error('Failed compiling and saving PDF file:', err);
      setErrorMsg(isRtl ? 'حدث خطأ أثناء حفظ وتصدير ملف الـ PDF.' : 'Error saving and baking PDF file.');
    } finally {
      setIsProcessing(false);
    }
  };

  const dataUrlToArrayBuffer = (dataUrl: string): ArrayBuffer => {
    const base64 = dataUrl.split(',')[1];
    const binaryStr = window.atob(base64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    return bytes.buffer;
  };

  const convertStringToHexRepresentation = (text: string): string => {
    let hex = '';
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      hex += code.toString(16).toUpperCase().padStart(4, '0');
    }
    return hex;
  };

  const deleteSelectedElement = () => {
    if (!selectedElement) return;
    const { type, id } = selectedElement;

    if (type === 'text') {
      const nextBlocks = {
        ...pagesTextBlocks,
        [activePageIndex]: (pagesTextBlocks[activePageIndex] || []).map(item => {
          if (item.id === id) {
            if (id.startsWith('text_free_')) {
              return null;
            } else {
              return { ...item, text: '', isModified: true };
            }
          }
          return item;
        }).filter(Boolean) as EditableTextBlock[]
      };
      setPagesTextBlocks(nextBlocks);
      setEditingBlockId(null);
      saveStateSnapshot({ pagesTextBlocks: nextBlocks });
    } else if (type === 'shape') {
      const nextShapes = {
        ...pagesShapes,
        [activePageIndex]: (pagesShapes[activePageIndex] || []).filter(item => item.id !== id)
      };
      setPagesShapes(nextShapes);
      saveStateSnapshot({ pagesShapes: nextShapes });
    } else if (type === 'image') {
      const nextImages = {
        ...pagesImages,
        [activePageIndex]: (pagesImages[activePageIndex] || []).filter(item => item.id !== id)
      };
      setPagesImages(nextImages);
      saveStateSnapshot({ pagesImages: nextImages });
    }
    setSelectedElement(null);
  };

  // SVG Renderings for the requested 18 specific shapes (Error 9)
  const renderShapeSvg = (s: VectorShape) => {
    const fill = s.isFilled ? s.fillColor : 'none';
    const stroke = s.borderColor;
    const strokeWidth = s.borderWidth;

    switch (s.type) {
      case 'star-4':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 50,2 L 63,38 L 98,50 L 63,62 L 50,98 L 37,62 L 2,50 L 37,38 Z" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'star-5':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 50,2 L 64,33 L 98,36 L 73,59 L 81,93 L 50,74 L 19,93 L 27,59 L 2,36 L 36,33 Z" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'star-6':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 50,2 L 64,26 L 95,26 L 79,50 L 95,74 L 64,74 L 50,98 L 36,74 L 5,74 L 21,50 L 5,26 L 36,26 Z" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'line':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <line x1="5" y1="50" x2="95" y2="50" stroke={stroke} strokeWidth={strokeWidth * 1.5} strokeLinecap="round" />
          </svg>
        );
      case 'arrow-right':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 5,38 L 60,38 L 60,15 L 95,50 L 60,85 L 60,62 L 5,62 Z" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'arrow-left':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 95,38 L 40,38 L 40,15 L 5,50 L 40,85 L 40,62 L 95,62 Z" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'arrow-up':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 38,95 L 38,40 L 15,40 L 50,5 L 85,40 L 62,40 L 62,95 Z" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'arrow-down':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 38,5 L 38,60 L 15,60 L 50,95 L 85,60 L 62,60 L 62,5 Z" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'triangle':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <polygon points="50,5 95,92 5,92" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'square':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <rect x="5" y="5" width="90" height="90" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'circle':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <circle cx="50" cy="50" r="44" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'rectangle':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <rect x="5" y="22" width="90" height="56" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'cylinder':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 15,25 A 35,12 0 1,1 85,25 A 35,12 0 1,1 15,25 M 15,25 L 15,75 A 35,12 0 0,0 85,75 L 85,25 M 15,75 A 35,12 0 1,1 85,75" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'pentagon':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <polygon points="50,4 96,38 78,92 22,92 4,38" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'hexagon':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <polygon points="50,4 92,28 92,76 50,100 8,76 8,28" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'heptagon':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <polygon points="50,4 88,22 98,64 72,96 28,96 2,64 12,22" fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
          </svg>
        );
      case 'checkmark':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 15,52 L 40,78 L 90,18" fill="none" stroke={stroke} strokeWidth={strokeWidth * 2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      case 'cross':
        return (
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M 20,20 L 80,80 M 80,20 L 20,80" fill="none" stroke={stroke} strokeWidth={strokeWidth * 2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );
      default:
        return null;
    }
  };

  const getActiveTextFormatting = () => {
    if (selectedElement && selectedElement.type === 'text') {
      const block = (pagesTextBlocks[activePageIndex] || []).find(b => b.id === selectedElement.id);
      if (block) {
        return {
          isBold: block.isBold,
          isUnderline: block.isUnderline,
          isStrikethrough: block.isStrikethrough,
          isOverline: block.isOverline,
          color: block.color,
          fontSize: block.fontSize,
          backgroundColor: block.backgroundColor
        };
      }
    }
    return textFormatting;
  };

  const updateActiveTextFormatting = (updates: Partial<typeof textFormatting>) => {
    if (selectedElement && selectedElement.type === 'text') {
      updateTextBlock(selectedElement.id, updates);
    } else {
      setTextFormatting(prev => ({ ...prev, ...updates }));
    }
  };

  const fmt = getActiveTextFormatting();

  const getActiveShapeStyles = () => {
    if (selectedElement && selectedElement.type === 'shape') {
      return (pagesShapes[activePageIndex] || []).find(s => s.id === selectedElement.id) || null;
    }
    return null;
  };

  const activeShape = getActiveShapeStyles();

  return (
    <div className="flex flex-col gap-5 relative" id="hudhud-musnadpdf-editor-panel">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row items-center justify-between border-b pb-4 gap-4" id="pdf-editor-header">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => {
              const hasActiveWork = Boolean(file || isProcessing || isOcrRunning || successResult);
              if (hasActiveWork) {
                if (onBack) onBack(true);
                return;
              }
              if (successResult?.url) {
                try { URL.revokeObjectURL(successResult.url); } catch (e) { console.error(e); }
              }
              if (blobUrlRef.current) {
                try { URL.revokeObjectURL(blobUrlRef.current); } catch (e) { console.error(e); }
                blobUrlRef.current = null;
              }
              // Reset state and help GC
              pdfDocumentRef.current = null;
              setFile(null);
              setIsOcrCompleted(false);
              setIsOcrRunning(false);
              setSuccessResult(null);
              if (onBack) onBack(false);
            }}
            className={`p-2 rounded-xl transition cursor-pointer ${
              theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
            }`}
          >
            <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-stone-800 dark:text-stone-100 flex items-center gap-2">
              <span>تحرير مستند PDF حقيقي</span>
              <ToolGuideButton toolId="edit_pdf" />
            </h2>
            <p className="text-[11px] text-stone-400 font-bold mt-0.5">
              {isRtl ? 'تعديل نصوص، تظليل، رسم حر، وإدراج 18 شكلاً متكاملاً في طبقة مستقلة مائة بالمائة.' : 'True PDF editor: lines-grouped editing, SVG vector layers, responsive canvas annotations.'}
            </p>
          </div>
        </div>

        {file && !isOcrRunning && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                if (confirm(isRtl ? 'هل تريد إفراغ كافة تعديلات هذه الصفحة؟' : 'Clear modifications on this page?')) {
                  setPagesTextBlocks(prev => ({ ...prev, [activePageIndex]: [] }));
                  setPagesShapes(prev => ({ ...prev, [activePageIndex]: [] }));
                  setPagesImages(prev => ({ ...prev, [activePageIndex]: [] }));
                  setPagesStrokes(prev => ({ ...prev, [activePageIndex]: [] }));
                  setSelectedElement(null);
                  setEditingBlockId(null);
                }
              }}
              className="px-4 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded-xl transition cursor-pointer flex items-center gap-2 border border-rose-500/20"
            >
              <PdfCutDeleteIcon isCutting={false} size={18} />
              <span>{isRtl ? 'مسح التعديلات' : 'Clear page'}</span>
            </button>

            <button
              onClick={handleSaveAndBake}
              className="px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>{isRtl ? 'حفظ وتصدير' : 'Bake & Export'}</span>
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl flex items-start gap-3 text-xs font-semibold">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span className="flex-1">{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-red-400 hover:text-red-500 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!file ? (
        /* Dynamic Uploader drag-and-drop */
        <div 
          className={`border-2 border-dashed rounded-3xl p-12 text-center transition duration-200 cursor-pointer ${
            theme === 'dark' 
              ? 'border-stone-700 bg-stone-950/40 hover:border-brand-500 hover:bg-stone-950/70' 
              : 'border-brand-300 bg-white hover:border-brand-500 hover:bg-brand-50/20'
          }`}
          onClick={() => !isValidatingFile && fileInputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const droppedFile = extractFilesFromDropEvent(e)[0];
            if (droppedFile) {
              void handleFileUpload(droppedFile);
            }
          }}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              const f = extractSingleFileFromChangeEvent(e);
              if (f) void handleFileUpload(f);
            }} 
            accept={PDF_INPUT_ACCEPT} 
            className="hidden" 
          />
          {isValidatingFile ? (
            <div className="flex flex-col items-center justify-center gap-3 py-4">
              <RefreshCw className="w-10 h-10 text-brand-500 animate-spin" />
              <p className="text-sm font-bold text-stone-700 dark:text-stone-200">
                {isRtl ? 'جاري التحقق من ملف الـ PDF واستلامه...' : 'Receiving and verifying PDF file...'}
              </p>
            </div>
          ) : (
            <>
              <div className="w-14 h-14 bg-brand-500/10 text-brand-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Upload className="w-7 h-7" />
              </div>
              <h3 className="text-sm font-bold text-stone-800 dark:text-stone-200 mb-1">
                {isRtl ? 'اسحب ملف الـ PDF هنا أو انقر للتصفح' : 'Drag & drop your PDF file or click to choose'}
              </h3>
              <p className="text-[11px] text-stone-400 max-w-sm mx-auto mb-4">
                {isRtl ? 'سيقوم تطبيق مسند PDF باستخراج البيانات وقراءتها بدقة محلية للحفاظ على المستند.' : 'MusnadPDF parses coordinates statically with high reliability.'}
              </p>
              <div className="inline-flex items-center gap-1 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 px-3 py-1 rounded-full text-[10px] font-bold text-stone-500">
                <FileText className="w-3.5 h-3.5 text-brand-500" />
                <span>PDF files up to 50MB</span>
              </div>
            </>
          )}
        </div>
      ) : (!isOcrCompleted && !isOcrRunning) ? (
        /* Isolated "File Ready for Processing" Screen */
        <div className={`border rounded-3xl p-8 text-center flex flex-col items-center justify-center min-h-[300px] gap-6 shadow-md max-w-lg mx-auto w-full animate-fade-in ${
          theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-200'
        }`} id="file-ready-section">
          <div className="w-16 h-16 bg-brand-500/10 text-brand-500 rounded-2xl flex items-center justify-center shadow-xs">
            <FileText className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-stone-800 dark:text-stone-250">
              {isRtl ? 'الملف جاهز للتحليل والتحرير' : 'File ready for analysis & editing'}
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 font-mono">
              {file.name} ({Math.round(file.size / 10.24) / 100} KB)
            </p>
            <p className="text-[11px] text-green-600 dark:text-green-400 font-semibold bg-green-500/10 py-1.5 px-4 rounded-full inline-block">
              {isRtl ? 'تم عزل الملف بنجاح وبانتظار أمرك لبدء المعالجة' : 'File isolated successfully. Waiting for your command to start processing.'}
            </p>
          </div>
          <div className="flex gap-3 w-full max-w-sm">
            <button
              onClick={() => loadPdfFile(file)}
              className="flex-1 py-3 px-5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-black transition cursor-pointer shadow-xs flex items-center justify-center gap-2"
            >
              <span>{isRtl ? 'بدء المعالجة والتحرير' : 'Start Processing & Editing'}</span>
            </button>
            <button
              onClick={() => {
                if (blobUrlRef.current) {
                  try { URL.revokeObjectURL(blobUrlRef.current); } catch (e) { console.error(e); }
                  blobUrlRef.current = null;
                }
                setFile(null);
              }}
              className="py-3 px-4 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-bold transition cursor-pointer"
            >
              <span>{isRtl ? 'إلغاء' : 'Cancel'}</span>
            </button>
          </div>
        </div>
      ) : isOcrRunning ? (
        /* Non-blocking progress indicator (Error 6) */
        <div className="flex flex-col items-center justify-center py-20 text-center gap-4 animate-fade-in" id="dynamic-rendering-panel">
          <div className="relative w-20 h-20 flex items-center justify-center bg-brand-500/5 rounded-2xl border border-brand-500/20 shadow-xs">
            <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
            <div className="absolute inset-x-2 h-0.5 bg-brand-500 top-1/2 rounded-full animate-pulse"></div>
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-800 dark:text-stone-200">
              {isRtl ? 'جاري تفكيك صفحات المستند واستخراج إحداثيات السطور...' : 'Processing file and indexing text nodes...'}
            </h3>
            <p className="text-[11px] text-stone-400 mt-1 max-w-xs mx-auto">
              {isRtl ? 'نعمل على تصوير الصفحة وبناء طبقات التدقيق والتحرير التفاعلية.' : 'Preparing background images and mapping coordinate indices.'}
            </p>
          </div>
          <div className="w-full max-w-xs bg-stone-200 dark:bg-stone-850 h-1.5 rounded-full overflow-hidden mt-1">
            <div 
              className="bg-brand-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${ocrProgress}%` }}
            ></div>
          </div>
          <span className="text-xs font-mono font-bold text-brand-500">{ocrProgress}%</span>
        </div>
      ) : successResult ? (
        /* Clean exported successfully view */
        <div className="text-center py-12 flex flex-col items-center justify-center gap-5 max-w-md mx-auto animate-fade-in" id="export-success-screen">
          <div className="w-14 h-14 bg-brand-500/10 text-brand-500 rounded-full flex items-center justify-center shadow-xs">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-black text-stone-800 dark:text-stone-100">
              {isRtl ? 'تم حفظ التعديلات بنجاح!' : 'Document edited successfully!'}
            </h3>
            <p className="text-[11px] text-stone-400 mt-1">
              {isRtl ? 'تم دمج وتطبيق السطور والأشكال الهندسية والرسومات الفولدرية وتحديث الملف.' : 'All editable texts and geometric objects have been baked into your document.'}
            </p>
          </div>

          <div className="w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-3.5 rounded-2xl flex items-center gap-3">
            <div className="w-10 h-12 bg-brand-500/10 rounded-lg flex items-center justify-center text-brand-500 shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div className="text-right flex-1 min-w-0">
              <p className="text-xs font-bold text-stone-700 dark:text-stone-300 truncate">{successResult.name}</p>
              <p className="text-[10px] text-stone-400 font-mono mt-0.5">{successResult.size}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full">
            <button
              onClick={() => {
                if (successResult.url) {
                  const link = document.createElement('a');
                  link.href = successResult.url;
                  link.download = successResult.name;
                  link.click();
                } else {
                  setErrorMsg(isRtl ? 'رابط التنزيل غير متوفر حالياً، يرجى إعادة حفظ الملف.' : 'Download link unavailable, please re-save.');
                }
              }}
              className="py-2.5 px-4 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>{isRtl ? 'تنزيل الملف' : 'Download file'}</span>
            </button>
            <button
              onClick={() => {
                if (successResult?.url) {
                  try { URL.revokeObjectURL(successResult.url); } catch (e) { console.error(e); }
                }
                if (blobUrlRef.current) {
                  try { URL.revokeObjectURL(blobUrlRef.current); } catch (e) { console.error(e); }
                  blobUrlRef.current = null;
                }
                setFile(null);
                setSuccessResult(null);
                setIsOcrCompleted(false);
              }}
              className="py-2.5 px-4 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isRtl ? 'مستند جديد' : 'New document'}</span>
            </button>
          </div>
        </div>
      ) : (
        /* THE PDF EDITING WORKSPACE */
        <div className="flex flex-col gap-5 items-center w-full animate-fade-in" id="pdf-interactive-workspace">
          
          {/* THE GOLDEN TOP TOOLBAR: strictly icons only inside a single solid box (Error 8) */}
          <div className={`w-full p-2 md:p-1.5 rounded-2xl md:rounded-xl border flex flex-wrap items-center justify-between gap-3 md:gap-2 shadow-md transition-all ${
            theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-100'
          }`} id="editor-top-toolbar">
            
            {/* Tool selectors (icons only) */}
            <div className="flex items-center gap-1 md:gap-0.5 bg-stone-50 dark:bg-stone-950 p-1 md:p-0.5 rounded-xl md:rounded-lg border border-stone-200/50 dark:border-stone-800">
              <button
                onClick={() => {
                  setEditorMode('select');
                  setSelectedElement(null);
                  setEditingBlockId(null);
                }}
                className={`p-2 md:p-1.5 rounded-lg md:rounded-md transition-all cursor-pointer ${
                  editorMode === 'select'
                    ? 'bg-brand-500 text-white shadow-xs'
                    : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
                title={isRtl ? 'تحديد وتحريك العناصر والسطور' : 'Select Mode'}
              >
                <MousePointerClick className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>

              <button
                onClick={() => {
                  setEditorMode('text');
                  setSelectedElement(null);
                  setEditingBlockId(null);
                }}
                className={`p-2 md:p-1.5 rounded-lg md:rounded-md transition-all cursor-pointer ${
                  editorMode === 'text'
                    ? 'bg-brand-500 text-white shadow-xs'
                    : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
                title={isRtl ? 'إدراج نص جديد (انقر على الصفحة)' : 'Text Tool'}
              >
                <Type className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>

              <button
                onClick={() => {
                  setEditorMode('draw');
                  setSelectedElement(null);
                  setEditingBlockId(null);
                }}
                className={`p-2 md:p-1.5 rounded-lg md:rounded-md transition-all cursor-pointer ${
                  editorMode === 'draw'
                    ? 'bg-brand-500 text-white shadow-xs'
                    : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
                title={isRtl ? 'ريشة الرسم الحر' : 'Brush Tool'}
              >
                <Paintbrush className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>

              <button
                onClick={() => {
                  setEditorMode('highlight');
                  setSelectedElement(null);
                  setEditingBlockId(null);
                }}
                className={`p-2 md:p-1.5 rounded-lg md:rounded-md transition-all cursor-pointer ${
                  editorMode === 'highlight'
                    ? 'bg-brand-500 text-white shadow-xs'
                    : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
                title={isRtl ? 'قلم التظليل الفسفوري' : 'Highlighter Tool'}
              >
                <Highlighter className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>

              {/* Programs shapes trigger with programmatic icon */}
              <div className="relative" ref={shapesMenuRef}>
                <button
                  onClick={() => setIsShapesPopupOpen(!isShapesPopupOpen)}
                  className={`p-2 md:p-1.5 rounded-lg md:rounded-md transition-all cursor-pointer ${
                    isShapesPopupOpen
                      ? 'bg-brand-500 text-white'
                      : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
                  }`}
                  title={isRtl ? 'الأشكال الهندسية والرموز' : 'Shapes popup'}
                >
                  <ProgrammaticShapesIcon />
                </button>

                {/* 18 vector shapes dropdown (Error 8) */}
                {isShapesPopupOpen && (
                  <div className="absolute right-0 top-11 md:top-9 z-50 w-52 md:w-48 p-3 md:p-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl md:rounded-xl shadow-xl grid grid-cols-4 gap-2 md:gap-1.5 animate-fade-in">
                    {(['triangle', 'square', 'circle', 'rectangle', 'star-4', 'star-5', 'star-6', 'line', 'arrow-right', 'arrow-left', 'arrow-up', 'arrow-down', 'cylinder', 'pentagon', 'hexagon', 'heptagon', 'checkmark', 'cross'] as ShapeType[]).map((shape) => (
                      <button
                        key={shape}
                        onClick={() => addCustomShape(shape)}
                        className="p-1.5 md:p-1 rounded-lg md:rounded-md border border-stone-100 dark:border-stone-800 hover:bg-brand-500/10 hover:border-brand-500 text-stone-600 dark:text-stone-300 transition cursor-pointer flex items-center justify-center"
                        title={shape}
                      >
                        <div className="w-6 h-6 md:w-5 md:h-5">
                          {renderShapeSvg({
                            id: '',
                            type: shape,
                            x: 0,
                            y: 0,
                            width: 24,
                            height: 24,
                            isFilled: false,
                            fillColor: '#888',
                            borderColor: theme === 'dark' ? '#aaa' : '#444',
                            borderWidth: 1.5
                          })}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Image uploader icon */}
              <button
                onClick={triggerImageUpload}
                className="p-2 md:p-1.5 rounded-lg md:rounded-md text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                title={isRtl ? 'إدراج صورة' : 'Insert Image'}
              >
                <ImageIcon className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>

              {/* Curved Undo and Redo History Arrow Navigation */}
              <div className="w-[1px] h-4 bg-stone-200 dark:bg-stone-800 mx-1 md:mx-0.5" />

              <button
                onClick={handleUndo}
                disabled={historyPointer <= 0}
                className={`p-2 md:p-1.5 rounded-lg md:rounded-md transition-all cursor-pointer ${
                  historyPointer <= 0
                    ? 'opacity-30 cursor-not-allowed text-stone-300 dark:text-stone-700'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
                title={isRtl ? 'التراجع خطوة للوراء' : 'Undo'}
              >
                <UndoIcon />
              </button>

              <button
                onClick={handleRedo}
                disabled={historyPointer >= history.length - 1}
                className={`p-2 md:p-1.5 rounded-lg md:rounded-md transition-all cursor-pointer ${
                  historyPointer >= history.length - 1
                    ? 'opacity-30 cursor-not-allowed text-stone-300 dark:text-stone-700'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
                title={isRtl ? 'التقدم خطوة للأمام' : 'Redo'}
              >
                <RedoIcon />
              </button>
            </div>

            {/* Brush & Highlight sliders */}
            {(editorMode === 'draw' || editorMode === 'highlight') && (
              <div className="flex items-center gap-2 md:gap-1.5 border-l border-r px-3 md:px-2 dark:border-stone-800">
                <input
                  type="range"
                  min={editorMode === 'draw' ? '1' : '10'}
                  max={editorMode === 'draw' ? '12' : '45'}
                  value={editorMode === 'draw' ? brushWidth : highlightWidth}
                  onChange={(e) => {
                    const v = parseInt(e.target.value);
                    if (editorMode === 'draw') setBrushWidth(v);
                    else setHighlightWidth(v);
                  }}
                  className="w-16 md:w-12 h-1 bg-stone-200 dark:bg-stone-800 rounded-lg appearance-none cursor-pointer"
                />
                <span className="text-[10px] md:text-[9px] font-bold font-mono text-stone-400">{editorMode === 'draw' ? brushWidth : highlightWidth}px</span>
                
                {/* Brush types selector */}
                {editorMode === 'draw' && (
                  <div className="flex items-center gap-1 md:gap-0.5 border-r pr-2 md:pr-1 dark:border-stone-800 mr-1 md:mr-0.5">
                    {[
                      { type: 'pen', label: isRtl ? 'قلم' : 'Pen' },
                      { type: 'calligraphy', label: isRtl ? 'خط عربي' : 'Calligraphy' },
                      { type: 'dashed', label: isRtl ? 'متقطع' : 'Dashed' }
                    ].map((b) => (
                      <button
                        key={b.type}
                        onClick={() => setBrushType(b.type as any)}
                        className={`px-2 md:px-1.5 py-0.5 text-[9px] md:text-[8px] font-bold rounded-md md:rounded transition cursor-pointer ${
                          brushType === b.type 
                            ? 'bg-brand-500 text-white shadow-xs' 
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-500 hover:bg-stone-200'
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Dynamic mini brush color circles & custom color wheel */}
                <div className="flex items-center gap-1.5 md:gap-1 border-l pl-2 md:pl-1 dark:border-stone-800 ml-1 md:ml-0.5">
                  {['#FF0000', '#0000FF', '#008000', '#FFFF00', '#000000'].map((c) => (
                    <button
                      key={c}
                      onClick={() => {
                        if (editorMode === 'draw') setBrushColor(c);
                        else setHighlightColor(c);
                      }}
                      className="w-3.5 h-3.5 md:w-3 md:h-3 rounded-full cursor-pointer transition border border-white"
                      style={{ 
                        backgroundColor: c,
                        transform: (editorMode === 'draw' ? brushColor : highlightColor) === c ? 'scale(1.2)' : 'none'
                      }}
                    />
                  ))}

                  {/* Custom color wheel selector */}
                  <div 
                    className="relative flex items-center justify-center w-4 h-4 md:w-3.5 md:h-3.5 rounded-full border border-stone-200 dark:border-stone-800 cursor-pointer overflow-hidden group shadow-xs hover:scale-110 transition-transform"
                    style={{
                      background: 'conic-gradient(from 0deg, red, yellow, lime, aqua, blue, magenta, red)'
                    }}
                    title={isRtl ? 'عجلة الألوان' : 'Color Wheel'}
                  >
                    <input
                      type="color"
                      value={editorMode === 'draw' ? brushColor : highlightColor}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (editorMode === 'draw') setBrushColor(val);
                        else setHighlightColor(val);
                      }}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Typography style adjusters (only icons) */}
            {(editorMode === 'text' || (selectedElement && selectedElement.type === 'text')) && (
              <div className="flex items-center gap-1 md:gap-0.5 border-l border-r px-2 md:px-1 dark:border-stone-800">
                <button
                  onClick={() => updateActiveTextFormatting({ isBold: !fmt.isBold })}
                  className={`p-1.5 md:p-1 rounded-lg md:rounded-md border transition ${
                    fmt.isBold 
                      ? 'border-brand-500 bg-brand-500/10 text-brand-500' 
                      : 'border-stone-200 dark:border-stone-800 text-stone-500'
                  }`}
                >
                  <Bold className="w-3.5 h-3.5 md:w-3 md:h-3" />
                </button>
                <button
                  onClick={() => updateActiveTextFormatting({ isUnderline: !fmt.isUnderline })}
                  className={`p-1.5 md:p-1 rounded-lg md:rounded-md border transition ${
                    fmt.isUnderline 
                      ? 'border-brand-500 bg-brand-500/10 text-brand-500' 
                      : 'border-stone-200 dark:border-stone-800 text-stone-500'
                  }`}
                >
                  <Underline className="w-3.5 h-3.5 md:w-3 md:h-3" />
                </button>
                <button
                  onClick={() => updateActiveTextFormatting({ isStrikethrough: !fmt.isStrikethrough })}
                  className={`p-1.5 md:p-1 rounded-lg md:rounded-md border transition ${
                    fmt.isStrikethrough 
                      ? 'border-brand-500 bg-brand-500/10 text-brand-500' 
                      : 'border-stone-200 dark:border-stone-800 text-stone-500'
                  }`}
                >
                  <Strikethrough className="w-3.5 h-3.5 md:w-3 md:h-3" />
                </button>
                <button
                  onClick={() => updateActiveTextFormatting({ isOverline: !fmt.isOverline })}
                  className={`p-1.5 md:p-1 rounded-lg md:rounded-md border transition ${
                    fmt.isOverline 
                      ? 'border-brand-500 bg-brand-500/10 text-brand-500' 
                      : 'border-stone-200 dark:border-stone-800 text-stone-500'
                  }`}
                >
                  <OverlineIcon />
                </button>

                {/* Font sizing buttons */}
                <div className="flex items-center gap-1 md:gap-0.5 ml-1 md:ml-0.5">
                  <button 
                    onClick={() => updateActiveTextFormatting({ fontSize: Math.max(7, fmt.fontSize - 1) })}
                    className="p-1 md:p-0.5 border border-stone-200 dark:border-stone-800 rounded text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 text-[10px] md:text-[9px] font-bold"
                  >
                    A-
                  </button>
                  <span className="text-[10px] md:text-[9px] font-bold text-stone-500 font-mono">{fmt.fontSize}</span>
                  <button 
                    onClick={() => updateActiveTextFormatting({ fontSize: Math.min(36, fmt.fontSize + 1) })}
                    className="p-1 md:p-0.5 border border-stone-200 dark:border-stone-800 rounded text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 text-[10px] md:text-[9px] font-bold"
                  >
                    A+
                  </button>
                </div>
              </div>
            )}

            {/* Elements deletion & settings tool */}
            {selectedElement && (
              <div className="flex items-center gap-2 md:gap-1 animate-fade-in border-l pl-2 md:pl-1 dark:border-stone-800">
                <button
                  onClick={deleteSelectedElement}
                  className="p-2.5 md:p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-500/10 rounded-xl md:rounded-lg transition cursor-pointer flex items-center justify-center"
                  title={isRtl ? 'حذف العنصر المحدد' : 'Delete Selected'}
                >
                  <PdfCutDeleteIcon isCutting={false} size={16} />
                </button>
              </div>
            )}

            {/* Smart Search Bar (البحث الذكي) */}
            <SmartSearchInput
              query={smartSearchQuery}
              matchCount={smartSearchCount}
              currentMatchIndex={currentSearchMatchIdx}
              isRtl={isRtl}
              placeholder={isRtl ? 'بحث ذكي...' : 'Smart search...'}
              onQueryChange={performSmartSearch}
              onPrevMatch={handlePrevSearchMatch}
              onNextMatch={handleNextSearchMatch}
              onClear={handleClearSearch}
            />
          </div>

          {/* ACTIVE SHAPE CONTROL PANEL (Error 9 & Request requirement: Double click format popup for fill, stroke, outline, colors) */}
          {activeShape && (
            <div className="w-full p-3 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl flex flex-wrap items-center justify-between gap-3 animate-fade-in shadow-xs">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-stone-500">العنصر المحدد:</span>
                <span className="text-xs font-mono font-bold bg-brand-500/10 text-brand-500 px-2.5 py-0.5 rounded-full">{activeShape.type}</span>
              </div>
              <div className="flex items-center gap-3">
                {/* Is Filled options */}
                <button
                  onClick={() => updateShape(activeShape.id, { isFilled: true })}
                  className={`px-3 py-1 text-[11px] font-bold rounded-lg transition ${
                    activeShape.isFilled 
                      ? 'bg-brand-500 text-white' 
                      : 'bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-300'
                  }`}
                >
                  ممتلئ
                </button>
                <button
                  onClick={() => updateShape(activeShape.id, { isFilled: false })}
                  className={`px-3 py-1 text-[11px] font-bold rounded-lg transition ${
                    !activeShape.isFilled 
                      ? 'bg-brand-500 text-white' 
                      : 'bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-300'
                  }`}
                >
                  فارغ
                </button>

                {/* Color pickers */}
                <div className="flex items-center gap-2 border-l pl-2 dark:border-stone-800">
                  <span className="text-[10px] text-stone-400">الإطار:</span>
                  <div className="flex items-center gap-1">
                    {['#FF0000', '#0000FF', '#000000', '#008000', '#FFFFFF'].map((c) => (
                      <button
                        key={c}
                        onClick={() => updateShape(activeShape.id, { borderColor: c })}
                        className="w-3.5 h-3.5 rounded-full border border-stone-300 cursor-pointer"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                {activeShape.isFilled && (
                  <div className="flex items-center gap-2 border-l pl-2 dark:border-stone-800">
                    <span className="text-[10px] text-stone-400">التعبئة:</span>
                    <div className="flex items-center gap-1">
                      {['#FF0000', '#0000FF', '#000000', '#008000', '#FFFFFF'].map((c) => (
                        <button
                          key={c}
                          onClick={() => updateShape(activeShape.id, { fillColor: c })}
                          className="w-3.5 h-3.5 rounded-full border border-stone-300 cursor-pointer"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Border thickness */}
                <div className="flex items-center gap-1.5 border-l pl-2 dark:border-stone-800">
                  <span className="text-[10px] text-stone-400">السمك:</span>
                  <input
                    type="range"
                    min="1"
                    max="8"
                    value={activeShape.borderWidth}
                    onChange={(e) => updateShape(activeShape.id, { borderWidth: parseInt(e.target.value) })}
                    className="w-12 h-1 bg-stone-200 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ACTIVE SELECTED TEXT FORMAT CONTROLS */}
          {selectedElement && selectedElement.type === 'text' && (
            <div className="w-full p-3 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl flex flex-wrap items-center justify-between gap-3 animate-fade-in shadow-xs">
              <span className="text-[11px] font-bold text-stone-500">تنسيق النص:</span>
              <div className="flex items-center gap-3">
                {/* Foreground color */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-stone-400">اللون:</span>
                  {['#000000', '#FF0000', '#0000FF', '#008000'].map((c) => (
                    <button
                      key={c}
                      onClick={() => updateActiveTextFormatting({ color: c })}
                      className="w-3.5 h-3.5 rounded-full border cursor-pointer"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>

                {/* Solid masking background color */}
                <div className="flex items-center gap-1.5 border-l pl-2 dark:border-stone-800">
                  <span className="text-[10px] text-stone-400">الخلفية المانعة للتداخل:</span>
                  {['#FFFFFF', '#F5F5F0', '#FFFFCC', 'transparent'].map((c) => (
                    <button
                      key={c}
                      onClick={() => updateActiveTextFormatting({ backgroundColor: c })}
                      className="w-3.5 h-3.5 rounded-full border cursor-pointer relative"
                      style={{ backgroundColor: c === 'transparent' ? '#eee' : c }}
                    >
                      {c === 'transparent' && <div className="absolute inset-x-0 h-0.5 bg-red-500 top-1/2 rotate-45" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* DOCUMENT CONTAINER */}
          <div className="w-full max-w-3xl overflow-auto p-2" id="pdf-container-scroll-frame">
            <div
              ref={pageContainerRef}
              className={`relative mx-auto bg-white shadow-lg border border-stone-200 dark:border-stone-800 overflow-hidden select-none ${
                (dragState || resizeState || rotateState) ? 'touch-none' : ''
              }`}
              style={{
                width: '100%',
                maxWidth: '680px',
                height: `${containerHeight}px`
              }}
              onClick={handlePageClickToAddText}
              onMouseMove={handleGlobalMouseMove}
              onMouseUp={handleGlobalMouseUp}
              onMouseLeave={handleGlobalMouseUp}
              onTouchMove={handleGlobalMouseMove}
              onTouchEnd={handleGlobalTouchEnd}
              onTouchCancel={handleGlobalTouchEnd}
            >
              {/* LEVEL 0: Standard, unmodified real HD static PDF page layer (Pointer events disabled - Error 4) */}
              {pageBackgrounds[activePageIndex] ? (
                <img 
                  src={pageBackgrounds[activePageIndex]} 
                  alt={`Page ${activePageIndex + 1}`}
                  className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none z-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-stone-50 dark:bg-stone-900 text-stone-400 text-xs font-bold">
                  {isRtl ? 'جاري تحميل خلفية المستند...' : 'Rendering page image...'}
                </div>
              )}

              {/* LEVEL 10: Freehand drawing, highlights & annotations transparent canvas layer */}
              <canvas
                ref={canvasRef}
                className="absolute inset-0 z-10"
                style={{
                  width: '100%',
                  height: '100%',
                  pointerEvents: (editorMode === 'draw' || editorMode === 'highlight') ? 'auto' : 'none'
                }}
                onMouseDown={handleCanvasMouseDown}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                onTouchStart={handleCanvasTouchStart}
                onTouchMove={handleCanvasTouchMove}
                onTouchEnd={handleCanvasTouchEnd}
              />

              {/* LEVEL 20: SVG Vectors and custom placed images layer (Error 9) */}
              <div className="absolute inset-0 pointer-events-none z-20">
                
                {/* Placed images loop */}
                {(pagesImages[activePageIndex] || []).map((img) => {
                  const isSelected = selectedElement?.type === 'image' && selectedElement.id === img.id;
                  const rot = img.rotation || 0;
                  return (
                    <div
                      key={img.id}
                      id={`editor-el-${img.id}`}
                      className={`absolute pointer-events-auto cursor-move editor-element ${
                        isSelected ? 'ring-1 ring-brand-500' : ''
                      }`}
                      style={{
                        top: `${img.y}%`,
                        left: `${img.x}%`,
                        width: `${img.width}px`,
                        height: `${img.height}px`,
                        transform: `rotate(${rot}deg)`,
                        transformOrigin: 'center center'
                      }}
                      onMouseDown={(e) => startDraggingElement(e, 'image', img.id, img.x, img.y)}
                      onTouchStart={(e) => startDraggingElement(e, 'image', img.id, img.x, img.y)}
                    >
                      <img 
                        src={img.src} 
                        alt="Placed" 
                        className="w-full h-full object-contain pointer-events-none select-none"
                        referrerPolicy="no-referrer"
                      />
                      {isSelected && (
                        <>
                          {/* Rotation Handle with elegant stalk line */}
                          <div 
                            className="absolute -top-12 left-1/2 -translate-x-1/2 flex flex-col items-center z-30 animate-fade-in"
                            title={isRtl ? 'تدوير' : 'Rotate'}
                          >
                            <div className="w-[1.5px] h-6 bg-brand-500" />
                            <div 
                              className="w-8 h-8 flex items-center justify-center cursor-grab active:cursor-grabbing"
                              onMouseDown={(e) => startRotatingElement(e, 'image', img.id)}
                              onTouchStart={(e) => startRotatingElement(e, 'image', img.id)}
                            >
                              <div className="w-6 h-6 bg-white dark:bg-stone-950 border border-brand-500 text-brand-500 rounded-full flex items-center justify-center shadow-md hover:scale-110 hover:border-brand-600 hover:text-brand-600 transition-transform">
                                <RefreshCw className="w-3 h-3" />
                              </div>
                            </div>
                          </div>

                          {/* Bounding Box Border Overlay */}
                          <div className="absolute inset-0 border border-brand-500 pointer-events-none" />

                          {/* 8 Resizing handles (large invisible tap targets with visible inner dots) */}
                          {/* Corners */}
                          <div 
                            className="absolute -top-3 -left-3 w-6 h-6 flex items-center justify-center cursor-nwse-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'image', img.id, 'tl', img.width, img.height, img.x, img.y)}
                            onTouchStart={(e) => startResizingElement(e, 'image', img.id, 'tl', img.width, img.height, img.x, img.y)}
                          >
                            <div className="w-3.5 h-3.5 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute -top-3 -right-3 w-6 h-6 flex items-center justify-center cursor-nesw-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'image', img.id, 'tr', img.width, img.height, img.x, img.y)}
                            onTouchStart={(e) => startResizingElement(e, 'image', img.id, 'tr', img.width, img.height, img.x, img.y)}
                          >
                            <div className="w-3.5 h-3.5 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute -bottom-3 -left-3 w-6 h-6 flex items-center justify-center cursor-nesw-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'image', img.id, 'bl', img.width, img.height, img.x, img.y)}
                            onTouchStart={(e) => startResizingElement(e, 'image', img.id, 'bl', img.width, img.height, img.x, img.y)}
                          >
                            <div className="w-3.5 h-3.5 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute -bottom-3 -right-3 w-6 h-6 flex items-center justify-center cursor-nwse-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'image', img.id, 'br', img.width, img.height, img.x, img.y)}
                            onTouchStart={(e) => startResizingElement(e, 'image', img.id, 'br', img.width, img.height, img.x, img.y)}
                          >
                            <div className="w-3.5 h-3.5 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          {/* Midpoints */}
                          <div 
                            className="absolute top-1/2 -left-3 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-ew-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'image', img.id, 'ml', img.width, img.height, img.x, img.y)}
                            onTouchStart={(e) => startResizingElement(e, 'image', img.id, 'ml', img.width, img.height, img.x, img.y)}
                          >
                            <div className="w-3 h-3 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-ew-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'image', img.id, 'mr', img.width, img.height, img.x, img.y)}
                            onTouchStart={(e) => startResizingElement(e, 'image', img.id, 'mr', img.width, img.height, img.x, img.y)}
                          >
                            <div className="w-3 h-3 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-6 flex items-center justify-center cursor-ns-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'image', img.id, 'tc', img.width, img.height, img.x, img.y)}
                            onTouchStart={(e) => startResizingElement(e, 'image', img.id, 'tc', img.width, img.height, img.x, img.y)}
                          >
                            <div className="w-3 h-3 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-6 h-6 flex items-center justify-center cursor-ns-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'image', img.id, 'bc', img.width, img.height, img.x, img.y)}
                            onTouchStart={(e) => startResizingElement(e, 'image', img.id, 'bc', img.width, img.height, img.x, img.y)}
                          >
                            <div className="w-3 h-3 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}

                {/* SVG Shapes Vector overlay (Error 9 & Error 4 stopPropagation) */}
                {(pagesShapes[activePageIndex] || []).map((sh) => {
                  const isSelected = selectedElement?.type === 'shape' && selectedElement.id === sh.id;
                  const rot = sh.rotation || 0;
                  return (
                    <div
                      key={sh.id}
                      id={`editor-el-${sh.id}`}
                      className={`absolute pointer-events-auto cursor-move editor-element flex items-center justify-center ${
                        isSelected ? 'ring-1 ring-brand-500' : ''
                      }`}
                      style={{
                        top: `${sh.y}%`,
                        left: `${sh.x}%`,
                        width: `${sh.width}px`,
                        height: `${sh.height}px`,
                        transform: `rotate(${rot}deg)`,
                        transformOrigin: 'center center'
                      }}
                      onMouseDown={(e) => startDraggingElement(e, 'shape', sh.id, sh.x, sh.y)}
                      onTouchStart={(e) => startDraggingElement(e, 'shape', sh.id, sh.x, sh.y)}
                    >
                      {renderShapeSvg(sh)}
                      {isSelected && (
                        <>
                          {/* Rotation Handle with elegant stalk line */}
                          <div 
                            className="absolute -top-12 left-1/2 -translate-x-1/2 flex flex-col items-center z-30 animate-fade-in"
                            title={isRtl ? 'تدوير' : 'Rotate'}
                          >
                            <div className="w-[1.5px] h-6 bg-brand-500" />
                            <div 
                              className="w-8 h-8 flex items-center justify-center cursor-grab active:cursor-grabbing"
                              onMouseDown={(e) => startRotatingElement(e, 'shape', sh.id)}
                              onTouchStart={(e) => startRotatingElement(e, 'shape', sh.id)}
                            >
                              <div className="w-6 h-6 bg-white dark:bg-stone-950 border border-brand-500 text-brand-500 rounded-full flex items-center justify-center shadow-md hover:scale-110 hover:border-brand-600 hover:text-brand-600 transition-transform">
                                <RefreshCw className="w-3 h-3" />
                              </div>
                            </div>
                          </div>

                          {/* Bounding Box Border Overlay */}
                          <div className="absolute inset-0 border border-brand-500 pointer-events-none" />

                          {/* 8 Resizing handles (large invisible tap targets with visible inner dots) */}
                          {/* Corners */}
                          <div 
                            className="absolute -top-3 -left-3 w-6 h-6 flex items-center justify-center cursor-nwse-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'shape', sh.id, 'tl', sh.width, sh.height, sh.x, sh.y)}
                            onTouchStart={(e) => startResizingElement(e, 'shape', sh.id, 'tl', sh.width, sh.height, sh.x, sh.y)}
                          >
                            <div className="w-3.5 h-3.5 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute -top-3 -right-3 w-6 h-6 flex items-center justify-center cursor-nesw-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'shape', sh.id, 'tr', sh.width, sh.height, sh.x, sh.y)}
                            onTouchStart={(e) => startResizingElement(e, 'shape', sh.id, 'tr', sh.width, sh.height, sh.x, sh.y)}
                          >
                            <div className="w-3.5 h-3.5 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute -bottom-3 -left-3 w-6 h-6 flex items-center justify-center cursor-nesw-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'shape', sh.id, 'bl', sh.width, sh.height, sh.x, sh.y)}
                            onTouchStart={(e) => startResizingElement(e, 'shape', sh.id, 'bl', sh.width, sh.height, sh.x, sh.y)}
                          >
                            <div className="w-3.5 h-3.5 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute -bottom-3 -right-3 w-6 h-6 flex items-center justify-center cursor-nwse-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'shape', sh.id, 'br', sh.width, sh.height, sh.x, sh.y)}
                            onTouchStart={(e) => startResizingElement(e, 'shape', sh.id, 'br', sh.width, sh.height, sh.x, sh.y)}
                          >
                            <div className="w-3.5 h-3.5 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          {/* Midpoints */}
                          <div 
                            className="absolute top-1/2 -left-3 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-ew-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'shape', sh.id, 'ml', sh.width, sh.height, sh.x, sh.y)}
                            onTouchStart={(e) => startResizingElement(e, 'shape', sh.id, 'ml', sh.width, sh.height, sh.x, sh.y)}
                          >
                            <div className="w-3 h-3 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-ew-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'shape', sh.id, 'mr', sh.width, sh.height, sh.x, sh.y)}
                            onTouchStart={(e) => startResizingElement(e, 'shape', sh.id, 'mr', sh.width, sh.height, sh.x, sh.y)}
                          >
                            <div className="w-3 h-3 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-6 flex items-center justify-center cursor-ns-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'shape', sh.id, 'tc', sh.width, sh.height, sh.x, sh.y)}
                            onTouchStart={(e) => startResizingElement(e, 'shape', sh.id, 'tc', sh.width, sh.height, sh.x, sh.y)}
                          >
                            <div className="w-3 h-3 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>

                          <div 
                            className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-6 h-6 flex items-center justify-center cursor-ns-resize z-30"
                            onMouseDown={(e) => startResizingElement(e, 'shape', sh.id, 'bc', sh.width, sh.height, sh.x, sh.y)}
                            onTouchStart={(e) => startResizingElement(e, 'shape', sh.id, 'bc', sh.width, sh.height, sh.x, sh.y)}
                          >
                            <div className="w-3 h-3 bg-white border border-brand-500 rounded-full shadow-md hover:scale-125 transition-transform" />
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* LEVEL 30: Absolute-positioned absolute transparent / opaque input fields (Interactive OCR Layer) */}
              <div className="absolute inset-0 pointer-events-none z-30">
                {(pagesTextBlocks[activePageIndex] || []).map((block) => {
                  const isSelected = selectedElement?.type === 'text' && selectedElement.id === block.id;
                  const isEditing = editingBlockId === block.id;
                  const blockFontSize = block.fontSize * scaleRatio;
                  
                  return (
                    <EditableTextBlockComp
                      key={block.id}
                      block={block}
                      isSelected={isSelected}
                      isEditing={isEditing}
                      blockFontSize={blockFontSize}
                      editorMode={editorMode}
                      smartSearchRegex={smartSearchRegex}
                      activeMatchBlockId={activeSmartMatch ? activeSmartMatch.blockId : null}
                      activeMatchIndexInBlock={activeSmartMatch && activeSmartMatch.blockId === block.id ? activeSmartMatch.matchIndexInBlock : null}
                      onSelect={() => setSelectedElement({ type: 'text', id: block.id })}
                      onStartDrag={(e) => startDraggingElement(e, 'text', block.id, block.x, block.y)}
                      onUpdateText={(text) => updateTextBlock(block.id, { text })}
                      onStartEdit={(text) => {
                        setEditingBlockId(block.id);
                        setEditingText(text);
                      }}
                      onFinishEdit={() => {
                        setEditingBlockId(null);
                      }}
                    />
                  );
                })}
              </div>

            </div>

            {/* Hidden file input for image uploads */}
            <input 
              type="file" 
              ref={imageInputRef} 
              onClick={(e) => e.stopPropagation()}
              onChange={handleImageFileChange} 
              accept={IMAGE_INPUT_ACCEPT} 
              className="hidden" 
            />
          </div>

          {/* PAGE NAVIGATOR: Virtual pagination */}
          {pageCount > 1 && (
            <div className="flex items-center gap-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 p-2 rounded-xl shadow-xs" id="page-nav-controls">
              <button
                disabled={activePageIndex === 0}
                onClick={() => handlePageChange(activePageIndex - 1)}
                className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-850 transition disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
              >
                <ChevronRight className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
              </button>
              <span className="text-xs font-bold text-stone-600 dark:text-stone-300">
                {isRtl ? `الصفحة ${activePageIndex + 1} من ${pageCount}` : `Page ${activePageIndex + 1} of ${pageCount}`}
              </span>
              <button
                disabled={activePageIndex === pageCount - 1}
                onClick={() => handlePageChange(activePageIndex + 1)}
                className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-850 transition disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
              >
                <ChevronLeft className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
              </button>
            </div>
          )}

        </div>
      )}
    </div>
  );
}
