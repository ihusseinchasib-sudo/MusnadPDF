import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { ToolGuideButton } from './HowToGuideModal';
import { ColorPickerPopover } from './ColorPickerPopover';
import { ShareIconButton } from './ShareModal';
import { 
  PAGE_SIZES, 
  getPageSizeById, 
  PageSizeDefinition,
  PageSizeUnit,
  PAGE_SIZE_UNITS,
  convertUnitToMm,
  convertMmToUnit,
  clampUnitValue
} from '../utils/pdfPageSizes';
import { FONT_ECOSYSTEM, FontDefinition, loadFontResource, registerCustomFontFile } from '../utils/pdfFonts';
import { 
  CreatedPdfDocument, 
  PageContent, 
  PageNumberingConfig,
  NumberStyle,
  NumberFormatType,
  getAllCreatedDocs, 
  getCreatedDocById, 
  saveCreatedDoc, 
  deleteCreatedDoc, 
  duplicateCreatedDoc 
} from '../utils/pdfCreatorStorage';
import { moveToTrashFromCreator } from '../utils/recycleBinStorage';
import DocumentNumberingModal, { toArabicIndicDigits } from './DocumentNumberingModal';
import { tieredMemoryManager } from '../utils/pdfTieredMemoryManager';
import { SmartSearchInput } from './SmartSearchInput';
import { PdfCutDeleteIcon } from './PdfCutDeleteIcon';
import {
  extractSingleFileFromChangeEvent,
  isImageFile,
  IMAGE_INPUT_ACCEPT
} from '../utils/fileUploadHelper';
import { 
  Plus, 
  ArrowRight, 
  FileText, 
  Edit3, 
  Copy, 
  Download, 
  Search, 
  MoreVertical, FileDigit, 
  Bold, 
  Italic, 
  Underline, 
  Strikethrough, 
  AlignRight, 
  AlignCenter, 
  AlignLeft, 
  AlignJustify, 
  List, 
  ListOrdered, 
  RotateCcw, 
  RotateCw as RedoIcon, 
  Undo2,
  Redo2,
  Table as TableIcon, 
  Image as ImageIcon, 
  Square, 
  Circle as CircleIcon, 
  Minus, 
  PenTool, 
  Sparkles, 
  Save, 
  X, 
  Check, 
  Layers, 
  ChevronUp, 
  ChevronDown, 
  Palette, 
  Type, 
  Highlighter,
  Upload, 
  Layout, 
  Star, 
  ArrowLeftRight, 
  BookOpen, 
  Sliders, 
  SlidersHorizontal,
  Eraser,
  PaintBucket,
  LayoutGrid,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Loader2,
  Info,
  Merge,
  Languages,
  PenLine,
  CheckCheck,
  Trash2,
  Eye,
  Split
} from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { saveToVault } from '../utils/savedFilesVault';
import { ISLAMIC_SEAL_SVG_BLACK, ISLAMIC_SEAL_SVG_WHITE } from '../utils/islamicSealBase64';

// Helper to dynamically detect text direction and alignment based on first character
const detectTextDirectionAndAlign = (text: string, defaultRtl: boolean = true) => {
  const cleanText = text.replace(/[\s\d\p{P}\p{S}]/gu, '');
  if (cleanText.length === 0) {
    return defaultRtl
      ? { dir: 'rtl' as const, textAlign: 'right' as const }
      : { dir: 'ltr' as const, textAlign: 'left' as const };
  }
  const firstChar = cleanText[0];
  const isArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(firstChar);
  return isArabic
    ? { dir: 'rtl' as const, textAlign: 'right' as const }
    : { dir: 'ltr' as const, textAlign: 'left' as const };
};

// Red Unmerge Icon (One arrow splitting into two arrows)
const UnmergeIcon = ({ className = "w-4 h-4 text-red-400" }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 21v-7" />
    <path d="M12 14L6 7" />
    <path d="M12 14l6-7" />
    <path d="M4 9l2-2 2 2" />
    <path d="M16 9l2-2 2 2" />
  </svg>
);

const isArabicText = (text: string) => /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
const isLatinText = (text: string) => /[a-zA-Z]/.test(text);
const isCjkText = (text: string) => /[\u4e00-\u9fa5\u3040-\u30ff\uac00-\ud7af]/.test(text);

const applyFontToAllTextMatchingLanguage = (
  pages: PageContent[],
  newFontFamily: string,
  category: 'arabic' | 'latin' | 'cjk' | 'regional' | 'custom' = 'arabic'
): PageContent[] => {
  if (typeof document === 'undefined') return pages;

  return pages.map((page) => {
    try {
      const rawHtml = page.htmlContent || '';
      if (!rawHtml.trim()) return page;

      const container = document.createElement('div');
      container.innerHTML = rawHtml;

      // TreeWalker to traverse all text nodes safely without destroying DOM structure
      const walker = document.createTreeWalker(
        container,
        NodeFilter.SHOW_TEXT,
        null
      );

      const nodesToStyle: { node: Node; parent: HTMLElement }[] = [];
      let currentNode = walker.nextNode();
      while (currentNode) {
        const text = currentNode.textContent || '';
        if (text.trim()) {
          let matches = false;
          if (category === 'arabic') {
            matches = isArabicText(text);
          } else if (category === 'latin') {
            matches = isLatinText(text) && !isArabicText(text);
          } else if (category === 'cjk') {
            matches = isCjkText(text);
          } else {
            matches = isArabicText(text) || !isLatinText(text) || category === 'custom';
          }

          if (matches && currentNode.parentElement) {
            nodesToStyle.push({ node: currentNode, parent: currentNode.parentElement });
          }
        }
        currentNode = walker.nextNode();
      }

      nodesToStyle.forEach(({ node, parent }) => {
        const parentText = parent.textContent || '';
        const hasOtherLang = category === 'arabic' ? isLatinText(parentText) : isArabicText(parentText);

        if (parent.tagName === 'SPAN') {
          parent.style.fontFamily = newFontFamily;
        } else if (['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TD', 'TH', 'LI', 'DIV'].includes(parent.tagName) && !hasOtherLang) {
          parent.style.fontFamily = newFontFamily;
          parent.querySelectorAll('span, font').forEach((child) => {
            (child as HTMLElement).style.fontFamily = newFontFamily;
          });
        } else {
          const span = document.createElement('span');
          span.style.fontFamily = newFontFamily;
          span.textContent = node.textContent;
          if (node.parentNode) {
            node.parentNode.replaceChild(span, node);
          }
        }
      });

      return {
        ...page,
        htmlContent: container.innerHTML || rawHtml
      };
    } catch (e) {
      console.error('Error applying font to page HTML:', e);
      return page;
    }
  });
};

const sealExistingPagesFont = (
  pages: PageContent[],
  previousFontFamily: string
): PageContent[] => {
  if (typeof document === 'undefined') return pages;

  return pages.map((page) => {
    try {
      const rawHtml = page.htmlContent || '';
      if (!rawHtml.trim()) return page;

      const container = document.createElement('div');
      container.innerHTML = rawHtml;

      const walker = document.createTreeWalker(
        container,
        NodeFilter.SHOW_TEXT,
        null
      );

      const textNodes: Node[] = [];
      let cur = walker.nextNode();
      while (cur) {
        if (cur.textContent && cur.textContent.trim()) {
          textNodes.push(cur);
        }
        cur = walker.nextNode();
      }

      textNodes.forEach((node) => {
        const parent = node.parentElement;
        if (parent && parent.tagName === 'SPAN' && parent.style.fontFamily) {
          // Already explicitly has a sealed font
          return;
        }
        if (parent && ['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TD', 'TH', 'LI', 'DIV'].includes(parent.tagName)) {
          if (!parent.style.fontFamily) {
            parent.style.fontFamily = previousFontFamily;
          }
        } else if (node.parentNode) {
          const span = document.createElement('span');
          span.style.fontFamily = previousFontFamily;
          span.textContent = node.textContent;
          node.parentNode.replaceChild(span, node);
        }
      });

      return {
        ...page,
        htmlContent: container.innerHTML || rawHtml
      };
    } catch (e) {
      return page;
    }
  });
};

// High-efficiency image optimizer to prevent memory crashes, huge DOM sizes, and lag
const optimizeImageForDocument = async (fileOrBlob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(fileOrBlob);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      const MAX_DIM = 1400;
      let width = img.naturalWidth || img.width || 800;
      let height = img.naturalHeight || img.height || 600;
      if (width > MAX_DIM || height > MAX_DIM) {
        if (width > height) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        } else {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(img.src);
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      canvas.width = 0;
      canvas.height = 0;
      resolve(dataUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image'));
    };
    img.src = objectUrl;
  });
};

interface FontChoiceModalData {
  targetFontFamily: string;
  fontDef: FontDefinition;
  previousFontFamily: string;
}

interface CreatePdfPanelProps {
  onBack: (hasWork?: boolean) => void;
  onSwitchToNumbering?: (file: File) => void;
}


export default function CreatePdfPanel({ onBack, onSwitchToNumbering }: CreatePdfPanelProps) {
  const { lang, theme, isRtl } = useApp();

  // Navigation State inside CreatePdfPanel
  // 'dashboard' = Saved files list
  // 'picker' = Dimension & Document setup modal/step
  // 'editor' = Active Word-like rich editor
  const [viewMode, setViewMode] = useState<'dashboard' | 'picker' | 'editor'>('dashboard');

  // Documents list for Dashboard
  const [savedDocs, setSavedDocs] = useState<CreatedPdfDocument[]>([]);
  const [docSearchQuery, setDocSearchQuery] = useState('');
  const [isLoadingDocs, setIsLoadingDocs] = useState(true);

  // New Document Picker State
  const [selectedSizeId, setSelectedSizeId] = useState<string>('ISO_A4'); // Default to Standard A4 (210x297mm)
  const [customWidth, setCustomWidth] = useState<string>('21'); // Default custom width in cm
  const [customHeight, setCustomHeight] = useState<string>('29.7'); // Default custom height in cm
  const [customUnit, setCustomUnit] = useState<PageSizeUnit>('cm');

  // Width change handler with auto-clamping on upper limit and numeric parsing
  const handleCustomWidthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedSizeId('CUSTOM');
    const val = e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.');

    if (val === '' || val === '.' || val === '0.') {
      setCustomWidth(val);
      return;
    }

    const num = parseFloat(val);
    const cfg = PAGE_SIZE_UNITS[customUnit] || PAGE_SIZE_UNITS.cm;

    if (!isNaN(num) && num > cfg.max) {
      setCustomWidth(cfg.max.toString());
    } else {
      setCustomWidth(val);
    }
  };

  // Width blur handler for lower & upper bounds clamping
  const handleCustomWidthBlur = () => {
    const cfg = PAGE_SIZE_UNITS[customUnit] || PAGE_SIZE_UNITS.cm;
    const num = parseFloat(customWidth);
    if (isNaN(num) || num < cfg.min) {
      setCustomWidth(cfg.min.toString());
    } else if (num > cfg.max) {
      setCustomWidth(cfg.max.toString());
    } else {
      setCustomWidth(num.toString());
    }
  };

  // Height change handler with auto-clamping on upper limit and numeric parsing
  const handleCustomHeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedSizeId('CUSTOM');
    const val = e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.');

    if (val === '' || val === '.' || val === '0.') {
      setCustomHeight(val);
      return;
    }

    const num = parseFloat(val);
    const cfg = PAGE_SIZE_UNITS[customUnit] || PAGE_SIZE_UNITS.cm;

    if (!isNaN(num) && num > cfg.max) {
      setCustomHeight(cfg.max.toString());
    } else {
      setCustomHeight(val);
    }
  };

  // Height blur handler for lower & upper bounds clamping
  const handleCustomHeightBlur = () => {
    const cfg = PAGE_SIZE_UNITS[customUnit] || PAGE_SIZE_UNITS.cm;
    const num = parseFloat(customHeight);
    if (isNaN(num) || num < cfg.min) {
      setCustomHeight(cfg.min.toString());
    } else if (num > cfg.max) {
      setCustomHeight(cfg.max.toString());
    } else {
      setCustomHeight(num.toString());
    }
  };

  // Unit switch handler with conversion of dimensions
  const handleUnitChange = (newUnit: PageSizeUnit) => {
    if (newUnit === customUnit) {
      return;
    }

    const oldCfg = PAGE_SIZE_UNITS[customUnit] || PAGE_SIZE_UNITS.cm;
    const currentW = parseFloat(customWidth) || oldCfg.min;
    const currentH = parseFloat(customHeight) || oldCfg.min;

    const widthMm = convertUnitToMm(clampUnitValue(currentW, customUnit), customUnit);
    const heightMm = convertUnitToMm(clampUnitValue(currentH, customUnit), customUnit);

    const newW = convertMmToUnit(widthMm, newUnit);
    const newH = convertMmToUnit(heightMm, newUnit);

    const clampedNewW = clampUnitValue(newW, newUnit);
    const clampedNewH = clampUnitValue(newH, newUnit);

    setCustomWidth(clampedNewW.toString());
    setCustomHeight(clampedNewH.toString());
    setCustomUnit(newUnit);
    setSelectedSizeId('CUSTOM');
  };
  const [pickerCategory, setPickerCategory] = useState<string>('all');
  const [pickerSearch, setPickerSearch] = useState('');
  const [docTitleInput, setDocTitleInput] = useState('');
  const [docOrientation, setDocOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [docMargins, setDocMargins] = useState<number>(15);
  const [docFontFamily, setDocFontFamily] = useState<string>("'Amiri', serif");
  const [availableFonts, setAvailableFonts] = useState<FontDefinition[]>(FONT_ECOSYSTEM);
  const [isFontPickerOpen, setIsFontPickerOpen] = useState<boolean>(false);
  const [fontSearchQuery, setFontSearchQuery] = useState<string>('');
  const [fontCategoryFilter, setFontCategoryFilter] = useState<'all' | 'arabic' | 'latin'>('all');
  const [docPaperColorType, setDocPaperColorType] = useState<'white' | 'black' | 'custom_image'>('white');
  const [docPaperBgImage, setDocPaperBgImage] = useState<string | null>(null);
  const [docToDelete, setDocToDelete] = useState<CreatedPdfDocument | null>(null);
  const [isDeletingDocAnimation, setIsDeletingDocAnimation] = useState<boolean>(false);
  const [docToRename, setDocToRename] = useState<CreatedPdfDocument | null>(null);
  const [newTitleInput, setNewTitleInput] = useState('');
  const [fontChoiceModal, setFontChoiceModal] = useState<FontChoiceModalData | null>(null);

  const handlePaperBgImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = extractSingleFileFromChangeEvent(e);
    if (!file) return;
    const valid = await isImageFile(file);
    if (!valid) {
      setToastMessage(lang === 'ar' ? 'الرجاء اختيار ملف صورة صالح للخلفية.' : 'Please choose a valid image file for background.');
      setTimeout(() => setToastMessage(null), 3500);
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      const url = evt.target?.result as string;
      if (url) {
        setDocPaperBgImage(url);
        setDocPaperColorType('custom_image');
      }
    };
    reader.onerror = () => {
      setToastMessage(lang === 'ar' ? 'تعذر قراءة ملف الصورة المحدد.' : 'Failed to read selected image file.');
      setTimeout(() => setToastMessage(null), 3500);
    };
    reader.readAsDataURL(file);
  };

  // Active Document Editor State
  const [activeDoc, setActiveDoc] = useState<CreatedPdfDocument | null>(null);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const activePageIndexRef = useRef<number>(0);
  useEffect(() => {
    activePageIndexRef.current = activePageIndex;
    lastTargetedPageIdxRef.current = activePageIndex;
  }, [activePageIndex]);

  // Helper to reliably find which page is currently targeted by user focus, selection, interaction or viewport
  const getTargetPageIndex = (): number => {
    if (document.activeElement) {
      for (let i = 0; i < editorRefs.current.length; i++) {
        const ed = editorRefs.current[i];
        if (ed && (ed.contains(document.activeElement) || ed === document.activeElement)) {
          return i;
        }
      }
    }

    const sel = window.getSelection();
    if (sel && sel.anchorNode) {
      for (let i = 0; i < editorRefs.current.length; i++) {
        const ed = editorRefs.current[i];
        if (ed && (ed.contains(sel.anchorNode) || ed === sel.anchorNode)) {
          return i;
        }
      }
    }

    if (typeof activePageIndex === 'number' && activePageIndex >= 0 && (!activeDoc || activePageIndex < activeDoc.pages.length)) {
      return activePageIndex;
    }

    if (activePageIndexRef.current >= 0 && (!activeDoc || activePageIndexRef.current < activeDoc.pages.length)) {
      return activePageIndexRef.current;
    }

    return 0;
  };

  // Exit Confirmation Modal for Unsaved Changes
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const hasUnsavedChangesRef = useRef<boolean>(false);
  const [showExitConfirmModal, setShowExitConfirmModal] = useState<boolean>(false);
  const [isAutoSaving, setIsAutoSaving] = useState<boolean>(false);
  const [lastSavedTime, setLastSavedTime] = useState<string>('');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportStatusText, setExportStatusText] = useState<string>('');

  // Editor Toolbar & Ribbon System State
  type RibbonTab = 'home' | 'text' | 'table' | 'view';
  const [activeRibbonTab, setActiveRibbonTab] = useState<RibbonTab>('text');
  const [showMoreMenu, setShowMoreMenu] = useState<boolean>(false);
  const [isNumberingModalOpen, setIsNumberingModalOpen] = useState<boolean>(false);
  const [activeFontSize, setActiveFontSize] = useState<string>('16');
  const [isToolbarCollapsed, setIsToolbarCollapsed] = useState<boolean>(false);
  const [activeTextColor, setActiveTextColor] = useState<string>('#2D2D2D');
  const [activeBgColor, setActiveBgColor] = useState<string>('#FFFFFF');
  const [activeLineHeight, setActiveLineHeight] = useState<string>('1.6');
  const [drawingMode, setDrawingMode] = useState<boolean>(false);
  const [penColor, setPenColor] = useState<string>('#2D2D2D');
  const [penWidth, setPenWidth] = useState<number>(3);
  const [showClearConfirmModal, setShowClearConfirmModal] = useState<boolean>(false);

  // Table Tool Mode & Matrix Builder State
  const [isTableToolMode, setIsTableToolMode] = useState<boolean>(false);
  const [tableBorderThickness, setTableBorderThickness] = useState<number>(2);
  const [tableCellShape, setTableCellShape] = useState<'square' | 'rectangle'>('square');
  const [showTableModal, setShowTableModal] = useState<boolean>(false);
  const [tableRows, setTableRows] = useState<number>(10);
  const [tableCols, setTableCols] = useState<number>(9);
  const [showOverflowWarning, setShowOverflowWarning] = useState<boolean>(false);
  const [overflowInfo, setOverflowInfo] = useState<{ isWider: boolean; isTaller: boolean }>({ isWider: false, isTaller: false });
  const [overflowingPages, setOverflowingPages] = useState<Record<number, boolean>>({});

  // Smart Search System State & Match Tracking
  const [smartSearchQuery, setSmartSearchQuery] = useState<string>('');
  const [smartSearchCount, setSmartSearchCount] = useState<number>(0);
  const [currentSearchMatchIdx, setCurrentSearchMatchIdx] = useState<number>(0);
  const searchMatchElementsRef = useRef<{ pageIndex: number; markEl: HTMLElement }[]>([]);

  // Escape special regex characters
  const escapeRegExp = (str: string): string => {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  };

  // Diacritics-Aware Smart Search Regex Builder
  const buildSmartSearchRegex = (query: string): RegExp | null => {
    if (!query || !query.trim()) return null;
    const trimmed = query.trim();
    
    // Arabic Tashkeel / diacritics Unicode range: Fatha, Damma, Kasra, Shadda, Sukun, Tanween, etc.
    const queryHasDiacritics = /[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(trimmed);
    
    if (queryHasDiacritics) {
      // If user typed diacritics, match ONLY exact diacritized text
      return new RegExp(escapeRegExp(trimmed), 'gi');
    } else {
      // If user typed without diacritics, match text with or without diacritics!
      const chars = Array.from(trimmed);
      const pattern = chars.map((ch) => {
        if (ch === 'ا' || ch === 'أ' || ch === 'إ' || ch === 'آ') {
          return '[اأإآ][\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]*';
        }
        if (ch === 'ه' || ch === 'ة') {
          return '[هة][\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]*';
        }
        if (ch === 'ي' || ch === 'ى') {
          return '[يى][\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]*';
        }
        const escaped = escapeRegExp(ch);
        if (/[\u0600-\u06FF]/.test(ch)) {
          return `${escaped}[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]*`;
        }
        return escaped;
      }).join('');
      
      return new RegExp(pattern, 'gi');
    }
  };

  // Remove existing search highlights from a DOM element safely
  const removeSearchMarksFromElement = (root: HTMLElement | null) => {
    if (!root) return;
    const marks = root.querySelectorAll('mark.smart-pdf-search-match');
    marks.forEach((mark) => {
      const parent = mark.parentNode;
      if (parent) {
        while (mark.firstChild) {
          parent.insertBefore(mark.firstChild, mark);
        }
        parent.removeChild(mark);
        parent.normalize();
      }
    });
  };

  // Highlight matches across text nodes in a single page
  const highlightSmartMatchesInPage = (
    root: HTMLElement, 
    pageIndex: number, 
    regex: RegExp, 
    startGlobalIdx: number,
    onMarkClick: (idx: number) => void
  ): HTMLElement[] => {
    if (!root) return [];
    removeSearchMarksFromElement(root);

    const textNodes: Text[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.parentElement?.closest('mark.smart-pdf-search-match')) {
          return NodeFilter.FILTER_REJECT;
        }
        if (!node.nodeValue || !node.nodeValue.trim()) {
          return NodeFilter.FILTER_SKIP;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let cur = walker.nextNode();
    while (cur) {
      textNodes.push(cur as Text);
      cur = walker.nextNode();
    }

    const createdMarks: HTMLElement[] = [];
    let globalIdx = startGlobalIdx;

    for (const textNode of textNodes) {
      const text = textNode.nodeValue || '';
      if (!text) continue;

      regex.lastIndex = 0;
      let m: RegExpExecArray | null;
      const matchRanges: { start: number; end: number; text: string }[] = [];

      while ((m = regex.exec(text)) !== null) {
        if (m[0].length === 0) {
          regex.lastIndex++;
          continue;
        }
        matchRanges.push({
          start: m.index,
          end: m.index + m[0].length,
          text: m[0]
        });
      }

      if (matchRanges.length === 0) continue;

      let runningNode = textNode;
      const tempCreatedMarks: HTMLElement[] = [];

      for (let i = matchRanges.length - 1; i >= 0; i--) {
        const item = matchRanges[i];
        const afterMatch = runningNode.splitText(item.end);
        const matchNode = runningNode.splitText(item.start);

        const mark = document.createElement('mark');
        mark.className = 'smart-pdf-search-match';
        mark.dataset.matchIndex = String(globalIdx + i);
        mark.dataset.pageIndex = String(pageIndex);
        
        // Sulfur yellow rectangle styling
        mark.style.backgroundColor = '#FFFF33';
        mark.style.color = '#000000';
        mark.style.outline = '1.5px solid #ca8a04';
        mark.style.boxShadow = '0 0 0 1px #eab308, 0 1px 2px rgba(0,0,0,0.12)';
        mark.style.borderRadius = '2px';
        mark.style.padding = '0px 2px';
        mark.style.margin = '0px 0.5px';
        mark.style.display = 'inline';
        mark.style.cursor = 'pointer';
        mark.style.lineHeight = 'inherit';

        const matchIdxForClick = globalIdx + i;
        mark.onclick = (e) => {
          e.stopPropagation();
          onMarkClick(matchIdxForClick);
        };

        matchNode.parentNode?.insertBefore(mark, matchNode);
        mark.appendChild(matchNode);

        tempCreatedMarks.unshift(mark);
      }

      createdMarks.push(...tempCreatedMarks);
      globalIdx += matchRanges.length;
    }

    return createdMarks;
  };

  // Update visual focus on current match & optionally scroll to it
  const updateActiveSearchMark = (targetIdx: number, shouldScroll: boolean = true) => {
    const marks = searchMatchElementsRef.current;
    if (!marks || marks.length === 0) return;
    const clampedIdx = Math.max(0, Math.min(targetIdx, marks.length - 1));
    setCurrentSearchMatchIdx(clampedIdx);

    marks.forEach((item, i) => {
      if (i === clampedIdx) {
        item.markEl.style.backgroundColor = '#FFD700';
        item.markEl.style.outline = '2px solid #ea580c';
        item.markEl.style.boxShadow = '0 0 0 2px #f59e0b, 0 2px 5px rgba(0,0,0,0.3)';
        item.markEl.style.fontWeight = 'bold';
        item.markEl.style.zIndex = '10';
        item.markEl.classList.add('active-search-match');
      } else {
        item.markEl.style.backgroundColor = '#FFFF33';
        item.markEl.style.outline = '1.5px solid #ca8a04';
        item.markEl.style.boxShadow = '0 0 0 1px #eab308, 0 1px 2px rgba(0,0,0,0.12)';
        item.markEl.style.fontWeight = 'normal';
        item.markEl.style.zIndex = 'auto';
        item.markEl.classList.remove('active-search-match');
      }
    });

    const target = marks[clampedIdx];
    if (target) {
      if (activePageIndex !== target.pageIndex) {
        setActivePageIndex(target.pageIndex);
      }
      if (shouldScroll) {
        setTimeout(() => {
          target.markEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 40);
      }
    }
  };

  // Perform Smart Search across all document pages
  const performSmartSearch = (query: string) => {
    setSmartSearchQuery(query);
    
    // Clear previous search marks
    editorRefs.current.forEach((ed) => {
      if (ed) removeSearchMarksFromElement(ed);
    });

    if (!query || !query.trim()) {
      setSmartSearchCount(0);
      setCurrentSearchMatchIdx(0);
      searchMatchElementsRef.current = [];
      return;
    }

    const regex = buildSmartSearchRegex(query);
    if (!regex) {
      setSmartSearchCount(0);
      setCurrentSearchMatchIdx(0);
      searchMatchElementsRef.current = [];
      return;
    }

    const allMarks: { pageIndex: number; markEl: HTMLElement }[] = [];
    let globalCount = 0;

    if (activeDoc) {
      for (let pIdx = 0; pIdx < activeDoc.pages.length; pIdx++) {
        const editorEl = editorRefs.current[pIdx];
        if (editorEl) {
          const pageMarks = highlightSmartMatchesInPage(
            editorEl,
            pIdx,
            regex,
            globalCount,
            (clickedIdx) => {
              updateActiveSearchMark(clickedIdx, true);
            }
          );
          pageMarks.forEach((mark) => {
            allMarks.push({ pageIndex: pIdx, markEl: mark });
          });
          globalCount += pageMarks.length;
        }
      }
    }

    searchMatchElementsRef.current = allMarks;
    setSmartSearchCount(allMarks.length);

    if (allMarks.length > 0) {
      setCurrentSearchMatchIdx(0);
      updateActiveSearchMark(0, false); // Don't scroll viewport while user is typing in the search box!
    } else {
      setCurrentSearchMatchIdx(0);
    }
  };

  // Navigate to previous match (nearest upwards)
  const handlePrevSearchMatch = () => {
    const marks = searchMatchElementsRef.current;
    if (!marks || marks.length === 0) return;
    const nextIdx = (currentSearchMatchIdx - 1 + marks.length) % marks.length;
    updateActiveSearchMark(nextIdx, true);
  };

  // Navigate to next match (nearest downwards)
  const handleNextSearchMatch = () => {
    const marks = searchMatchElementsRef.current;
    if (!marks || marks.length === 0) return;
    const nextIdx = (currentSearchMatchIdx + 1) % marks.length;
    updateActiveSearchMark(nextIdx, true);
  };

  // Clear Smart Search
  const handleClearSearch = () => {
    setSmartSearchQuery('');
    setSmartSearchCount(0);
    setCurrentSearchMatchIdx(0);
    searchMatchElementsRef.current = [];
    editorRefs.current.forEach((ed) => {
      if (ed) removeSearchMarksFromElement(ed);
    });
  };

  // Page Delete Mode State (Multi-select deletion)
  const [isDeletePageMode, setIsDeletePageMode] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [selectedPagesToDelete, setSelectedPagesToDelete] = useState<number[]>([]);
  const [isCuttingPageAnimation, setIsCuttingPageAnimation] = useState<boolean>(false);
  const [isTopBarOutOfView, setIsTopBarOutOfView] = useState<boolean>(false);
  const topPageControlsBarRef = useRef<HTMLDivElement | null>(null);

  // Document Page Numbering Handlers
  const handleApplyNumberingConfig = (config: PageNumberingConfig) => {
    if (!activeDoc) return;
    const updatedDoc: CreatedPdfDocument = {
      ...activeDoc,
      numberingConfig: config,
      showPageNumbers: config.enabled
    };
    setActiveDoc(updatedDoc);
    activeDocRef.current = updatedDoc;
    triggerAutoSave(updatedDoc, true);
    setIsNumberingModalOpen(false);
    setToastMessage(lang === 'ar' ? 'تم تطبيق ترقيم الصفحات بنجاح' : 'Page numbering applied');
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleRemoveNumberingConfig = () => {
    if (!activeDoc) return;
    const updatedDoc: CreatedPdfDocument = {
      ...activeDoc,
      numberingConfig: activeDoc.numberingConfig ? { ...activeDoc.numberingConfig, enabled: false } : undefined,
      showPageNumbers: false
    };
    setActiveDoc(updatedDoc);
    activeDocRef.current = updatedDoc;
    triggerAutoSave(updatedDoc, true);
    setIsNumberingModalOpen(false);
    setToastMessage(lang === 'ar' ? 'تمت إزالة ترقيم الصفحات' : 'Page numbering removed');
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Dynamic Add Row to Table
  const handleAddTableRow = () => {
    const pageIdx = getTargetPageIndex();
    const editorEl = editorRefs.current[pageIdx];
    const sel = window.getSelection();
    let table: HTMLTableElement | null = null;
    let targetRow: HTMLTableRowElement | null = null;

    // 1. Check selection if inside any table
    if (sel && sel.anchorNode) {
      const el = sel.anchorNode.nodeType === 1 ? (sel.anchorNode as HTMLElement) : sel.anchorNode.parentElement;
      table = el?.closest('table') || null;
      targetRow = el?.closest('tr') || null;
    }

    // 2. Check last targeted table
    if (!table && lastTargetedTableRef.current && lastTargetedTableRef.current.isConnected) {
      table = lastTargetedTableRef.current;
      if (lastTargetedRowRef.current && table.contains(lastTargetedRowRef.current)) {
        targetRow = lastTargetedRowRef.current;
      }
    }

    // 3. Fallback to table in the detected target page
    if (!table && editorEl) {
      const tables = editorEl.querySelectorAll('table');
      if (tables.length > 0) {
        table = (tables[tables.length - 1] as HTMLTableElement);
      }
    }

    // 4. Fallback to active page table
    if (!table) {
      const activeEl = editorRefs.current[activePageIndex];
      if (activeEl) {
        const tables = activeEl.querySelectorAll('table');
        if (tables.length > 0) {
          table = (tables[tables.length - 1] as HTMLTableElement);
        }
      }
    }

    if (!table) {
      setToastMessage(lang === 'ar' ? `لا يوجد جدول في الصفحة ${pageIdx + 1}` : `No table found on page ${pageIdx + 1}`);
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    // Determine actual page index for this table
    let actualPageIdx = pageIdx;
    for (let i = 0; i < editorRefs.current.length; i++) {
      if (editorRefs.current[i]?.contains(table)) {
        actualPageIdx = i;
        break;
      }
    }

    const currentDoc = activeDocRef.current || activeDoc;
    const isDarkPaper = currentDoc?.paperColorType === 'black';
    const cellBorderColor = activeTextColor || (isDarkPaper ? '#F5F5F5' : '#2D2D2D');

    // Physical Page Height Limit Enforcement to prevent page dimension distortion
    if (currentDoc) {
      const pageH = currentDoc.orientation === 'landscape' ? currentDoc.widthMm : currentDoc.heightMm;
      const usableHeightMm = Math.max(50, pageH - (currentDoc.marginsMm * 2));
      const maxAllowedRows = Math.max(3, Math.floor(usableHeightMm / 11));

      if (table.rows.length >= maxAllowedRows) {
        setToastMessage(
          lang === 'ar'
            ? `⚠️ تم الوصول للحد الأقصى لعدد الصفوف بالصفحة ${actualPageIdx + 1} (${maxAllowedRows} صفاً) لتجنب تشوه مقاس الورقة (${currentDoc.pageSizeId}). يرجى إضافة صفحة جديدة للمزيد.`
            : `⚠️ Maximum row limit reached for page ${actualPageIdx + 1} (${maxAllowedRows} rows). Please add a new page.`
        );
        setTimeout(() => setToastMessage(null), 3500);
        return;
      }
    }

    if (!targetRow) {
      const rows = table.querySelectorAll('tr');
      targetRow = (rows[rows.length - 1] as HTMLTableRowElement) || null;
    }

    const numCols = targetRow ? targetRow.children.length : (table.rows[0]?.children.length || 3);
    const newRow = table.insertRow(targetRow ? targetRow.rowIndex + 1 : -1);

    for (let i = 0; i < numCols; i++) {
      const newCell = newRow.insertCell();
      newCell.style.border = `${tableBorderThickness}px solid ${cellBorderColor}`;
      newCell.style.padding = '8px 10px';
      newCell.style.minHeight = '36px';
      newCell.style.height = '36px';
      newCell.style.color = cellBorderColor;
      newCell.style.textAlign = 'center';
      newCell.style.verticalAlign = 'middle';
      newCell.innerHTML = '&nbsp;';
    }

    lastTargetedTableRef.current = table;
    lastTargetedRowRef.current = newRow;
    lastTargetedPageIdxRef.current = actualPageIdx;
    setActivePageIndex(actualPageIdx);

    const targetEditorEl = editorRefs.current[actualPageIdx];
    const docLatest = activeDocRef.current || activeDoc;
    if (targetEditorEl && docLatest) {
      const updatedHtml = targetEditorEl.innerHTML;
      handlePageContentChange(actualPageIdx, updatedHtml);
      const updatedPages = [...docLatest.pages];
      updatedPages[actualPageIdx] = {
        ...updatedPages[actualPageIdx],
        htmlContent: updatedHtml
      };
      const updatedDoc = { ...docLatest, pages: updatedPages };
      setActiveDoc(updatedDoc);
      activeDocRef.current = updatedDoc;
      triggerAutoSave(updatedDoc, true);
      pushHistorySnapshot(updatedDoc, actualPageIdx);
    }
    setToastMessage(lang === 'ar' ? `تمت إضافة صف للجدول في الصفحة ${actualPageIdx + 1}` : `Table row added to page ${actualPageIdx + 1}`);
    setTimeout(() => setToastMessage(null), 2000);
  };

  // Dynamic Delete Row from Table
  const handleDeleteTableRow = () => {
    const pageIdx = getTargetPageIndex();
    const editorEl = editorRefs.current[pageIdx];
    const sel = window.getSelection();
    let table: HTMLTableElement | null = null;
    let targetRow: HTMLTableRowElement | null = null;

    // 1. Check selection if inside any table
    if (sel && sel.anchorNode) {
      const el = sel.anchorNode.nodeType === 1 ? (sel.anchorNode as HTMLElement) : sel.anchorNode.parentElement;
      table = el?.closest('table') || null;
      targetRow = el?.closest('tr') || null;
    }

    // 2. Check last targeted table
    if (!table && lastTargetedTableRef.current && lastTargetedTableRef.current.isConnected) {
      table = lastTargetedTableRef.current;
      if (lastTargetedRowRef.current && table.contains(lastTargetedRowRef.current)) {
        targetRow = lastTargetedRowRef.current;
      }
    }

    // 3. Fallback to table in current target page
    if (!table && editorEl) {
      const tables = editorEl.querySelectorAll('table');
      if (tables.length > 0) {
        table = (tables[tables.length - 1] as HTMLTableElement);
      }
    }

    if (!table) {
      setToastMessage(lang === 'ar' ? `يرجى تحديد أو النقر داخل جدول بالصفحة ${pageIdx + 1} لحذف صف` : `Please select a table on page ${pageIdx + 1} to delete a row`);
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    // Determine actual page index for this table
    let actualPageIdx = pageIdx;
    for (let i = 0; i < editorRefs.current.length; i++) {
      if (editorRefs.current[i]?.contains(table)) {
        actualPageIdx = i;
        break;
      }
    }

    if (!targetRow && table.rows.length > 0) {
      targetRow = table.rows[table.rows.length - 1];
    }

    if (!targetRow) {
      setToastMessage(lang === 'ar' ? 'يرجى تحديد صف لحذفه' : 'Please select a row to delete');
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    if (table.rows.length <= 1) {
      table.remove();
      lastTargetedTableRef.current = null;
      lastTargetedRowRef.current = null;
      lastTargetedCellRef.current = null;
      setToastMessage(lang === 'ar' ? `تم حذف الجدول بالكامل من الصفحة ${actualPageIdx + 1}` : `Table deleted from page ${actualPageIdx + 1}`);
    } else {
      targetRow.remove();
      lastTargetedRowRef.current = null;
      setToastMessage(lang === 'ar' ? `تم حذف الصف من جدول الصفحة ${actualPageIdx + 1}` : `Row deleted from page ${actualPageIdx + 1} table`);
    }

    lastTargetedPageIdxRef.current = actualPageIdx;
    setActivePageIndex(actualPageIdx);

    const targetEditorEl = editorRefs.current[actualPageIdx];
    const docLatest = activeDocRef.current || activeDoc;
    if (targetEditorEl && docLatest) {
      const updatedHtml = targetEditorEl.innerHTML;
      handlePageContentChange(actualPageIdx, updatedHtml);
      const updatedPages = [...docLatest.pages];
      updatedPages[actualPageIdx] = {
        ...updatedPages[actualPageIdx],
        htmlContent: updatedHtml
      };
      const updatedDoc = { ...docLatest, pages: updatedPages };
      setActiveDoc(updatedDoc);
      activeDocRef.current = updatedDoc;
      triggerAutoSave(updatedDoc, true);
      pushHistorySnapshot(updatedDoc, actualPageIdx);
    }
    setTimeout(() => setToastMessage(null), 2000);
  };

  // Dynamic Add Column to Table
  const handleAddTableColumn = () => {
    const pageIdx = getTargetPageIndex();
    const editorEl = editorRefs.current[pageIdx];
    const sel = window.getSelection();
    let table: HTMLTableElement | null = null;
    let targetCell: HTMLTableCellElement | null = null;

    // 1. Check selection if inside any table
    if (sel && sel.anchorNode) {
      const el = sel.anchorNode.nodeType === 1 ? (sel.anchorNode as HTMLElement) : sel.anchorNode.parentElement;
      table = el?.closest('table') || null;
      targetCell = (el?.closest('td, th') as HTMLTableCellElement) || null;
    }

    // 2. Check last targeted table
    if (!table && lastTargetedTableRef.current && lastTargetedTableRef.current.isConnected) {
      table = lastTargetedTableRef.current;
      if (lastTargetedCellRef.current && table.contains(lastTargetedCellRef.current)) {
        targetCell = lastTargetedCellRef.current;
      }
    }

    // 3. Fallback to table in current target page
    if (!table && editorEl) {
      const tables = editorEl.querySelectorAll('table');
      if (tables.length > 0) {
        table = (tables[tables.length - 1] as HTMLTableElement);
      }
    }

    if (!table) {
      setToastMessage(lang === 'ar' ? `يرجى تحديد أو النقر داخل جدول بالصفحة ${pageIdx + 1} لإضافة عمود` : `Please select a table on page ${pageIdx + 1} to add a column`);
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    // Determine actual page index for this table
    let actualPageIdx = pageIdx;
    for (let i = 0; i < editorRefs.current.length; i++) {
      if (editorRefs.current[i]?.contains(table)) {
        actualPageIdx = i;
        break;
      }
    }

    const currentDoc = activeDocRef.current || activeDoc;
    const isDarkPaper = currentDoc?.paperColorType === 'black';
    const cellBorderColor = activeTextColor || (isDarkPaper ? '#F5F5F5' : '#2D2D2D');

    // Physical Page Width Limit Enforcement to prevent squishing columns into unreadable vertical text
    if (currentDoc) {
      const pageW = currentDoc.orientation === 'landscape' ? currentDoc.heightMm : currentDoc.widthMm;
      const usableWidthMm = Math.max(50, pageW - (currentDoc.marginsMm * 2));
      const maxAllowedCols = Math.max(2, Math.floor(usableWidthMm / 14));
      const currentCols = table.rows[0]?.children.length || 0;

      if (currentCols >= maxAllowedCols) {
        setToastMessage(
          lang === 'ar'
            ? `⚠️ تم الوصول للحد الأقصى لعدد الأعمدة بالصفحة ${actualPageIdx + 1} (${maxAllowedCols} أعمدة) لتجنب تشوه الورقة وتداخل النصوص.`
            : `⚠️ Maximum column limit reached for page ${actualPageIdx + 1} (${maxAllowedCols} cols).`
        );
        setTimeout(() => setToastMessage(null), 3500);
        return;
      }
    }

    const insertAfterIndex = targetCell ? targetCell.cellIndex + 1 : -1;
    const allRows = Array.from(table.rows);

    allRows.forEach((row, rIdx) => {
      const isHeaderRow = row.parentElement?.tagName.toLowerCase() === 'thead' || rIdx === 0 || Array.from(row.children).some(c => c.tagName.toLowerCase() === 'th');
      const newCell = document.createElement(isHeaderRow ? 'th' : 'td') as HTMLTableCellElement;
      newCell.style.border = `${tableBorderThickness}px solid ${cellBorderColor}`;
      newCell.style.padding = '8px 10px';
      newCell.style.minHeight = '36px';
      newCell.style.height = '36px';
      newCell.style.color = cellBorderColor;
      newCell.style.textAlign = 'center';
      newCell.style.verticalAlign = 'middle';
      newCell.style.whiteSpace = 'nowrap';
      newCell.style.overflow = 'hidden';
      newCell.style.textOverflow = 'ellipsis';
      newCell.style.minWidth = '40px';

      if (isHeaderRow) {
        newCell.style.backgroundColor = isDarkPaper ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)';
        newCell.style.fontWeight = 'bold';
      } else {
        newCell.innerHTML = '&nbsp;';
      }

      if (insertAfterIndex >= 0 && insertAfterIndex < row.children.length) {
        row.insertBefore(newCell, row.children[insertAfterIndex]);
      } else {
        row.appendChild(newCell);
      }
    });

    // Ensure all header boxes in header row are cleanly titled and formatted
    const headerRow = allRows.find(r => r.parentElement?.tagName.toLowerCase() === 'thead' || Array.from(r.children).some(c => c.tagName.toLowerCase() === 'th')) || allRows[0];
    if (headerRow) {
      const headerCells = Array.from(headerRow.children) as HTMLElement[];
      headerCells.forEach((hCell, idx) => {
        const currentText = hCell.innerText.trim();
        if (!currentText || currentText === '&nbsp;' || /^عنوان(\s*\d+)?$/i.test(currentText) || /^title(\s*\d+)?$/i.test(currentText) || /^header(\s*\d+)?$/i.test(currentText) || /^column(\s*\d+)?$/i.test(currentText)) {
          hCell.innerText = isRtl ? `عنوان ${idx + 1}` : `Title ${idx + 1}`;
        }
      });
    }

    lastTargetedTableRef.current = table;
    lastTargetedPageIdxRef.current = actualPageIdx;
    setActivePageIndex(actualPageIdx);

    const targetEditorEl = editorRefs.current[actualPageIdx];
    const docLatestCol = activeDocRef.current || activeDoc;
    if (targetEditorEl && docLatestCol) {
      const updatedHtml = targetEditorEl.innerHTML;
      handlePageContentChange(actualPageIdx, updatedHtml);
      const updatedPages = [...docLatestCol.pages];
      updatedPages[actualPageIdx] = {
        ...updatedPages[actualPageIdx],
        htmlContent: updatedHtml
      };
      const updatedDoc = { ...docLatestCol, pages: updatedPages };
      setActiveDoc(updatedDoc);
      activeDocRef.current = updatedDoc;
      triggerAutoSave(updatedDoc, true);
      pushHistorySnapshot(updatedDoc, actualPageIdx);
    }
    setToastMessage(lang === 'ar' ? `تمت إضافة عمود جديد مع مربع العنوان في الصفحة ${actualPageIdx + 1}` : `New column & header title added to page ${actualPageIdx + 1}`);
    setTimeout(() => setToastMessage(null), 2000);
  };

  // Dynamic Delete Column from Table
  const handleDeleteTableColumn = () => {
    const pageIdx = getTargetPageIndex();
    const editorEl = editorRefs.current[pageIdx];
    const sel = window.getSelection();
    let table: HTMLTableElement | null = null;
    let targetCell: HTMLTableCellElement | null = null;

    // 1. Check selection if inside any table
    if (sel && sel.anchorNode) {
      const el = sel.anchorNode.nodeType === 1 ? (sel.anchorNode as HTMLElement) : sel.anchorNode.parentElement;
      table = el?.closest('table') || null;
      targetCell = (el?.closest('td, th') as HTMLTableCellElement) || null;
    }

    // 2. Check last targeted table
    if (!table && lastTargetedTableRef.current && lastTargetedTableRef.current.isConnected) {
      table = lastTargetedTableRef.current;
      if (lastTargetedCellRef.current && table.contains(lastTargetedCellRef.current)) {
        targetCell = lastTargetedCellRef.current;
      }
    }

    // 3. Fallback to table in current target page
    if (!table && editorEl) {
      const tables = editorEl.querySelectorAll('table');
      if (tables.length > 0) {
        table = (tables[tables.length - 1] as HTMLTableElement);
      }
    }

    if (!table) {
      setToastMessage(lang === 'ar' ? `يرجى تحديد أو النقر داخل جدول بالصفحة ${pageIdx + 1} لحذف عمود` : `Please select a table on page ${pageIdx + 1} to delete a column`);
      setTimeout(() => setToastMessage(null), 2500);
      return;
    }

    // Determine actual page index for this table
    let actualPageIdx = pageIdx;
    for (let i = 0; i < editorRefs.current.length; i++) {
      if (editorRefs.current[i]?.contains(table)) {
        actualPageIdx = i;
        break;
      }
    }

    const colIndex = targetCell ? targetCell.cellIndex : (table.rows[0]?.children.length ? table.rows[0].children.length - 1 : 0);

    let hasRemainingCols = false;
    Array.from(table.rows).forEach((row) => {
      if (row.children[colIndex]) {
        row.children[colIndex].remove();
      }
      if (row.children.length > 0) {
        hasRemainingCols = true;
      }
    });

    if (!hasRemainingCols) {
      table.remove();
      lastTargetedTableRef.current = null;
      lastTargetedRowRef.current = null;
      lastTargetedCellRef.current = null;
      setToastMessage(lang === 'ar' ? `تم حذف الجدول بالكامل من الصفحة ${actualPageIdx + 1}` : `Table deleted from page ${actualPageIdx + 1}`);
    } else {
      // Cleanly re-index generic headers if needed
      const remainingRows = Array.from(table.rows);
      const headerRow = remainingRows.find(r => r.parentElement?.tagName.toLowerCase() === 'thead' || Array.from(r.children).some(c => c.tagName.toLowerCase() === 'th')) || remainingRows[0];
      if (headerRow) {
        const headerCells = Array.from(headerRow.children) as HTMLElement[];
        headerCells.forEach((hCell, idx) => {
          const currentText = hCell.innerText.trim();
          if (/^عنوان(\s*\d+)?$/i.test(currentText) || /^title(\s*\d+)?$/i.test(currentText) || /^header(\s*\d+)?$/i.test(currentText) || /^column(\s*\d+)?$/i.test(currentText)) {
            hCell.innerText = isRtl ? `عنوان ${idx + 1}` : `Title ${idx + 1}`;
          }
        });
      }
      setToastMessage(lang === 'ar' ? `تم حذف العمود من جدول الصفحة ${actualPageIdx + 1}` : `Column deleted from page ${actualPageIdx + 1} table`);
    }

    lastTargetedPageIdxRef.current = actualPageIdx;
    setActivePageIndex(actualPageIdx);

    const targetEditorEl = editorRefs.current[actualPageIdx];
    const docLatestDelCol = activeDocRef.current || activeDoc;
    if (targetEditorEl && docLatestDelCol) {
      const updatedHtml = targetEditorEl.innerHTML;
      handlePageContentChange(actualPageIdx, updatedHtml);
      const updatedPages = [...docLatestDelCol.pages];
      updatedPages[actualPageIdx] = {
        ...updatedPages[actualPageIdx],
        htmlContent: updatedHtml
      };
      const updatedDoc = { ...docLatestDelCol, pages: updatedPages };
      setActiveDoc(updatedDoc);
      activeDocRef.current = updatedDoc;
      triggerAutoSave(updatedDoc, true);
      pushHistorySnapshot(updatedDoc, actualPageIdx);
    }
    setTimeout(() => setToastMessage(null), 2000);
  };

  const handleTableThicknessChange = (newThickness: number) => {
    setTableBorderThickness(newThickness);
    try {
      // 1. Check if selection is currently inside a table
      const sel = window.getSelection();
      let targetedTable: HTMLElement | null = null;
      if (sel && sel.anchorNode) {
        targetedTable = (sel.anchorNode.nodeType === 1 ? sel.anchorNode as HTMLElement : sel.anchorNode.parentElement)?.closest('table');
      }

      // 2. Find tables to update (either the selected table or all tables in the active page editor)
      const activeEl = editorRefs.current[activePageIndex];
      const tablesToUpdate: HTMLElement[] = targetedTable 
        ? [targetedTable] 
        : (activeEl ? Array.from(activeEl.querySelectorAll('table')) as HTMLElement[] : []);

      tablesToUpdate.forEach((table) => {
        table.style.borderWidth = `${newThickness}px`;
        const cells = table.querySelectorAll('th, td');
        cells.forEach((cell) => {
          (cell as HTMLElement).style.borderWidth = `${newThickness}px`;
        });
      });

      // 3. Persist content change
      if (activeEl) {
        handlePageContentChange(activePageIndex, activeEl.innerHTML);
        const docLatestThick = activeDocRef.current || activeDoc;
        if (docLatestThick) {
          const updatedPages = [...docLatestThick.pages];
          updatedPages[activePageIndex] = {
            ...updatedPages[activePageIndex],
            htmlContent: activeEl.innerHTML
          };
          const updatedDoc = { ...docLatestThick, pages: updatedPages };
          setActiveDoc(updatedDoc);
          activeDocRef.current = updatedDoc;
          triggerAutoSave(updatedDoc, true);
          pushHistorySnapshot(updatedDoc, activePageIndex);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };



  // Table Cell Bucket Fill & Merge State
  const [isBucketActive, setIsBucketActive] = useState<boolean>(false);
  const [bucketColor, setBucketColor] = useState<string>('#FEF08A');
  const [showBucketColorPicker, setShowBucketColorPicker] = useState<boolean>(false);
  const bucketPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isBucketLongPressRef = useRef<boolean>(false);

  // Table Cell Merge & Unmerge Tool State
  const [isMergeMode, setIsMergeMode] = useState<boolean>(false);
  const [isUnmergeMode, setIsUnmergeMode] = useState<boolean>(false);
  const [firstSelectedCell, setFirstSelectedCell] = useState<{
    element: HTMLElement;
    tagName: string;
    pageIdx: number;
    originalBgColor: string;
  } | null>(null);

  // Unmerge / Split Table Cell Handler
  const unmergeTableCell = (cell: HTMLElement, pageIdx: number, splitIndex: number | 'all' = 'all') => {
    try {
      if (!cell || !cell.isConnected) {
        setMergedCellsList([]);
        return;
      }
      const colSpan = parseInt(cell.getAttribute('colspan') || '1', 10);
      const rowSpan = parseInt(cell.getAttribute('rowspan') || '1', 10);

      if (colSpan <= 1 && rowSpan <= 1) return;

      const parentRow = cell.parentElement as HTMLTableRowElement | null;
      if (!parentRow) return;

      const tag = cell.tagName.toLowerCase();
      const cellStyle = cell.getAttribute('style') || '';
      const cellHtml = cell.innerHTML;

      if (colSpan > 1) {
        const fragment = document.createDocumentFragment();

        if (splitIndex === 'all') {
          for (let i = 0; i < colSpan; i++) {
            const newCell = document.createElement(tag);
            newCell.setAttribute('style', cellStyle);
            newCell.style.backgroundColor = '';
            newCell.style.outline = '';
            if (i === 0) {
              newCell.innerHTML = cellHtml;
            } else {
              newCell.innerHTML = '';
            }
            fragment.appendChild(newCell);
          }
        } else {
          const k = Number(splitIndex);
          const leftCount = k - 1;
          const rightCount = colSpan - k;

          if (leftCount > 0) {
            const leftCell = document.createElement(tag);
            leftCell.setAttribute('style', cellStyle);
            leftCell.style.backgroundColor = '';
            leftCell.style.outline = '';
            if (leftCount > 1) {
              leftCell.setAttribute('colspan', String(leftCount));
            }
            leftCell.innerHTML = cellHtml;
            fragment.appendChild(leftCell);
          }

          const midCell = document.createElement(tag);
          midCell.setAttribute('style', cellStyle);
          midCell.style.backgroundColor = '';
          midCell.style.outline = '';
          if (leftCount === 0) {
            midCell.innerHTML = cellHtml;
          } else {
            midCell.innerHTML = '';
          }
          fragment.appendChild(midCell);

          if (rightCount > 0) {
            const rightCell = document.createElement(tag);
            rightCell.setAttribute('style', cellStyle);
            rightCell.style.backgroundColor = '';
            rightCell.style.outline = '';
            if (rightCount > 1) {
              rightCell.setAttribute('colspan', String(rightCount));
            }
            if (leftCount === 0 && !cellHtml) {
              rightCell.innerHTML = cellHtml;
            } else {
              rightCell.innerHTML = '';
            }
            fragment.appendChild(rightCell);
          }
        }

        parentRow.replaceChild(fragment, cell);
      } else if (rowSpan > 1) {
        const table = parentRow.closest('table');
        if (table) {
          const rows = Array.from(table.querySelectorAll('tr'));
          const startRowIdx = rows.indexOf(parentRow);
          const cellIndex = Array.from(parentRow.children).indexOf(cell);

          if (splitIndex === 'all') {
            cell.removeAttribute('rowspan');
            for (let r = 1; r < rowSpan; r++) {
              const targetRow = rows[startRowIdx + r];
              if (targetRow) {
                const newCell = document.createElement(tag);
                newCell.setAttribute('style', cellStyle);
                newCell.style.backgroundColor = '';
                newCell.style.outline = '';
                newCell.innerHTML = '';
                if (cellIndex < targetRow.children.length) {
                  targetRow.insertBefore(newCell, targetRow.children[cellIndex]);
                } else {
                  targetRow.appendChild(newCell);
                }
              }
            }
          } else {
            const k = Number(splitIndex);
            const topCount = k - 1;
            const bottomCount = rowSpan - k;

            if (topCount > 0) {
              if (topCount > 1) {
                cell.setAttribute('rowspan', String(topCount));
              } else {
                cell.removeAttribute('rowspan');
              }
            }

            const midRowIdx = startRowIdx + topCount;
            const midRow = rows[midRowIdx];

            if (topCount === 0) {
              cell.removeAttribute('rowspan');
            } else if (midRow) {
              const midCell = document.createElement(tag);
              midCell.setAttribute('style', cellStyle);
              midCell.style.backgroundColor = '';
              midCell.style.outline = '';
              midCell.innerHTML = '';
              if (cellIndex < midRow.children.length) {
                midRow.insertBefore(midCell, midRow.children[cellIndex]);
              } else {
                midRow.appendChild(midCell);
              }
            }

            if (bottomCount > 0) {
              const bottomRowIdx = startRowIdx + topCount + 1;
              const bottomRow = rows[bottomRowIdx];
              if (bottomRow) {
                const bottomCell = document.createElement(tag);
                bottomCell.setAttribute('style', cellStyle);
                bottomCell.style.backgroundColor = '';
                bottomCell.style.outline = '';
                if (bottomCount > 1) {
                  bottomCell.setAttribute('rowspan', String(bottomCount));
                }
                bottomCell.innerHTML = '';
                if (cellIndex < bottomRow.children.length) {
                  bottomRow.insertBefore(bottomCell, bottomRow.children[cellIndex]);
                } else {
                  bottomRow.appendChild(bottomCell);
                }
              }
            }
          }
        }
      }

      setMergedCellsList([]);

      const editorEl = editorRefs.current[pageIdx];
      if (editorEl) {
        const updatedHtml = editorEl.innerHTML;
        handlePageContentChange(pageIdx, updatedHtml);

        const doc = activeDocRef.current || activeDoc;
        if (doc) {
          const updatedPages = [...doc.pages];
          updatedPages[pageIdx] = {
            ...updatedPages[pageIdx],
            htmlContent: updatedHtml
          };
          const updatedDoc = { ...doc, pages: updatedPages };
          setActiveDoc(updatedDoc);
          activeDocRef.current = updatedDoc;
          triggerAutoSave(updatedDoc, true);
          pushHistorySnapshot(updatedDoc, pageIdx);
        }
      }

      setToastMessage(lang === 'ar' ? 'تم فصل الخلية بنجاح' : 'Cell unmerged successfully');
      setTimeout(() => setToastMessage(null), 2000);
    } catch (err) {
      console.warn('Error during unmergeTableCell:', err);
    }
  };

  // Track merged cells for Unmerge Mode overlays
  const [mergedCellsList, setMergedCellsList] = useState<{
    element: HTMLElement;
    colSpan: number;
    rowSpan: number;
    top: number;
    left: number;
    width: number;
    height: number;
  }[]>([]);

  useEffect(() => {
    if (!isUnmergeMode || viewMode !== 'editor') {
      setMergedCellsList([]);
      return;
    }

    const updateMergedCells = () => {
      const editorEl = editorRefs.current[activePageIndex];
      const pageWrapper = pageWrapperRefs.current[activePageIndex];
      if (!editorEl || !pageWrapper) {
        setMergedCellsList([]);
        return;
      }

      const wrapperRect = pageWrapper.getBoundingClientRect();
      const currentZoom = zoom || 1;

      const cells = Array.from(editorEl.querySelectorAll('td, th')) as HTMLElement[];
      const list: typeof mergedCellsList = [];

      cells.forEach((cell) => {
        const colSpan = parseInt(cell.getAttribute('colspan') || '1', 10);
        const rowSpan = parseInt(cell.getAttribute('rowspan') || '1', 10);
        if (colSpan > 1 || rowSpan > 1) {
          const rect = cell.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            const top = (rect.top - wrapperRect.top) / currentZoom;
            const left = (rect.left - wrapperRect.left) / currentZoom;
            const width = rect.width / currentZoom;
            const height = rect.height / currentZoom;

            list.push({
              element: cell,
              colSpan,
              rowSpan,
              top,
              left,
              width,
              height
            });
          }
        }
      });

      setMergedCellsList(list);
    };

    updateMergedCells();
    const interval = setInterval(updateMergedCells, 300);
    window.addEventListener('resize', updateMergedCells);
    window.addEventListener('scroll', updateMergedCells, true);

    return () => {
      clearInterval(interval);
      window.removeEventListener('resize', updateMergedCells);
      window.removeEventListener('scroll', updateMergedCells, true);
    };
  }, [isUnmergeMode, activePageIndex, viewMode, activeDoc?.pages[activePageIndex]?.htmlContent, zoom]);

  // Global Document History (Undo / Redo) State
  type HistorySnapshot = {
    pages: PageContent[];
    activePageIndex: number;
  };
  const [historyStack, setHistoryStack] = useState<HistorySnapshot[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const historyStackRef = useRef<HistorySnapshot[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const isUndoingOrRedoingRef = useRef<boolean>(false);
  const historyDocIdRef = useRef<string | null>(null);
  const typingHistoryTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize history stack when active doc changes or editor is entered
  useEffect(() => {
    if (viewMode === 'editor' && activeDoc && activeDoc.pages && activeDoc.pages.length > 0) {
      if (historyDocIdRef.current !== activeDoc.id || historyStackRef.current.length === 0) {
        historyDocIdRef.current = activeDoc.id;
        const initialSnap: HistorySnapshot = {
          pages: activeDoc.pages.map((p, idx) => ({
            ...p,
            drawingDataUrl: p.drawingDataUrl || (canvasRefs.current[idx] ? canvasRefs.current[idx]?.toDataURL() : undefined)
          })),
          activePageIndex: activePageIndex || 0,
        };
        historyStackRef.current = [initialSnap];
        historyIndexRef.current = 0;
        setHistoryStack([initialSnap]);
        setHistoryIndex(0);
      }
    }
  }, [viewMode, activeDoc?.id]);

  const pushHistorySnapshot = (docToSnap?: CreatedPdfDocument | null, pageIdxToSnap?: number) => {
    if (isUndoingOrRedoingRef.current) return;
    const targetDoc = docToSnap || activeDocRef.current || activeDoc;
    if (!targetDoc || !targetDoc.pages) return;

    // Capture latest live DOM HTML and Canvas drawing data from all pages
    const pagesToSnap = targetDoc.pages.map((pg, idx) => {
      const el = editorRefs.current[idx];
      return {
        ...pg,
        htmlContent: docToSnap ? pg.htmlContent : (el ? el.innerHTML : pg.htmlContent),
        drawingDataUrl: pg.drawingDataUrl
      };
    });

    const snapshot: HistorySnapshot = {
      pages: pagesToSnap.map(p => ({ ...p })),
      activePageIndex: pageIdxToSnap ?? activePageIndexRef.current ?? activePageIndex,
    };

    const currentStack = historyStackRef.current;
    const currentIndex = historyIndexRef.current;
    const currentBase = currentIndex >= 0 ? currentStack.slice(0, currentIndex + 1) : currentStack;

    if (currentBase.length > 0) {
      const top = currentBase[currentBase.length - 1];
      if (
        top.pages.length === snapshot.pages.length &&
        top.pages.every((p, i) => 
          p.htmlContent === snapshot.pages[i]?.htmlContent && 
          p.id === snapshot.pages[i]?.id &&
          p.drawingDataUrl === snapshot.pages[i]?.drawingDataUrl
        )
      ) {
        return;
      }
    }

    const newStack = [...currentBase, snapshot];
    if (newStack.length > 20) {
      newStack.shift();
    }
    const newIdx = newStack.length - 1;
    historyStackRef.current = newStack;
    historyIndexRef.current = newIdx;
    setHistoryStack(newStack);
    setHistoryIndex(newIdx);
  };

  const handleUndo = (e?: React.SyntheticEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    // Prevent mobile keyboard popup and force editor blur immediately
    try {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
      }
    } catch {}

    // Flush any pending typing timer to record latest modifications if not yet captured
    if (typingHistoryTimerRef.current) {
      clearTimeout(typingHistoryTimerRef.current);
      typingHistoryTimerRef.current = null;
      pushHistorySnapshot();
    }

    const currentIndex = historyIndexRef.current;
    const currentStack = historyStackRef.current;

    if (currentIndex > 0 && currentStack.length > 0) {
      const newIndex = currentIndex - 1;
      const targetSnapshot = currentStack[newIndex];
      if (targetSnapshot && (activeDocRef.current || activeDoc)) {
        isUndoingOrRedoingRef.current = true;
        historyIndexRef.current = newIndex;
        setHistoryIndex(newIndex);

        const currentDoc = activeDocRef.current || activeDoc!;
        const restoredPages = JSON.parse(JSON.stringify(targetSnapshot.pages));
        const updatedDoc = { ...currentDoc, pages: restoredPages };

        setActiveDoc(updatedDoc);
        activeDocRef.current = updatedDoc;
        const targetPageIdx = Math.min(targetSnapshot.activePageIndex, restoredPages.length - 1);
        setActivePageIndex(Math.max(0, targetPageIdx));
        activePageIndexRef.current = Math.max(0, targetPageIdx);

        // Sync editor DOM content & Canvas drawing immediately
        restoredPages.forEach((pg: PageContent, idx: number) => {
          const el = editorRefs.current[idx];
          if (el) {
            el.innerHTML = pg.htmlContent;
          }
          const canvas = canvasRefs.current[idx];
          if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              if (pg.drawingDataUrl) {
                const img = new Image();
                img.onload = () => {
                  ctx.clearRect(0, 0, canvas.width, canvas.height);
                  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                };
                img.src = pg.drawingDataUrl;
              }
            }
          }
        });

        triggerAutoSave(updatedDoc, true);

        // Immediate and secondary blur assurance so mobile keyboard is never triggered
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        window.getSelection()?.removeAllRanges();

        setTimeout(() => {
          if (document.activeElement instanceof HTMLElement && document.activeElement.tagName !== 'BUTTON') {
            document.activeElement.blur();
          }
          window.getSelection()?.removeAllRanges();
          isUndoingOrRedoingRef.current = false;
        }, 50);
      }
    }
  };

  const handleRedo = (e?: React.SyntheticEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    // Prevent mobile keyboard popup and force editor blur immediately
    try {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
      }
    } catch {}

    const currentIndex = historyIndexRef.current;
    const currentStack = historyStackRef.current;

    if (currentIndex >= 0 && currentIndex < currentStack.length - 1) {
      const newIndex = currentIndex + 1;
      const targetSnapshot = currentStack[newIndex];
      if (targetSnapshot && (activeDocRef.current || activeDoc)) {
        isUndoingOrRedoingRef.current = true;
        historyIndexRef.current = newIndex;
        setHistoryIndex(newIndex);

        const currentDoc = activeDocRef.current || activeDoc!;
        const restoredPages = JSON.parse(JSON.stringify(targetSnapshot.pages));
        const updatedDoc = { ...currentDoc, pages: restoredPages };

        setActiveDoc(updatedDoc);
        activeDocRef.current = updatedDoc;
        const targetPageIdx = Math.min(targetSnapshot.activePageIndex, restoredPages.length - 1);
        setActivePageIndex(Math.max(0, targetPageIdx));
        activePageIndexRef.current = Math.max(0, targetPageIdx);

        // Sync editor DOM content & Canvas drawing immediately
        restoredPages.forEach((pg: PageContent, idx: number) => {
          const el = editorRefs.current[idx];
          if (el) {
            el.innerHTML = pg.htmlContent;
          }
          const canvas = canvasRefs.current[idx];
          if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              if (pg.drawingDataUrl) {
                const img = new Image();
                img.onload = () => {
                  ctx.clearRect(0, 0, canvas.width, canvas.height);
                  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                };
                img.src = pg.drawingDataUrl;
              }
            }
          }
        });

        triggerAutoSave(updatedDoc, true);

        // Immediate and secondary blur assurance so mobile keyboard is never triggered
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        window.getSelection()?.removeAllRanges();

        setTimeout(() => {
          if (document.activeElement instanceof HTMLElement && document.activeElement.tagName !== 'BUTTON') {
            document.activeElement.blur();
          }
          window.getSelection()?.removeAllRanges();
          isUndoingOrRedoingRef.current = false;
        }, 50);
      }
    }
  };

  const handleBucketPressStart = () => {
    isBucketLongPressRef.current = false;
    if (bucketPressTimerRef.current) clearTimeout(bucketPressTimerRef.current);
    bucketPressTimerRef.current = setTimeout(() => {
      isBucketLongPressRef.current = true;
      setShowBucketColorPicker(true);
    }, 400);
  };

  const handleBucketPressEnd = () => {
    if (bucketPressTimerRef.current) {
      clearTimeout(bucketPressTimerRef.current);
      bucketPressTimerRef.current = null;
    }
  };

  const handleBucketClick = () => {
    if (isBucketLongPressRef.current) {
      isBucketLongPressRef.current = false;
      return;
    }
    setIsBucketActive((prev) => {
      const next = !prev;
      if (next) {
        setIsMergeMode(false);
        if (firstSelectedCell) {
          firstSelectedCell.element.style.backgroundColor = firstSelectedCell.originalBgColor;
          firstSelectedCell.element.style.outline = '';
          firstSelectedCell.element.style.outlineOffset = '';
          setFirstSelectedCell(null);
        }
      }
      return next;
    });
  };

  const handleTableCellTouchStart = (e: React.TouchEvent, pageIdx: number) => {
    setActivePageIndex(pageIdx);
    const target = e.target as HTMLElement;
    const cell = target.closest('td, th') as HTMLTableCellElement | null;
    const table = target.closest('table') as HTMLTableElement | null;
    const row = target.closest('tr') as HTMLTableRowElement | null;

    if (table) {
      lastTargetedTableRef.current = table;
      lastTargetedRowRef.current = row;
      lastTargetedCellRef.current = cell;
      lastTargetedPageIdxRef.current = pageIdx;
    }

    if ((isBucketActive || isMergeMode || isUnmergeMode) && cell) {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      window.getSelection()?.removeAllRanges();
    }
  };

  const handleTableCellMouseDown = (e: React.MouseEvent, pageIdx: number) => {
    setActivePageIndex(pageIdx);
    const target = e.target as HTMLElement;
    const cell = target.closest('td, th') as HTMLTableCellElement | null;
    const table = target.closest('table') as HTMLTableElement | null;
    const row = target.closest('tr') as HTMLTableRowElement | null;

    if (table) {
      lastTargetedTableRef.current = table;
      lastTargetedRowRef.current = row;
      lastTargetedCellRef.current = cell;
      lastTargetedPageIdxRef.current = pageIdx;
    }

    if ((isBucketActive || isMergeMode || isUnmergeMode) && cell) {
      e.preventDefault();
      e.stopPropagation();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      window.getSelection()?.removeAllRanges();
    }
  };

  const handleTableCellClick = (e: React.MouseEvent, pageIdx: number) => {
    setActivePageIndex(pageIdx);
    const target = e.target as HTMLElement;
    const cell = target.closest('td, th') as HTMLTableCellElement | null;
    const table = target.closest('table') as HTMLTableElement | null;
    const row = target.closest('tr') as HTMLTableRowElement | null;

    if (table) {
      lastTargetedTableRef.current = table;
      lastTargetedRowRef.current = row;
      lastTargetedCellRef.current = cell;
      lastTargetedPageIdxRef.current = pageIdx;
    }

    if ((isBucketActive || isMergeMode || isUnmergeMode) && cell) {
      e.preventDefault();
      e.stopPropagation();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      window.getSelection()?.removeAllRanges();
    }

    // Unmerge Action on direct cell click
    if (isUnmergeMode && cell) {
      const colSpan = parseInt(cell.getAttribute('colspan') || '1', 10);
      const rowSpan = parseInt(cell.getAttribute('rowspan') || '1', 10);
      if (colSpan > 1 || rowSpan > 1) {
        unmergeTableCell(cell, pageIdx, 'all');
      }
      return;
    }

    // 1. Bucket Fill Action
    if (isBucketActive && cell) {
      cell.style.backgroundColor = bucketColor;

      const editorEl = editorRefs.current[pageIdx];
      if (editorEl) {
        const updatedHtml = editorEl.innerHTML;
        handlePageContentChange(pageIdx, updatedHtml);

        const doc = activeDocRef.current || activeDoc;
        if (doc) {
          const updatedPages = [...doc.pages];
          updatedPages[pageIdx] = {
            ...updatedPages[pageIdx],
            htmlContent: updatedHtml
          };
          const updatedDoc = { ...doc, pages: updatedPages };
          setActiveDoc(updatedDoc);
          activeDocRef.current = updatedDoc;
          triggerAutoSave(updatedDoc, true);
          pushHistorySnapshot(updatedDoc, pageIdx);
        }
      }

      setToastMessage(lang === 'ar' ? 'تم تلوين الخلية بنجاح' : 'Cell colored successfully');
      setTimeout(() => setToastMessage(null), 1200);
      return;
    }

    // 2. Merge Cells Action
    if (isMergeMode && cell) {
      const tagName = cell.tagName.toLowerCase();

      // First cell selection
      if (!firstSelectedCell) {
        const originalBgColor = cell.style.backgroundColor || '';
        cell.style.backgroundColor = 'rgba(59, 130, 246, 0.35)';
        cell.style.outline = '2px solid #3b82f6';
        cell.style.outlineOffset = '-2px';

        setFirstSelectedCell({ element: cell, tagName, pageIdx, originalBgColor });
        setToastMessage(
          lang === 'ar'
            ? 'تم تحديد الخلية الأولى (مستطيل أزرق شفاف). اضغط الخلية الثانية للدمج'
            : 'First cell selected (transparent blue). Click second cell to merge'
        );
        setTimeout(() => setToastMessage(null), 3000);
        return;
      }

      // Second cell selection
      const cell1 = firstSelectedCell.element;
      const cell2 = cell;
      const cell1OriginalBg = firstSelectedCell.originalBgColor;

      // Check 1: Clicked same cell twice -> cancel selection
      if (cell1 === cell2) {
        cell1.style.backgroundColor = cell1OriginalBg;
        cell1.style.outline = '';
        cell1.style.outlineOffset = '';
        setFirstSelectedCell(null);
        setToastMessage(lang === 'ar' ? 'تم إلغاء تحديد الخلية' : 'Cell selection cancelled');
        setTimeout(() => setToastMessage(null), 1500);
        return;
      }

      // Check 2: Same table check
      const table1 = cell1.closest('table');
      const table2 = cell2.closest('table');
      if (!table1 || !table2 || table1 !== table2) {
        cell1.style.backgroundColor = cell1OriginalBg;
        cell1.style.outline = '';
        cell1.style.outlineOffset = '';
        setFirstSelectedCell(null);
        setToastMessage(lang === 'ar' ? 'عفواً، لا يمكن دمج خلايا من جداول مختلفة!' : 'Cannot merge cells from different tables!');
        setTimeout(() => setToastMessage(null), 3000);
        return;
      }

      // Check 3: Strictly match Cell Types (th with th ONLY, or td with td ONLY)
      const tag1 = cell1.tagName.toLowerCase();
      const tag2 = cell2.tagName.toLowerCase();

      if (tag1 !== tag2) {
        // FORBIDDEN: th with td or td with th
        cell1.style.backgroundColor = cell1OriginalBg;
        cell1.style.outline = '';
        cell1.style.outlineOffset = '';
        setFirstSelectedCell(null);

        // Explanation Toast Popup
        setToastMessage(
          lang === 'ar'
            ? '⚠️ لا يمكن دمج العناوين مع خلايا المحتوى! الدمج متاح بين العناوين مع العناوين فقط، والخلايا مع الخلايا فقط.'
            : '⚠️ Cannot merge headers with content cells! Merge headers with headers, and content cells with content cells only.'
        );
        setTimeout(() => setToastMessage(null), 4500);
        return;
      }

      // Check 4: Valid merge (th with th OR td with td)
      // Restore first selected cell's original background color
      cell1.style.backgroundColor = cell1OriginalBg;
      cell1.style.outline = '';
      cell1.style.outlineOffset = '';

      const cs1 = parseInt(cell1.getAttribute('colspan') || '1', 10);
      const cs2 = parseInt(cell2.getAttribute('colspan') || '1', 10);
      const newColSpan = cs1 + cs2;
      cell1.setAttribute('colspan', String(newColSpan));

      // Append contents
      const text2 = cell2.innerHTML.trim();
      if (text2) {
        if (cell1.innerHTML.trim()) {
          cell1.innerHTML = cell1.innerHTML.trim() + ' ' + text2;
        } else {
          cell1.innerHTML = text2;
        }
      }

      // Delete merged cell
      cell2.remove();
      setFirstSelectedCell(null);

      // Persist changes
      const editorEl = editorRefs.current[pageIdx];
      if (editorEl) {
        const updatedHtml = editorEl.innerHTML;
        handlePageContentChange(pageIdx, updatedHtml);

        const doc = activeDocRef.current || activeDoc;
        if (doc) {
          const updatedPages = [...doc.pages];
          updatedPages[pageIdx] = {
            ...updatedPages[pageIdx],
            htmlContent: updatedHtml
          };
          const updatedDoc = { ...doc, pages: updatedPages };
          setActiveDoc(updatedDoc);
          activeDocRef.current = updatedDoc;
          triggerAutoSave(updatedDoc, true);
          pushHistorySnapshot(updatedDoc, pageIdx);
        }
      }

      const successMessage = lang === 'ar'
        ? (tag1 === 'th' ? 'تم دمج العنوانين بنجاح' : 'تم دمج الخليتين بنجاح')
        : (tag1 === 'th' ? 'Headers merged successfully' : 'Cells merged successfully');

      setToastMessage(successMessage);
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  // Table Icon Gestures (Single click -> Modal | Long press / Double click -> Toggle Table Tools)
  const tablePressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isTableLongOrDoublePressRef = useRef<boolean>(false);

  const handleTableIconPressStart = () => {
    isTableLongOrDoublePressRef.current = false;
    if (tablePressTimerRef.current) clearTimeout(tablePressTimerRef.current);
    tablePressTimerRef.current = setTimeout(() => {
      isTableLongOrDoublePressRef.current = true;
      setIsTableToolMode((prev) => !prev);
    }, 400);
  };

  const handleTableIconPressEnd = () => {
    if (tablePressTimerRef.current) {
      clearTimeout(tablePressTimerRef.current);
      tablePressTimerRef.current = null;
    }
  };

  const handleTableIconClick = () => {
    if (isTableLongOrDoublePressRef.current) {
      isTableLongOrDoublePressRef.current = false;
      return;
    }
    setShowTableModal(true);
  };

  const handleTableIconDoubleClick = () => {
    isTableLongOrDoublePressRef.current = true;
    setIsTableToolMode((prev) => !prev);
  };

  // Page Dimensions & Capacity Calculations
  const getPageUsableDimensions = (doc: CreatedPdfDocument | null) => {
    if (!doc) return { widthMm: 210, heightMm: 297, usableW: 180, usableH: 267 };
    const widthMm = doc.orientation === 'landscape' ? doc.heightMm : doc.widthMm;
    const heightMm = doc.orientation === 'landscape' ? doc.widthMm : doc.heightMm;
    const margins = doc.marginsMm || 15;
    const usableW = Math.max(40, widthMm - margins * 2);
    const usableH = Math.max(40, heightMm - margins * 2);
    return { widthMm, heightMm, usableW, usableH };
  };

  // Recalculate default rows and cols when opening table modal or toggling shape
  useEffect(() => {
    if (showTableModal && activeDoc) {
      const { usableW } = getPageUsableDimensions(activeDoc);
      const minW = tableCellShape === 'square' ? 10 : 15;
      const maxAllowedCols = Math.max(1, Math.floor(usableW / minW));
      const defaultCols = Math.min(9, maxAllowedCols);
      setTableRows(10);
      setTableCols(defaultCols);
    }
  }, [showTableModal, tableCellShape, activeDoc?.pageSizeId, activeDoc?.orientation, activeDoc?.marginsMm]);

  // Symbol Insert Modal
  const [showSymbolModal, setShowSymbolModal] = useState<boolean>(false);

  // Delete Page Confirmation Modal
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Fit modes: 'page' (Fit entire page) and 'width' (Fit page width)
  // Fit modes: 'page' (Fit entire page) and 'width' (Fit page width)
  const [fitMode, setFitMode] = useState<'page' | 'width'>('width');

  // Fit Width (Page width spans available container width)
  const handleFitWidth = useCallback(() => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return;
    const isLandscape = currentDoc.orientation === 'landscape';
    const pageW = isLandscape ? currentDoc.heightMm : currentDoc.widthMm;
    const baseWidthPx = pageW * 3.5;

    const container = typeof document !== 'undefined' ? document.getElementById('document-canvas-container') : null;
    const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;
    const paddingW = isMobile ? 20 : 36;
    const availableW = container && container.clientWidth > 100 
      ? container.clientWidth - paddingW 
      : (typeof window !== 'undefined' ? window.innerWidth - paddingW : 800);

    let targetZoom = availableW / baseWidthPx;
    // On mobile, keep it comfortably readable (minimum 0.40 so user can clearly read and type)
    targetZoom = Math.max(isMobile ? 0.40 : 0.35, Math.min(2.0, targetZoom));

    setZoom(Number(targetZoom.toFixed(2)));
    setFitMode('width');
  }, [activeDoc?.widthMm, activeDoc?.heightMm, activeDoc?.orientation]);

  // Fit Page (Entire page vertically and horizontally inside view)
  const handleFitPage = useCallback(() => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return;
    const isLandscape = currentDoc.orientation === 'landscape';
    const pageW = isLandscape ? currentDoc.heightMm : currentDoc.widthMm;
    const pageH = isLandscape ? currentDoc.widthMm : currentDoc.heightMm;
    const baseWidthPx = pageW * 3.5;
    const baseHeightPx = pageH * 3.5;
    
    const container = typeof document !== 'undefined' ? document.getElementById('document-canvas-container') : null;
    const isMobile = typeof window !== 'undefined' ? window.innerWidth < 768 : false;

    // On mobile phones, fitting page vertically squashes the paper into an unreadable miniature.
    // Fit width ensures natural, clear, full-width readability.
    if (isMobile) {
      handleFitWidth();
      return;
    }

    const paddingW = 48;
    const availableW = container && container.clientWidth > 100 
      ? container.clientWidth - paddingW 
      : (typeof window !== 'undefined' ? window.innerWidth - paddingW : 800);

    const headerHeight = 160;
    const availableH = typeof window !== 'undefined' ? Math.max(300, window.innerHeight - headerHeight) : 700;

    let targetZoom = Math.min(availableW / baseWidthPx, availableH / baseHeightPx);
    targetZoom = Math.max(0.35, Math.min(1.5, targetZoom));
    
    setZoom(Number(targetZoom.toFixed(2)));
    setFitMode('page');
  }, [activeDoc?.widthMm, activeDoc?.heightMm, activeDoc?.orientation, handleFitWidth]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      handleFitWidth();
    } else {
      handleFitPage();
    }
  }, [activeDoc?.pageSizeId, activeDoc?.orientation, activeDoc?.id, handleFitPage, handleFitWidth]);

  useEffect(() => {
    let lastWidth = typeof window !== 'undefined' ? window.innerWidth : 0;
    let resizeTimer: any;

    const onResize = () => {
      if (typeof window === 'undefined') return;
      const currentWidth = window.innerWidth;

      // On mobile devices, opening the on-screen keyboard shrinks window.innerHeight drastically,
      // but DOES NOT change window.innerWidth. Never resize or shrink page zoom on keyboard open/close!
      if (Math.abs(currentWidth - lastWidth) < 15) {
        return;
      }

      // If active element is editable or an input, user is typing: NEVER change zoom!
      const activeEl = document.activeElement;
      if (
        activeEl && (
          activeEl.getAttribute('contenteditable') === 'true' ||
          activeEl.closest('[contenteditable="true"]') ||
          activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA'
        )
      ) {
        return;
      }

      lastWidth = currentWidth;

      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (currentWidth < 768) {
          handleFitWidth();
        } else if (fitMode === 'width') {
          handleFitWidth();
        } else {
          handleFitPage();
        }
      }, 150);
    };

    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      clearTimeout(resizeTimer);
    };
  }, [handleFitPage, handleFitWidth, fitMode]);

  // Refs for editor elements
  const editorRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pageWrapperRefs = useRef<(HTMLDivElement | null)[]>([]);
  const canvasRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  const isDrawingRef = useRef<boolean>(false);
  const activeDrawingPageRef = useRef<number | null>(null);
  const lastDrawPointRef = useRef<{ x: number; y: number } | null>(null);
  const autoSaveTimerRef = useRef<any>(null);
  const activeDocRef = useRef<CreatedPdfDocument | null>(activeDoc);

  // Restore drawing overlays to all canvases when document is opened or viewMode is editor
  useEffect(() => {
    if (!activeDoc || viewMode !== 'editor') return;
    const timer = setTimeout(() => {
      activeDoc.pages.forEach((pg, idx) => {
        const canvas = canvasRefs.current[idx];
        if (canvas && pg.drawingDataUrl) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const img = new Image();
            img.onload = () => {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            };
            img.src = pg.drawingDataUrl;
          }
        }
      });
    }, 50);
    return () => clearTimeout(timer);
  }, [activeDoc?.id, viewMode, activeDoc?.pages?.length]);

  const [formatState, setFormatState] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
    justifyLeft: false,
    justifyCenter: false,
    justifyRight: false,
    justifyFull: false,
  });

  const savedSelectionRangeRef = useRef<Range | null>(null);
  const lastTargetedTableRef = useRef<HTMLTableElement | null>(null);
  const lastTargetedRowRef = useRef<HTMLTableRowElement | null>(null);
  const lastTargetedCellRef = useRef<HTMLTableCellElement | null>(null);
  const lastTargetedPageIdxRef = useRef<number>(0);

  // Dynamic Viewport / Intersection Observer for Active Page Detection (Ultra-lightweight, no lag)
  useEffect(() => {
    if (!activeDoc || activeDoc.pages.length <= 1) return;

    let debounceTimer: any = null;
    const observer = new IntersectionObserver(
      (entries) => {
        let maxRatio = 0;
        let bestIdx = -1;
        entries.forEach((entry) => {
          const idx = Number(entry.target.getAttribute('data-page-index'));
          if (!isNaN(idx) && entry.isIntersecting && entry.intersectionRatio > maxRatio) {
            maxRatio = entry.intersectionRatio;
            bestIdx = idx;
          }
        });
        if (bestIdx !== -1 && maxRatio >= 0.25) {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            setActivePageIndex((prev) => {
              if (prev !== bestIdx) {
                activePageIndexRef.current = bestIdx;
                return bestIdx;
              }
              return prev;
            });
          }, 60);
        }
      },
      { root: null, threshold: [0.25, 0.5, 0.75] }
    );

    pageWrapperRefs.current.forEach((el, idx) => {
      if (el) {
        el.setAttribute('data-page-index', String(idx));
        observer.observe(el);
      }
    });

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      observer.disconnect();
    };
  }, [activeDoc?.pages.length, activeDoc?.pageSizeId, activeDoc?.orientation, zoom]);

  useEffect(() => {
    let animFrame: number | null = null;
    const handleSelectionChange = () => {
      try {
        const sel = window.getSelection();
        const activeEl = editorRefs.current[activePageIndex];
        if (sel && sel.rangeCount > 0 && activeEl) {
          const range = sel.getRangeAt(0);
          if (activeEl.contains(range.commonAncestorContainer)) {
            savedSelectionRangeRef.current = range.cloneRange();
          }
        }

        if (sel && sel.anchorNode && activeEl && activeEl.contains(sel.anchorNode)) {
          const el = sel.anchorNode.nodeType === 1 ? (sel.anchorNode as HTMLElement) : sel.anchorNode.parentElement;
          const table = el?.closest('table') || null;
          const row = el?.closest('tr') || null;
          const cell = (el?.closest('td, th') as HTMLTableCellElement) || null;
          if (table) {
            lastTargetedTableRef.current = table;
            lastTargetedRowRef.current = row;
            lastTargetedCellRef.current = cell;
            lastTargetedPageIdxRef.current = activePageIndex;
          }
        }

        if (animFrame) cancelAnimationFrame(animFrame);
        animFrame = requestAnimationFrame(() => {
          try {
            const bold = document.queryCommandState('bold');
            const italic = document.queryCommandState('italic');
            const underline = document.queryCommandState('underline');
            const strikeThrough = document.queryCommandState('strikeThrough');
            const justifyLeft = document.queryCommandState('justifyLeft');
            const justifyCenter = document.queryCommandState('justifyCenter');
            const justifyRight = document.queryCommandState('justifyRight');
            const justifyFull = document.queryCommandState('justifyFull');

            setFormatState((prev) => {
              if (
                prev.bold === bold &&
                prev.italic === italic &&
                prev.underline === underline &&
                prev.strikeThrough === strikeThrough &&
                prev.justifyLeft === justifyLeft &&
                prev.justifyCenter === justifyCenter &&
                prev.justifyRight === justifyRight &&
                prev.justifyFull === justifyFull
              ) {
                return prev;
              }
              return {
                bold,
                italic,
                underline,
                strikeThrough,
                justifyLeft,
                justifyCenter,
                justifyRight,
                justifyFull,
              };
            });
          } catch (e) {
            // Ignore queryCommandState error
          }
        });
      } catch (e) {
        // Ignore selection error
      }
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange);
      if (animFrame) cancelAnimationFrame(animFrame);
    };
  }, [activePageIndex]);

  const preventFocusLoss = (e: React.SyntheticEvent) => {
    if (e.type === 'mousedown') {
      e.preventDefault();
    }
  };


  useEffect(() => {
    activeDocRef.current = activeDoc;
    if (activeDoc && activeDoc.pages && activeDoc.pages.length > 0) {
      if (historyStackRef.current.length === 0 || historyDocIdRef.current !== activeDoc.id) {
        historyDocIdRef.current = activeDoc.id;
        const initialSnapshot: HistorySnapshot = {
          pages: JSON.parse(JSON.stringify(activeDoc.pages)),
          activePageIndex,
        };
        historyStackRef.current = [initialSnapshot];
        historyIndexRef.current = 0;
        setHistoryStack([initialSnapshot]);
        setHistoryIndex(0);
      }
    }
  }, [activeDoc?.id]);

  // Track top page controls bar visibility to conditionally show compact "Add Page" in sticky toolbar
  useEffect(() => {
    if (viewMode !== 'editor') return;
    const el = topPageControlsBarRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsTopBarOutOfView(!entry.isIntersecting);
      },
      { threshold: 0.05 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [viewMode, activeDoc?.id]);

  // Intelligent Tiered Memory Management for large page counts (15, 30, 50+ pages)
  useEffect(() => {
    if (!activeDoc || viewMode !== 'editor') return;
    tieredMemoryManager.processDocumentPages(activeDoc);
  }, [activeDoc?.pages.length, activeDoc?.id, viewMode]);

  // Load Saved Documents on Mount
  useEffect(() => {
    loadSavedDocuments();
    const handleCreatorUpdate = () => {
      loadSavedDocuments();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('hudhud_creator_updated', handleCreatorUpdate);
      return () => window.removeEventListener('hudhud_creator_updated', handleCreatorUpdate);
    }
  }, []);

  // Utility to clean unwanted green color artifacts mistakenly injected into document HTML
  const cleanGreenColorFromHtml = (htmlStr: string): string => {
    if (!htmlStr) return htmlStr;
    return htmlStr
      .replace(/color:\s*(#556[bB]2[fF]|#8[fF][bB][cC]8[fF]|rgb\(85,\s*107,\s*47\)|rgb\(143,\s*188,\s*143\)|darkolivegreen)\s*;?/gi, '')
      .replace(/style="\s*"/gi, '')
      .replace(/style="([^"]*)"/gi, (_match, styleContent) => {
        const cleaned = styleContent
          .replace(/color:\s*(#556[bB]2[fF]|#8[fF][bB][cC]8[fF]|rgb\(85,\s*107,\s*47\)|rgb\(143,\s*188,\s*143\)|darkolivegreen)\s*;?/gi, '')
          .trim();
        return cleaned ? `style="${cleaned}"` : '';
      });
  };

  const cleanElementGreenArtifacts = (root: HTMLElement) => {
    if (!root) return;
    if (root.hasAttribute('inputmode')) {
      root.removeAttribute('inputmode');
    }
    if (root.hasAttribute('virtualkeyboardpolicy')) {
      root.removeAttribute('virtualkeyboardpolicy');
    }
    const allEls = [root, ...Array.from(root.querySelectorAll('*'))] as HTMLElement[];
    allEls.forEach((child) => {
      if (child.style && child.style.color) {
        const c = child.style.color.toLowerCase().replace(/\s/g, '');
        if (
          c === '#556b2f' || 
          c === 'rgb(85,107,47)' || 
          c === '#8fbc8f' || 
          c === 'rgb(143,188,143)' || 
          c === 'darkolivegreen'
        ) {
          child.style.color = '';
        }
      }
    });
  };

  const loadSavedDocuments = async () => {
    setIsLoadingDocs(true);
    const docs = await getAllCreatedDocs();
    const sanitizedDocs = docs.map(doc => ({
      ...doc,
      pages: doc.pages.map(p => ({
        ...p,
        htmlContent: cleanGreenColorFromHtml(p.htmlContent)
      }))
    }));
    setSavedDocs(sanitizedDocs);
    setIsLoadingDocs(false);
  };

  // Ensure active font is loaded
  useEffect(() => {
    const fontDef = FONT_ECOSYSTEM.find((f) => f.fontFamily === docFontFamily);
    if (fontDef) {
      loadFontResource(fontDef);
    }
  }, [docFontFamily]);

  // Synchronize editor DOM content without destroying active user typing caret/selection
  useEffect(() => {
    if (!activeDoc || viewMode !== 'editor') return;

    activeDoc.pages.forEach((page, idx) => {
      const el = editorRefs.current[idx];
      if (el) {
        cleanElementGreenArtifacts(el);
        const isEditing = el === document.activeElement || el.contains(document.activeElement);
        if (!isEditing && el.innerHTML !== page.htmlContent) {
          el.innerHTML = cleanGreenColorFromHtml(page.htmlContent);
          cleanElementGreenArtifacts(el);
        } else if (isEditing && (!el.innerHTML.trim() || el.innerHTML === '<br>')) {
          el.innerHTML = cleanGreenColorFromHtml(page.htmlContent);
          cleanElementGreenArtifacts(el);
        }
      }
    });
  }, [activeDoc?.id, activeDoc?.pages.length, viewMode]);

  // Handle New Document Initialization
  const handleStartNewDoc = async () => {
    let widthMm: number;
    let heightMm: number;
    let sizeId: string;

    if (selectedSizeId === 'CUSTOM') {
      const cfg = PAGE_SIZE_UNITS[customUnit] || PAGE_SIZE_UNITS.cm;
      const rawW = parseFloat(customWidth) || cfg.min;
      const rawH = parseFloat(customHeight) || cfg.min;
      const clampedW = clampUnitValue(rawW, customUnit);
      const clampedH = clampUnitValue(rawH, customUnit);
      widthMm = Number(convertUnitToMm(clampedW, customUnit).toFixed(2));
      heightMm = Number(convertUnitToMm(clampedH, customUnit).toFixed(2));
      sizeId = 'CUSTOM';
    } else {
      const sizeDef = getPageSizeById(selectedSizeId);
      widthMm = sizeDef.widthMm;
      heightMm = sizeDef.heightMm;
      sizeId = sizeDef.id;
    }

    const title = docTitleInput.trim() || (lang === 'ar' ? 'مستند جديد' : 'New Document');

    const bgColor = docPaperColorType === 'black' ? '#121212' : '#FFFFFF';
    const textColor = docPaperColorType === 'black' ? '#F5F5F5' : '#1A1A1A';

    const newDoc: CreatedPdfDocument = {
      id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      pageSizeId: sizeId,
      widthMm,
      heightMm,
      orientation: docOrientation,
      marginsMm: docMargins,
      fontFamily: docFontFamily,
      paperColorType: docPaperColorType,
      paperBgImage: docPaperBgImage || undefined,
      pages: [
        {
          id: `page_${Date.now()}_1`,
          htmlContent: `<h1 style="text-align: center; margin-bottom: 20px;">${title}</h1><p dir="${isRtl ? 'rtl' : 'ltr'}" style="text-align: ${isRtl ? 'right' : 'left'}; font-size: 16px; line-height: 1.8;">${lang === 'ar' ? 'اكتب محتواك هنا...' : 'Type your content here...'}</p>`,
          backgroundColor: bgColor,
          backgroundImageUrl: docPaperBgImage || undefined
        }
      ]
    };

    await saveCreatedDoc(newDoc);
    setActiveDoc(newDoc);
    setActivePageIndex(0);
    setViewMode('editor');
    loadSavedDocuments();
  };

  // Open Existing Document for Editing
  const handleOpenDoc = (doc: CreatedPdfDocument) => {
    const cleanedDoc: CreatedPdfDocument = {
      ...doc,
      pages: doc.pages.map(p => ({
        ...p,
        htmlContent: cleanGreenColorFromHtml(p.htmlContent)
      }))
    };
    setActiveDoc(cleanedDoc);
    activeDocRef.current = cleanedDoc;
    setDocFontFamily(cleanedDoc.fontFamily || "'Amiri', serif");
    setActivePageIndex(0);
    hasUnsavedChangesRef.current = false;
    setHasUnsavedChanges(false);
    setViewMode('editor');
  };

  // Manual explicit Save Document handler
  const handleManualSaveDoc = async (): Promise<boolean> => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return false;

    // Collect latest HTML from contentEditable DOM nodes
    const updatedPages = currentDoc.pages.map((pg, idx) => {
      const el = editorRefs.current[idx];
      return {
        ...pg,
        htmlContent: el ? el.innerHTML : pg.htmlContent
      };
    });

    const docToSave: CreatedPdfDocument = {
      ...currentDoc,
      pages: updatedPages,
      updatedAt: Date.now()
    };

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    setIsAutoSaving(true);
    await saveCreatedDoc(docToSave);
    activeDocRef.current = docToSave;
    setActiveDoc(docToSave);
    setIsAutoSaving(false);
    hasUnsavedChangesRef.current = false;
    setHasUnsavedChanges(false);
    setLastSavedTime(new Date().toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' }));
    
    setToastMessage(lang === 'ar' ? 'تم حفظ التغييرات بنجاح' : 'Changes saved successfully');
    setTimeout(() => setToastMessage(null), 2500);
    return true;
  };

  // Helper to determine if there are unsaved changes
  const checkHasUnsavedChanges = (): boolean => {
    if (hasUnsavedChanges || hasUnsavedChangesRef.current) return true;
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return false;
    for (let idx = 0; idx < currentDoc.pages.length; idx++) {
      const el = editorRefs.current[idx];
      if (el && el.innerHTML !== currentDoc.pages[idx]?.htmlContent) {
        return true;
      }
    }
    return false;
  };

  // Safe Exit Handler (Checks for unsaved changes)
  const handleRequestExitEditor = () => {
    if (checkHasUnsavedChanges()) {
      setShowExitConfirmModal(true);
    } else {
      setViewMode('dashboard');
    }
  };

  // Exit with Save
  const handleExitWithSave = async () => {
    await handleManualSaveDoc();
    setShowExitConfirmModal(false);
    hasUnsavedChangesRef.current = false;
    setHasUnsavedChanges(false);
    setViewMode('dashboard');
  };

  // Exit without Save
  const handleExitWithoutSave = () => {
    setShowExitConfirmModal(false);
    hasUnsavedChangesRef.current = false;
    setHasUnsavedChanges(false);
    setViewMode('dashboard');
  };

  // Rename Document
  const handleRenameDoc = (doc: CreatedPdfDocument, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDocToRename(doc);
    setNewTitleInput(doc.title);
  };

  // Delete Document
  const handleDeleteDoc = (doc: CreatedPdfDocument, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDocToDelete(doc);
  };

  // Duplicate Document
  const handleDuplicateDoc = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    await duplicateCreatedDoc(id);
    loadSavedDocuments();
  };

  // In-memory document updater with change tracking
  const triggerAutoSave = (updatedDoc: CreatedPdfDocument, updateStateImmediately = false) => {
    activeDocRef.current = updatedDoc;
    hasUnsavedChangesRef.current = true;
    setHasUnsavedChanges(true);

    if (updateStateImmediately) {
      setActiveDoc(updatedDoc);
    }
  };

  // Check for any page overflowing beyond printable paper height
  const checkPageOverflows = useCallback(() => {
    const overflows: Record<number, boolean> = {};
    editorRefs.current.forEach((el, idx) => {
      if (el) {
        const isOver = el.scrollHeight > el.clientHeight + 8;
        if (isOver) {
          overflows[idx] = true;
        }
      }
    });
    setOverflowingPages(overflows);
  }, []);

  // Automatic overflow check when pages change
  useEffect(() => {
    const timer = setTimeout(() => {
      checkPageOverflows();
    }, 250);
    return () => clearTimeout(timer);
  }, [activeDoc?.pages, checkPageOverflows]);

  // Smart Multi-Page Text Pagination for pasted text: ultra-fast, non-blocking Canvas 2D line calculation
  const handlePastedTextWithSmartPagination = async (pageIdx: number, rawText: string) => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc || !rawText || !rawText.trim()) return;

    try {
      const widthMm = currentDoc.widthMm || 210;
      const heightMm = currentDoc.heightMm || 297;
      const pageW = currentDoc.orientation === 'landscape' ? heightMm : widthMm;
      const pageH = currentDoc.orientation === 'landscape' ? widthMm : heightMm;
      const baseWidthPx = pageW * 3.5;
      const baseHeightPx = pageH * 3.5;
      const marginPx = (currentDoc.marginsMm || 15) * 3.5;
      const usableWidthPx = Math.max(180, baseWidthPx - (marginPx * 2));
      const usableHeightPx = Math.max(250, baseHeightPx - (marginPx * 2));

      const currentEditor = editorRefs.current[pageIdx];
      const currentHtml = currentDoc.pages[pageIdx]?.htmlContent || '';
      
      // Detect if page has placeholder or is empty
      const cleanExistingText = currentHtml.replace(/<[^>]*>/g, '').trim();
      const placeholderPhrases = [
        'اكتب محتواك هنا...',
        'اكتب محتواك هنا',
        'صفحة جديدة...',
        'صفحة جديدة',
        'Type your content here...',
        'Type your content here',
        'New page...',
        'New document...'
      ];
      const isPurePlaceholder = cleanExistingText.length === 0 || placeholderPhrases.includes(cleanExistingText);
      const isTitleWithPlaceholder = !isPurePlaceholder && placeholderPhrases.some((phrase) => {
        if (cleanExistingText.endsWith(phrase)) {
          const before = cleanExistingText.slice(0, cleanExistingText.length - phrase.length).trim();
          return before.length === 0 || before === currentDoc.title.trim() || before === 'مستند جديد' || before === 'New Document';
        }
        return false;
      });
      const isPlaceholder = isPurePlaceholder || isTitleWithPlaceholder;

      let initialPageHtml = '';
      let occupiedHeight = 0;

      if (isPlaceholder) {
        // If there was an h1 title heading, retain it cleanly
        const h1Match = currentHtml.match(/<h1[^>]*>[\s\S]*?<\/h1>/i);
        if (h1Match) {
          initialPageHtml = h1Match[0];
          occupiedHeight = 60; // Estimated height of h1 including margins
        } else {
          initialPageHtml = '';
          occupiedHeight = 0;
        }
      } else {
        initialPageHtml = currentHtml;
        if (currentEditor) {
          const children = Array.from(currentEditor.children) as HTMLElement[];
          if (children.length > 0) {
            let maxBottom = 0;
            children.forEach((c) => {
              const b = c.offsetTop + c.offsetHeight;
              if (b > maxBottom) maxBottom = b;
            });
            occupiedHeight = maxBottom;
          } else {
            occupiedHeight = 0;
          }
        }
      }

      const availableSpaceOnCurrentPage = Math.max(0, usableHeightPx - occupiedHeight - 16);
      // If current page has less than 65px (less than 2 lines), all pasted text starts on a new page
      const mustStartOnNewPage = !isPlaceholder && availableSpaceOnCurrentPage < 65;
      let currentCapacity = mustStartOnNewPage ? (usableHeightPx - 16) : availableSpaceOnCurrentPage;

      // Font & Typography configuration
      const font = currentDoc.fontFamily || 'Cairo, sans-serif';
      const fontSizePx = 16;
      const lineHeightMultiplier = 1.8;
      const lineHeightPx = Math.round(fontSizePx * lineHeightMultiplier); // ~29px
      const paragraphMarginBottomPx = 12;

      // High-speed Canvas 2D measurement context (Zero DOM layout reflows!)
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font = `${fontSizePx}px ${font}`;
      }

      // Text wrapping helper using fast Canvas measureText
      const wrapWordsIntoLines = (text: string, maxWidth: number): string[] => {
        if (!text || !text.trim()) return [];
        const words = text.split(/\s+/).filter(Boolean);
        if (words.length === 0) return [];

        const lines: string[] = [];
        let currentLine = '';

        for (let i = 0; i < words.length; i++) {
          const word = words[i];
          const testLine = currentLine ? `${currentLine} ${word}` : word;
          const lineWidth = ctx ? ctx.measureText(testLine).width : testLine.length * 9;

          if (lineWidth <= maxWidth || !currentLine) {
            currentLine = testLine;
          } else {
            lines.push(currentLine);
            currentLine = word;
          }
        }
        if (currentLine) {
          lines.push(currentLine);
        }
        return lines;
      };

      const escapeHtmlText = (text: string): string => {
        return text
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      };

      const buildParagraphHtmlFromLines = (lines: string[]) => {
        if (lines.length === 0) return '';
        const fullParaText = lines.join(' ');
        const dirInfo = detectTextDirectionAndAlign(fullParaText, isRtl);
        const escapedContent = lines.map(escapeHtmlText).join('<br>');
        return `<p dir="${dirInfo.dir}" style="text-align: ${dirInfo.textAlign}; font-size: ${fontSizePx}px; line-height: ${lineHeightMultiplier}; margin-bottom: ${paragraphMarginBottomPx}px; word-break: break-word; overflow-wrap: break-word;">${escapedContent}</p>`;
      };

      // Split raw pasted text into natural paragraphs
      const rawParagraphs = rawText
        .split(/\r?\n/)
        .map((p) => p.trim());

      // If user pasted multiple empty lines in succession, collapse to at most 1 blank line
      const normalizedParagraphs: string[] = [];
      for (let i = 0; i < rawParagraphs.length; i++) {
        const p = rawParagraphs[i];
        if (p.length === 0) {
          if (normalizedParagraphs.length > 0 && normalizedParagraphs[normalizedParagraphs.length - 1] !== '') {
            normalizedParagraphs.push('');
          }
        } else {
          normalizedParagraphs.push(p);
        }
      }

      if (normalizedParagraphs.length === 0) return;

      const effectiveLineWidth = Math.max(160, usableWidthPx - 16);
      const pageChunks: string[] = [];
      let currentPageHtml = '';
      let remainingPageHeight = currentCapacity;

      for (let i = 0; i < normalizedParagraphs.length; i++) {
        const paraText = normalizedParagraphs[i];

        if (paraText === '') {
          const blankHeight = lineHeightPx + 4;
          if (remainingPageHeight < blankHeight) {
            if (currentPageHtml.trim()) {
              pageChunks.push(currentPageHtml);
              currentPageHtml = '';
            }
            remainingPageHeight = usableHeightPx - 16;
          } else {
            currentPageHtml += `<p><br></p>`;
            remainingPageHeight -= blankHeight;
          }
          continue;
        }

        const lines = wrapWordsIntoLines(paraText, effectiveLineWidth);
        let lineIdx = 0;

        while (lineIdx < lines.length) {
          const maxLinesCanFit = Math.floor((remainingPageHeight - paragraphMarginBottomPx) / lineHeightPx);

          if (maxLinesCanFit <= 0) {
            if (currentPageHtml.trim()) {
              pageChunks.push(currentPageHtml);
              currentPageHtml = '';
            }
            remainingPageHeight = usableHeightPx - 16;
            // On a new page chunk, take at least 1 line to guarantee forward progress
            const freshMaxLines = Math.max(1, Math.floor((remainingPageHeight - paragraphMarginBottomPx) / lineHeightPx));
            const linesToTake = Math.min(lines.length - lineIdx, freshMaxLines);
            const chunkLines = lines.slice(lineIdx, lineIdx + linesToTake);
            const chunkHtml = buildParagraphHtmlFromLines(chunkLines);

            currentPageHtml += chunkHtml;
            const chunkHeight = (chunkLines.length * lineHeightPx) + paragraphMarginBottomPx;
            remainingPageHeight -= chunkHeight;
            lineIdx += linesToTake;

            if (lineIdx < lines.length) {
              pageChunks.push(currentPageHtml);
              currentPageHtml = '';
              remainingPageHeight = usableHeightPx - 16;
            }
            continue;
          }

          const linesToTake = Math.min(lines.length - lineIdx, maxLinesCanFit);
          const chunkLines = lines.slice(lineIdx, lineIdx + linesToTake);
          const chunkHtml = buildParagraphHtmlFromLines(chunkLines);

          currentPageHtml += chunkHtml;
          const chunkHeight = (chunkLines.length * lineHeightPx) + paragraphMarginBottomPx;
          remainingPageHeight -= chunkHeight;
          lineIdx += linesToTake;

          if (lineIdx < lines.length) {
            pageChunks.push(currentPageHtml);
            currentPageHtml = '';
            remainingPageHeight = usableHeightPx - 16;
          }
        }
      }

      if (currentPageHtml.trim()) {
        pageChunks.push(currentPageHtml);
      }

      if (pageChunks.length === 0) return;

      const bgColor = currentDoc.pages[pageIdx]?.backgroundColor || (currentDoc.paperColorType === 'black' ? '#121212' : '#FFFFFF');
      const bgImg = currentDoc.pages[pageIdx]?.backgroundImageUrl || currentDoc.paperBgImage;

      let updatedPages: PageContent[] = [];
      const targetActivePage = pageIdx;

      const firstChunkHtml = pageChunks[0];
      const newFirstPageHtml = initialPageHtml 
        ? `${initialPageHtml}${firstChunkHtml}` 
        : firstChunkHtml;

      updatedPages = [...currentDoc.pages];
      updatedPages[pageIdx] = {
        ...updatedPages[pageIdx],
        htmlContent: newFirstPageHtml
      };

      if (currentEditor) {
        currentEditor.innerHTML = cleanGreenColorFromHtml(newFirstPageHtml);
      }

      if (pageChunks.length > 1) {
        const newPages: PageContent[] = pageChunks.slice(1).map((chunkHtml, idx) => ({
          id: `page_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
          htmlContent: chunkHtml,
          backgroundColor: bgColor,
          backgroundImageUrl: bgImg,
          drawingDataUrl: ''
        }));

        updatedPages.splice(pageIdx + 1, 0, ...newPages);
      }

      const updatedDoc: CreatedPdfDocument = {
        ...currentDoc,
        pages: updatedPages,
        updatedAt: Date.now()
      };

      activeDocRef.current = updatedDoc;
      setActiveDoc(updatedDoc);
      setHasUnsavedChanges(true);
      hasUnsavedChangesRef.current = true;
      setActivePageIndex(targetActivePage);
      activePageIndexRef.current = targetActivePage;

      await saveCreatedDoc(updatedDoc);
      pushHistorySnapshot(updatedDoc, targetActivePage);

      // Dismiss virtual keyboard and remove selection so mobile keyboard does not pop up
      try {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        window.getSelection()?.removeAllRanges();
      } catch {}

      // Synchronize DOM elements of all pages immediately
      setTimeout(() => {
        updatedPages.forEach((p, idx) => {
          const el = editorRefs.current[idx];
          if (el && el.innerHTML !== p.htmlContent) {
            el.innerHTML = cleanGreenColorFromHtml(p.htmlContent);
          }
        });
        const pageEl = pageWrapperRefs.current[targetActivePage];
        if (pageEl) {
          pageEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 50);
    } catch (err) {
      console.error('Error in smart text pagination:', err);
    }
  };

  // Handle smart auto-distribution and pagination for an overflowing page
  const handleAutoDistributePage = (pageIdx: number) => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return;
    const editorEl = editorRefs.current[pageIdx];
    if (!editorEl) return;

    const children = Array.from(editorEl.children) as HTMLElement[];
    if (children.length <= 1) {
      const textToPaginate = editorEl.innerText || editorEl.textContent || '';
      if (textToPaginate.trim().length > 0) {
        handlePastedTextWithSmartPagination(pageIdx, textToPaginate);
        return;
      }
      return;
    }

    const containerHeight = editorEl.clientHeight;
    let splitIndex = -1;
    let tableSplitDetails: { table: HTMLTableElement; splitRowIndex: number } | null = null;

    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      const bottom = child.offsetTop + child.offsetHeight;

      if (bottom > containerHeight) {
        if (child.tagName.toLowerCase() === 'table') {
          const table = child as HTMLTableElement;
          const rows = Array.from(table.querySelectorAll('tr'));
          if (rows.length > 2) {
            let fitRow = 0;
            for (let r = 0; r < rows.length; r++) {
              const rowBottom = table.offsetTop + rows[r].offsetTop + rows[r].offsetHeight;
              if (rowBottom <= containerHeight) {
                fitRow = r;
              } else {
                break;
              }
            }
            if (fitRow >= 1 && fitRow < rows.length - 1) {
              tableSplitDetails = { table, splitRowIndex: fitRow + 1 };
              splitIndex = i;
              break;
            }
          }
        }

        splitIndex = i;
        break;
      }
    }

    if (splitIndex === -1) {
      splitIndex = Math.max(1, Math.floor(children.length / 2));
    }

    let currentPageHtml = '';
    let newPageHtml = '';

    if (tableSplitDetails) {
      const { table, splitRowIndex } = tableSplitDetails;
      const newTable = table.cloneNode(true) as HTMLTableElement;
      const originalRows = Array.from(table.querySelectorAll('tr'));
      const newRows = Array.from(newTable.querySelectorAll('tr'));

      for (let r = originalRows.length - 1; r >= splitRowIndex; r--) {
        originalRows[r]?.remove();
      }

      const hasHeader = newTable.querySelector('thead') !== null;
      const startKeep = hasHeader ? 1 : 0;
      for (let r = splitRowIndex - 1; r >= startKeep; r--) {
        newRows[r]?.remove();
      }

      const currentChildren = children.slice(0, splitIndex);
      currentPageHtml = currentChildren.map((c) => c.outerHTML).join('') + table.outerHTML;

      const subsequentChildren = children.slice(splitIndex + 1);
      newPageHtml = newTable.outerHTML + subsequentChildren.map((c) => c.outerHTML).join('');
    } else {
      const currentChildren = children.slice(0, Math.max(1, splitIndex));
      const newChildren = children.slice(Math.max(1, splitIndex));

      currentPageHtml = currentChildren.map((c) => c.outerHTML).join('');
      newPageHtml = newChildren.map((c) => c.outerHTML).join('');
    }

    const newPageId = `page_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newPage: PageContent = {
      id: newPageId,
      htmlContent: newPageHtml || '<p><br></p>',
      backgroundColor: currentDoc.pages[pageIdx].backgroundColor,
      backgroundImageUrl: currentDoc.pages[pageIdx].backgroundImageUrl,
      drawingDataUrl: ''
    };

    const updatedPages = [...currentDoc.pages];
    updatedPages[pageIdx] = {
      ...updatedPages[pageIdx],
      htmlContent: currentPageHtml
    };
    updatedPages.splice(pageIdx + 1, 0, newPage);

    const updatedDoc: CreatedPdfDocument = {
      ...currentDoc,
      pages: updatedPages,
      updatedAt: Date.now()
    };

    setActiveDoc(updatedDoc);
    activeDocRef.current = updatedDoc;
    saveCreatedDoc(updatedDoc);
    pushHistorySnapshot(updatedDoc, pageIdx + 1);
    checkPageOverflows();
  };

  // Distribute all overflowing pages across the entire document
  const handleAutoDistributeAllPages = () => {
    let distributedAny = false;
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return;
    for (let p = currentDoc.pages.length - 1; p >= 0; p--) {
      const el = editorRefs.current[p];
      if (el && el.scrollHeight > el.clientHeight + 8) {
        handleAutoDistributePage(p);
        distributedAny = true;
      }
    }
    if (!distributedAny) {
      setToastMessage(lang === 'ar' ? 'جميع الصفحات متناسقة ولا يوجد تجاوز للحدود' : 'All pages fit properly within paper margins');
      setTimeout(() => setToastMessage(null), 2500);
    }
  };

  // Page Content Change Handler - Zero-lag, in-memory reference update + debounced history snapshot
  const handlePageContentChange = (pageIdx: number, newHtml: string) => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return;
    setHasUnsavedChanges(true);
    const updatedPages = [...currentDoc.pages];
    updatedPages[pageIdx] = {
      ...updatedPages[pageIdx],
      htmlContent: newHtml
    };
    const updatedDoc = { ...currentDoc, pages: updatedPages };
    triggerAutoSave(updatedDoc, false);

    if (typingHistoryTimerRef.current) clearTimeout(typingHistoryTimerRef.current);
    typingHistoryTimerRef.current = setTimeout(() => {
      pushHistorySnapshot(updatedDoc, pageIdx);
      checkPageOverflows();
    }, 600);
  };

  // Add Page - Inserts right after currently targeted / active page
  const handleAddPage = () => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return;
    
    // Determine the page currently active or viewed by the user (e.g. Page 1 = index 0)
    let currentTargetIdx = getTargetPageIndex();
    if (currentTargetIdx < 0) currentTargetIdx = 0;
    if (currentTargetIdx >= currentDoc.pages.length) currentTargetIdx = currentDoc.pages.length - 1;

    // Preserve latest typed DOM content from all existing page editors
    const updatedPages: PageContent[] = currentDoc.pages.map((pg, idx) => {
      const edEl = editorRefs.current[idx];
      return {
        ...pg,
        htmlContent: edEl ? edEl.innerHTML : pg.htmlContent
      };
    });

    const bgColor = currentDoc.paperColorType === 'black' ? '#121212' : '#FFFFFF';
    const textColor = currentDoc.paperColorType === 'black' ? '#F5F5F5' : '#1A1A1A';

    const newPage: PageContent = {
      id: `page_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      htmlContent: `<p dir="${isRtl ? 'rtl' : 'ltr'}" style="text-align: ${isRtl ? 'right' : 'left'}; font-size: 16px; line-height: 1.8; color: ${textColor};">${lang === 'ar' ? 'صفحة جديدة...' : 'New page...'}</p>`,
      backgroundColor: bgColor,
      backgroundImageUrl: currentDoc.paperBgImage
    };

    // Inserts right after the current active page:
    // When on Page 1 (index 0), targetIndex = 1 (becomes Page 2)
    // The previous Page 2 becomes Page 3, and all subsequent pages shift down!
    const targetIndex = currentTargetIdx + 1;
    updatedPages.splice(targetIndex, 0, newPage);

    const updatedDoc: CreatedPdfDocument = {
      ...currentDoc,
      pages: updatedPages,
      numberingConfig: currentDoc.numberingConfig ? {
        ...currentDoc.numberingConfig,
        enabled: currentDoc.numberingConfig.enabled ?? true
      } : (currentDoc.showPageNumbers ? {
        enabled: true,
        position: 'bottom-center',
        xPercent: 50,
        yPercent: 93,
        numberStyle: 'arabic_indic' as NumberStyle,
        format: 'number_only' as NumberFormatType,
        startNumber: 1,
        startPage: 1,
        fontSize: 14,
        fontColor: currentDoc.paperColorType === 'black' ? '#e7e5e4' : '#1c1917',
        fontFamily: currentDoc.fontFamily
      } : undefined)
    };

    activeDocRef.current = updatedDoc;
    setActiveDoc(updatedDoc);
    triggerAutoSave(updatedDoc, true);
    pushHistorySnapshot(updatedDoc, targetIndex);
    setActivePageIndex(targetIndex);
    activePageIndexRef.current = targetIndex;
    lastTargetedPageIdxRef.current = targetIndex;

    // Smoothly scroll the newly created page into view and focus its editor
    setTimeout(() => {
      const pageEl = pageWrapperRefs.current[targetIndex];
      if (pageEl) {
        pageEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const edEl = editorRefs.current[targetIndex];
      if (edEl) {
        try {
          edEl.focus();
        } catch {}
      }
    }, 80);
  };

  // Delete Single Page
  const handleDeletePage = (pageIdx: number) => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc || currentDoc.pages.length <= 1) return;

    setIsCuttingPageAnimation(true);
    setTimeout(() => {
      const updatedPages = currentDoc.pages.filter((_, idx) => idx !== pageIdx);
      let updatedDoc = {
        ...currentDoc,
        pages: updatedPages,
        numberingConfig: currentDoc.numberingConfig ? {
          ...currentDoc.numberingConfig,
          startPage: Math.min(currentDoc.numberingConfig.startPage || 1, Math.max(1, updatedPages.length))
        } : undefined
      };
      triggerAutoSave(updatedDoc, true);
      setActivePageIndex(Math.max(0, Math.min(pageIdx, updatedPages.length - 1)));
      setIsCuttingPageAnimation(false);
      setShowDeleteConfirm(false);
    }, 700);
  };

  // Delete Selected Pages in Multi-Select Mode
  const handleExecuteMultiPageDelete = () => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return;

    if (selectedPagesToDelete.length === 0) return;

    setIsCuttingPageAnimation(true);
    setTimeout(() => {
      let remainingPages = currentDoc.pages.filter((_, idx) => !selectedPagesToDelete.includes(idx));

      // If all pages were selected to delete, leave at least 1 blank page
      if (remainingPages.length === 0) {
        const bgColor = currentDoc.paperColorType === 'black' ? '#121212' : '#FFFFFF';
        const textColor = currentDoc.paperColorType === 'black' ? '#F5F5F5' : '#1A1A1A';
        remainingPages = [
          {
            id: `page_${Date.now()}_1`,
            htmlContent: `<p dir="${isRtl ? 'rtl' : 'ltr'}" style="text-align: ${isRtl ? 'right' : 'left'}; font-size: 16px; line-height: 1.8; color: ${textColor};">${lang === 'ar' ? 'صفحة جديدة...' : 'New page...'}</p>`,
            backgroundColor: bgColor,
            backgroundImageUrl: currentDoc.paperBgImage
          }
        ];
      }

      let updatedDoc = {
        ...currentDoc,
        pages: remainingPages,
        numberingConfig: currentDoc.numberingConfig ? {
          ...currentDoc.numberingConfig,
          startPage: Math.min(currentDoc.numberingConfig.startPage || 1, Math.max(1, remainingPages.length))
        } : undefined
      };
      triggerAutoSave(updatedDoc, true);

      const newActiveIndex = Math.min(activePageIndex, remainingPages.length - 1);
      setActivePageIndex(Math.max(0, newActiveIndex));

      setIsDeletePageMode(false);
      setSelectedPagesToDelete([]);
      setShowDeleteConfirm(false);
      setIsCuttingPageAnimation(false);

      setToastMessage(lang === 'ar' ? 'تم حذف الصفحات المحددة بنجاح' : 'Selected pages deleted successfully');
      setTimeout(() => setToastMessage(null), 3000);
    }, 700);
  };

  // Move Page
  const handleMovePage = (fromIdx: number, toIdx: number) => {
    if (!activeDoc || toIdx < 0 || toIdx >= activeDoc.pages.length) return;
    const pages = [...activeDoc.pages];
    const [moved] = pages.splice(fromIdx, 1);
    pages.splice(toIdx, 0, moved);
    const updatedDoc = { ...activeDoc, pages };
    triggerAutoSave(updatedDoc, true);
    setActivePageIndex(toIdx);
  };

  // Rich Text Exec Command Helper
  const applyFontSize = (sizePt: string) => {
    setActiveFontSize(sizePt);
    const activeEl = editorRefs.current[activePageIndex];
    if (!activeEl) return;

    const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    if (isTouch) {
      activeEl.setAttribute('inputmode', 'none');
      if ('virtualKeyboard' in navigator && (navigator as any).virtualKeyboard?.hide) {
        try {
          (navigator as any).virtualKeyboard.hide();
        } catch (e) {}
      }
    }

    try {
      const sel = window.getSelection();
      if (sel && savedSelectionRangeRef.current && (!sel.anchorNode || !activeEl.contains(sel.anchorNode))) {
        try {
          sel.removeAllRanges();
          sel.addRange(savedSelectionRangeRef.current);
        } catch (e) {
          // ignore
        }
      }

      document.execCommand('fontSize', false, '7');
      const fonts = activeEl.getElementsByTagName('font');
      for (let i = fonts.length - 1; i >= 0; i--) {
        const font = fonts[i];
        if (font.getAttribute('size') === '7') {
          font.removeAttribute('size');
          font.style.fontSize = `${sizePt}pt`;
        }
      }
      handlePageContentChange(activePageIndex, activeEl.innerHTML);
      if (typingHistoryTimerRef.current) clearTimeout(typingHistoryTimerRef.current);
      typingHistoryTimerRef.current = setTimeout(() => {
        pushHistorySnapshot();
      }, 500);
    } catch (e) {
      console.error(e);
    } finally {
      if (isTouch) {
        if (document.activeElement === activeEl || activeEl.contains(document.activeElement)) {
          (document.activeElement as HTMLElement)?.blur?.();
        }
        setTimeout(() => {
          if (activeEl) {
            activeEl.removeAttribute('inputmode');
          }
        }, 120);
      }
    }
  };

  // Caret preservation helpers for automatic real-time diacritization in contentEditable
  const saveCaretPosition = (context: HTMLElement) => {
    try {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return null;
      const range = selection.getRangeAt(0);
      const preSelectionRange = range.cloneRange();
      preSelectionRange.selectNodeContents(context);
      preSelectionRange.setEnd(range.endContainer, range.endOffset);
      return preSelectionRange.toString().length;
    } catch {
      return null;
    }
  };

  const restoreCaretPosition = (context: HTMLElement, savedPosition: number | null) => {
    if (savedPosition === null) return;
    try {
      const selection = window.getSelection();
      if (!selection) return;

      let charIndex = 0;
      const range = document.createRange();
      range.setStart(context, 0);
      range.collapse(true);

      const nodeStack: Node[] = [context];
      let node: Node | undefined;
      let found = false;

      while (!found && (node = nodeStack.pop())) {
        if (node.nodeType === 3) {
          const nextCharIndex = charIndex + (node.textContent?.length || 0);
          if (savedPosition >= charIndex && savedPosition <= nextCharIndex) {
            range.setStart(node, savedPosition - charIndex);
            range.setEnd(node, savedPosition - charIndex);
            found = true;
          }
          charIndex = nextCharIndex;
        } else {
          let i = node.childNodes.length;
          while (i--) {
            nodeStack.push(node.childNodes[i]);
          }
        }
      }

      if (found) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
    } catch {
      // Ignore fallback if selection is lost
    }
  };

  const execEditorCommand = (command: string, value: string | null = null) => {
    const targetIdx = getTargetPageIndex();
    const activeEl = editorRefs.current[targetIdx];
    if (!activeEl) return;
    setActivePageIndex(targetIdx);
    activePageIndexRef.current = targetIdx;

    const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    const isStyleToggle = ['bold', 'italic', 'underline', 'strikeThrough'].includes(command);

    const sel = window.getSelection();
    const hasActiveTextSelection = Boolean(
      sel &&
      !sel.isCollapsed &&
      sel.rangeCount > 0 &&
      sel.anchorNode &&
      activeEl.contains(sel.anchorNode)
    );

    const hasSavedTextSelection = Boolean(
      savedSelectionRangeRef.current &&
      !savedSelectionRangeRef.current.collapsed &&
      activeEl.contains(savedSelectionRangeRef.current.commonAncestorContainer)
    );

    const isTextSelected = hasActiveTextSelection || hasSavedTextSelection;

    // CASE 1: Formatting toggle (Bold, Italic, Underline, Strikethrough) without active text selection.
    // Simply toggle the format state for future typing. Never manipulate DOM ranges or focus,
    // so the mobile virtual keyboard NEVER pops up!
    if (isStyleToggle && !isTextSelected) {
      setFormatState((prev) => ({
        ...prev,
        [command]: !prev[command as keyof typeof prev]
      }));
      return;
    }

    // CASE 2: Text is selected, or inserting content, or applying alignment/color
    // On mobile devices, strictly suppress the virtual keyboard from popping up
    if (isTouch) {
      activeEl.setAttribute('inputmode', 'none');
      if ('virtualKeyboard' in navigator && (navigator as any).virtualKeyboard?.hide) {
        try {
          (navigator as any).virtualKeyboard.hide();
        } catch (e) {}
      }
    }

    try {
      if (sel && savedSelectionRangeRef.current && (!sel.anchorNode || !activeEl.contains(sel.anchorNode))) {
        try {
          sel.removeAllRanges();
          sel.addRange(savedSelectionRangeRef.current);
        } catch (e) {
          // ignore
        }
      }

      if (command === 'insertHTML' && value) {
        let currentHtml = activeEl.innerHTML;
        if (
          currentHtml.includes('اكتب محتواك هنا...') ||
          currentHtml.includes('صفحة جديدة...') ||
          currentHtml.includes('New page...')
        ) {
          currentHtml = '';
          activeEl.innerHTML = '';
        }

        let inserted = false;
        try {
          inserted = document.execCommand('insertHTML', false, value);
        } catch (e) {
          inserted = false;
        }

        if (!inserted) {
          try {
            if (savedSelectionRangeRef.current && activeEl.contains(savedSelectionRangeRef.current.commonAncestorContainer)) {
              const range = savedSelectionRangeRef.current;
              range.deleteContents();
              const tempDiv = document.createElement('div');
              tempDiv.innerHTML = value;
              const frag = document.createDocumentFragment();
              let node: ChildNode | null = null;
              let lastNode: ChildNode | null = null;
              while ((node = tempDiv.firstChild)) {
                lastNode = frag.appendChild(node);
              }
              range.insertNode(frag);
              if (lastNode) {
                range.setStartAfter(lastNode);
                range.collapse(true);
                sel?.removeAllRanges();
                sel?.addRange(range);
                savedSelectionRangeRef.current = range.cloneRange();
              }
            } else {
              activeEl.insertAdjacentHTML('beforeend', value);
            }
          } catch (e) {
            activeEl.innerHTML = activeEl.innerHTML + value;
          }
        }

        const currentDoc = activeDocRef.current || activeDoc;
        if (currentDoc) {
          const updatedPages = [...currentDoc.pages];
          updatedPages[targetIdx] = {
            ...updatedPages[targetIdx],
            htmlContent: activeEl.innerHTML
          };
          const updatedDoc = { ...currentDoc, pages: updatedPages };
          setActiveDoc(updatedDoc);
          activeDocRef.current = updatedDoc;
          triggerAutoSave(updatedDoc, false);
          pushHistorySnapshot(updatedDoc, targetIdx);
        }
        return;
      }

      try {
        document.execCommand(command, false, value as any);
      } catch (e) {
        console.error(e);
      }

      // Direct text alignment handler for instant visual update
      if (command === 'justifyRight' || command === 'justifyCenter' || command === 'justifyLeft' || command === 'justifyFull') {
        const alignVal = command === 'justifyRight' ? 'right' : command === 'justifyCenter' ? 'center' : command === 'justifyLeft' ? 'left' : 'justify';
        const curSel = window.getSelection();
        if (curSel && curSel.anchorNode) {
          let parentBlock: HTMLElement | null = null;
          let currNode: Node | null = curSel.anchorNode;
          while (currNode && currNode !== activeEl) {
            if (currNode.nodeType === 1 && ['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TD', 'TH', 'LI'].includes((currNode as HTMLElement).tagName)) {
              parentBlock = currNode as HTMLElement;
              break;
            }
            currNode = currNode.parentNode;
          }
          if (parentBlock) {
            parentBlock.style.textAlign = alignVal;
          } else if (activeEl.children.length > 0) {
            Array.from(activeEl.children).forEach((child) => {
              if (child instanceof HTMLElement) {
                child.style.textAlign = alignVal;
              }
            });
          } else {
            activeEl.style.textAlign = alignVal;
          }
        }
      }

      try {
        setFormatState((prev) => ({
          ...prev,
          bold: command === 'bold' ? !prev.bold : document.queryCommandState('bold'),
          italic: command === 'italic' ? !prev.italic : document.queryCommandState('italic'),
          underline: command === 'underline' ? !prev.underline : document.queryCommandState('underline'),
          strikeThrough: command === 'strikeThrough' ? !prev.strikeThrough : document.queryCommandState('strikeThrough'),
          justifyLeft: command === 'justifyLeft' || document.queryCommandState('justifyLeft'),
          justifyCenter: command === 'justifyCenter' || document.queryCommandState('justifyCenter'),
          justifyRight: command === 'justifyRight' || document.queryCommandState('justifyRight'),
          justifyFull: command === 'justifyFull' || document.queryCommandState('justifyFull'),
        }));
      } catch (e) {
        // ignore
      }

      handlePageContentChange(targetIdx, activeEl.innerHTML);
      const currentDoc = activeDocRef.current || activeDoc;
      if (currentDoc) {
        const updatedPages = [...currentDoc.pages];
        updatedPages[targetIdx] = {
          ...updatedPages[targetIdx],
          htmlContent: activeEl.innerHTML
        };
        const updatedDoc = { ...currentDoc, pages: updatedPages };
        setActiveDoc(updatedDoc);
        activeDocRef.current = updatedDoc;
        triggerAutoSave(updatedDoc, false);
        pushHistorySnapshot(updatedDoc, targetIdx);
      }
    } finally {
      if (isTouch) {
        // Blur active editor so IME keyboard is not kept open on mobile
        if (document.activeElement === activeEl || activeEl.contains(document.activeElement)) {
          (document.activeElement as HTMLElement)?.blur?.();
        }
        // Remove inputmode="none" so tapping text opens keyboard normally
        setTimeout(() => {
          if (activeEl) {
            activeEl.removeAttribute('inputmode');
          }
        }, 120);
      }
    }
  };

  const handleEditorFocus = () => {
    // Apply pending formats if they differ from current browser state
    try {
      if (formatState.bold && !document.queryCommandState('bold')) document.execCommand('bold');
      if (formatState.italic && !document.queryCommandState('italic')) document.execCommand('italic');
      if (formatState.underline && !document.queryCommandState('underline')) document.execCommand('underline');
      if (formatState.strikeThrough && !document.queryCommandState('strikeThrough')) document.execCommand('strikeThrough');
      
      if (formatState.justifyCenter && !document.queryCommandState('justifyCenter')) document.execCommand('justifyCenter');
      else if (formatState.justifyRight && !document.queryCommandState('justifyRight')) document.execCommand('justifyRight');
      else if (formatState.justifyFull && !document.queryCommandState('justifyFull')) document.execCommand('justifyFull');
      else if (formatState.justifyLeft && !document.queryCommandState('justifyLeft')) document.execCommand('justifyLeft');
    } catch (e) {}
  };

  // Check page fit and trigger overflow warning if table exceeds page dimensions
  const handleInsertTable = () => {
    const currentDoc = activeDocRef.current || activeDoc;
    const { usableW } = getPageUsableDimensions(currentDoc);
    const cellW = tableCellShape === 'square' ? 15 : 25;

    const reqWidth = tableCols * cellW;
    const isWider = reqWidth > usableW + 1;

    if (isWider) {
      setOverflowInfo({ isWider: true, isTaller: false });
      setShowOverflowWarning(true);
      return;
    }

    executeInsertTable(tableRows, tableCols, tableCellShape, tableBorderThickness, activeTextColor);
    setShowTableModal(false);
  };

  // Perform actual table insertion, automatically creating a new page if current page has no room, and splitting across pages if necessary
  const executeInsertTable = (
    rows: number,
    cols: number,
    shape: 'square' | 'rectangle',
    thickness: number,
    textColor: string
  ) => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return;

    const { usableH } = getPageUsableDimensions(currentDoc);
    const cellH = shape === 'square' ? 15 : 12;
    const rowsPerPage = Math.max(1, Math.floor(usableH / cellH));

    const borderColor = textColor || (currentDoc.paperColorType === 'black' ? '#F5F5F5' : '#333333');
    const borderCss = `${thickness}px solid ${borderColor}`;

    const buildTableChunkHtml = (startRowIndex: number, rowCount: number) => {
      let html = `<table style="width: 100%; max-width: 100%; table-layout: fixed; border-collapse: collapse; margin: 16px 0; border: ${borderCss}; text-align: right; box-sizing: border-box; word-break: break-word; overflow-wrap: break-word;" dir="rtl">`;
      html += `<thead><tr>`;
      for (let c = 0; c < cols; c++) {
        html += `<th style="border: ${borderCss}; padding: 8px 10px; min-height: 38px; background-color: rgba(0, 0, 0, 0.05); color: ${borderColor}; font-weight: bold; text-align: center; vertical-align: middle; box-sizing: border-box; word-break: break-word; overflow-wrap: anywhere;">عنوان ${c + 1}</th>`;
      }
      html += `</tr></thead><tbody>`;

      for (let r = 0; r < rowCount; r++) {
        html += `<tr>`;
        for (let c = 0; c < cols; c++) {
          html += `<td style="border: ${borderCss}; padding: 8px 10px; min-height: 38px; color: ${borderColor}; text-align: center; vertical-align: middle; box-sizing: border-box; word-break: break-word; overflow-wrap: anywhere;">&nbsp;</td>`;
        }
        html += `</tr>`;
      }
      html += `</tbody></table><p><br></p>`;
      return html;
    };

    const cleanPlaceholder = (htmlStr: string) => {
      if (
        htmlStr.includes('اكتب محتواك هنا...') ||
        htmlStr.includes('صفحة جديدة...') ||
        htmlStr.includes('New document...') ||
        htmlStr.includes('New page...')
      ) {
        return '';
      }
      return htmlStr;
    };

    // Calculate available vertical space on the current targeted page
    const pageH = currentDoc.orientation === 'landscape' ? currentDoc.widthMm : currentDoc.heightMm;
    const baseHeightPx = pageH * 3.5;
    const marginsMm = currentDoc.marginsMm || 15;
    const maxUsablePageHeightPx = Math.max(100, baseHeightPx - (marginsMm * 3.5 * 2) - 40);

    const initialTargetPageIdx = getTargetPageIndex();
    const activeEl = editorRefs.current[initialTargetPageIdx];
    const rawContent = activeEl ? activeEl.innerHTML : (currentDoc.pages[initialTargetPageIdx]?.htmlContent || '');
    const cleanedContent = cleanPlaceholder(rawContent);

    let occupiedHeightPx = 0;
    const hasText = activeEl ? (activeEl.innerText || '').trim().length > 0 : cleanedContent.trim().length > 0;
    const hasTables = activeEl ? activeEl.querySelectorAll('table').length > 0 : cleanedContent.includes('<table');

    if (hasText || hasTables) {
      if (activeEl) {
        occupiedHeightPx = Math.max(activeEl.scrollHeight, activeEl.offsetHeight);
      } else {
        occupiedHeightPx = maxUsablePageHeightPx * 0.7;
      }
    }

    // Required height for the new table: Header (~45px) + data rows (~40px each) + spacing (~35px)
    const requiredTableHeightPx = 45 + (rows * 40) + 35;
    const availableRemainingSpacePx = Math.max(0, maxUsablePageHeightPx - occupiedHeightPx);

    // Check if the new table fits cleanly on the current targeted page
    const fitsOnCurrentPage = (occupiedHeightPx === 0 || cleanedContent.trim().length === 0)
      ? rows <= rowsPerPage
      : (!hasTables && requiredTableHeightPx <= availableRemainingSpacePx && rows <= rowsPerPage);

    const bgColor = currentDoc.paperColorType === 'black' ? '#121212' : '#FFFFFF';
    const pTextColor = currentDoc.paperColorType === 'black' ? '#F5F5F5' : '#1A1A1A';

    let updatedPages = [...currentDoc.pages];
    let targetPageIdx = initialTargetPageIdx;
    let createdNewPageForTable = false;

    if (fitsOnCurrentPage) {
      const tableHtml = buildTableChunkHtml(0, rows);
      const baseHtml = cleanedContent;
      const newHtml = baseHtml + tableHtml;

      if (activeEl) {
        activeEl.innerHTML = newHtml;
      }

      updatedPages[initialTargetPageIdx] = {
        ...updatedPages[initialTargetPageIdx],
        htmlContent: newHtml
      };
      targetPageIdx = initialTargetPageIdx;
    } else {
      // Table does NOT fit on the targeted page.
      // If the targeted page already contains content or table, start the table on a new page immediately following the targeted page.
      if (occupiedHeightPx > 0 || hasTables || cleanedContent.trim().length > 0) {
        createdNewPageForTable = true;
        targetPageIdx = initialTargetPageIdx + 1;
      }

      const totalPagesNeeded = Math.ceil(rows / rowsPerPage);
      let remaining = rows;
      let currentRowIndex = 0;

      for (let p = 0; p < totalPagesNeeded; p++) {
        const rowsForThisPage = Math.min(remaining, rowsPerPage);
        const chunkHtml = buildTableChunkHtml(currentRowIndex, rowsForThisPage);

        if (p === 0 && !createdNewPageForTable) {
          // Starting on the current page (which was empty but table is larger than 1 page)
          const baseHtml = cleanedContent;
          const newHtml = baseHtml + chunkHtml;
          if (activeEl) {
            activeEl.innerHTML = newHtml;
          }
          updatedPages[targetPageIdx] = {
            ...updatedPages[targetPageIdx],
            htmlContent: newHtml
          };
        } else {
          // Insert a new page for the table (or subsequent table chunk)
          const isContinuation = p > 0;
          const headerText = isContinuation
            ? `<p dir="${isRtl ? 'rtl' : 'ltr'}" style="font-size: 13px; font-weight: bold; color: ${pTextColor}; margin-bottom: 8px;">${lang === 'ar' ? `تتمة الجدول (صفحة ${p + 1}):` : `Table continuation (Page ${p + 1}):`}</p>`
            : '';

          const newPage: PageContent = {
            id: `page_tb_${Date.now()}_${p}_${Math.random().toString(36).substring(2, 6)}`,
            htmlContent: `${headerText}${chunkHtml}`,
            backgroundColor: bgColor,
            backgroundImageUrl: currentDoc.paperBgImage
          };

          const insertIdx = targetPageIdx + (createdNewPageForTable ? p : (p - 1));
          if (insertIdx < updatedPages.length) {
            updatedPages.splice(insertIdx, 0, newPage);
          } else {
            updatedPages.push(newPage);
          }
        }

        currentRowIndex += rowsForThisPage;
        remaining -= rowsForThisPage;
      }
    }

    const finalTargetIdx = targetPageIdx;
    const updatedDoc = { ...currentDoc, pages: updatedPages };
    triggerAutoSave(updatedDoc, true);
    pushHistorySnapshot(updatedDoc, finalTargetIdx);
    setActivePageIndex(finalTargetIdx);
    activePageIndexRef.current = finalTargetIdx;
    setIsTableToolMode(true);

    setTimeout(() => {
      const pageEl = pageWrapperRefs.current[finalTargetIdx];
      if (pageEl) {
        pageEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);

    if (createdNewPageForTable) {
      setToastMessage(lang === 'ar' ? 'تم إنشاء صفحة جديدة وإدراج الجدول بها لعدم اتساع الصفحة الحالية' : 'New page created for table as current page is full');
    } else if (rows > rowsPerPage) {
      const pagesCount = Math.ceil(rows / rowsPerPage);
      setToastMessage(lang === 'ar' ? `تم إدراج الجدول وتقسيمه على ${pagesCount} صفحات` : `Table split into ${pagesCount} pages`);
    } else {
      setToastMessage(lang === 'ar' ? 'تم إدراج الجدول بنجاح' : 'Table inserted successfully');
    }
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Insert Image Helper with automatic resizing & compression to prevent lag & memory crashes
  const handleInsertImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = extractSingleFileFromChangeEvent(e);
    if (!file) return;
    const valid = await isImageFile(file);
    if (!valid) {
      setToastMessage(lang === 'ar' ? 'الرجاء اختيار ملف صورة صالح.' : 'Please choose a valid image file.');
      setTimeout(() => setToastMessage(null), 3500);
      return;
    }
    try {
      setToastMessage(lang === 'ar' ? 'جاري تحسين وضغط الصورة لمنع البطء...' : 'Optimizing image for smooth editing...');
      const optimizedUrl = await optimizeImageForDocument(file);
      const imgHtml = `<div style="text-align: center; margin: 16px auto; max-width: 100%; box-sizing: border-box;"><img src="${optimizedUrl}" style="max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); display: inline-block;" /><p style="font-size: 12px; color: #78716c; margin-top: 5px;">${lang === 'ar' ? 'شرح الصورة...' : 'Image description...'}</p></div><p><br></p>`;
      execEditorCommand('insertHTML', imgHtml);
      setToastMessage(null);
    } catch (err) {
      console.warn('Image optimization failed, falling back to FileReader:', err);
      const reader = new FileReader();
      reader.onload = (evt) => {
        const url = evt.target?.result as string;
        if (url) {
          const imgHtml = `<div style="text-align: center; margin: 16px auto; max-width: 100%; box-sizing: border-box;"><img src="${url}" style="max-width: 100%; height: auto; border-radius: 8px;" /><p><br></p></div><p><br></p>`;
          execEditorCommand('insertHTML', imgHtml);
        }
        setToastMessage(null);
      };
      reader.onerror = () => {
        setToastMessage(lang === 'ar' ? 'تعذر قراءة ملف الصورة المحدد.' : 'Failed to read selected image file.');
        setTimeout(() => setToastMessage(null), 3500);
      };
      reader.readAsDataURL(file);
    }
  };

  // Insert Shape Helper
  const handleInsertShape = (shapeType: 'rect' | 'circle' | 'star' | 'divider' | 'callout' | 'badge') => {
    let shapeHtml = '';
    if (shapeType === 'divider') {
      shapeHtml = `<hr style="border: none; border-top: 2px solid #556B2F; margin: 20px 0;" /><p><br></p>`;
    } else if (shapeType === 'rect') {
      shapeHtml = `<div style="border: 2px dashed #556B2F; background-color: #f5f5f4; padding: 15px; border-radius: 12px; margin: 15px 0; text-align: center;"><p style="font-weight: bold; color: #556B2F;">إطار تنبيهي خاص</p></div><p><br></p>`;
    } else if (shapeType === 'circle') {
      shapeHtml = `<div style="width: 80px; height: 80px; border-radius: 50%; background-color: #556B2F; color: white; display: flex; align-items: center; justify-content: center; margin: 15px auto; font-weight: bold; font-size: 14px;">ختم</div><p><br></p>`;
    } else if (shapeType === 'badge') {
      shapeHtml = `<span style="display: inline-block; background-color: #556B2F; color: white; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: bold; margin: 5px;">وسام تميز</span>`;
    } else if (shapeType === 'callout') {
      shapeHtml = `<div style="border-right: 4px solid #556B2F; background-color: #fafaf9; padding: 12px 16px; margin: 15px 0; font-style: italic;"><p style="margin: 0; color: #44403c;">"مقولة أو تنبيه هام..."</p></div><p><br></p>`;
    }
    execEditorCommand('insertHTML', shapeHtml);
  };

  // Insert Symbol Helper
  const handleInsertSymbol = (symbolStr: string) => {
    let htmlToInsert = `<span>${symbolStr}</span>`;
    
    if (symbolStr === 'صلى الله عليه وآله وسلم') {
      const isDarkPaper = activeDoc 
        ? (activeDoc.paperColorType === 'black' || activeDoc.pages?.[activePageIndex]?.backgroundColor === '#121212')
        : (docPaperColorType === 'black');
      const sealSrc = isDarkPaper ? ISLAMIC_SEAL_SVG_WHITE : ISLAMIC_SEAL_SVG_BLACK;
      htmlToInsert = `<img src="${sealSrc}" alt="صلى الله عليه وآله وسلم" data-seal="prophetic" style="height: 2em; vertical-align: middle; display: inline-block; margin: 0 0.1em; pointer-events: none; user-select: none;" contenteditable="false" />&nbsp;`;
    } else if (symbolStr === 'رضي الله عنه') {
      htmlToInsert = `<span contenteditable="false" style="display: inline-block; vertical-align: middle; text-align: center; font-size: 0.65em; line-height: 1.2; font-weight: bold; margin: 0 0.15em; user-select: none;">
        <span style="display: block; margin-bottom: -0.2em;">رضي الله</span>
        <span style="display: block;">عنه</span>
      </span>&nbsp;`;
    } else if (symbolStr === 'رحمه الله') {
      htmlToInsert = `<span contenteditable="false" style="display: inline-block; vertical-align: middle; text-align: center; font-size: 0.65em; line-height: 1.2; font-weight: bold; margin: 0 0.15em; user-select: none;">
        <span style="display: block; margin-bottom: -0.2em;">رحمه</span>
        <span style="display: block;">الله</span>
      </span>&nbsp;`;
    }

    execEditorCommand('insertHTML', htmlToInsert);
    setShowSymbolModal(false);
  };

  // Upload Custom Font File
  const handleCustomFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = extractSingleFileFromChangeEvent(e);
    if (!file) return;
    try {
      const customFont = await registerCustomFontFile(file);
      setAvailableFonts([...FONT_ECOSYSTEM]);
      if (viewMode === 'editor' && activeDoc) {
        setFontChoiceModal({
          targetFontFamily: customFont.fontFamily,
          fontDef: customFont,
          previousFontFamily: docFontFamily
        });
      } else {
        setDocFontFamily(customFont.fontFamily);
      }
      setToastMessage(lang === 'ar' ? `تم تحميل وتثبيت الخط: ${file.name}` : `Custom font loaded: ${file.name}`);
      setTimeout(() => setToastMessage(null), 3500);
    } catch (err) {
      console.error('Custom font error:', err);
      setToastMessage(lang === 'ar' ? 'فشل قراءة ملف الخط. الرجاء التأكد من صيغة .ttf أو .woff' : 'Failed to load font file. Please verify .ttf or .woff format.');
      setTimeout(() => setToastMessage(null), 4000);
    }
  };

  // Synchronize freshest DOM editor content into active document state
  const syncCurrentPagesFromDOM = () => {
    const currentDoc = activeDocRef.current || activeDoc;
    if (!currentDoc) return null;

    const freshPages = currentDoc.pages.map((p, idx) => {
      const el = editorRefs.current[idx];
      return {
        ...p,
        htmlContent: el ? el.innerHTML : p.htmlContent
      };
    });

    const updatedDoc: CreatedPdfDocument = {
      ...currentDoc,
      pages: freshPages
    };
    activeDocRef.current = updatedDoc;
    return updatedDoc;
  };

  // Triggered when user selects a font from the dropdown
  const handleFontSelectChange = (newFont: string) => {
    if (newFont === docFontFamily) return;

    // Immediately flush DOM editors
    syncCurrentPagesFromDOM();

    const fontDef = availableFonts.find((f) => f.fontFamily === newFont) || {
      id: 'CUSTOM',
      nameAr: 'خط مخصص',
      nameEn: 'Custom Font',
      fontFamily: newFont,
      category: 'arabic' as const
    };

    loadFontResource(fontDef);

    // Check if user has an active text selection in current editor page
    const activeEl = editorRefs.current[activePageIndex];
    const sel = window.getSelection();
    let hasSelection = false;
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed && activeEl && activeEl.contains(sel.anchorNode)) {
      hasSelection = true;
    } else if (savedSelectionRangeRef.current && !savedSelectionRangeRef.current.collapsed && activeEl && (activeEl.contains(savedSelectionRangeRef.current.commonAncestorContainer) || activeEl === savedSelectionRangeRef.current.commonAncestorContainer)) {
      hasSelection = true;
    }

    if (hasSelection) {
      if (savedSelectionRangeRef.current && sel) {
        try {
          sel.removeAllRanges();
          sel.addRange(savedSelectionRangeRef.current);
        } catch (e) {}
      }
      const primaryName = newFont.split(',')[0].replace(/['"]/g, '').trim();
      try {
        document.execCommand('styleWithCSS', false, 'true');
        document.execCommand('fontName', false, primaryName);

        if (activeEl) {
          activeEl.querySelectorAll('font').forEach((f) => {
            const span = document.createElement('span');
            span.style.fontFamily = newFont;
            span.innerHTML = f.innerHTML;
            f.parentNode?.replaceChild(span, f);
          });
          activeEl.querySelectorAll('span').forEach((s) => {
            if (s.style.fontFamily && s.style.fontFamily.toLowerCase().includes(primaryName.toLowerCase())) {
              s.style.fontFamily = newFont;
            }
          });
          handlePageContentChange(activePageIndex, activeEl.innerHTML);
        }
      } catch (e) {}

      const fontName = isRtl ? fontDef.nameAr : fontDef.nameEn;
      setToastMessage(lang === 'ar' ? `تم تطبيق "${fontName}" على النص المحدد` : `Applied "${fontName}" to selection`);
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }

    if (viewMode === 'editor' && activeDoc) {
      setFontChoiceModal({
        targetFontFamily: newFont,
        fontDef,
        previousFontFamily: docFontFamily
      });
    } else {
      setDocFontFamily(newFont);
    }
  };

  // Option 1: Apply to all text matching the font's language across all pages
  const handleApplyFontToAllText = () => {
    if (!fontChoiceModal) return;
    const currentDoc = syncCurrentPagesFromDOM() || activeDocRef.current || activeDoc;
    if (!currentDoc) return;

    const { targetFontFamily, fontDef } = fontChoiceModal;
    const category = fontDef.category || 'arabic';

    const updatedPages = applyFontToAllTextMatchingLanguage(currentDoc.pages, targetFontFamily, category);

    setDocFontFamily(targetFontFamily);
    const updatedDoc: CreatedPdfDocument = {
      ...currentDoc,
      fontFamily: targetFontFamily,
      pages: updatedPages,
      updatedAt: Date.now()
    };

    setActiveDoc(updatedDoc);
    triggerAutoSave(updatedDoc, true);

    // Update live DOM editor instances
    updatedPages.forEach((page, idx) => {
      const el = editorRefs.current[idx];
      if (el) {
        el.innerHTML = page.htmlContent;
        el.style.fontFamily = targetFontFamily;
      }
    });

    const fontName = isRtl ? fontDef.nameAr : fontDef.nameEn;
    setFontChoiceModal(null);
    setToastMessage(
      lang === 'ar'
        ? `تم تطبيق "${fontName}" على جميع نصوص المستند المطابقة`
        : `Applied "${fontName}" to all matching document text`
    );
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Option 2: Apply to upcoming text only, keeping previous text unchanged
  const handleApplyFontToUpcomingOnly = () => {
    if (!fontChoiceModal) return;
    const currentDoc = syncCurrentPagesFromDOM() || activeDocRef.current || activeDoc;
    if (!currentDoc) return;

    const { targetFontFamily, previousFontFamily, fontDef } = fontChoiceModal;

    // 1. Seal previous content to previousFontFamily so they never morph
    const sealedPages = sealExistingPagesFont(currentDoc.pages, previousFontFamily);

    // 2. Set active doc & font family to targetFontFamily for future typing
    setDocFontFamily(targetFontFamily);
    const updatedDoc: CreatedPdfDocument = {
      ...currentDoc,
      fontFamily: targetFontFamily,
      pages: sealedPages,
      updatedAt: Date.now()
    };

    setActiveDoc(updatedDoc);
    triggerAutoSave(updatedDoc, true);

    // 3. Update live DOM editors with sealed HTML
    sealedPages.forEach((page, idx) => {
      const el = editorRefs.current[idx];
      if (el) {
        el.innerHTML = page.htmlContent;
        el.style.fontFamily = targetFontFamily;
      }
    });

    // 4. Position caret in a fresh span with targetFontFamily
    const activeEl = editorRefs.current[activePageIndex];
    if (activeEl) {
      activeEl.focus();
      const p = document.createElement('p');
      p.style.fontFamily = targetFontFamily;
      p.innerHTML = '<br>';
      activeEl.appendChild(p);

      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.setStart(p, 0);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        savedSelectionRangeRef.current = range.cloneRange();
      }
      handlePageContentChange(activePageIndex, activeEl.innerHTML);
    }

    const fontName = isRtl ? fontDef.nameAr : fontDef.nameEn;
    setFontChoiceModal(null);
    setToastMessage(
      lang === 'ar'
        ? `تم ضبط خط "${fontName}" للكلام القادم فقط`
        : `Set "${fontName}" for upcoming text only`
    );
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Cancel Font Choice Modal
  const handleCancelFontChoice = () => {
    setFontChoiceModal(null);
  };

// Shared 1x1 canvas context for fast oklab/oklch color conversion without creating DOM elements repeatedly
let sharedOklabCtx: CanvasRenderingContext2D | null = null;
function getSharedOklabCtx() {
  if (!sharedOklabCtx && typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    sharedOklabCtx = canvas.getContext('2d');
  }
  return sharedOklabCtx;
}

const replaceOklabInText = (text: string): string => {
  if (!text || (!text.toLowerCase().includes('oklab') && !text.toLowerCase().includes('oklch'))) return text;
  return text.replace(/okl(?:ab|ch)\s*\((?:[^()]+|\((?:[^()]+|\([^()]*\))*\))*\)/gi, (match) => {
    try {
      const ctx = getSharedOklabCtx();
      if (ctx) {
        ctx.fillStyle = 'rgb(128, 128, 128)';
        ctx.fillStyle = match;
        const res = ctx.fillStyle;
        if (res && typeof res === 'string' && !res.toLowerCase().includes('okl')) {
          return res;
        }
      }
    } catch {}
    return 'rgb(128, 128, 128)';
  });
};

  const patchGetComputedStyle = (win: Window) => {
    if (!win || (win as any).__oklab_patched) return () => {};
    const origGetComputedStyle = win.getComputedStyle;
    
    win.getComputedStyle = function (elt: Element, pseudoElt?: string | null) {
      const style = origGetComputedStyle.call(win, elt, pseudoElt);
      return new Proxy(style, {
        get(target, prop, receiver) {
          if (prop === 'getPropertyValue') {
            return (propertyName: string) => {
              const val = target.getPropertyValue(propertyName);
              if (typeof val === 'string' && (val.includes('oklab') || val.includes('oklch'))) {
                return replaceOklabInText(val);
              }
              return val;
            };
          }
          const val = Reflect.get(target, prop, receiver);
          if (typeof val === 'string' && (val.includes('oklab') || val.includes('oklch'))) {
            return replaceOklabInText(val);
          }
          if (typeof val === 'function') {
            return val.bind(target);
          }
          return val;
        }
      });
    };
    (win as any).__oklab_patched = true;

    return () => {
      win.getComputedStyle = origGetComputedStyle;
      delete (win as any).__oklab_patched;
    };
  };

  const runWithSanitizedStyleSheets = async <T,>(fn: () => Promise<T>): Promise<T> => {
    const modifiedStyleNodes: { node: HTMLStyleElement; origText: string }[] = [];
    const modifiedRules: { rule: CSSRule; origCssText: string }[] = [];
    const unpatchWin = patchGetComputedStyle(window);

    // 1. Sanitize all <style> elements in main document
    try {
      const styleEls = Array.from(document.querySelectorAll('style'));
      styleEls.forEach((styleEl) => {
        const content = styleEl.textContent || styleEl.innerHTML || '';
        if (content.toLowerCase().includes('oklab') || content.toLowerCase().includes('oklch')) {
          modifiedStyleNodes.push({ node: styleEl, origText: content });
          styleEl.textContent = replaceOklabInText(content);
        }
      });
    } catch (e) {
      console.warn('Failed to sanitize main document style elements:', e);
    }

    // 2. Sanitize rules in document.styleSheets
    try {
      Array.from(document.styleSheets).forEach((sheet) => {
        try {
          const rules = sheet.cssRules || sheet.rules;
          if (!rules) return;
          for (let i = 0; i < rules.length; i++) {
            const rule = rules[i] as CSSStyleRule;
            if (rule && rule.style && rule.style.cssText) {
              if (rule.style.cssText.toLowerCase().includes('oklab') || rule.style.cssText.toLowerCase().includes('oklch')) {
                const orig = rule.style.cssText;
                rule.style.cssText = replaceOklabInText(orig);
                modifiedRules.push({ rule, origCssText: orig });
              }
            }
          }
        } catch {
          // Cross-origin stylesheet access
        }
      });
    } catch (e) {
      console.warn('Failed to sanitize document.styleSheets:', e);
    }

    try {
      return await fn();
    } finally {
      unpatchWin();
      // Restore style tags
      modifiedStyleNodes.forEach(({ node, origText }) => {
        try {
          node.textContent = origText;
        } catch {}
      });
      // Restore css rules
      modifiedRules.forEach(({ rule, origCssText }) => {
        try {
          (rule as CSSStyleRule).style.cssText = origCssText;
        } catch {}
      });
    }
  };

  const sanitizeOklabForHtml2Canvas = (clonedDoc: Document) => {
    if (clonedDoc.defaultView) {
      patchGetComputedStyle(clonedDoc.defaultView);
    }

    try {
      const styleEls = Array.from(clonedDoc.querySelectorAll('style'));
      styleEls.forEach((styleEl) => {
        const content = styleEl.textContent || styleEl.innerHTML || '';
        if (content.toLowerCase().includes('oklab') || content.toLowerCase().includes('oklch')) {
          const sanitizedCss = replaceOklabInText(content);
          const newStyle = clonedDoc.createElement('style');
          newStyle.textContent = sanitizedCss;
          styleEl.parentNode?.replaceChild(newStyle, styleEl);
        }
      });
    } catch (e) {
      console.warn('Failed to sanitize style elements:', e);
    }

    try {
      const linkEls = Array.from(clonedDoc.querySelectorAll('link[rel="stylesheet"]'));
      linkEls.forEach((linkEl) => {
        try {
          const sheet = (linkEl as HTMLLinkElement).sheet;
          let cssText = '';
          if (sheet) {
            try {
              const rules = sheet.cssRules || sheet.rules;
              if (rules) {
                for (let i = 0; i < rules.length; i++) {
                  cssText += rules[i].cssText + '\n';
                }
              }
            } catch {
              // Cross-origin stylesheet
            }
          }
          if (cssText) {
            const sanitizedCss = replaceOklabInText(cssText);
            const newStyle = clonedDoc.createElement('style');
            newStyle.textContent = sanitizedCss;
            linkEl.parentNode?.replaceChild(newStyle, linkEl);
          }
        } catch {
          // ignore
        }
      });
    } catch (e) {
      console.warn('Failed to sanitize link elements:', e);
    }

    try {
      const allEls = clonedDoc.querySelectorAll('*[style*="okl"], *[style*="OKL"]');
      allEls.forEach((el) => {
        const htmlEl = el as HTMLElement;
        const inlineStyle = htmlEl.getAttribute('style');
        if (inlineStyle && (inlineStyle.toLowerCase().includes('oklab') || inlineStyle.toLowerCase().includes('oklch'))) {
          htmlEl.setAttribute('style', replaceOklabInText(inlineStyle));
        }
      });
    } catch (e) {
      console.warn('Failed to sanitize elements inline styles:', e);
    }
  };

  // PDF Export Function via html2canvas & jsPDF with Memory Safety & Dynamic Scale for Large Documents
  const handleExportPDF = async () => {
    if (!activeDoc) return;
    setIsExporting(true);
    setExportStatusText(lang === 'ar' ? 'جاري تجهيز المستند للتصدير...' : 'Preparing document for export...');
    await new Promise(r => setTimeout(r, 100));

    try {
      await runWithSanitizedStyleSheets(async () => {
        const widthMm = activeDoc.orientation === 'landscape' ? activeDoc.heightMm : activeDoc.widthMm;
        const heightMm = activeDoc.orientation === 'landscape' ? activeDoc.widthMm : activeDoc.heightMm;

        const pdf = new jsPDF({
          orientation: activeDoc.orientation,
          unit: 'mm',
          format: [widthMm, heightMm]
        });
        pdf.setProperties({
          title: activeDoc.title || 'MusnadPDF Document',
          creator: 'MusnadPDF',
          author: 'MusnadPDF'
        });

        const totalPages = activeDoc.pages.length;
        // Dynamically scale down rendering resolution for large documents to avoid RAM limit crashes
        const exportScale = totalPages > 25 ? 1.25 : totalPages > 10 ? 1.5 : (window.innerWidth <= 768 ? 1.5 : 2);

        for (let i = 0; i < totalPages; i++) {
          setExportStatusText(
            lang === 'ar'
              ? `جاري تحويل الصفحة (${i + 1} من ${totalPages})...`
              : `Rendering page (${i + 1} of ${totalPages})...`
          );

          const pageEl = pageWrapperRefs.current[i];
          if (!pageEl) continue;
          
          window.getSelection()?.removeAllRanges();

          // Ensure all images in this page are fully loaded before rendering to canvas
          const pageImages = Array.from(pageEl.querySelectorAll('img'));
          if (pageImages.length > 0) {
            await Promise.all(
              pageImages.map((img) => {
                if (img.complete) return Promise.resolve();
                return new Promise((res) => {
                  img.onload = () => res(true);
                  img.onerror = () => res(true);
                  setTimeout(() => res(true), 1200);
                });
              })
            );
          }

          const originalTransform = pageEl.style.transform;
          pageEl.style.transform = 'none';

          if (i > 0) {
            pdf.addPage([widthMm, heightMm], activeDoc.orientation);
          }

          const canvas = await html2canvas(pageEl, {
            scale: exportScale,
            backgroundColor: activeDoc.pages[i].backgroundColor || '#FFFFFF',
            useCORS: true,
            logging: false,
            onclone: (clonedDoc) => {
              sanitizeOklabForHtml2Canvas(clonedDoc);
              // Strip search highlights
              const clonedMarks = clonedDoc.querySelectorAll('mark.smart-pdf-search-match');
              clonedMarks.forEach((mark) => {
                const parent = mark.parentNode;
                if (parent) {
                  while (mark.firstChild) {
                    parent.insertBefore(mark.firstChild, mark);
                  }
                  parent.removeChild(mark);
                }
              });
              // Remove overflow warning badges and any non-printable markers
              const ignoredEls = clonedDoc.querySelectorAll('[data-html2canvas-ignore="true"]');
              ignoredEls.forEach((el) => el.remove());
            }
          });

          const imgData = canvas.toDataURL('image/jpeg', 0.88);
          pdf.addImage(imgData, 'JPEG', 0, 0, widthMm, heightMm, undefined, 'FAST');

          // Release canvas RAM immediately
          canvas.width = 0;
          canvas.height = 0;
          
          pageEl.style.transform = originalTransform;

          // Brief pause to give browser GC time to clean memory
          await new Promise(resolve => setTimeout(resolve, totalPages > 10 ? 60 : 30));
        }

        const pdfFileName = `${activeDoc.title.replace(/\s+/g, '_')}.pdf`;
        pdf.save(pdfFileName);
        
        try {
          const pdfBlob = pdf.output('blob');
          saveToVault(pdfBlob, pdfFileName, 'create_pdf', 'إنشاء PDF', 'Create PDF');
        } catch (e) {}
      });
    } catch (err) {
      console.error('PDF export error:', err);
      alert(lang === 'ar' ? 'حدث خطأ أثناء تصدير ملف الـ PDF.' : 'Failed to export PDF.');
    } finally {
      setIsExporting(false);
      setExportStatusText('');
    }
  };

  // Canvas Drawing Handlers (Smooth Mouse + Touch Support)
  const getCanvasCoordinates = (clientX: number, clientY: number, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0, scaleX: 1, scaleY: 1 };
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
      scaleX,
      scaleY
    };
  };

  const startDrawingPoint = (clientX: number, clientY: number, pageIdx: number) => {
    if (!drawingMode) return;
    const canvas = canvasRefs.current[pageIdx];
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    isDrawingRef.current = true;
    activeDrawingPageRef.current = pageIdx;
    setActivePageIndex(pageIdx);
    lastTargetedPageIdxRef.current = pageIdx;

    const { x, y, scaleX, scaleY } = getCanvasCoordinates(clientX, clientY, canvas);
    const effectiveWidth = Math.max(1, penWidth * Math.max(scaleX, scaleY));

    ctx.strokeStyle = penColor;
    ctx.lineWidth = effectiveWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();

    lastDrawPointRef.current = { x, y };
  };

  const drawPoint = (clientX: number, clientY: number, pageIdx: number) => {
    if (!drawingMode || !isDrawingRef.current || activeDrawingPageRef.current !== pageIdx) return;
    const canvas = canvasRefs.current[pageIdx];
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastDrawPointRef.current) return;

    const { x, y, scaleX, scaleY } = getCanvasCoordinates(clientX, clientY, canvas);
    const effectiveWidth = Math.max(1, penWidth * Math.max(scaleX, scaleY));

    ctx.strokeStyle = penColor;
    ctx.lineWidth = effectiveWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(lastDrawPointRef.current.x, lastDrawPointRef.current.y);
    ctx.lineTo(x, y);
    ctx.stroke();

    lastDrawPointRef.current = { x, y };
  };

  const startDrawingMouse = (e: React.MouseEvent<HTMLCanvasElement>, pageIdx: number) => {
    if (e.button !== 0) return;
    startDrawingPoint(e.clientX, e.clientY, pageIdx);
  };

  const drawMouse = (e: React.MouseEvent<HTMLCanvasElement>, pageIdx: number) => {
    drawPoint(e.clientX, e.clientY, pageIdx);
  };

  const startDrawingTouch = (e: React.TouchEvent<HTMLCanvasElement>, pageIdx: number) => {
    if (e.touches && e.touches[0]) {
      e.preventDefault();
      startDrawingPoint(e.touches[0].clientX, e.touches[0].clientY, pageIdx);
    }
  };

  const drawTouch = (e: React.TouchEvent<HTMLCanvasElement>, pageIdx: number) => {
    if (e.touches && e.touches[0]) {
      e.preventDefault();
      drawPoint(e.touches[0].clientX, e.touches[0].clientY, pageIdx);
    }
  };

  const stopDrawing = (pageIdx: number) => {
    if (!drawingMode || !isDrawingRef.current) return;
    isDrawingRef.current = false;
    activeDrawingPageRef.current = null;
    lastDrawPointRef.current = null;

    const canvas = canvasRefs.current[pageIdx];
    const currentDoc = activeDocRef.current || activeDoc;
    if (canvas && currentDoc) {
      const dataUrl = canvas.toDataURL();
      const updatedPages = [...currentDoc.pages];
      if (updatedPages[pageIdx]) {
        updatedPages[pageIdx] = {
          ...updatedPages[pageIdx],
          drawingDataUrl: dataUrl
        };
        const updatedDoc = { ...currentDoc, pages: updatedPages };
        setActiveDoc(updatedDoc);
        activeDocRef.current = updatedDoc;
        setHasUnsavedChanges(true);
        triggerAutoSave(updatedDoc);
        pushHistorySnapshot(updatedDoc, pageIdx);
      }
    }
  };

  const clearCanvas = (pageIdx: number) => {
    const canvas = canvasRefs.current[pageIdx];
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    const currentDoc = activeDocRef.current || activeDoc;
    if (currentDoc && currentDoc.pages[pageIdx]) {
      const updatedPages = [...currentDoc.pages];
      updatedPages[pageIdx] = { ...updatedPages[pageIdx], drawingDataUrl: undefined };
      const updatedDoc = { ...currentDoc, pages: updatedPages };
      setActiveDoc(updatedDoc);
      activeDocRef.current = updatedDoc;
      setHasUnsavedChanges(true);
      triggerAutoSave(updatedDoc);
      pushHistorySnapshot(updatedDoc, pageIdx);
    }
  };

  // Dedicated Drawing Mode Ultra-Smooth Vertical Scroller Handlers
  const scrollThumbRef = useRef<HTMLDivElement | null>(null);
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const isDraggingScrollRef = useRef<boolean>(false);
  const scrollRafIdRef = useRef<number | null>(null);
  const nativeScrollRafRef = useRef<number | null>(null);
  const dragMetricsRef = useRef<{ trackTop: number; trackHeight: number; maxScroll: number; thumbTravel: number } | null>(null);

  const updateScrollerThumb = useCallback(() => {
    if (isDraggingScrollRef.current || !scrollThumbRef.current || !scrollTrackRef.current) return;
    if (nativeScrollRafRef.current) return;
    nativeScrollRafRef.current = requestAnimationFrame(() => {
      nativeScrollRafRef.current = null;
      if (isDraggingScrollRef.current || !scrollThumbRef.current || !scrollTrackRef.current) return;
      const scrollEl = document.documentElement || document.body;
      const maxScroll = scrollEl.scrollHeight - window.innerHeight;
      if (maxScroll > 0) {
        const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        const trackH = scrollTrackRef.current.clientHeight;
        const thumbH = scrollThumbRef.current.clientHeight || 36;
        const travel = Math.max(0, trackH - thumbH);
        scrollThumbRef.current.style.transform = `translateY(${ratio * travel}px)`;
      }
    });
  }, []);

  useEffect(() => {
    if (!drawingMode) return;

    window.addEventListener('scroll', updateScrollerThumb, { passive: true });
    updateScrollerThumb();

    return () => {
      window.removeEventListener('scroll', updateScrollerThumb);
      if (scrollRafIdRef.current) {
        cancelAnimationFrame(scrollRafIdRef.current);
      }
      if (nativeScrollRafRef.current) {
        cancelAnimationFrame(nativeScrollRafRef.current);
      }
    };
  }, [drawingMode, updateScrollerThumb, activeDoc?.pages.length]);

  const initDragMetrics = () => {
    const trackEl = scrollTrackRef.current;
    const thumbEl = scrollThumbRef.current;
    if (!trackEl || !thumbEl) return;
    const rect = trackEl.getBoundingClientRect();
    const scrollEl = document.documentElement || document.body;
    const maxScroll = Math.max(0, scrollEl.scrollHeight - window.innerHeight);
    const trackH = rect.height;
    const thumbH = thumbEl.offsetHeight || 36;
    const thumbTravel = Math.max(0, trackH - thumbH);
    dragMetricsRef.current = {
      trackTop: rect.top,
      trackHeight: trackH,
      maxScroll,
      thumbTravel
    };
  };

  const applyScrollDirect = (clientY: number) => {
    const metrics = dragMetricsRef.current;
    if (!metrics || metrics.trackHeight <= 0) return;

    const clampedY = Math.min(metrics.trackTop + metrics.trackHeight, Math.max(metrics.trackTop, clientY));
    const ratio = (clampedY - metrics.trackTop) / metrics.trackHeight;

    if (scrollThumbRef.current) {
      scrollThumbRef.current.style.transform = `translateY(${ratio * metrics.thumbTravel}px)`;
    }

    if (scrollRafIdRef.current) cancelAnimationFrame(scrollRafIdRef.current);
    scrollRafIdRef.current = requestAnimationFrame(() => {
      window.scrollTo(0, ratio * metrics.maxScroll);
    });
  };

  const handleScrollTrackTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    isDraggingScrollRef.current = true;
    initDragMetrics();
    if (e.touches[0]) {
      applyScrollDirect(e.touches[0].clientY);
    }
  };

  const handleScrollTrackTouchMove = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isDraggingScrollRef.current && e.touches[0]) {
      applyScrollDirect(e.touches[0].clientY);
    }
  };

  const handleScrollTrackTouchEnd = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    isDraggingScrollRef.current = false;
    dragMetricsRef.current = null;
  };

  const handleScrollTrackMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    isDraggingScrollRef.current = true;
    initDragMetrics();
    applyScrollDirect(e.clientY);

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (isDraggingScrollRef.current) {
        applyScrollDirect(moveEvent.clientY);
      }
    };

    const handleMouseUp = () => {
      isDraggingScrollRef.current = false;
      dragMetricsRef.current = null;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleScrollStep = (direction: 'up' | 'down') => {
    const delta = direction === 'up' ? -window.innerHeight * 0.6 : window.innerHeight * 0.6;
    window.scrollBy({ top: delta, behavior: 'smooth' });
  };

  // Filtered Page Sizes for Picker (Selected size prioritized; ISO A4 prioritized when in global/all view)
  const filteredPageSizes = PAGE_SIZES.filter((ps) => {
    const matchesCat = pickerCategory === 'all' || pickerCategory === 'custom' || ps.category === pickerCategory;
    const query = pickerSearch.trim().toLowerCase();
    const matchesSearch = !query || 
      ps.nameAr.toLowerCase().includes(query) || 
      ps.nameEn.toLowerCase().includes(query) ||
      ps.descriptionAr?.toLowerCase().includes(query) ||
      ps.descriptionEn?.toLowerCase().includes(query);
    return matchesCat && matchesSearch;
  }).sort((a, b) => {
    if (a.id === selectedSizeId) return -1;
    if (b.id === selectedSizeId) return 1;
    if (pickerCategory === 'all' || pickerCategory === 'standard_global') {
      if (a.id === 'ISO_A4') return -1;
      if (b.id === 'ISO_A4') return 1;
    }
    return 0;
  });

  const currentUnitCfg = PAGE_SIZE_UNITS[customUnit] || PAGE_SIZE_UNITS.cm;

  return (
    <div className="w-full flex flex-col gap-6" id="create-pdf-panel-container">
      {/* Dynamic Header & Toolbar Navigation (For Dashboard & Picker only) */}
      {viewMode !== 'editor' && (
        <div className={`p-4 sm:p-6 rounded-2xl border shadow-xs transition-colors duration-200 flex flex-wrap items-center justify-between gap-4 ${
          theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-300'
        }`}>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (viewMode === 'picker') setViewMode('dashboard');
                else onBack(false);
              }}
              className={`p-2 rounded-xl transition cursor-pointer flex items-center justify-center ${
                theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-600'
              }`}
              title={lang === 'ar' ? 'رجوع' : 'Back'}
            >
              <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
            </button>
            <div>
              <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                <FileText className="w-5 h-5 text-brand-500" />
                <span>{lang === 'ar' ? 'إنشاء ملف PDF جديد' : 'Create PDF Document'}</span>
                <ToolGuideButton toolId="create_pdf" />
              </h2>
              <p className="text-xs text-stone-400">
                {viewMode === 'dashboard' 
                  ? (lang === 'ar' ? 'مدير الملفات المحلية والمحفوظات' : 'Local Document Manager')
                  : (lang === 'ar' ? 'اختر مقاس وإعدادات الصفحة' : 'Page Size & Document Settings')}
              </p>
            </div>
          </div>

          {/* Action Buttons depending on mode */}
          <div className="flex items-center gap-2">
            {viewMode === 'dashboard' && savedDocs.length > 0 && (
              <button
                onClick={() => {
                  setDocTitleInput('');
                  setSelectedSizeId('ISO_A4');
                  setViewMode('picker');
                }}
                className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إنشاء مستند جديد' : 'New Document'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* VIEW 1: DASHBOARD & FILE MANAGER */}
      {viewMode === 'dashboard' && (
        <div className="flex flex-col gap-6 animate-fade-in" id="pdf-creator-dashboard">
          {/* Search bar & Filter */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="relative flex-1 max-w-md">
              <input
                type="text"
                value={docSearchQuery}
                onChange={(e) => setDocSearchQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث في مستنداتك المحفوظة...' : 'Search saved documents...'}
                className={`w-full py-2.5 pr-10 pl-4 rtl:pr-10 rtl:pl-4 ltr:pl-10 ltr:pr-4 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                  theme === 'dark' ? 'bg-stone-900 border-stone-800 text-white' : 'bg-white border-brand-300 text-stone-800'
                }`}
              />
              <Search className="w-4 h-4 text-stone-400 absolute top-3 right-3 rtl:right-3 rtl:left-auto ltr:left-3 ltr:right-auto" />
            </div>

            <div className="text-xs font-semibold text-stone-500">
              {savedDocs.length} {lang === 'ar' ? 'مستندات مخزنة محلياً' : 'locally stored documents'}
            </div>
          </div>

          {/* List of Saved Documents or Empty State */}
          {isLoadingDocs ? (
            <div className="py-12 flex flex-col items-center justify-center text-stone-400 gap-3">
              <RefreshCw className="w-8 h-8 text-brand-500 animate-spin" />
              <p className="text-xs font-bold">{lang === 'ar' ? 'جاري تحميل ملفاتك...' : 'Loading documents...'}</p>
            </div>
          ) : savedDocs.length === 0 ? (
            <div className={`p-12 rounded-3xl border text-center flex flex-col items-center justify-center gap-4 ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-300'
            }`}>
              <div className="w-16 h-16 rounded-2xl bg-brand-50 dark:bg-stone-800 flex items-center justify-center text-brand-500">
                <FileText className="w-8 h-8" />
              </div>
              <div className="max-w-md">
                <h3 className="text-base font-bold mb-1">{lang === 'ar' ? 'لا توجد مستندات مُنشأة بعد' : 'No documents created yet'}</h3>
                <p className="text-xs text-stone-400 leading-relaxed">
                  {lang === 'ar' 
                    ? 'قم بالضغط على زر "إنشاء مستند جديد" لبدء كتابة وتصميم كتابك أو مستندك بمقاسات تراثية أو عالمية مع محرّر تفاعلي كامل.'
                    : 'Click "New Document" to create and format documents with heritage or standard page dimensions.'}
                </p>
              </div>
              <button
                onClick={() => {
                  setDocTitleInput('');
                  setSelectedSizeId('ISO_A4');
                  setViewMode('picker');
                }}
                className="mt-2 px-6 py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition cursor-pointer flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'البدء بإنشاء مستند جديد' : 'Start New Document'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" id="saved-docs-grid">
              {savedDocs
                .filter((doc) => !docSearchQuery || doc.title.toLowerCase().includes(docSearchQuery.toLowerCase()))
                .map((doc) => {
                  const sizeDef = doc.pageSizeId === 'CUSTOM' ? null : getPageSizeById(doc.pageSizeId);
                  return (
                    <div
                      key={doc.id}
                      onClick={() => handleOpenDoc(doc)}
                      className={`group p-5 rounded-2xl border transition-all duration-300 hover:shadow-md cursor-pointer flex flex-col justify-between gap-4 ${
                        theme === 'dark' ? 'bg-stone-900 border-stone-800 hover:border-brand-500' : 'bg-white border-brand-300 hover:border-brand-500'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-stone-800 flex items-center justify-center text-brand-500 shrink-0">
                            <BookOpen className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold line-clamp-1 group-hover:text-brand-500 transition-colors">{doc.title}</h4>
                            <p className="text-[11px] text-stone-400 font-medium">
                              {doc.pageSizeId === 'CUSTOM'
                                ? (isRtl ? `تحديد مخصص (${doc.widthMm} × ${doc.heightMm} مم)` : `Custom Size (${doc.widthMm} × ${doc.heightMm} mm)`)
                                : (sizeDef ? (isRtl ? sizeDef.nameAr : sizeDef.nameEn) : 'Custom Size')}
                            </p>
                          </div>
                        </div>

                        {/* Page count badge */}
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                          {doc.pages.length} {lang === 'ar' ? 'صفحة' : 'pages'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between border-t pt-3 border-stone-100 dark:border-stone-800 text-[11px] text-stone-400">
                        <span>{new Date(doc.updatedAt).toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'en-US')}</span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => handleRenameDoc(doc, e)}
                            className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 hover:text-brand-500 transition"
                            title={lang === 'ar' ? 'تعديل اسم المستند' : 'Rename Document'}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => handleDuplicateDoc(doc.id, e)}
                            className="p-2 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 hover:text-stone-600 transition flex items-center justify-center cursor-pointer"
                            title={lang === 'ar' ? 'تكرار المستند' : 'Duplicate'}
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteDoc(doc, e)}
                            className="p-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 text-stone-400 hover:text-rose-500 transition flex items-center justify-center cursor-pointer"
                            title={lang === 'ar' ? 'حذف المستند' : 'Delete'}
                          >
                            <PdfCutDeleteIcon size={19} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: DIMENSION ENGINE & PICKER MODAL */}
      {viewMode === 'picker' && (
        <div className="flex flex-col gap-6 animate-fade-in max-w-4xl mx-auto w-full" id="pdf-creator-picker">
          <div className={`p-6 rounded-3xl border shadow-xl flex flex-col gap-6 ${
            theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-300'
          }`}>
            <h3 className="text-base font-bold flex items-center gap-2 border-b pb-3 border-stone-100 dark:border-stone-800">
              <Sliders className="w-5 h-5 text-brand-500" />
              <span>{lang === 'ar' ? 'إعدادات المستند ومحرك المقاسات الشامل' : 'Document Setup & Dimensions Engine'}</span>
            </h3>

            {/* Document Title & Orientation */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-stone-400 uppercase">{lang === 'ar' ? 'عنوان المستند' : 'Document Title'}</label>
                <input
                  type="text"
                  value={docTitleInput}
                  onChange={(e) => setDocTitleInput(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: كتاب الشواهد التراثية...' : 'e.g., Historical Notes...'}
                  className={`py-2.5 px-4 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                    theme === 'dark' ? 'bg-stone-950 border-stone-800 text-white' : 'bg-stone-50 border-stone-200 text-stone-800'
                  }`}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-stone-400 uppercase">{lang === 'ar' ? 'اتجاه الصفحة' : 'Page Orientation'}</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setDocOrientation('portrait')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                      docOrientation === 'portrait'
                        ? 'border-brand-500 bg-brand-500 text-white'
                        : 'border-stone-200 dark:border-stone-800 text-stone-500'
                    }`}
                  >
                    <span>{lang === 'ar' ? 'طولي (Portrait)' : 'Portrait'}</span>
                  </button>
                  <button
                    onClick={() => setDocOrientation('landscape')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
                      docOrientation === 'landscape'
                        ? 'border-brand-500 bg-brand-500 text-white'
                        : 'border-stone-200 dark:border-stone-800 text-stone-500'
                    }`}
                  >
                    <span>{lang === 'ar' ? 'عرضي (Landscape)' : 'Landscape'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Paper Color & Background Selection */}
            <div className="flex flex-col gap-2.5 border-t pt-4 border-stone-100 dark:border-stone-800">
              <label className="text-xs font-bold text-stone-400 uppercase">
                {lang === 'ar' ? 'اختر لون / خلفية الورق' : 'Select Paper Color & Background'}
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* White Paper Option */}
                <button
                  type="button"
                  onClick={() => {
                    setDocPaperColorType('white');
                    setDocPaperBgImage(null);
                  }}
                  className={`p-3 rounded-2xl border-2 transition flex items-center justify-between cursor-pointer ${
                    docPaperColorType === 'white'
                      ? 'border-brand-500 bg-stone-100 dark:bg-stone-900 ring-2 ring-brand-500/30 text-stone-900 dark:text-stone-100 shadow-xs'
                      : 'border-stone-300 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 text-stone-700 dark:text-stone-300 hover:border-stone-400'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-full border-2 border-stone-900 dark:border-stone-100 bg-white shadow-xs shrink-0 ring-1 ring-stone-900/20 dark:ring-stone-100/20" />
                    <span className="text-xs font-extrabold text-stone-900 dark:text-stone-100 drop-shadow-[0_1px_1px_rgba(0,0,0,0.1)]">
                      {lang === 'ar' ? 'أبيض (White)' : 'White Paper'}
                    </span>
                  </div>
                  {docPaperColorType === 'white' && <Check className="w-4 h-4 text-brand-500 shrink-0" />}
                </button>

                {/* Black Paper Option */}
                <button
                  type="button"
                  onClick={() => {
                    setDocPaperColorType('black');
                    setDocPaperBgImage(null);
                  }}
                  className={`p-3 rounded-2xl border transition flex items-center justify-between cursor-pointer ${
                    docPaperColorType === 'black'
                      ? 'border-brand-500 bg-stone-900 ring-2 ring-brand-500/30 text-white shadow-xs'
                      : 'border-stone-200 dark:border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-full border border-stone-700 bg-stone-950 shadow-2xs" />
                    <span className="text-xs font-bold">{lang === 'ar' ? 'أسود (Black)' : 'Black Paper'}</span>
                  </div>
                  {docPaperColorType === 'black' && <Check className="w-4 h-4 text-brand-500 shrink-0" />}
                </button>

                {/* Custom Background Image Option */}
                <label
                  className={`p-3 rounded-2xl border transition flex items-center justify-between cursor-pointer relative ${
                    docPaperColorType === 'custom_image'
                      ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/20 ring-2 ring-brand-500/30 text-stone-900 dark:text-stone-100 shadow-xs'
                      : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 text-stone-600 dark:text-stone-400 hover:border-brand-300'
                  }`}
                >
                  <input
                    type="file"
                    accept={IMAGE_INPUT_ACCEPT}
                    onClick={(e) => e.stopPropagation()}
                    onChange={handlePaperBgImageUpload}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    {docPaperBgImage ? (
                      <img src={docPaperBgImage} alt="Paper Preview" className="w-6 h-6 rounded-lg object-cover border border-brand-300" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-brand-500 shrink-0" />
                    )}
                    <div className="flex flex-col text-right rtl:text-right ltr:text-left overflow-hidden">
                      <span className="text-xs font-bold truncate">
                        {lang === 'ar' ? 'ارفع صورة خاصة' : 'Upload Custom Image'}
                      </span>
                      <span className="text-[10px] text-stone-400 truncate">
                        {docPaperBgImage ? (lang === 'ar' ? 'تم اختيار صورة' : 'Image ready') : (lang === 'ar' ? 'تعديل القياس تلقائياً' : 'Auto-fit size')}
                      </span>
                    </div>
                  </div>
                  {docPaperColorType === 'custom_image' && <Check className="w-4 h-4 text-brand-500 shrink-0" />}
                </label>
              </div>

              {/* Preview banner for custom background image */}
              {docPaperColorType === 'custom_image' && docPaperBgImage && (
                <div className="mt-1 p-2.5 rounded-xl bg-brand-50/50 dark:bg-brand-950/20 border border-brand-200 dark:border-brand-900 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <img src={docPaperBgImage} alt="Custom paper" className="w-10 h-10 rounded-lg object-cover border border-brand-300 shadow-2xs shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-bold text-stone-800 dark:text-stone-200">
                        {lang === 'ar' ? 'تم اختيار خلفية صورة خاصة ورُسمت بمقاس الورقة تلقائياً' : 'Custom image loaded and scaled to fit page size automatically'}
                      </span>
                      <span className="text-[10px] text-stone-400">
                        {lang === 'ar' ? 'سيتم تركيب الصورة على كامل مساحة الورقة' : 'Fits full page bleed automatically'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDocPaperBgImage(null);
                      setDocPaperColorType('white');
                    }}
                    className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50 text-stone-400 hover:text-red-500 transition"
                    title={lang === 'ar' ? 'حذف الصورة' : 'Remove Image'}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Category Filter Container */}
            <div className="flex flex-col gap-3">
              {/* Horizontal Category Bar (Compact & Sleek) */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none" id="category-bar">
              {[
                { id: 'all', label: lang === 'ar' ? 'الكل' : 'All' },
                { id: 'arabic_historic', label: lang === 'ar' ? 'إسلامي تراثي' : 'Islamic Heritage' },
                { id: 'standard_global', label: lang === 'ar' ? 'عالمي' : 'Global' },
                { id: 'japanese', label: lang === 'ar' ? 'ياباني' : 'Japanese' },
                { id: 'chinese_asian', label: lang === 'ar' ? 'صيني' : 'Chinese' },
                { id: 'iso', label: lang === 'ar' ? 'دولي ISO' : 'ISO' },
                { id: 'ansi_arch', label: lang === 'ar' ? 'هندسي ومعماري' : 'Engineering & Arch' },
                { id: 'custom', label: lang === 'ar' ? 'تحديد مخصص' : 'Custom' },
              ].map((tab) => {
                const isActive = pickerCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setPickerCategory(tab.id);
                      if (tab.id === 'custom') {
                        setSelectedSizeId('CUSTOM');
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-brand-500 border-brand-500 text-white shadow-2xs font-bold'
                        : theme === 'dark'
                          ? 'bg-stone-900 border-stone-800 text-stone-300 hover:bg-stone-800 hover:text-white'
                          : 'bg-stone-100 border-stone-200 text-stone-700 hover:bg-stone-200/80 hover:text-stone-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

              {/* Custom Size Specification Card (خيار تحديد) */}
              <div
                onClick={() => setSelectedSizeId('CUSTOM')}
                className={`p-3.5 sm:p-4 rounded-2xl border-2 transition-all cursor-pointer relative ${
                  selectedSizeId === 'CUSTOM'
                    ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/30 ring-2 ring-brand-500/20 shadow-xs'
                    : theme === 'dark'
                      ? 'bg-stone-900/60 border-stone-800 hover:border-stone-700'
                      : 'bg-stone-50 border-stone-200 hover:border-brand-300'
                }`}
                id="custom-dimensions-card"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  {/* Left label & limits info */}
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                      selectedSizeId === 'CUSTOM'
                        ? 'bg-brand-500 text-white shadow-xs'
                        : 'bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-300'
                    }`}>
                      <SlidersHorizontal className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100">
                          {lang === 'ar' ? 'خيار تحديد (تخصيص المقاس يدويًا)' : 'Specify Custom Dimensions'}
                        </h4>
                        {selectedSizeId === 'CUSTOM' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-brand-500 text-white">
                            {lang === 'ar' ? 'محدد' : 'Selected'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {lang === 'ar'
                          ? `الحد الأدنى: ${currentUnitCfg.min} ${currentUnitCfg.nameAr} | الحد الأقصى: ${currentUnitCfg.max} ${currentUnitCfg.nameAr} (لكل جانب بشكل مستقل)`
                          : `Min: ${currentUnitCfg.min} ${currentUnitCfg.nameEn} | Max: ${currentUnitCfg.max} ${currentUnitCfg.nameEn} (independent per side)`}
                      </p>
                    </div>
                  </div>

                  {/* Controls Row: Inputs on right, Unit Selector fixed on left */}
                  <div 
                    className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2 border-t border-stone-200/60 dark:border-stone-800/80"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Dimension inputs (Width × Height) */}
                    <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap xs:flex-nowrap">
                      {/* Width rectangle */}
                      <div className="flex items-center gap-1.5 bg-white dark:bg-stone-950 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 shadow-2xs focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
                        <span className="text-xs font-bold text-stone-500 dark:text-stone-400 select-none">
                          {lang === 'ar' ? 'العرض:' : 'W:'}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          pattern="[0-9]*[.,]?[0-9]*"
                          dir="ltr"
                          value={customWidth}
                          onChange={handleCustomWidthChange}
                          onFocus={() => setSelectedSizeId('CUSTOM')}
                          onBlur={handleCustomWidthBlur}
                          placeholder={currentUnitCfg.min.toString()}
                          className="w-14 sm:w-16 text-center text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 bg-transparent outline-none focus:ring-0 p-0"
                          id="custom-page-width-input"
                        />
                      </div>

                      <span className="text-stone-400 text-xs font-bold select-none px-0.5">×</span>

                      {/* Height rectangle */}
                      <div className="flex items-center gap-1.5 bg-white dark:bg-stone-950 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 shadow-2xs focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20">
                        <span className="text-xs font-bold text-stone-500 dark:text-stone-400 select-none">
                          {lang === 'ar' ? 'الطول:' : 'H:'}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          pattern="[0-9]*[.,]?[0-9]*"
                          dir="ltr"
                          value={customHeight}
                          onChange={handleCustomHeightChange}
                          onFocus={() => setSelectedSizeId('CUSTOM')}
                          onBlur={handleCustomHeightBlur}
                          placeholder={currentUnitCfg.min.toString()}
                          className="w-14 sm:w-16 text-center text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 bg-transparent outline-none focus:ring-0 p-0"
                          id="custom-page-height-input"
                        />
                      </div>
                    </div>

                    {/* Dedicated Fixed Unit Selector on the Left */}
                    <div className="flex items-center justify-center sm:justify-end gap-1.5">
                      <span className="text-[11px] font-bold text-stone-400 dark:text-stone-500 hidden md:inline-block select-none">
                        {lang === 'ar' ? 'الوحدة:' : 'Unit:'}
                      </span>
                      <div 
                        className="flex items-center p-1 bg-white dark:bg-stone-950 border border-stone-200 dark:border-stone-700/80 rounded-xl shadow-2xs gap-1"
                        id="custom-unit-fixed-selector"
                      >
                        {(['cm', 'mm', 'in', 'pt'] as PageSizeUnit[]).map((uKey) => {
                          const uDef = PAGE_SIZE_UNITS[uKey];
                          const isCurrent = customUnit === uKey;
                          return (
                            <button
                              key={uKey}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUnitChange(uKey);
                              }}
                              title={`${uDef.nameAr} (${uDef.nameEn})`}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer ${
                                isCurrent
                                  ? 'bg-brand-500 text-white shadow-xs scale-102'
                                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800/60'
                              }`}
                            >
                              <span>{uDef.nameAr}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Size Search */}
              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث عن مقاس (مثل: الثمن، الروعي، A4، Letter...)' : 'Search size name...'}
                className={`py-2 px-3 rounded-xl border text-xs ${
                  theme === 'dark' ? 'bg-stone-950 border-stone-800 text-white' : 'bg-stone-50 border-stone-200 text-stone-800'
                }`}
              />

              {/* Page Sizes Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-72 overflow-y-auto p-1 border rounded-xl border-stone-100 dark:border-stone-800" id="sizes-grid">
                {filteredPageSizes.length === 0 ? (
                  <div className="col-span-full py-8 text-center text-stone-400 text-xs">
                    {lang === 'ar' ? 'لا توجد مقاسات مطابقة لبحثك في هذا القسم' : 'No page sizes match your search in this category.'}
                  </div>
                ) : (
                  filteredPageSizes.map((ps) => {
                    const isSelected = selectedSizeId === ps.id;
                    return (
                      <div
                        key={ps.id}
                        onClick={() => setSelectedSizeId(ps.id)}
                        className={`p-3 rounded-xl border cursor-pointer transition flex flex-col justify-between gap-2 ${
                          isSelected
                            ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/20 ring-2 ring-brand-500/30'
                            : theme === 'dark'
                              ? 'bg-stone-950 border-stone-800 hover:border-stone-700'
                              : 'bg-white border-stone-200 hover:border-brand-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <h5 className="text-xs font-bold text-stone-800 dark:text-stone-100 leading-tight">
                            {isRtl ? ps.nameAr : ps.nameEn}
                          </h5>
                          {isSelected && (
                            <Check className="w-4 h-4 text-brand-500 shrink-0" />
                          )}
                        </div>
                        <p className="text-[10px] text-stone-400 font-mono">
                          {ps.widthMm} × {ps.heightMm} mm ({Math.round(ps.widthMm / 10)}×{Math.round(ps.heightMm / 10)} cm)
                        </p>
                        {ps.descriptionAr && (
                          <p className="text-[10px] text-stone-500 line-clamp-2 leading-tight">
                            {isRtl ? ps.descriptionAr : ps.descriptionEn}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Launch Editing Button */}
            <div className="flex justify-end gap-3 border-t pt-4 border-stone-100 dark:border-stone-800">
              <button
                onClick={() => setViewMode('dashboard')}
                className="px-5 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                onClick={handleStartNewDoc}
                className="px-6 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold shadow-md transition cursor-pointer flex items-center gap-2"
              >
                <Edit3 className="w-4 h-4" />
                <span>{lang === 'ar' ? 'البدء بالتصميم والتحرير' : 'Start Designing'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: WORD-LIKE FULL INTERACTIVE EDITOR */}
      {viewMode === 'editor' && activeDoc && (
        <div className="flex flex-col gap-4 animate-fade-in" id="pdf-creator-editor">
          {/* WORD-LIKE UNIFIED FIXED TOP HEADER & FORMATTING RIBBON */}
          <div className={`sticky top-0 z-30 flex flex-col gap-1.5 md:gap-1 p-2 sm:p-2.5 md:p-1.5 rounded-none border-b shadow-xs backdrop-blur-md transition-all duration-200 ${
            theme === 'dark' ? 'bg-stone-900/98 border-stone-800 text-stone-100' : 'bg-white/98 border-stone-200 text-stone-800'
          }`}>
            {/* Top Row: Navigation, File Information, Title, and Share */}
            <div className="flex items-center justify-between gap-2 sm:gap-4 flex-wrap border-b pb-1.5 md:pb-1 px-2 pt-1 md:pt-0.5 border-stone-200/70 dark:border-stone-800/70">
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={handleRequestExitEditor}
                  className={`p-1.5 sm:p-2 md:p-1 rounded-xs transition cursor-pointer flex items-center justify-center ${
                    theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-600'
                  }`}
                  title={lang === 'ar' ? 'الرجوع إلى مدير المستندات' : 'Back to Dashboard'}
                >
                  <ArrowRight className={`w-4 h-4 sm:w-5 sm:h-5 md:w-4 md:h-4 ${isRtl ? '' : 'rotate-180'}`} />
                </button>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 md:w-6 md:h-6 rounded-xs bg-brand-50 dark:bg-stone-800 flex items-center justify-center text-brand-500 shrink-0">
                    <FileText className="w-4 h-4 md:w-3.5 md:h-3.5" />
                  </div>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs sm:text-sm md:text-xs font-bold truncate max-w-[140px] sm:max-w-[240px]">{activeDoc.title}</span>
                      <button
                        type="button"
                        onClick={(e) => handleRenameDoc(activeDoc, e)}
                        className="p-1 md:p-0.5 rounded-xs text-stone-400 hover:text-brand-500 transition cursor-pointer"
                        title={lang === 'ar' ? 'تعديل اسم المستند' : 'Rename Document'}
                      >
                        <Edit3 className="w-3 h-3 md:w-2.5 md:h-2.5" />
                      </button>
                    </div>
                    <span className="text-[10px] md:text-[9px] text-stone-400 font-medium">
                      {(() => {
                        if (activeDoc.pageSizeId === 'CUSTOM') {
                          return isRtl
                            ? `تحديد مخصص (${activeDoc.widthMm} × ${activeDoc.heightMm} مم)`
                            : `Custom Size (${activeDoc.widthMm} × ${activeDoc.heightMm} mm)`;
                        }
                        const sizeDef = getPageSizeById(activeDoc.pageSizeId);
                        return sizeDef ? (isRtl ? sizeDef.nameAr : sizeDef.nameEn) : 'Custom Size';
                      })()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Button: Share Document only (Save and Download are exclusively in the File tab) */}
              <div className="flex items-center gap-1.5 md:gap-2">
                <ShareIconButton fileName={`${activeDoc?.title || docTitleInput || 'document'}.pdf`} customTitle={activeDoc?.title || docTitleInput || 'document'} className="!py-1.5 !px-2.5 sm:!py-2 sm:!px-3 md:!py-1 md:!px-2 md:!text-xs !rounded-xs" />
              </div>
            </div>

            {/* Row 2: Microsoft Word Style Ribbon Tabs Bar (الشريط العلوي المصغر للتبويبات) */}
            <div className="flex items-center gap-1 md:gap-0.5 border-b border-stone-200 dark:border-stone-800 px-2 bg-stone-50/50 dark:bg-stone-900/50 overflow-x-auto select-none no-scrollbar h-[38px] md:h-[30px]">
              {/* Tab 1: File / Home */}
              <button
                type="button"
                onClick={() => setActiveRibbonTab('home')}
                className={`flex items-center gap-1.5 md:gap-1 px-3 py-1.5 md:px-2 md:py-1 text-xs md:text-[11px] font-bold rounded-none transition cursor-pointer border-b-2 shrink-0 ${
                  activeRibbonTab === 'home'
                    ? 'border-brand-500 text-brand-600 dark:text-brand-400 bg-white dark:bg-stone-800 shadow-2xs'
                    : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-100/80 dark:hover:bg-stone-800/60'
                }`}
              >
                <FileText className="w-[18px] h-[18px] md:w-3.5 md:h-3.5 text-brand-500 shrink-0" />
                <span>{lang === 'ar' ? 'الملف' : 'File'}</span>
              </button>

              {/* Tab 2: Text Formatting */}
              <button
                type="button"
                onClick={() => setActiveRibbonTab('text')}
                className={`flex items-center gap-1.5 md:gap-1 px-3 py-1.5 md:px-2 md:py-1 text-xs md:text-[11px] font-bold rounded-none transition cursor-pointer border-b-2 shrink-0 ${
                  activeRibbonTab === 'text'
                    ? 'border-brand-500 text-brand-600 dark:text-brand-400 bg-white dark:bg-stone-800 shadow-2xs'
                    : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-100/80 dark:hover:bg-stone-800/60'
                }`}
              >
                <Type className="w-[18px] h-[18px] md:w-3.5 md:h-3.5 text-brand-500 shrink-0" />
                <span>{lang === 'ar' ? 'النص والخط' : 'Text'}</span>
              </button>

              {/* Tab 3: Table Options */}
              <button
                type="button"
                onClick={() => setActiveRibbonTab('table')}
                className={`flex items-center gap-1.5 md:gap-1 px-3 py-1.5 md:px-2 md:py-1 text-xs md:text-[11px] font-bold rounded-none transition cursor-pointer border-b-2 shrink-0 relative ${
                  activeRibbonTab === 'table'
                    ? 'border-brand-500 text-brand-600 dark:text-brand-400 bg-white dark:bg-stone-800 shadow-2xs'
                    : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-100/80 dark:hover:bg-stone-800/60'
                }`}
              >
                <TableIcon className="w-[18px] h-[18px] md:w-3.5 md:h-3.5 text-brand-500 shrink-0" />
                <span>{lang === 'ar' ? 'الجدول' : 'Table'}</span>
                {(isBucketActive || isMergeMode || isUnmergeMode) && (
                  <span className="w-2 h-2 rounded-full bg-brand-500 absolute top-1.5 right-1 animate-pulse" />
                )}
              </button>

              {/* Tab 4: Page & View */}
              <button
                type="button"
                onClick={() => setActiveRibbonTab('view')}
                className={`flex items-center gap-1.5 md:gap-1 px-3 py-1.5 md:px-2 md:py-1 text-xs md:text-[11px] font-bold rounded-none transition cursor-pointer border-b-2 shrink-0 ${
                  activeRibbonTab === 'view'
                    ? 'border-brand-500 text-brand-600 dark:text-brand-400 bg-white dark:bg-stone-800 shadow-2xs'
                    : 'border-transparent text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-100/80 dark:hover:bg-stone-800/60'
                }`}
              >
                <Layers className="w-[18px] h-[18px] md:w-3.5 md:h-3.5 text-brand-500 shrink-0" />
                <span>{lang === 'ar' ? 'الصفحة والعرض' : 'Page & View'}</span>
              </button>
            </div>

            {/* Row 3: Active Ribbon Content Panel (الشريط السفلي الخاص بالتبويب المختار - مصفوف على سطرين متطابقين ومنظمين طول زران) */}
            {isDeletePageMode ? (
              /* DEDICATED DELETE PAGE MODE TOOLBAR ONLY */
              <div className="p-2 bg-stone-900 border-b border-red-500/50 shadow-md flex items-center justify-between gap-2 text-stone-100 animate-fade-in overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-2 shrink-0">
                  <div className="p-1.5 rounded-xs bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center">
                    <PdfCutDeleteIcon isCutting={isCuttingPageAnimation} size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-red-400">
                      {lang === 'ar' ? 'وضع حذف الصفحات' : 'Page Delete Mode'}
                    </h4>
                    <p className="text-[10px] text-stone-400 hidden sm:block">
                      {lang === 'ar' ? 'حدد المربع أعلى الصفحات المطلوبة للحذف، ثم اضغط "حذف الصفحات"' : 'Check the box on top of pages to delete, then click "Delete Pages"'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold text-red-400 bg-red-950/60 px-2.5 py-1 rounded-xs border border-red-500/30">
                    {lang === 'ar' ? `المحدد: (${selectedPagesToDelete.length})` : `Selected: (${selectedPagesToDelete.length})`}
                  </span>

                  {/* Red Delete Selected Pages Button */}
                  <button
                    onClick={() => {
                      if (selectedPagesToDelete.length === 0) {
                        setToastMessage(lang === 'ar' ? 'يرجى تحديد صفحة واحدة على الأقل للحذف' : 'Please select at least one page to delete');
                        setTimeout(() => setToastMessage(null), 3000);
                        return;
                      }
                      setShowDeleteConfirm(true);
                    }}
                    className="px-3 py-1.5 rounded-xs bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                    title={lang === 'ar' ? 'تأكيد حذف الصفحات المحددة' : 'Delete Selected Pages'}
                  >
                    <PdfCutDeleteIcon isCutting={isCuttingPageAnimation} size={15} />
                    <span>{lang === 'ar' ? 'حذف الصفحات' : 'Delete Pages'}</span>
                  </button>

                  {/* Black / Dark Return Exit Button */}
                  <button
                    onClick={() => {
                      setIsDeletePageMode(false);
                      setSelectedPagesToDelete([]);
                    }}
                    className="px-3 py-1.5 rounded-xs bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                    title={lang === 'ar' ? 'الخروج والعودة' : 'Back'}
                  >
                    <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                    <span>{lang === 'ar' ? 'العودة' : 'Back'}</span>
                  </button>
                </div>
              </div>
            ) : activeRibbonTab === 'text' ? (
              /* TAB 1: TEXT FORMATTING RIBBON - EXACTLY 2 ROWS HIGH (طول زران مرتبان بدقة متقابلة) */
              <div className="px-2 py-1.5 md:py-1 overflow-x-auto no-scrollbar w-full animate-fade-in border-b border-stone-200 dark:border-stone-800 bg-white/50 dark:bg-stone-900/50">
                <div className="flex flex-col gap-1 md:gap-0.5 w-max min-w-full">
                  {/* ROW 1: Font Selector + Bold & Italic + Text Color + Align Right & Center + Bullet List */}
                  <div className="flex items-center gap-1.5 md:gap-1">
                    {/* Typography Font Picker */}
                    <button
                      type="button"
                      onClick={() => {
                        const activeEl = editorRefs.current[activePageIndex];
                        const sel = window.getSelection();
                        if (sel && sel.rangeCount > 0 && !sel.isCollapsed && activeEl && (activeEl.contains(sel.anchorNode) || activeEl === sel.anchorNode)) {
                          savedSelectionRangeRef.current = sel.getRangeAt(0).cloneRange();
                        }
                        setIsFontPickerOpen(true);
                      }}
                      className={`flex items-center justify-between gap-1 py-0.5 px-2 shrink-0 rounded-none border text-[11px] md:text-[10px] font-bold transition cursor-pointer active:scale-95 shadow-2xs h-7 md:h-6 w-36 sm:w-44 md:w-36 ${
                        theme === 'dark' 
                          ? 'bg-stone-950 border-stone-700 text-stone-200 hover:bg-stone-900 hover:border-brand-500/50' 
                          : 'bg-white border-stone-300 text-stone-800 hover:bg-stone-50 hover:border-brand-500/50'
                      }`}
                      title={lang === 'ar' ? 'اختيار نوع الخط' : 'Select Typography'}
                    >
                      <div className="flex items-center gap-1.5 md:gap-1 truncate">
                        <Type className="w-3.5 h-3.5 md:w-3 md:h-3 text-brand-500 shrink-0" />
                        <span 
                          className="truncate text-[11px] md:text-[10px] leading-none"
                          style={{ fontFamily: docFontFamily }}
                        >
                          {isRtl 
                            ? (availableFonts.find(f => f.fontFamily === docFontFamily)?.nameAr || 'نوع الخط')
                            : (availableFonts.find(f => f.fontFamily === docFontFamily)?.nameEn || 'Font')}
                        </span>
                      </div>
                      <ChevronDown className="w-3 h-3 md:w-2.5 md:h-2.5 opacity-60 shrink-0" />
                    </button>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Styles Pair Top: Bold & Italic */}
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onPointerDown={preventFocusLoss}
                        onMouseDown={preventFocusLoss}
                        onTouchStart={preventFocusLoss}
                        onClick={() => execEditorCommand('bold')}
                        className={`w-7 h-7 md:w-6 md:h-6 shrink-0 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center ${formatState.bold ? 'bg-stone-200 text-stone-900 border-stone-400 dark:bg-white/20 dark:text-white dark:border-white/30 shadow-inner' : ''}`}
                        title={lang === 'ar' ? 'غامق (Bold)' : 'Bold'}
                      >
                        <Bold className="w-3.5 h-3.5 md:w-3 md:h-3" />
                      </button>
                      <button
                        type="button"
                        onPointerDown={preventFocusLoss}
                        onMouseDown={preventFocusLoss}
                        onTouchStart={preventFocusLoss}
                        onClick={() => execEditorCommand('italic')}
                        className={`w-7 h-7 md:w-6 md:h-6 shrink-0 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center ${formatState.italic ? 'bg-stone-200 text-stone-900 border-stone-400 dark:bg-white/20 dark:text-white dark:border-white/30 shadow-inner' : ''}`}
                        title={lang === 'ar' ? 'مائل (Italic)' : 'Italic'}
                      >
                        <Italic className="w-3.5 h-3.5 md:w-3 md:h-3" />
                      </button>
                    </div>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Text Color Picker */}
                    <ColorPickerPopover 
                      color={activeTextColor} 
                      onChange={(val) => {
                        setActiveTextColor(val);
                        execEditorCommand('foreColor', val);
                      }} 
                      lang={lang} 
                      theme={theme} 
                      title={lang === 'ar' ? 'لون الخط / النص (A)' : 'Font / Text Color (A)'}
                      customTrigger={(openModal) => (
                        <button
                          type="button"
                          onMouseDown={preventFocusLoss}
                          onTouchStart={preventFocusLoss}
                          onClick={openModal}
                          className="w-7 h-7 md:w-6 md:h-6 shrink-0 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex flex-col items-center justify-center active:scale-95 group"
                          title={lang === 'ar' ? 'لون الكلام / الخط (A)' : 'Text Color (A)'}
                        >
                          <span className="text-[13px] md:text-[11px] font-black leading-none font-serif select-none -mt-0.5 tracking-tighter">A</span>
                          <span 
                            className="w-4 md:w-3 h-[3px] md:h-[2px] rounded-none mt-0.5 shadow-2xs transition-colors border border-black/20 dark:border-white/20" 
                            style={{ backgroundColor: activeTextColor || (theme === 'dark' ? '#ffffff' : '#dc2626') }} 
                          />
                        </button>
                      )}
                    />

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Text Alignment (Right & Center) */}
                    <div className="flex items-center gap-0.5">
                      <button onMouseDown={preventFocusLoss} onTouchStart={preventFocusLoss} onClick={() => execEditorCommand('justifyRight')} className={`w-7 h-7 md:w-6 md:h-6 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center ${formatState.justifyRight ? 'bg-stone-200 text-stone-900 border-stone-400 dark:bg-white/20 dark:text-white dark:border-white/30 shadow-inner' : ''}`} title={lang === 'ar' ? 'محاذاة لليمين' : 'Align Right'}><AlignRight className="w-3.5 h-3.5 md:w-3 md:h-3" /></button>
                      <button onMouseDown={preventFocusLoss} onTouchStart={preventFocusLoss} onClick={() => execEditorCommand('justifyCenter')} className={`w-7 h-7 md:w-6 md:h-6 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center ${formatState.justifyCenter ? 'bg-stone-200 text-stone-900 border-stone-400 dark:bg-white/20 dark:text-white dark:border-white/30 shadow-inner' : ''}`} title={lang === 'ar' ? 'توسيط' : 'Center'}><AlignCenter className="w-3.5 h-3.5 md:w-3 md:h-3" /></button>
                    </div>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* List (Bullet List) */}
                    <button onMouseDown={preventFocusLoss} onTouchStart={preventFocusLoss} onClick={() => execEditorCommand('insertUnorderedList')} className="w-7 h-7 md:w-6 md:h-6 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center" title={lang === 'ar' ? 'قائمة نقطية' : 'Bullet List'}><List className="w-3.5 h-3.5 md:w-3 md:h-3" /></button>
                  </div>

                  {/* ROW 2: Font Size + Underline & StrikeThrough + Highlight Color + Align Left & Justify + Numbered List */}
                  <div className="flex items-center gap-1.5 md:gap-1">
                    {/* Font Size Selector + Mini Slider */}
                    <div className="flex items-center gap-1 h-7 md:h-6 w-36 sm:w-44 md:w-36 shrink-0">
                      <select
                        value={activeFontSize}
                        onChange={(e) => applyFontSize(e.target.value)}
                        className={`h-7 md:h-6 py-0.5 px-1 rounded-none border text-[11px] md:text-[10px] font-semibold focus:outline-none cursor-pointer flex-1 ${
                          theme === 'dark' ? 'bg-stone-950 border-stone-700 text-white' : 'bg-white border-stone-300 text-stone-800'
                        }`}
                      >
                        <option value="12">12 pt</option>
                        <option value="14">14 pt</option>
                        <option value="16">16 pt</option>
                        <option value="18">18 pt</option>
                        <option value="20">20 pt</option>
                        <option value="24">24 pt</option>
                        <option value="32">32 pt</option>
                        <option value="36">36 pt</option>
                        <option value="38">38 pt</option>
                        <option value="42">42 pt</option>
                        <option value="48">48 pt</option>
                        <option value="96">96 pt</option>
                      </select>
                      <div className="flex items-center gap-1 bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-none px-1 h-7 md:h-6">
                        <span className="text-[9px] md:text-[8px] text-stone-500 w-3.5 font-mono text-center">{activeFontSize}</span>
                        <input
                          type="range"
                          min="8"
                          max="100"
                          step="1"
                          value={activeFontSize}
                          onChange={(e) => applyFontSize(e.target.value)}
                          className="w-10 sm:w-14 md:w-10 accent-brand-500 cursor-pointer h-1"
                          title={lang === 'ar' ? 'حجم الخط' : 'Font Size'}
                        />
                      </div>
                    </div>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Styles Pair Bottom: Underline & Strikethrough */}
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onPointerDown={preventFocusLoss}
                        onMouseDown={preventFocusLoss}
                        onTouchStart={preventFocusLoss}
                        onClick={() => execEditorCommand('underline')}
                        className={`w-7 h-7 md:w-6 md:h-6 shrink-0 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center ${formatState.underline ? 'bg-stone-200 text-stone-900 border-stone-400 dark:bg-white/20 dark:text-white dark:border-white/30 shadow-inner' : ''}`}
                        title={lang === 'ar' ? 'سطر سفلي (Underline)' : 'Underline'}
                      >
                        <Underline className="w-3.5 h-3.5 md:w-3 md:h-3" />
                      </button>
                      <button
                        type="button"
                        onPointerDown={preventFocusLoss}
                        onMouseDown={preventFocusLoss}
                        onTouchStart={preventFocusLoss}
                        onClick={() => execEditorCommand('strikeThrough')}
                        className={`w-7 h-7 md:w-6 md:h-6 shrink-0 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center ${formatState.strikeThrough ? 'bg-stone-200 text-stone-900 border-stone-400 dark:bg-white/20 dark:text-white dark:border-white/30 shadow-inner' : ''}`}
                        title={lang === 'ar' ? 'يتوسطه خط (Strikethrough)' : 'Strikethrough'}
                      >
                        <Strikethrough className="w-3.5 h-3.5 md:w-3 md:h-3" />
                      </button>
                    </div>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Highlight Background Color Picker */}
                    <ColorPickerPopover 
                      color={activeBgColor} 
                      onChange={(val) => {
                        setActiveBgColor(val);
                        execEditorCommand('hiliteColor', val);
                      }} 
                      lang={lang} 
                      theme={theme} 
                      title={lang === 'ar' ? 'تظليل خلفية النص' : 'Highlight Color'}
                      customTrigger={(openModal) => (
                        <button
                          type="button"
                          onMouseDown={preventFocusLoss}
                          onTouchStart={preventFocusLoss}
                          onClick={openModal}
                          className="w-7 h-7 md:w-6 md:h-6 shrink-0 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex flex-col items-center justify-center active:scale-95 group"
                          title={lang === 'ar' ? 'تظليل خلفية النص' : 'Highlight Color'}
                        >
                          <Highlighter className="w-3.5 h-3.5 md:w-3 md:h-3" />
                          <span 
                            className="w-4 md:w-3 h-[3px] md:h-[2px] rounded-none mt-0.5 shadow-2xs transition-colors border border-black/20 dark:border-white/20" 
                            style={{ backgroundColor: activeBgColor || 'transparent' }} 
                          />
                        </button>
                      )}
                    />

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Text Alignment (Left & Justify) */}
                    <div className="flex items-center gap-0.5">
                      <button onMouseDown={preventFocusLoss} onTouchStart={preventFocusLoss} onClick={() => execEditorCommand('justifyLeft')} className={`w-7 h-7 md:w-6 md:h-6 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center ${formatState.justifyLeft ? 'bg-stone-200 text-stone-900 border-stone-400 dark:bg-white/20 dark:text-white dark:border-white/30 shadow-inner' : ''}`} title={lang === 'ar' ? 'محاذاة لليسار' : 'Align Left'}><AlignLeft className="w-3.5 h-3.5 md:w-3 md:h-3" /></button>
                      <button onMouseDown={preventFocusLoss} onTouchStart={preventFocusLoss} onClick={() => execEditorCommand('justifyFull')} className={`w-7 h-7 md:w-6 md:h-6 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center ${formatState.justifyFull ? 'bg-stone-200 text-stone-900 border-stone-400 dark:bg-white/20 dark:text-white dark:border-white/30 shadow-inner' : ''}`} title={lang === 'ar' ? 'ضبط متساوي' : 'Justify'}><AlignJustify className="w-3.5 h-3.5 md:w-3 md:h-3" /></button>
                    </div>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* List (Numbered List) */}
                    <button onMouseDown={preventFocusLoss} onTouchStart={preventFocusLoss} onClick={() => execEditorCommand('insertOrderedList')} className="w-7 h-7 md:w-6 md:h-6 rounded-none border border-transparent hover:border-stone-300 dark:hover:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center" title={lang === 'ar' ? 'قائمة رقمية' : 'Numbered List'}><ListOrdered className="w-3.5 h-3.5 md:w-3 md:h-3" /></button>
                  </div>
                </div>
              </div>
            ) : activeRibbonTab === 'table' ? (
              /* TAB 2: TABLE OPTIONS RIBBON - EXACTLY 2 ROWS HIGH (طول زران منظمين بدقة) */
              <div className="px-2 py-1.5 md:py-1 overflow-x-auto no-scrollbar w-full animate-fade-in border-b border-stone-200 dark:border-stone-800 bg-white/50 dark:bg-stone-900/50">
                <div className="flex items-center gap-2 md:gap-1.5 w-max min-w-full">
                  {/* Insert Table Button */}
                  <button
                    type="button"
                    onClick={() => setShowTableModal(true)}
                    className="px-2.5 md:px-2 h-7 md:h-6 shrink-0 rounded-none bg-brand-500 hover:bg-brand-600 text-white text-[11px] md:text-[10px] font-bold shadow-xs transition flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                    title={lang === 'ar' ? 'إدراج جدول مخصص' : 'Insert Custom Table'}
                  >
                    <Plus className="w-3.5 h-3.5 md:w-3 md:h-3" />
                    <span>{lang === 'ar' ? 'إدراج جدول' : 'Add Table'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAutoDistributeAllPages}
                    className="px-2.5 md:px-2 h-7 md:h-6 shrink-0 rounded-none bg-amber-500 hover:bg-amber-600 text-white text-[11px] md:text-[10px] font-bold shadow-xs transition flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                    title={lang === 'ar' ? 'توزيع الجداول والمحتوى تلقائياً على صفحات متناسقة ومنع التجاوز' : 'Auto Distribute & Paginate'}
                  >
                    <Split className="w-3.5 h-3.5 md:w-3 md:h-3" />
                    <span>{lang === 'ar' ? 'توزيع الصفحات' : 'Auto-Paginate'}</span>
                  </button>

                  <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                  {/* 2-Row Stacked Table Controls */}
                  <div className="flex flex-col gap-1 md:gap-0.5">
                    {/* Top Row: + Row, + Column | Cell Paint Bucket | Merge */}
                    <div className="flex items-center gap-1.5 md:gap-1">
                      {/* Add Row & Column */}
                      <div className="flex items-center gap-1 md:gap-0.5 bg-stone-100 dark:bg-stone-800/80 p-0.5 shrink-0 rounded-none border border-stone-200 dark:border-stone-700 h-7 md:h-6">
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onTouchStart={(e) => e.preventDefault()}
                          onClick={handleAddTableRow}
                          className="px-2 md:px-1.5 py-0.5 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-[11px] md:text-[10px] font-bold rounded-none transition cursor-pointer flex items-center gap-1 md:gap-0.5"
                          title={lang === 'ar' ? 'إضافة صف جديد للجدول في الصفحة الحالية' : 'Add Row'}
                        >
                          <Plus className="w-3 h-3 md:w-2.5 md:h-2.5 text-brand-500" />
                          <span>{lang === 'ar' ? '+ صف' : '+ Row'}</span>
                        </button>
                        <div className="h-3.5 md:h-3 w-px bg-stone-300 dark:bg-stone-700" />
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onTouchStart={(e) => e.preventDefault()}
                          onClick={handleAddTableColumn}
                          className="px-2 md:px-1.5 py-0.5 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-[11px] md:text-[10px] font-bold rounded-none transition cursor-pointer flex items-center gap-1 md:gap-0.5"
                          title={lang === 'ar' ? 'إضافة عمود جديد للجدول في الصفحة الحالية' : 'Add Column'}
                        >
                          <Plus className="w-3 h-3 md:w-2.5 md:h-2.5 text-brand-500" />
                          <span>{lang === 'ar' ? '+ عمود' : '+ Col'}</span>
                        </button>
                      </div>

                      <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                      {/* Paint Bucket Cell Fill */}
                      <ColorPickerPopover
                        color={bucketColor}
                        onChange={(val) => setBucketColor(val)}
                        lang={lang}
                        theme={theme}
                        title={lang === 'ar' ? 'لون تعبئة الخلية' : 'Cell Background Color'}
                        isOpenExternal={showBucketColorPicker}
                        onCloseExternal={() => setShowBucketColorPicker(false)}
                        customTrigger={(openModal) => (
                          <button
                            type="button"
                            onMouseDown={handleBucketPressStart}
                            onMouseUp={handleBucketPressEnd}
                            onTouchStart={handleBucketPressStart}
                            onTouchEnd={handleBucketPressEnd}
                            onClick={handleBucketClick}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              openModal();
                            }}
                            className={`h-7 md:h-6 px-2 md:px-1.5 shrink-0 rounded-none border transition cursor-pointer flex items-center gap-1.5 md:gap-1 relative ${
                              isBucketActive
                                ? 'bg-amber-100 border-amber-400 text-amber-900 dark:bg-amber-950/50 dark:border-amber-500 dark:text-amber-200 ring-1 ring-amber-400 shadow-inner'
                                : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
                            }`}
                            title={lang === 'ar' ? 'دلو تلوين خلايا الجدول (ضغطة للتفعيل - ضغطة مطولة لتغيير اللون)' : 'Cell Bucket Fill'}
                          >
                            <PaintBucket className="w-3.5 h-3.5 md:w-3 md:h-3 transition-colors" style={{ color: bucketColor }} />
                            <span className="text-[11px] md:text-[10px] font-bold">{lang === 'ar' ? 'تلوين خلية' : 'Fill Cell'}</span>
                            <div
                              className="w-3.5 md:w-3 h-[3px] md:h-[2px] rounded-none border border-black/20 shadow-xs transition-colors"
                              style={{ backgroundColor: bucketColor }}
                            />
                          </button>
                        )}
                      />

                      <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                      {/* Merge Cells Tool */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsMergeMode((prev) => {
                            const next = !prev;
                            if (next) {
                              setIsBucketActive(false);
                              setIsUnmergeMode(false);
                            } else if (firstSelectedCell) {
                              firstSelectedCell.element.style.backgroundColor = firstSelectedCell.originalBgColor;
                              firstSelectedCell.element.style.outline = '';
                              firstSelectedCell.element.style.outlineOffset = '';
                              setFirstSelectedCell(null);
                            }
                            return next;
                          });
                        }}
                        className={`px-2.5 md:px-2 py-0.5 h-7 md:h-6 shrink-0 rounded-none text-[11px] md:text-[10px] font-bold transition flex items-center gap-1.5 md:gap-1 cursor-pointer shadow-xs ${
                          isMergeMode 
                            ? 'bg-blue-600 text-white ring-2 ring-blue-400' 
                            : 'bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-stone-700'
                        }`}
                        title={lang === 'ar' ? 'أداة دمج خلايا الجدول (حدد الخلية الأولى ثم الثانية للدمج)' : 'Merge Table Cells'}
                      >
                        <Merge className="w-3.5 h-3.5 md:w-3 md:h-3 text-blue-500" />
                        <span>{lang === 'ar' ? 'دمج الخلايا' : 'Merge'}</span>
                      </button>
                    </div>

                    {/* Bottom Row: - Row, - Column | Table Border Thickness | Unmerge / Split */}
                    <div className="flex items-center gap-1.5 md:gap-1">
                      {/* Delete Row & Column */}
                      <div className="flex items-center gap-1 md:gap-0.5 bg-stone-100 dark:bg-stone-800/80 p-0.5 shrink-0 rounded-none border border-stone-200 dark:border-stone-700 h-7 md:h-6">
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onTouchStart={(e) => e.preventDefault()}
                          onClick={handleDeleteTableRow}
                          className="px-2 md:px-1.5 py-0.5 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-[11px] md:text-[10px] font-bold rounded-none transition cursor-pointer flex items-center gap-1 md:gap-0.5"
                          title={lang === 'ar' ? 'حذف الصف الحالي من جدول الصفحة الحالية' : 'Delete Row'}
                        >
                          <Minus className="w-3 h-3 md:w-2.5 md:h-2.5 text-rose-500" />
                          <span>{lang === 'ar' ? '- صف' : '- Row'}</span>
                        </button>
                        <div className="h-3.5 md:h-3 w-px bg-stone-300 dark:bg-stone-700" />
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onTouchStart={(e) => e.preventDefault()}
                          onClick={handleDeleteTableColumn}
                          className="px-2 md:px-1.5 py-0.5 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-[11px] md:text-[10px] font-bold rounded-none transition cursor-pointer flex items-center gap-1 md:gap-0.5"
                          title={lang === 'ar' ? 'حذف العمود الحالي من جدول الصفحة الحالية' : 'Delete Column'}
                        >
                          <Minus className="w-3 h-3 md:w-2.5 md:h-2.5 text-rose-500" />
                          <span>{lang === 'ar' ? '- عمود' : '- Col'}</span>
                        </button>
                      </div>

                      <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                      {/* Table Border Thickness Slider */}
                      <div className="flex items-center gap-1.5 md:gap-1 bg-stone-100 dark:bg-stone-800/80 px-2 md:px-1.5 py-0.5 shrink-0 rounded-none border border-stone-200 dark:border-stone-700 h-7 md:h-6">
                        <Sliders className="w-3 h-3 md:w-2.5 md:h-2.5 text-stone-500 shrink-0" />
                        <span className="text-[10px] md:text-[9px] font-bold text-stone-500 whitespace-nowrap">{lang === 'ar' ? 'الحدود:' : 'Borders:'}</span>
                        <input
                          type="range"
                          min="1"
                          max="10"
                          value={tableBorderThickness}
                          onChange={(e) => handleTableThicknessChange(Number(e.target.value))}
                          className="w-12 sm:w-16 md:w-12 h-1.5 md:h-1 bg-stone-300 dark:bg-stone-700 rounded-none appearance-none cursor-pointer accent-brand-500"
                        />
                        <span className="text-[10px] md:text-[9px] font-mono font-bold text-brand-500 w-3 text-center">{tableBorderThickness}</span>
                      </div>

                      <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                      {/* Unmerge / Split Cells Tool */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsUnmergeMode((prev) => {
                            const next = !prev;
                            if (next) {
                              setIsBucketActive(false);
                              setIsMergeMode(false);
                              if (firstSelectedCell) {
                                firstSelectedCell.element.style.backgroundColor = firstSelectedCell.originalBgColor;
                                firstSelectedCell.element.style.outline = '';
                                firstSelectedCell.element.style.outlineOffset = '';
                                setFirstSelectedCell(null);
                              }
                            }
                            return next;
                          });
                        }}
                        className={`px-2.5 md:px-2 py-0.5 h-7 md:h-6 shrink-0 rounded-none text-[11px] md:text-[10px] font-bold transition flex items-center gap-1.5 md:gap-1 cursor-pointer shadow-xs ${
                          isUnmergeMode 
                            ? 'bg-red-600 text-white ring-2 ring-red-400' 
                            : 'bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-stone-700'
                        }`}
                        title={lang === 'ar' ? 'أداة فصل الخلايا المدمجة (اضغط على الخلية أو الرقم المكتوب عليها للفصل)' : 'Unmerge / Split Cells'}
                      >
                        <UnmergeIcon className="w-3.5 h-3.5 md:w-3 md:h-3 text-red-500" />
                        <span>{lang === 'ar' ? 'فصل الخلايا' : 'Split'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : activeRibbonTab === 'view' ? (
              /* TAB 3: PAGE & VIEW RIBBON - EXACTLY 2 ROWS HIGH (طول زران) */
              <div className="px-2 py-1.5 md:py-1 overflow-x-auto no-scrollbar w-full animate-fade-in border-b border-stone-200 dark:border-stone-800 bg-white/50 dark:bg-stone-900/50">
                <div className="flex flex-col gap-1 md:gap-0.5 w-max min-w-full">
                  {/* Row 1: Undo + Page Index + Zoom In + Cut Pages + Draw */}
                  <div className="flex items-center gap-1.5 md:gap-1">
                    {/* Undo */}
                    <button
                      type="button"
                      tabIndex={-1}
                      onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onClick={(e) => { e.preventDefault(); handleUndo(e); }}
                      className="w-7 h-7 md:w-6 md:h-6 rounded-none bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center active:scale-95 disabled:opacity-30 disabled:pointer-events-none shrink-0"
                      disabled={historyIndex <= 0}
                      title={lang === 'ar' ? 'تراجع عن آخر تعديل' : 'Undo'}
                    >
                      <Undo2 className="w-3.5 h-3.5 md:w-3 md:h-3" />
                    </button>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Page Navigation Indicator */}
                    <div className="flex items-center gap-1 md:gap-0.5 bg-stone-100 dark:bg-stone-800 px-1.5 md:px-1 h-7 md:h-6 shrink-0 rounded-none border border-stone-300 dark:border-stone-700 text-xs md:text-[11px] font-semibold">
                      <span className="text-stone-500 text-[10px] md:text-[9px]">{lang === 'ar' ? 'الصفحة:' : 'Page:'}</span>
                      <input
                        type="number"
                        min={1}
                        max={activeDoc.pages.length}
                        value={activePageIndex + 1}
                        onChange={(e) => {
                          const val = parseInt(e.target.value);
                          if (val >= 1 && val <= activeDoc.pages.length) {
                            const targetIdx = val - 1;
                            setActivePageIndex(targetIdx);
                            activePageIndexRef.current = targetIdx;
                            lastTargetedPageIdxRef.current = targetIdx;
                            const el = pageWrapperRefs.current[targetIdx];
                            if (el) {
                              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }
                          }
                        }}
                        className="w-7 md:w-6 text-center py-0.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-none text-xs md:text-[10px] font-bold"
                      />
                      <span className="text-stone-400 text-[10px] md:text-[9px]">/ {activeDoc.pages.length}</span>
                    </div>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Unified Zoom Control Pill */}
                    <div className="flex items-center gap-0.5 bg-stone-100 dark:bg-stone-800 px-1 h-7 md:h-6 shrink-0 rounded-none border border-stone-300 dark:border-stone-700">
                      <button 
                        type="button"
                        onClick={() => {
                          setZoom(prev => Math.max(0.25, Number((prev - 0.1).toFixed(2))));
                          setFitMode(null as any);
                        }} 
                        className="hover:bg-stone-200 dark:hover:bg-stone-700 p-0.5 rounded-none text-stone-600 dark:text-stone-300 cursor-pointer" 
                        title={lang === 'ar' ? 'تصغير الرؤية (-)' : 'Zoom Out (-)'}
                      >
                        <Minus className="w-3 h-3 md:w-2.5 md:h-2.5" />
                      </button>

                      <span
                        className="px-1 text-[10px] md:text-[9px] w-9 md:w-8 text-center font-mono font-bold text-stone-700 dark:text-stone-300"
                      >
                        {Math.round(zoom * 100)}%
                      </span>

                      <button 
                        type="button"
                        onClick={() => {
                          setZoom(prev => Math.min(2.0, Number((prev + 0.1).toFixed(2))));
                          setFitMode(null as any);
                        }} 
                        className="hover:bg-stone-200 dark:hover:bg-stone-700 p-0.5 rounded-none text-stone-600 dark:text-stone-300 cursor-pointer" 
                        title={lang === 'ar' ? 'تكبير الرؤية (+)' : 'Zoom In (+)'}
                      >
                        <Plus className="w-3 h-3 md:w-2.5 md:h-2.5 text-brand-500" />
                      </button>
                    </div>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Page Delete Mode (Cut PDF Scissors) */}
                    <button
                      onClick={() => {
                        setIsDeletePageMode(true);
                        setSelectedPagesToDelete([]);
                      }}
                      className="h-7 md:h-6 px-2 md:px-1.5 shrink-0 rounded-none border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-500 hover:text-white hover:border-rose-500 text-rose-600 dark:text-rose-400 transition cursor-pointer flex items-center gap-1 md:gap-0.5 text-[11px] md:text-[10px] font-bold"
                      title={lang === 'ar' ? 'طور حذف الصفحات (قص PDF)' : 'Page Delete Mode'}
                    >
                      <PdfCutDeleteIcon isCutting={false} size={13} />
                      <span>{lang === 'ar' ? 'حذف صفحات' : 'Cut Pages'}</span>
                    </button>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Free Draw Mode Toggle */}
                    <button
                      onClick={() => setDrawingMode(!drawingMode)}
                      className={`h-7 md:h-6 px-2 md:px-1.5 shrink-0 rounded-none border text-[11px] md:text-[10px] font-bold transition cursor-pointer flex items-center gap-1 md:gap-0.5 ${
                        drawingMode 
                          ? 'bg-brand-500 text-white border-brand-500 shadow-xs' 
                          : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                      title={lang === 'ar' ? 'تفعيل/إلغاء وضع الرسم والتلوين الحر' : 'Toggle Free Drawing Mode'}
                    >
                      <PenTool className="w-3.5 h-3.5 md:w-3 md:h-3" />
                      <span>{lang === 'ar' ? 'رسم حر' : 'Draw'}</span>
                    </button>

                    {drawingMode && (
                      <>
                        {/* Custom Color Picker in Ribbon using ColorPickerPopover */}
                        <ColorPickerPopover 
                          color={penColor} 
                          onChange={(val) => setPenColor(val)} 
                          lang={lang} 
                          theme={theme} 
                          title={lang === 'ar' ? 'لون الرسم الحر' : 'Drawing Color'}
                          customTrigger={(openModal) => (
                            <button
                              type="button"
                              onClick={openModal}
                              className="w-7 h-7 md:w-6 md:h-6 shrink-0 rounded-none border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-700 dark:text-stone-300 transition cursor-pointer flex flex-col items-center justify-center active:scale-95 group"
                              title={lang === 'ar' ? 'اختيار لون الرسم' : 'Pen Color'}
                            >
                              <Palette className="w-3.5 h-3.5 md:w-3 md:h-3" />
                              <span 
                                className="w-4 md:w-3 h-[3px] md:h-[2px] rounded-none mt-0.5 shadow-2xs transition-colors border border-black/20 dark:border-white/20" 
                                style={{ backgroundColor: penColor }} 
                              />
                            </button>
                          )}
                        />

                        {/* Stroke Width Slider in Ribbon */}
                        <div className="flex items-center gap-1.5 h-7 md:h-6 px-1.5 bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 shrink-0">
                          <input
                            type="range"
                            min="1"
                            max="12"
                            step="1"
                            value={penWidth}
                            onChange={(e) => setPenWidth(Number(e.target.value))}
                            className="w-16 accent-brand-500 cursor-pointer h-1.5 bg-stone-300 dark:bg-stone-700 rounded-lg appearance-none"
                            title={lang === 'ar' ? `سُمك القلم: ${penWidth}` : `Pen Size: ${penWidth}`}
                          />
                          <span className="text-[10px] font-mono font-bold text-brand-600 dark:text-brand-400 min-w-[14px] text-center">{penWidth}</span>
                        </div>

                        <button
                          onClick={() => setShowClearConfirmModal(true)}
                          className="px-2 md:px-1.5 h-7 md:h-6 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 rounded-none hover:bg-rose-500 hover:text-white transition flex items-center gap-1 md:gap-0.5 text-[11px] md:text-[10px] font-bold cursor-pointer shrink-0"
                          title={lang === 'ar' ? 'مسح الرسم في الصفحة الحالية' : 'Clear Drawing'}
                        >
                          <Eraser className="w-3 h-3 md:w-2.5 md:h-2.5" />
                          <span>{lang === 'ar' ? 'مسح' : 'Clear'}</span>
                        </button>
                      </>
                    )}
                  </div>

                  {/* Row 2: Redo + Add Page + Zoom Out + Insert Image + Symbols + More */}
                  <div className="flex items-center gap-1.5 md:gap-1">
                    {/* Redo */}
                    <button
                      type="button"
                      tabIndex={-1}
                      onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onClick={(e) => { e.preventDefault(); handleRedo(e); }}
                      className="w-7 h-7 md:w-6 md:h-6 rounded-none bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition cursor-pointer flex items-center justify-center active:scale-95 disabled:opacity-30 disabled:pointer-events-none shrink-0"
                      disabled={historyIndex >= historyStack.length - 1}
                      title={lang === 'ar' ? 'إعادة التراجع' : 'Redo'}
                    >
                      <Redo2 className="w-3.5 h-3.5 md:w-3 md:h-3" />
                    </button>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Add Page Button */}
                    <button
                      type="button"
                      tabIndex={-1}
                      onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      onClick={handleAddPage}
                      className="px-2 md:px-1.5 h-7 md:h-6 bg-brand-500 hover:bg-brand-600 active:scale-95 text-white rounded-none font-bold text-[11px] md:text-[10px] transition flex items-center gap-1 md:gap-0.5 cursor-pointer shadow-2xs shrink-0"
                      title={lang === 'ar' ? 'إضافة صفحة جديدة بعد الصفحة الحالية' : 'Add Page After Current'}
                    >
                      <Plus className="w-3 h-3 md:w-2.5 md:h-2.5" />
                      <span>{lang === 'ar' ? 'صفحة جديدة' : 'Add Page'}</span>
                    </button>

                    <button
                      onClick={handleAutoDistributeAllPages}
                      className="px-2 md:px-1.5 h-7 md:h-6 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white rounded-none font-bold text-[11px] md:text-[10px] transition flex items-center gap-1 md:gap-0.5 cursor-pointer shadow-2xs shrink-0"
                      title={lang === 'ar' ? 'توزيع المحتوى الزائد تلقائياً على صفحات متناسقة' : 'Auto-Distribute & Paginate Pages'}
                    >
                      <Split className="w-3 h-3 md:w-2.5 md:h-2.5" />
                      <span>{lang === 'ar' ? 'توزيع الصفحات' : 'Auto-Paginate'}</span>
                    </button>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Insert Image */}
                    <label className="h-7 md:h-6 px-2 md:px-1.5 shrink-0 rounded-none border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-[11px] md:text-[10px] font-bold transition cursor-pointer flex items-center gap-1 md:gap-0.5" title={lang === 'ar' ? 'إدراج صورة' : 'Insert Image'}>
                      <ImageIcon className="w-3.5 h-3.5 md:w-3 md:h-3 text-brand-500" />
                      <span>{lang === 'ar' ? 'صورة' : 'Image'}</span>
                      <input type="file" accept={IMAGE_INPUT_ACCEPT} onClick={(e) => e.stopPropagation()} onChange={handleInsertImage} className="hidden" />
                    </label>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Symbols & Stamps */}
                    <button
                      onClick={() => setShowSymbolModal(true)}
                      className="h-7 md:h-6 px-2 md:px-1.5 shrink-0 rounded-none border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-[11px] md:text-[10px] font-bold transition cursor-pointer flex items-center gap-1 md:gap-0.5"
                      title={lang === 'ar' ? 'رموز وزخارف رسمية' : 'Symbols & Stamps'}
                    >
                      <Sparkles className="w-3.5 h-3.5 md:w-3 md:h-3 text-brand-500" />
                      <span>{lang === 'ar' ? 'رموز' : 'Symbols'}</span>
                    </button>

                    <div className="h-5 md:h-4 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* Three Dots More Menu */}
                    <div className="relative shrink-0">
                      <button
                        onClick={() => setShowMoreMenu(!showMoreMenu)}
                        className={`h-7 md:h-6 px-2 md:px-1.5 rounded-none border transition cursor-pointer flex items-center justify-center font-bold gap-1 md:gap-0.5 text-[11px] md:text-[10px] ${
                          showMoreMenu
                            ? 'bg-brand-500 border-brand-500 text-white'
                            : 'bg-stone-100 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                        }`}
                        title={lang === 'ar' ? 'المزيد من الخيارات والإدراج' : 'More Options'}
                      >
                        <MoreVertical className="w-3.5 h-3.5 md:w-3 md:h-3" />
                        <span>{lang === 'ar' ? 'المزيد' : 'More'}</span>
                      </button>

                      {showMoreMenu && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setShowMoreMenu(false)} />
                          <div className={`absolute top-full mt-1.5 left-0 sm:left-auto sm:rtl:left-0 sm:rtl:right-auto sm:right-0 w-60 max-h-[75vh] overflow-y-auto rounded-none border shadow-2xl p-2 z-50 animate-fade-in ${
                            theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-stone-200 text-stone-800'
                          }`}>
                            <div className="flex flex-col gap-1 text-xs">
                              <div className="text-[10px] font-bold text-stone-400 px-2 uppercase">{lang === 'ar' ? 'الهياكل والأشكال' : 'Shapes & Frames'}</div>
                              <div className="grid grid-cols-2 gap-1 mt-1">
                                <button onClick={() => { handleInsertShape('divider'); setShowMoreMenu(false); }} className="p-1.5 rounded-none hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5 text-[11px] font-semibold"><Minus className="w-3.5 h-3.5 text-brand-500" /><span>{lang === 'ar' ? 'خط فاصل' : 'Divider'}</span></button>
                                <button onClick={() => { handleInsertShape('rect'); setShowMoreMenu(false); }} className="p-1.5 rounded-none hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5 text-[11px] font-semibold"><Square className="w-3.5 h-3.5 text-brand-500" /><span>{lang === 'ar' ? 'إطار تنبيهي' : 'Frame'}</span></button>
                                <button onClick={() => { handleInsertShape('badge'); setShowMoreMenu(false); }} className="p-1.5 rounded-none hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5 text-[11px] font-semibold"><Sparkles className="w-3.5 h-3.5 text-brand-500" /><span>{lang === 'ar' ? 'وسام شرف' : 'Badge'}</span></button>
                                <button onClick={() => { handleInsertShape('callout'); setShowMoreMenu(false); }} className="p-1.5 rounded-none hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-1.5 text-[11px] font-semibold"><Star className="w-3.5 h-3.5 text-brand-500" /><span>{lang === 'ar' ? 'مقولة' : 'Callout'}</span></button>
                              </div>

                              <label className="w-full p-2 rounded-none hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2 font-bold transition cursor-pointer border-t border-stone-100 dark:border-stone-800 mt-1">
                                <Upload className="w-4 h-4 text-brand-500" />
                                <span>{lang === 'ar' ? 'رفع خط مخصص (.ttf/.woff)' : 'Upload Custom Font'}</span>
                                <input type="file" accept=".ttf,.woff,.woff2,.otf,font/ttf,font/otf,font/woff,font/woff2,application/octet-stream" onClick={(e) => e.stopPropagation()} onChange={(e) => { handleCustomFontUpload(e); setShowMoreMenu(false); }} className="hidden" />
                              </label>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* TAB 4: FILE RIBBON - EXACTLY 2 ROWS HIGH (طول زران) */
              <div className="px-2 py-1.5 md:py-1 overflow-x-auto no-scrollbar w-full animate-fade-in border-b border-stone-200 dark:border-stone-800 bg-white/50 dark:bg-stone-900/50">
                <div className="flex flex-col gap-1 md:gap-0.5 w-max min-w-full">
                  {/* Row 1: File Actions (Save, Download PDF, Rename, Page Numbering) - Compact Size */}
                  <div className="flex items-center gap-1.5 md:gap-1">
                    {/* 1. Save Button */}
                    <button
                      type="button"
                      onClick={() => handleManualSaveDoc()}
                      disabled={isAutoSaving}
                      className="px-2.5 md:px-2 h-6 md:h-5.5 font-bold rounded-none border transition flex items-center gap-1 cursor-pointer shrink-0 text-[11px] md:text-[10px] bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 border-stone-300 dark:border-stone-700"
                      title={lang === 'ar' ? 'حفظ التغييرات في المستند' : 'Save Changes'}
                    >
                      <Save className="w-3 h-3 md:w-2.5 md:h-2.5 text-brand-500" />
                      <span>{lang === 'ar' ? 'حفظ' : 'Save'}</span>
                    </button>

                    <div className="h-4 md:h-3.5 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    {/* 2. Download PDF Button */}
                    <button
                      onClick={handleExportPDF}
                      disabled={isExporting}
                      className="px-2.5 md:px-2 h-6 md:h-5.5 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-none shadow-2xs transition flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0 text-[11px] md:text-[10px]"
                      title={lang === 'ar' ? 'تحميل ملف PDF' : 'Download PDF'}
                    >
                      <Download className="w-3 h-3 md:w-2.5 md:h-2.5" />
                      <span>{lang === 'ar' ? (isExporting ? 'جاري التحميل...' : 'تحميل PDF') : (isExporting ? 'Downloading...' : 'Download PDF')}</span>
                    </button>

                    <button
                      onClick={handleAutoDistributeAllPages}
                      className="px-2.5 md:px-2 h-6 md:h-5.5 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-none shadow-2xs transition flex items-center gap-1 cursor-pointer shrink-0 text-[11px] md:text-[10px]"
                      title={lang === 'ar' ? 'توزيع المحتوى الزائد تلقائياً على صفحات متناسقة' : 'Auto-Distribute & Paginate'}
                    >
                      <Split className="w-3 h-3 md:w-2.5 md:h-2.5" />
                      <span>{lang === 'ar' ? 'توزيع الصفحات' : 'Auto-Paginate'}</span>
                    </button>

                    <div className="h-4 md:h-3.5 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    <button
                      onClick={(e) => handleRenameDoc(activeDoc, e)}
                      className="px-2.5 md:px-2 h-6 md:h-5.5 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-bold rounded-none border border-stone-300 dark:border-stone-700 transition flex items-center gap-1 cursor-pointer shrink-0 text-[11px] md:text-[10px]"
                      title={lang === 'ar' ? 'إعادة تسمية المستند' : 'Rename Document'}
                    >
                      <Edit3 className="w-3 h-3 md:w-2.5 md:h-2.5 text-brand-500" />
                      <span>{lang === 'ar' ? 'إعادة التسمية' : 'Rename'}</span>
                    </button>

                    <div className="h-4 md:h-3.5 w-px bg-stone-300 dark:bg-stone-700 mx-0.5" />

                    <button
                      type="button"
                      onClick={() => setIsNumberingModalOpen(true)}
                      className={`px-2.5 md:px-2 h-6 md:h-5.5 font-bold rounded-none border transition flex items-center gap-1 cursor-pointer shrink-0 text-[11px] md:text-[10px] ${
                        activeDoc.numberingConfig?.enabled || activeDoc.showPageNumbers
                          ? 'bg-brand-50 border-brand-500 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 shadow-2xs'
                          : 'bg-stone-100 border-stone-300 dark:bg-stone-800 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
                      }`}
                      title={lang === 'ar' ? 'ترقيم صفحات المستند وتخصيص الموضع والصيغة' : 'Document Page Numbering'}
                    >
                      <FileDigit className="w-3 h-3 md:w-2.5 md:h-2.5 text-brand-500" />
                      <span>{lang === 'ar' ? 'ترقيم الصفحات' : 'Numbering'}</span>
                    </button>
                  </div>

                  {/* Row 2: Smart Search System (البحث الذكي) */}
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
              </div>
            )}
          </div>

          {/* Active Bucket Table Cell Hover Style */}
          {isBucketActive && (
            <style>{`
              [contenteditable] td, [contenteditable] th {
                cursor: cell !important;
              }
              [contenteditable] td:hover, [contenteditable] th:hover {
                outline: 2px dashed #f59e0b !important;
                outline-offset: -2px;
              }
            `}</style>
          )}

          {/* Active Merge Cells Hover Style */}
          {isMergeMode && (
            <style>{`
              [contenteditable] td, [contenteditable] th {
                cursor: pointer !important;
              }
              [contenteditable] td:hover, [contenteditable] th:hover {
                outline: 2px dashed #3b82f6 !important;
                outline-offset: -2px;
              }
            `}</style>
          )}

          {/* Active Unmerge Cells Style */}
          {isUnmergeMode && (
            <style>{`
              [contenteditable] td, [contenteditable] th {
                cursor: pointer !important;
              }
              [contenteditable] td[colspan]:not([colspan="1"]), [contenteditable] th[colspan]:not([colspan="1"]),
              [contenteditable] td[rowspan]:not([rowspan="1"]), [contenteditable] th[rowspan]:not([rowspan="1"]) {
                outline: 2px dashed #ef4444 !important;
                outline-offset: -2px;
                background-color: rgba(239, 68, 68, 0.2) !important;
              }
            `}</style>
          )}

          {/* Freehand Drawing Mode Smooth Scroller */}
          {drawingMode && (
            <aside 
              aria-label={lang === 'ar' ? 'شريط التمرير السريع للرسم' : 'Fast Drawing Scroll Bar'}
              className="fixed right-0.5 sm:right-1.5 top-28 bottom-28 z-40 flex flex-col items-center w-7 sm:w-8 select-none touch-none pointer-events-auto"
              dir="ltr"
            >
              {/* Quick Scroll Up Button */}
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); }}
                onClick={() => handleScrollStep('up')}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-stone-900/80 hover:bg-stone-800 active:scale-90 text-stone-200 flex items-center justify-center cursor-pointer shrink-0 mb-1.5 shadow-sm border border-stone-700/50 transition"
                title={lang === 'ar' ? 'تمرير لأعلى' : 'Scroll Up'}
              >
                <ChevronUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-400" />
              </button>

              {/* Slim Interactive Track with Generous Hit Box */}
              <div 
                ref={scrollTrackRef}
                onTouchStart={handleScrollTrackTouchStart}
                onTouchMove={handleScrollTrackTouchMove}
                onTouchEnd={handleScrollTrackTouchEnd}
                onTouchCancel={handleScrollTrackTouchEnd}
                onMouseDown={handleScrollTrackMouseDown}
                className="relative flex-1 w-full flex justify-center items-center cursor-ns-resize py-0.5"
              >
                {/* Visual Track Line */}
                <div className="w-1.5 sm:w-2 h-full bg-stone-950/60 dark:bg-white/15 backdrop-blur-xs rounded-full border border-stone-700/40 shadow-inner relative flex justify-center overflow-visible">
                  {/* Instant 60fps Hardware-Accelerated Thumb */}
                  <div 
                    ref={scrollThumbRef}
                    className="absolute top-0 w-2.5 sm:w-3.5 h-8 sm:h-10 -left-0.5 sm:-left-0.75 bg-brand-500 hover:bg-brand-400 rounded-full shadow-md will-change-transform pointer-events-none transition-colors border border-white/50"
                  />
                </div>
              </div>

              {/* Quick Scroll Down Button */}
              <button
                type="button"
                onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
                onTouchStart={(e) => { e.preventDefault(); e.stopPropagation(); }}
                onClick={() => handleScrollStep('down')}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-stone-900/80 hover:bg-stone-800 active:scale-90 text-stone-200 flex items-center justify-center cursor-pointer shrink-0 mt-1.5 shadow-sm border border-stone-700/50 transition"
                title={lang === 'ar' ? 'تمرير لأسفل' : 'Scroll Down'}
              >
                <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-400" />
              </button>
            </aside>
          )}

          {/* DOCUMENT CANVAS PAGES RENDERER */}
          <div 
            className="w-full overflow-x-auto overflow-y-visible bg-stone-200 dark:bg-stone-950/80 rounded-2xl border border-stone-300 dark:border-stone-800 pt-4 pb-16 sm:pb-12 px-2 sm:px-4" 
            id="document-canvas-container"
            dir="ltr"
          >
            <div className="flex flex-col gap-5 sm:gap-6 items-center justify-center min-w-full w-max mx-auto">
              {/* Scoped Document & Table Formatting Rules to Prevent Distortions */}
              <style>{`
                .pdf-editor-page {
                  box-sizing: border-box !important;
                  overflow: hidden !important;
                  overflow-y: hidden !important;
                  max-height: 100% !important;
                  height: 100% !important;
                }
                .pdf-editor-page table {
                  table-layout: fixed !important;
                  width: 100% !important;
                  max-width: 100% !important;
                  border-collapse: collapse !important;
                  box-sizing: border-box !important;
                  word-break: break-word !important;
                  overflow-wrap: break-word !important;
                }
                .pdf-editor-page table th,
                .pdf-editor-page table td {
                  box-sizing: border-box !important;
                  word-break: break-word !important;
                  overflow-wrap: anywhere !important;
                  vertical-align: middle !important;
                }
                .pdf-editor-page img {
                  max-width: 100% !important;
                  height: auto !important;
                  box-sizing: border-box !important;
                  display: inline-block !important;
                }
              `}</style>

              {activeDoc.pages.map((page, pIdx) => {
                const isCurrent = activePageIndex === pIdx;
                
                const pageW = activeDoc.orientation === 'landscape' ? activeDoc.heightMm : activeDoc.widthMm;
                const pageH = activeDoc.orientation === 'landscape' ? activeDoc.widthMm : activeDoc.heightMm;
                
                const baseWidthPx = pageW * 3.5;
                const baseHeightPx = pageH * 3.5;

                const pageBgColor = page.backgroundColor || (activeDoc.paperColorType === 'black' ? '#121212' : '#FFFFFF');
                const pageBgImg = page.backgroundImageUrl || activeDoc.paperBgImage;
                const isDarkPaper = pageBgColor === '#121212' || activeDoc.paperColorType === 'black';
                const pageTextColor = isDarkPaper ? '#F5F5F5' : '#1A1A1A';

                return (
                  <div 
                    key={page.id} 
                    style={{ 
                      width: `${baseWidthPx * zoom}px`, 
                      height: `${baseHeightPx * zoom}px`
                    }} 
                    className="flex-shrink-0 relative overflow-visible mx-auto"
                  >
                  <div
                    ref={(el) => { pageWrapperRefs.current[pIdx] = el; }}
                    onClick={() => {
                      if (isDeletePageMode) {
                        setSelectedPagesToDelete((prev) =>
                          prev.includes(pIdx) ? prev.filter((i) => i !== pIdx) : [...prev, pIdx]
                        );
                      } else {
                        setActivePageIndex(pIdx);
                      }
                    }}
                    onPaste={async (e) => {
                      const pastedText = e.clipboardData?.getData('text/plain');
                      if (pastedText && pastedText.trim().length > 0) {
                        e.preventDefault();
                        await handlePastedTextWithSmartPagination(pIdx, pastedText);
                      }
                    }}
                    style={{
                      width: `${baseWidthPx}px`,
                      height: `${baseHeightPx}px`,
                      minWidth: `${baseWidthPx}px`,
                      maxWidth: `${baseWidthPx}px`,
                      minHeight: `${baseHeightPx}px`,
                      maxHeight: `${baseHeightPx}px`,
                      overflow: 'hidden',
                      fontFamily: activeDoc.fontFamily,
                      transform: `scale(${zoom})`,
                      transformOrigin: 'top left',
                      backgroundColor: pageBgColor,
                      color: pageTextColor,
                      backgroundImage: pageBgImg ? `url("${pageBgImg}")` : undefined,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                      backgroundRepeat: 'no-repeat'
                    }}
                    className={`absolute top-0 left-0 shadow-2xl transition-all duration-200 border rounded-sm relative ${
                      isDeletePageMode && selectedPagesToDelete.includes(pIdx)
                        ? 'ring-4 ring-red-500 border-red-500 shadow-red-500/30 cursor-pointer'
                        : isCurrent
                        ? 'ring-4 ring-brand-500/40 border-brand-500'
                        : 'border-stone-300 dark:border-stone-700 opacity-95'
                    }`}
                  >
                    {/* Page Delete Mode Selection Badge (Mounted inside top of page) */}
                    {isDeletePageMode && (
                      <div 
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPagesToDelete((prev) =>
                            prev.includes(pIdx) ? prev.filter((i) => i !== pIdx) : [...prev, pIdx]
                          );
                        }}
                        className="absolute top-2.5 left-2.5 right-2.5 z-30 flex items-center justify-between bg-stone-900/90 backdrop-blur-sm text-white px-3 py-1.5 rounded-xl border border-stone-700 shadow-lg cursor-pointer hover:bg-stone-800 transition animate-fade-in"
                      >
                        <span className="text-xs font-bold text-stone-200">
                          {lang === 'ar' ? `الصفحة ${pIdx + 1}` : `Page ${pIdx + 1}`}
                        </span>
                        
                        {/* Square Checkbox: empty square -> turns RED with 'X' icon when clicked */}
                        <div 
                          className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${
                            selectedPagesToDelete.includes(pIdx)
                              ? 'bg-red-600 border-red-600 text-white shadow-md scale-105'
                              : 'bg-white dark:bg-stone-800 border-stone-400 dark:border-stone-500 hover:border-red-500'
                          }`}
                        >
                          {selectedPagesToDelete.includes(pIdx) && <X className="w-4 h-4 stroke-[3]" />}
                        </div>
                      </div>
                    )}
                    {/* Page Number Overlay */}
                    {(() => {
                      const cfg = activeDoc.numberingConfig;
                      const isEnabled = cfg?.enabled ?? activeDoc.showPageNumbers ?? false;
                      if (!isEnabled) return null;

                      const pageNum1Based = pIdx + 1;
                      const startPage = cfg?.startPage ?? 1;
                      if (pageNum1Based < startPage) return null;

                      const startNumber = cfg?.startNumber ?? 1;
                      const currentVal = startNumber + (pIdx - (startPage - 1));
                      const totalVal = startNumber + (activeDoc.pages.length - startPage);

                      const formatDigits = (n: number) => {
                        return (cfg?.numberStyle === 'arabic_indic') ? toArabicIndicDigits(n) : String(n);
                      };

                      const curStr = formatDigits(currentVal);
                      const totalStr = formatDigits(totalVal);

                      let textToRender = curStr;
                      if (cfg?.format === 'page_x') {
                        textToRender = isRtl ? `صفحة ${curStr}` : `Page ${curStr}`;
                      } else if (cfg?.format === 'x_of_y') {
                        textToRender = `${curStr} / ${totalStr}`;
                      } else if (cfg?.format === 'page_x_of_y') {
                        textToRender = isRtl ? `صفحة ${curStr} من ${totalStr}` : `Page ${curStr} of ${totalStr}`;
                      }

                      const xPercent = cfg?.xPercent ?? 50;
                      const yPercent = cfg?.yPercent ?? 93;
                      const numFontSize = cfg?.fontSize ?? 14;
                      const numFontColor = cfg?.fontColor ?? (isDarkPaper ? '#a8a29e' : '#1c1917');
                      const numFontFamily = cfg?.fontFamily || activeDoc.fontFamily;

                      return (
                        <div
                          className="absolute pointer-events-none select-none z-20"
                          style={{
                            left: `${xPercent}%`,
                            top: `${yPercent}%`,
                            transform: 'translate(-50%, -50%)',
                            fontSize: `${numFontSize}px`,
                            color: numFontColor,
                            fontFamily: numFontFamily,
                            fontWeight: 'bold',
                            whiteSpace: 'nowrap',
                            lineHeight: 1
                          }}
                          data-html2canvas-ignore="false"
                        >
                          {textToRender}
                        </div>
                      );
                    })()}
                    {/* Page Margin Padding Container */}
                    <div
                      ref={(el) => { 
                        editorRefs.current[pIdx] = el; 
                        if (el && (!el.innerHTML || el.innerHTML === '<br>') && page.htmlContent) {
                          el.innerHTML = cleanGreenColorFromHtml(page.htmlContent);
                        }
                      }}
                      contentEditable
                      suppressContentEditableWarning
                      dir={isRtl ? "rtl" : "ltr"}
                      lang={lang}
                      onFocus={() => {
                        setActivePageIndex(pIdx);
                        handleEditorFocus();
                      }}
                      onTouchStart={(e) => handleTableCellTouchStart(e, pIdx)}
                      onMouseDown={(e) => handleTableCellMouseDown(e, pIdx)}
                      onClick={(e) => handleTableCellClick(e, pIdx)}
                      onKeyUp={(e) => {
                        setActivePageIndex(pIdx);
                        const target = e.target as HTMLElement;
                        const cell = target.closest('td, th') as HTMLTableCellElement | null;
                        const table = target.closest('table') as HTMLTableElement | null;
                        const row = target.closest('tr') as HTMLTableRowElement | null;
                        if (table) {
                          lastTargetedTableRef.current = table;
                          lastTargetedRowRef.current = row;
                          lastTargetedCellRef.current = cell;
                          lastTargetedPageIdxRef.current = pIdx;
                        }
                      }}
                      onKeyDown={(e) => {
                        // Allow navigation, deletion, shortcuts, undo/redo, copy/cut
                        const isNavOrControlKey = (
                          e.key === 'Backspace' ||
                          e.key === 'Delete' ||
                          e.key === 'ArrowUp' ||
                          e.key === 'ArrowDown' ||
                          e.key === 'ArrowLeft' ||
                          e.key === 'ArrowRight' ||
                          e.key === 'Home' ||
                          e.key === 'End' ||
                          e.key === 'PageUp' ||
                          e.key === 'PageDown' ||
                          e.key === 'Escape' ||
                          e.key === 'Tab' ||
                          e.ctrlKey ||
                          e.metaKey ||
                          e.altKey
                        );

                        // Normal keyboard navigation and shortcuts
                      }}
                      onBeforeInput={() => {
                        // Never block any input
                      }}
                      onInput={(e) => {
                        const el = e.currentTarget;
                        const scrollH = el.scrollHeight;
                        const clientH = el.clientHeight;

                        // If massive text was inserted directly via mobile IME / Gboard / clipboard without onPaste
                        if (scrollH > clientH + 30) {
                          const text = el.innerText || el.textContent || '';
                          if (text.length > 120) {
                            handlePastedTextWithSmartPagination(pIdx, text);
                            return;
                          }
                        }

                        handlePageContentChange(pIdx, el.innerHTML);
                      }}
                      onPaste={async (e) => {
                        const items = e.clipboardData?.items;
                        if (items) {
                          for (let i = 0; i < items.length; i++) {
                            if (items[i].type.startsWith('image/')) {
                              e.preventDefault();
                              const blob = items[i].getAsFile();
                              if (blob) {
                                try {
                                  const optUrl = await optimizeImageForDocument(blob);
                                  const imgHtml = `<div style="text-align: center; margin: 16px auto; max-width: 100%; box-sizing: border-box;"><img src="${optUrl}" style="max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); display: inline-block;" /></div><p><br></p>`;
                                  execEditorCommand('insertHTML', imgHtml);
                                } catch (imgErr) {
                                  console.error('Failed to paste image', imgErr);
                                }
                              }
                              return;
                            }
                          }
                        }

                        // Seamless Silent Auto-Pagination for pasted text
                        let pastedText = e.clipboardData?.getData('text/plain') || e.clipboardData?.getData('text') || '';
                        if (!pastedText && e.clipboardData?.getData('text/html')) {
                          try {
                            const rawHtml = e.clipboardData.getData('text/html');
                            const parser = new DOMParser();
                            const doc = parser.parseFromString(rawHtml, 'text/html');
                            pastedText = doc.body.textContent || '';
                          } catch {}
                        }

                        if (pastedText && pastedText.trim().length > 0) {
                          e.preventDefault();
                          await handlePastedTextWithSmartPagination(pIdx, pastedText);
                          return;
                        }
                      }}
                      onBlur={(e) => {
                        handlePageContentChange(pIdx, e.currentTarget.innerHTML);
                        pushHistorySnapshot();
                        if (activeDocRef.current) {
                          saveCreatedDoc(activeDocRef.current);
                        }
                      }}
                      style={{
                        padding: `${activeDoc.marginsMm * 3.5}px`,
                        fontFamily: activeDoc.fontFamily,
                        height: '100%',
                        maxHeight: '100%',
                        overflow: 'hidden',
                        overflowY: 'hidden',
                        boxSizing: 'border-box',
                        outline: 'none',
                        textAlign: isRtl ? 'right' : 'left',
                        wordBreak: 'break-word',
                        overflowWrap: 'break-word',
                        color: pageTextColor
                      }}
                      className="w-full h-full selection:bg-brand-500/30 pdf-editor-page"
                    ></div>

                    {/* Unmerge Mode Merged Cells Overlay Badges */}
                    {isUnmergeMode && pIdx === activePageIndex && mergedCellsList.length > 0 && (
                      <div className="absolute inset-0 pointer-events-none z-30">
                        {mergedCellsList.map((item, mIdx) => {
                          const totalCols = item.colSpan || 1;
                          const totalRows = item.rowSpan || 1;
                          const totalSubCells = totalCols * totalRows;

                          const subWidth = item.width / totalCols;
                          const subHeight = item.height / totalRows;

                          const subItems = Array.from({ length: totalSubCells }, (_, idx) => {
                            const r = Math.floor(idx / totalCols);
                            const c = idx % totalCols;
                            const num = idx + 1;

                            // In RTL, column 0 is at the right side
                            const colOffset = isRtl ? (totalCols - 1 - c) : c;
                            const subLeft = item.left + colOffset * subWidth;
                            const subTop = item.top + r * subHeight;

                            return { num, subLeft, subTop };
                          });

                          return (
                            <React.Fragment key={`merged_overlay_group_${mIdx}`}>
                              {subItems.map(({ num, subLeft, subTop }) => (
                                <div
                                  key={`merged_subcell_${mIdx}_${num}`}
                                  style={{
                                    position: 'absolute',
                                    top: `${subTop}px`,
                                    left: `${subLeft}px`,
                                    width: `${subWidth}px`,
                                    height: `${subHeight}px`,
                                  }}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    unmergeTableCell(item.element, activePageIndex, num);
                                  }}
                                  className="pointer-events-auto flex items-center justify-center bg-red-500/20 border border-dashed border-red-500 rounded-sm hover:bg-red-500/35 transition cursor-pointer group"
                                  title={lang === 'ar' ? `فصل المربع رقم ${num} عن الدمج` : `Detach cell ${num}`}
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      unmergeTableCell(item.element, activePageIndex, num);
                                    }}
                                    className="w-5 h-5 sm:w-6 sm:h-6 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-extrabold text-[11px] sm:text-xs rounded-full shadow-md flex items-center justify-center shrink-0 border border-red-300 transition cursor-pointer pointer-events-auto"
                                  >
                                    {num}
                                  </button>
                                </div>
                              ))}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    )}

                    {/* Drawing Layer Overlay Canvas */}
                    <canvas
                      width={Math.floor(pageW * 2)}
                      height={Math.floor(pageH * 2)}
                      ref={(el) => { canvasRefs.current[pIdx] = el; }}
                      onMouseDown={(e) => startDrawingMouse(e, pIdx)}
                      onMouseMove={(e) => drawMouse(e, pIdx)}
                      onMouseUp={() => stopDrawing(pIdx)}
                      onMouseLeave={() => stopDrawing(pIdx)}
                      onTouchStart={(e) => startDrawingTouch(e, pIdx)}
                      onTouchMove={(e) => drawTouch(e, pIdx)}
                      onTouchEnd={() => stopDrawing(pIdx)}
                      onTouchCancel={() => stopDrawing(pIdx)}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        pointerEvents: drawingMode ? 'auto' : 'none',
                        cursor: drawingMode ? 'crosshair' : 'default',
                        touchAction: drawingMode ? 'none' : 'auto'
                      }}
                      className="z-10"
                    ></canvas>

                    {/* Page Content Overflow Warning Badge */}
                    {overflowingPages[pIdx] && (
                      <div 
                        data-html2canvas-ignore="true"
                        className="absolute bottom-0 inset-x-0 bg-amber-600/95 text-white px-3 py-1.5 flex items-center justify-between z-30 shadow-lg border-t border-amber-500 text-xs font-sans"
                        dir={isRtl ? 'rtl' : 'ltr'}
                      >
                        <div className="flex items-center gap-1.5 font-bold">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-200" />
                          <span className="text-[11px] leading-tight">
                            {lang === 'ar' 
                              ? 'المحتوى يتجاوز طول الصفحة' 
                              : 'Content exceeds paper height'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAutoDistributePage(pIdx);
                          }}
                          className="px-2 py-0.5 bg-white hover:bg-stone-100 text-amber-900 rounded font-bold text-[10px] flex items-center gap-1 shadow-xs transition active:scale-95 cursor-pointer shrink-0"
                          title={lang === 'ar' ? 'توزيع المحتوى الزائد على صفحة جديدة تلقائياً' : 'Auto-split content to new page'}
                        >
                          <Split className="w-3 h-3 text-amber-700" />
                          <span>{lang === 'ar' ? 'نقل لصفحة جديدة' : 'Move to new page'}</span>
                        </button>
                      </div>
                    )}

                  </div>
                  {/* Page Footer Badge Outside */}
                  <div className="absolute -bottom-7 left-2 text-sm text-stone-500 dark:text-stone-400 font-bold font-mono select-none pointer-events-none">
                    {pIdx + 1} / {activeDoc.pages.length}
                  </div>
                </div>
              );
            })}
            </div>


          </div>
        </div>
      )}

      {/* MODAL: CLEAR DRAWING CONFIRMATION */}
      {showClearConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 backdrop-blur-xs p-4" onClick={() => setShowClearConfirmModal(false)}>
          <div 
            className={`w-full max-w-sm rounded-2xl border p-5 shadow-2xl relative animate-scale-in ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
            }`} 
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Eraser className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                  {lang === 'ar' ? 'تأكيد مسح الرسم' : 'Confirm Clear Drawing'}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  {lang === 'ar' 
                    ? `هل أنت متأكد من مسح جميع الرسومات والتلوين في الصفحة ${activePageIndex + 1}؟` 
                    : `Are you sure you want to clear all drawings on page ${activePageIndex + 1}?`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-200 dark:border-stone-800">
              <button
                type="button"
                onClick={() => setShowClearConfirmModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
              >
                {lang === 'ar' ? 'تراجع' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearCanvas(activePageIndex);
                  setShowClearConfirmModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition cursor-pointer flex items-center gap-1.5 active:scale-95"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'مسح' : 'Clear'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: ADVANCED TABLE CREATOR TOOL */}
      {showTableModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 backdrop-blur-xs p-4" onClick={() => setShowTableModal(false)}>
          <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl relative animate-fade-in ${
            theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
          }`} onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="flex items-center justify-between mb-4 border-b pb-3 border-stone-200 dark:border-stone-800">
              <h3 className="text-base font-bold flex items-center gap-2">
                <TableIcon className="w-5 h-5 text-brand-500" />
                <span>{lang === 'ar' ? 'أداة إنشاء جدول مخصص' : 'Custom Table Creator'}</span>
              </h3>
              <button onClick={() => setShowTableModal(false)} className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition text-stone-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {/* Cell Shape Selector (شكل الخلايا) */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-stone-400 uppercase">{lang === 'ar' ? 'شكل الخلايا:' : 'Cell Shape:'}</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTableCellShape('square')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
                      tableCellShape === 'square'
                        ? 'bg-brand-500/10 border-brand-500 text-brand-500'
                        : 'border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    <Square className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'مربعات (15×15 مم)' : 'Squares'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTableCellShape('rectangle')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-2 ${
                      tableCellShape === 'rectangle'
                        ? 'bg-brand-500/10 border-brand-500 text-brand-500'
                        : 'border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'مستطيلات (25×12 مم)' : 'Rectangles'}</span>
                  </button>
                </div>
              </div>

              {/* Dynamic Page Capacity Suggestion */}
              {activeDoc && (() => {
                const { usableW, usableH } = getPageUsableDimensions(activeDoc);
                const cellW = tableCellShape === 'square' ? 15 : 25;
                const cellH = tableCellShape === 'square' ? 15 : 12;
                const sugR = Math.max(1, Math.floor(usableH / cellH));
                const sugC = Math.max(1, Math.floor(usableW / cellW));
                return (
                  <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/30 text-xs text-brand-600 dark:text-brand-300 flex items-center justify-between">
                    <span className="font-bold">{lang === 'ar' ? 'أفضل مقاس متناسق مع الصفحة الحالية:' : 'Optimal for current page:'}</span>
                    <span className="font-mono font-bold bg-brand-500 text-white px-2 py-0.5 rounded-lg">
                      {sugR} {lang === 'ar' ? 'صف' : 'rows'} × {sugC} {lang === 'ar' ? 'عمود' : 'cols'}
                    </span>
                  </div>
                );
              })()}

              {/* Rows Input (كم مربع طولي) */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-stone-500 dark:text-stone-400">
                  {lang === 'ar' ? 'كم مربع طولي (عدد الصفوف):' : 'Number of Rows:'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="150"
                  value={tableRows}
                  onChange={(e) => setTableRows(Math.max(1, Number(e.target.value)))}
                  className={`p-2.5 border rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                    theme === 'dark' ? 'bg-stone-950 border-stone-800 text-white' : 'bg-stone-50 border-stone-200 text-stone-800'
                  }`}
                />
              </div>

              {/* Columns Input with Hidden Boundary Enforcement (كم مربع عرضي) */}
              {activeDoc && (() => {
                const { usableW } = getPageUsableDimensions(activeDoc);
                const minW = tableCellShape === 'square' ? 10 : 15;
                const maxAllowedCols = Math.max(1, Math.floor(usableW / minW));
                return (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-stone-500 dark:text-stone-400">
                        {lang === 'ar' ? 'كم مربع عرضي (عدد الأعمدة):' : 'Number of Columns:'}
                      </label>
                      <span className="text-[11px] text-stone-400 font-mono">
                        ({lang === 'ar' ? `الحد الأقصى للعرض: ${maxAllowedCols}` : `Max: ${maxAllowedCols}`})
                      </span>
                    </div>
                    <input
                      type="number"
                      min="1"
                      max={maxAllowedCols}
                      value={tableCols}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTableCols(Math.min(maxAllowedCols, Math.max(1, val)));
                      }}
                      className={`p-2.5 border rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                        theme === 'dark' ? 'bg-stone-950 border-stone-800 text-white' : 'bg-stone-50 border-stone-200 text-stone-800'
                      }`}
                    />
                  </div>
                );
              })()}

              {/* Action Buttons */}
              <div className="flex justify-end gap-2.5 mt-2 pt-3 border-t border-stone-200 dark:border-stone-800">
                <button
                  onClick={() => setShowTableModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-300 transition"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  onClick={handleInsertTable}
                  className="px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'إنشاء وإدراج الجدول' : 'Build & Insert'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1.5: OVERFLOW WARNING DIALOG */}
      {showOverflowWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/85 backdrop-blur-xs p-4 animate-fade-in" onClick={() => setShowOverflowWarning(false)}>
          <div className={`w-full max-w-sm rounded-2xl border p-6 shadow-2xl relative animate-scale-up ${
            theme === 'dark' ? 'bg-stone-900 border-amber-500/40 text-stone-100' : 'bg-white border-amber-500/50 text-stone-800'
          }`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-500">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold">
                {lang === 'ar' ? 'تنبيه: أبعاد الجدول تتجاوز الصفحة' : 'Table Dimensions Overflow'}
              </h3>
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed mb-4">
              {overflowInfo.isWider && overflowInfo.isTaller
                ? (lang === 'ar' ? 'الجدول المحدد أطول وأعرض من الصفحة الحالية معاً.' : 'The table is both longer and wider than the current page.')
                : overflowInfo.isTaller
                ? (lang === 'ar' ? 'الجدول المحدد أطول من ارتفاع الصفحة الحالية.' : 'The table is longer than the current page height.')
                : (lang === 'ar' ? 'الجدول المحدد أعرض من عرض الصفحة الحالية.' : 'The table is wider than the current page width.')}
              <br />
              <span className="font-bold text-amber-600 dark:text-amber-400 mt-1 block">
                {lang === 'ar' ? 'هل تريد إعادة تحديد الأبعاد أم الإكمال وتقسيم الجدول على صفحات؟' : 'Would you like to re-select dimensions or continue and split across pages?'}
              </span>
            </p>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-200 dark:border-stone-800">
              <button
                onClick={() => setShowOverflowWarning(false)}
                className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-bold transition"
              >
                {lang === 'ar' ? 'إعادة التحديد' : 'Re-select'}
              </button>
              <button
                onClick={() => {
                  setShowOverflowWarning(false);
                  setShowTableModal(false);
                  executeInsertTable(tableRows, tableCols, tableCellShape, tableBorderThickness, activeTextColor);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-md transition"
              >
                {lang === 'ar' ? 'الإكمال (تقسيم الجدول)' : 'Continue (Split Table)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: ISLAMIC & OFFICIAL SYMBOLS */}
      {showSymbolModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 backdrop-blur-xs p-4" onClick={() => setShowSymbolModal(false)}>
          <div className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl relative animate-fade-in ${
            theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
          }`} onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-500" />
              <span>{lang === 'ar' ? 'اختر رمزاً أو زخرفة رسمية' : 'Symbols & Stamps'}</span>
            </h3>

            <div className="grid grid-cols-4 gap-2 max-h-64 overflow-y-auto p-1">
              {[
                'صلى الله عليه وآله وسلم', 'ﷻ', '﴿', '﴾', 'ﷲ', 'رضي الله عنه', 'رحمه الله', '﷽',
                '★', '✦', '✧', '❖', '◈', '◇', '◆', '◊', '☎', '✉', '✂', '✒', '✓', '✕', '§', '¶', '©', '®', '™', '€', '$', '£', '¥', '﷼'
              ].map((sym, idx) => (
                <button
                  key={idx}
                  onClick={() => handleInsertSymbol(sym)}
                  className={`p-3 border rounded-xl hover:bg-brand-500 hover:text-white transition font-bold flex items-center justify-center text-center ${sym.length > 5 ? 'col-span-2' : ''}`}
                >
                  {sym === 'صلى الله عليه وآله وسلم' ? (
                    (() => {
                      const isDarkPaper = activeDoc 
                        ? (activeDoc.paperColorType === 'black' || activeDoc.pages?.[activePageIndex]?.backgroundColor === '#121212')
                        : (docPaperColorType === 'black');
                      return (
                        <div className={`p-1 rounded-lg flex items-center justify-center ${isDarkPaper ? 'bg-stone-900' : 'bg-transparent'}`}>
                          <img 
                            src={isDarkPaper ? ISLAMIC_SEAL_SVG_WHITE : ISLAMIC_SEAL_SVG_BLACK} 
                            alt="صلى الله عليه وآله وسلم" 
                            className="h-10 w-auto object-contain" 
                          />
                        </div>
                      );
                    })()
                  ) : sym === 'رضي الله عنه' ? (
                    <span className="flex flex-col items-center justify-center text-[0.65em] leading-[1.2] font-bold">
                      <span className="-mb-[0.2em]">رضي الله</span>
                      <span>عنه</span>
                    </span>
                  ) : sym === 'رحمه الله' ? (
                    <span className="flex flex-col items-center justify-center text-[0.65em] leading-[1.2] font-bold">
                      <span className="-mb-[0.2em]">رحمه</span>
                      <span>الله</span>
                    </span>
                  ) : (
                    <span className="text-base">{sym}</span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex justify-end mt-4">
              <button onClick={() => setShowSymbolModal(false)} className="px-4 py-2 rounded-xl text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800">{lang === 'ar' ? 'إغلاق' : 'Close'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 animate-fade-in">
          <div className="bg-stone-900 text-white px-4 py-2 rounded-full text-sm font-semibold shadow-xl border border-stone-700 text-center">
            {toastMessage}
          </div>
        </div>
      )}
      
      {/* MODAL 3: DELETE PAGE CONFIRMATION */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 backdrop-blur-xs p-4" onClick={() => !isCuttingPageAnimation && setShowDeleteConfirm(false)}>
          <div className={`w-full max-w-sm rounded-2xl p-6 shadow-2xl animate-scale-up ${theme === 'dark' ? 'bg-stone-900 border border-stone-800' : 'bg-white'}`} onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4 text-stone-800 dark:text-stone-100">
              <div className="p-2.5 bg-stone-100 dark:bg-stone-800 rounded-xl flex items-center justify-center border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300">
                <PdfCutDeleteIcon isCutting={false} size={22} />
              </div>
              <h3 className={`text-base font-bold ${theme === 'dark' ? 'text-stone-100' : 'text-stone-800'}`}>
                {lang === 'ar' ? 'تأكيد حذف الصفحات' : 'Confirm Page Deletion'}
              </h3>
            </div>
            <p className={`text-xs mb-6 leading-relaxed ${theme === 'dark' ? 'text-stone-400' : 'text-stone-500'}`}>
              {selectedPagesToDelete.length > 0
                ? (lang === 'ar' 
                    ? `هل أنت متأكد من حذف الصفحات المحددة (عدد ${selectedPagesToDelete.length})؟ لا يمكن التراجع عن هذا الإجراء.` 
                    : `Are you sure you want to delete the selected pages (${selectedPagesToDelete.length})? This action cannot be undone.`)
                : (lang === 'ar' 
                    ? 'هل أنت متأكد أنك تريد حذف هذه الصفحة؟ لا يمكن التراجع عن هذا الإجراء.' 
                    : 'Are you sure you want to delete this page? This action cannot be undone.')}
            </p>
            <div className="flex justify-end gap-3">
              <button 
                disabled={isCuttingPageAnimation}
                onClick={() => setShowDeleteConfirm(false)} 
                className="px-4 py-2 rounded-xl text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer disabled:opacity-50"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button 
                disabled={isCuttingPageAnimation}
                onClick={() => {
                  if (selectedPagesToDelete.length > 0) {
                    handleExecuteMultiPageDelete();
                  } else {
                    handleDeletePage(activePageIndex);
                  }
                }} 
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-stone-800 hover:bg-stone-900 dark:bg-stone-700 dark:hover:bg-stone-600 text-white shadow-sm transition flex items-center gap-2 cursor-pointer disabled:opacity-75"
              >
                <PdfCutDeleteIcon isCutting={isCuttingPageAnimation} size={16} />
                <span>
                  {isCuttingPageAnimation 
                    ? (lang === 'ar' ? 'جارٍ الحذف...' : 'Deleting...') 
                    : (lang === 'ar' ? 'تأكيد الحذف' : 'Confirm Delete')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL 4: EXPORT / NUMBERING TRANSFER LOADING */}
      {isExporting && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-[9999] flex flex-col items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 rounded-2xl p-6 max-w-sm w-full text-center shadow-2xl border border-stone-200 dark:border-stone-800 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-12 h-12 rounded-full bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400 mx-auto mb-4 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
            <h3 className="text-base font-bold text-stone-900 dark:text-white mb-2">
              {lang === 'ar' ? 'معالجة المستند محلياً' : 'Local Processing'}
            </h3>
            <p className="text-xs font-semibold text-brand-600 dark:text-brand-400 mb-2">
              {exportStatusText}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              {lang === 'ar' 
                ? 'يتم تحويل وتجهيز المستند محلياً على جهازك بسرعة وأمان مباشرة دون الحاجة للإنترنت.'
                : 'Converting and processing document locally on your device quickly and securely without internet.'}
            </p>
          </div>
        </div>
      )}
      {/* MODAL 5: DELETE DOCUMENT CONFIRMATION */}
      {docToDelete && (
        <div 
          className="fixed inset-0 bg-stone-950/75 backdrop-blur-xs z-[9999] flex items-center justify-center p-4 animate-fade-in"
          onClick={() => !isDeletingDocAnimation && setDocToDelete(null)}
        >
          <div 
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-5 relative ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 flex items-center justify-center shrink-0 text-stone-700 dark:text-stone-300">
                <PdfCutDeleteIcon isCutting={false} size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold mb-1">
                  {lang === 'ar' ? 'حذف المستند' : 'Delete Document'}
                </h3>
                <p className="text-xs font-semibold text-brand-600 dark:text-brand-400">
                  {docToDelete.title}
                </p>
              </div>
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              {lang === 'ar'
                ? 'هل أنت متأكد من حذف هذا المستند نهائياً؟ لن تتمكن من استعادته بعد الحذف.'
                : 'Are you sure you want to delete this document permanently?'}
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeletingDocAnimation}
                onClick={() => setDocToDelete(null)}
                className="px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-bold text-stone-600 dark:text-stone-300 transition cursor-pointer disabled:opacity-50"
              >
                {lang === 'ar' ? 'تراجع' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isDeletingDocAnimation}
                onClick={async () => {
                  setIsDeletingDocAnimation(true);
                  setTimeout(async () => {
                    try {
                      await moveToTrashFromCreator(docToDelete);
                    } catch (trashErr) {
                      console.warn('Failed to move to trash:', trashErr);
                    }
                    await deleteCreatedDoc(docToDelete.id);
                    loadSavedDocuments();
                    if (activeDoc?.id === docToDelete.id) {
                      setActiveDoc(null);
                      setViewMode('dashboard');
                    }
                    setIsDeletingDocAnimation(false);
                    setDocToDelete(null);
                  }, 700);
                }}
                className="px-5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-900 dark:bg-stone-700 dark:hover:bg-stone-600 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-2 disabled:opacity-75"
              >
                <PdfCutDeleteIcon isCutting={isDeletingDocAnimation} size={16} />
                <span>
                  {isDeletingDocAnimation 
                    ? (lang === 'ar' ? 'جارٍ الحذف...' : 'Deleting...') 
                    : (lang === 'ar' ? 'تأكيد الحذف' : 'Delete')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Document Modal */}
      {docToRename && (
        <div 
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setDocToRename(null)}
        >
          <div 
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-5 relative ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-stone-800 text-brand-500 flex items-center justify-center shrink-0">
                <Edit3 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold mb-1">
                  {lang === 'ar' ? 'تغيير اسم المستند' : 'Rename Document'}
                </h3>
                <p className="text-xs text-stone-400">
                  {lang === 'ar' ? 'أدخل الاسـم الجديد للمستند المحفوظ:' : 'Enter a new title for this saved document:'}
                </p>
              </div>
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              if (newTitleInput.trim() && docToRename) {
                const updated = { ...docToRename, title: newTitleInput.trim(), updatedAt: Date.now() };
                await saveCreatedDoc(updated);
                loadSavedDocuments();
                if (activeDoc?.id === docToRename.id) {
                  setActiveDoc(updated);
                }
              }
              setDocToRename(null);
            }}>
              <input
                type="text"
                value={newTitleInput}
                onChange={(e) => setNewTitleInput(e.target.value)}
                className={`w-full px-4 py-2.5 rounded-xl border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${
                  theme === 'dark' ? 'bg-stone-800 border-stone-700 text-white' : 'bg-stone-50 border-stone-300 text-stone-900'
                }`}
                placeholder={lang === 'ar' ? 'عنوان المستند...' : 'Document title...'}
                autoFocus
              />

              <div className="flex items-center justify-end gap-3 pt-5">
                <button
                  type="button"
                  onClick={() => setDocToRename(null)}
                  className="px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-bold text-stone-600 dark:text-stone-300 transition cursor-pointer"
                >
                  {lang === 'ar' ? 'تراجع' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  {lang === 'ar' ? 'حفظ الاسم' : 'Save Title'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Font Application Choice Modal (شاشة هادئة وبسيطة لتحديد كيفية تطبيق الخط) */}
      {fontChoiceModal && (
        <div 
          className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={handleCancelFontChoice}
        >
          <div 
            className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4 relative ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-stone-200 text-stone-800'
            }`}
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b pb-3 border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-brand-500/10 text-brand-500 flex items-center justify-center shrink-0 border border-brand-500/20">
                  <Type className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold">
                    {lang === 'ar' ? 'كيف تريد تطبيق الخط؟' : 'How would you like to apply the font?'}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    <span>{lang === 'ar' ? 'الخط المختار:' : 'Selected font:'}</span>
                    <span 
                      className="font-bold text-brand-600 dark:text-brand-400 px-1.5 py-0.5 bg-brand-50 dark:bg-brand-950/40 rounded-md"
                      style={{ fontFamily: fontChoiceModal.targetFontFamily }}
                    >
                      {isRtl ? fontChoiceModal.fontDef.nameAr : fontChoiceModal.fontDef.nameEn}
                    </span>
                  </div>
                </div>
              </div>
              <button 
                type="button"
                onClick={handleCancelFontChoice} 
                className="p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 transition cursor-pointer"
                title={lang === 'ar' ? 'إغلاق' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Choices */}
            <div className="flex flex-col gap-2.5 pt-1">
              {/* Option 1: Apply to all text matching language */}
              <button
                type="button"
                onClick={handleApplyFontToAllText}
                className={`w-full p-3.5 rounded-2xl border text-start transition-all cursor-pointer group flex items-start gap-3.5 ${
                  theme === 'dark'
                    ? 'border-stone-800 bg-stone-800/60 hover:border-brand-500 hover:bg-stone-800'
                    : 'border-stone-200 bg-stone-50 hover:border-brand-500 hover:bg-brand-50/40'
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5 group-hover:scale-105 transition-transform">
                  <CheckCheck className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-1 flex items-center justify-between">
                    <span>{lang === 'ar' ? 'التطبيق على كل الكلام' : 'Apply to all text'}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-400 font-semibold">
                      {lang === 'ar' ? 'لكامل المستند' : 'All document'}
                    </span>
                  </h4>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    {lang === 'ar' 
                      ? 'تغيير جميع النصوص السابقة المطابقة للغة هذا الخط (مثل النصوص العربية) في جميع صفحات المستند.'
                      : 'Change all previous text matching this font’s language across all pages.'}
                  </p>
                </div>
              </button>

              {/* Option 2: Apply to upcoming text only */}
              <button
                type="button"
                onClick={handleApplyFontToUpcomingOnly}
                className={`w-full p-3.5 rounded-2xl border text-start transition-all cursor-pointer group flex items-start gap-3.5 ${
                  theme === 'dark'
                    ? 'border-stone-800 bg-stone-800/60 hover:border-brand-500 hover:bg-stone-800'
                    : 'border-stone-200 bg-stone-50 hover:border-brand-500 hover:bg-brand-50/40'
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 group-hover:bg-brand-500 group-hover:text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5 group-hover:scale-105 transition-all">
                  <PenLine className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-1 flex items-center justify-between">
                    <span>{lang === 'ar' ? 'التطبيق على الكلام القادم فقط' : 'Apply to upcoming text only'}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-200 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-semibold">
                      {lang === 'ar' ? 'للكتابة الجديدة' : 'New text only'}
                    </span>
                  </h4>
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    {lang === 'ar'
                      ? 'الحفاظ على الخطوط الحالية للنصوص السابقة كما هي، وتطبيق الخط الجديد على ما ستكتبه بعد الآن.'
                      : 'Keep current fonts for all previous text, and use this new font for future typing.'}
                  </p>
                </div>
              </button>
            </div>

            {/* Footer / Cancel */}
            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={handleCancelFontChoice}
                className="px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-bold text-stone-600 dark:text-stone-300 transition cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MusnadPDF Dedicated Typography & Font Picker Modal (قائمة خطوط مخصصة بطابع MusnadPDF الأصيل مع معاينة برسم الخط الحقيقي) */}
      {isFontPickerOpen && (
        <div 
          className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-fade-in"
          onClick={() => setIsFontPickerOpen(false)}
        >
          <div 
            className={`w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden relative ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-stone-200 text-stone-800'
            }`}
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3 bg-stone-50/50 dark:bg-stone-900/50">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-brand-500/10 text-brand-500 flex items-center justify-center shrink-0 border border-brand-500/20 shadow-xs">
                  <Type className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold">
                    {lang === 'ar' ? 'أنواع الخطوط العربية والطباعة' : 'Typography & Font Styles'}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {lang === 'ar' 
                      ? 'اختر الخط المطلوب لمعاينته وتطبيقه برسمه الحقيقي والأصيل' 
                      : 'Choose your desired font with authentic rendering and live preview'}
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setIsFontPickerOpen(false)}
                className="p-2 rounded-xl hover:bg-stone-200 dark:hover:bg-stone-800 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition cursor-pointer"
                title={lang === 'ar' ? 'إغلاق' : 'Close'}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="p-3 sm:px-5 sm:py-3 border-b border-stone-100 dark:border-stone-800/80 bg-stone-50/30 dark:bg-stone-900/30 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              {/* Category Filter Tabs */}
              <div className="flex items-center gap-1.5 p-1 bg-stone-200/60 dark:bg-stone-800/60 rounded-xl">
                <button
                  type="button"
                  onClick={() => setFontCategoryFilter('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    fontCategoryFilter === 'all'
                      ? 'bg-white dark:bg-stone-900 text-brand-600 dark:text-brand-400 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  {lang === 'ar' ? 'الكل' : 'All'}
                </button>
                <button
                  type="button"
                  onClick={() => setFontCategoryFilter('arabic')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    fontCategoryFilter === 'arabic'
                      ? 'bg-white dark:bg-stone-900 text-brand-600 dark:text-brand-400 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  {lang === 'ar' ? 'خطوط عربية وتراثية' : 'Arabic & Historic'}
                </button>
                <button
                  type="button"
                  onClick={() => setFontCategoryFilter('latin')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    fontCategoryFilter === 'latin'
                      ? 'bg-white dark:bg-stone-900 text-brand-600 dark:text-brand-400 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100'
                  }`}
                >
                  {lang === 'ar' ? 'خطوط لاتينية' : 'Latin'}
                </button>
              </div>

              {/* Search Box */}
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 ltr:left-3 rtl:right-3 text-stone-400 pointer-events-none" />
                <input
                  type="text"
                  value={fontSearchQuery}
                  onChange={(e) => setFontSearchQuery(e.target.value)}
                  placeholder={lang === 'ar' ? 'بحث عن خط (الرقعة، النسخ، الكوفي...)' : 'Search fonts...'}
                  className={`w-full text-xs font-semibold py-1.5 ltr:pl-8 ltr:pr-7 rtl:pr-8 rtl:pl-7 rounded-xl border focus:outline-none focus:ring-2 focus:ring-brand-500/30 transition ${
                    theme === 'dark' 
                      ? 'bg-stone-800/80 border-stone-700 text-white placeholder-stone-500' 
                      : 'bg-white border-stone-200 text-stone-900 placeholder-stone-400'
                  }`}
                />
                {fontSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setFontSearchQuery('')}
                    className="absolute top-1/2 -translate-y-1/2 ltr:right-2.5 rtl:left-2.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Font Cards Grid */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 scrollbar-thin">
              {(() => {
                const filtered = availableFonts.filter((f) => {
                  const matchesCat = 
                    fontCategoryFilter === 'all' || 
                    (fontCategoryFilter === 'arabic' && f.category === 'arabic') ||
                    (fontCategoryFilter === 'latin' && f.category === 'latin');
                  
                  const query = fontSearchQuery.trim().toLowerCase();
                  const matchesQuery = 
                    !query || 
                    f.nameAr.toLowerCase().includes(query) || 
                    f.nameEn.toLowerCase().includes(query) ||
                    f.fontFamily.toLowerCase().includes(query);

                  return matchesCat && matchesQuery;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="py-12 text-center text-stone-400 flex flex-col items-center justify-center gap-2">
                      <Type className="w-8 h-8 opacity-40" />
                      <p className="text-sm font-semibold">
                        {lang === 'ar' ? 'لم يتم العثور على خطوط تطابق البحث' : 'No fonts matched your search'}
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filtered.map((f) => {
                      const isSelected = docFontFamily === f.fontFamily;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            // First close the picker modal
                            setIsFontPickerOpen(false);
                            // Then trigger font change
                            handleFontSelectChange(f.fontFamily);
                          }}
                          className={`p-3.5 rounded-2xl border text-start transition-all cursor-pointer group flex flex-col justify-between gap-2.5 relative overflow-hidden text-right rtl:text-right ltr:text-left ${
                            isSelected
                              ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/30 ring-2 ring-brand-500/20'
                              : theme === 'dark'
                              ? 'border-stone-800 bg-stone-800/40 hover:border-stone-600 hover:bg-stone-800'
                              : 'border-stone-200 bg-stone-50/70 hover:border-stone-300 hover:bg-stone-100/70'
                          }`}
                        >
                          {/* Card Top: Font Name rendered in its own typeface */}
                          <div className="flex items-center justify-between gap-2 w-full">
                            <span 
                              className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 transition-transform group-hover:scale-[1.01]"
                              style={{ fontFamily: f.fontFamily }}
                            >
                              {isRtl ? f.nameAr : f.nameEn}
                            </span>
                            {isSelected ? (
                              <span className="flex items-center gap-1 text-[11px] font-bold text-brand-600 dark:text-brand-400 bg-brand-100/80 dark:bg-brand-900/50 px-2 py-0.5 rounded-full shrink-0">
                                <Check className="w-3.5 h-3.5" />
                                <span>{lang === 'ar' ? 'المعتمد' : 'Active'}</span>
                              </span>
                            ) : (
                              <span className="text-[10px] px-2 py-0.5 rounded-md bg-stone-200/70 dark:bg-stone-800 text-stone-500 dark:text-stone-400 shrink-0 font-medium">
                                {f.category === 'arabic' ? (lang === 'ar' ? 'عربي' : 'Arabic') : (lang === 'ar' ? 'لاتيني' : 'Latin')}
                              </span>
                            )}
                          </div>

                          {/* Card Middle: Live Sample Text written in this exact font */}
                          <div 
                            className="p-2.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200/60 dark:border-stone-800/80 text-stone-800 dark:text-stone-200 shadow-2xs leading-relaxed text-center"
                            style={{ fontFamily: f.fontFamily }}
                          >
                            <p className="text-base sm:text-lg font-medium line-clamp-1">
                              {f.category === 'arabic' 
                                ? 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' 
                                : 'Good luck from God, so trust in him'}
                            </p>
                          </div>

                          {/* Card Bottom: Secondary subtext */}
                          <div className="flex items-center justify-between text-[10px] text-stone-400 font-mono">
                            <span className="truncate max-w-[150px]">{f.nameEn}</span>
                            <span className="text-[9px] uppercase tracking-wider">{f.id}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* Modal Bottom Actions */}
            <div className="p-3.5 sm:px-5 sm:py-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3 bg-stone-50/50 dark:bg-stone-900/50">
              {/* Custom Font File Upload Trigger */}
              <label 
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                  theme === 'dark'
                    ? 'border-stone-700 bg-stone-800 hover:bg-stone-700 text-stone-200'
                    : 'border-stone-200 bg-white hover:bg-stone-100 text-stone-700 shadow-2xs'
                }`}
                title={lang === 'ar' ? 'رفع وتثبيت ملف خط TTF أو WOFF من جهازك' : 'Upload custom font file'}
              >
                <input
                  type="file"
                  accept=".ttf,.woff,.woff2,.otf,font/ttf,font/otf,font/woff,font/woff2,application/octet-stream"
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    handleCustomFontUpload(e);
                    setIsFontPickerOpen(false);
                  }}
                  className="hidden"
                />
                <Upload className="w-3.5 h-3.5 text-brand-500" />
                <span>{lang === 'ar' ? 'رفع خط مخصص من جهازك' : 'Upload Custom Font'}</span>
              </label>

              <button
                type="button"
                onClick={() => setIsFontPickerOpen(false)}
                className="px-4 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-bold text-stone-600 dark:text-stone-300 transition cursor-pointer"
              >
                {lang === 'ar' ? 'إغلاق' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document Page Numbering Modal */}
      {activeDoc && (
        <DocumentNumberingModal
          isOpen={isNumberingModalOpen}
          onClose={() => setIsNumberingModalOpen(false)}
          document={activeDoc}
          onApply={handleApplyNumberingConfig}
          onRemove={handleRemoveNumberingConfig}
        />
      )}

      {/* Unsaved Changes Exit Confirmation Modal */}
      {showExitConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/50 backdrop-blur-xs animate-fade-in" onClick={() => setShowExitConfirmModal(false)}>
          <div
            className={`w-full max-w-sm rounded-xl border shadow-xl p-4 sm:p-5 flex flex-col gap-3.5 animate-scale-in text-center ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-stone-200 text-stone-900'
            }`}
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
          >
            {/* Modal Header */}
            <div className="flex flex-col items-center text-center gap-1">
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                {lang === 'ar' ? 'تعديلات غير محفوظة' : 'Unsaved Changes'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 max-w-xs">
                {lang === 'ar'
                  ? 'هل تريد حفظ التعديلات التي أجريتها قبل الخروج؟'
                  : 'Do you want to save your changes before leaving?'}
              </p>
            </div>

            {/* Actions: 3 Options placed horizontally in a single row */}
            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-stone-100 dark:border-stone-800">
              {/* Option 1: Save & Exit (حفظ وخروج) */}
              <button
                type="button"
                onClick={handleExitWithSave}
                className="px-2 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 active:scale-95 text-white font-bold text-xs shadow-xs transition cursor-pointer flex items-center justify-center gap-1"
                title={lang === 'ar' ? 'حفظ وخروج' : 'Save & Exit'}
              >
                <Save className="w-3 h-3" />
                <span className="truncate">{lang === 'ar' ? 'حفظ وخروج' : 'Save & Exit'}</span>
              </button>

              {/* Option 2: Exit without Save (خروج دون حفظ) */}
              <button
                type="button"
                onClick={handleExitWithoutSave}
                className="px-2 py-2 rounded-lg bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 font-bold text-xs transition cursor-pointer flex items-center justify-center text-center"
                title={lang === 'ar' ? 'خروج دون حفظ' : 'Exit Without Saving'}
              >
                <span className="truncate">{lang === 'ar' ? 'دون حفظ' : 'Discard'}</span>
              </button>

              {/* Option 3: Cancel / Back (تراجع) */}
              <button
                type="button"
                onClick={() => setShowExitConfirmModal(false)}
                className="px-2 py-2 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-400 font-bold text-xs transition cursor-pointer flex items-center justify-center text-center"
                title={lang === 'ar' ? 'تراجع' : 'Cancel'}
              >
                <span className="truncate">{lang === 'ar' ? 'تراجع' : 'Cancel'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}