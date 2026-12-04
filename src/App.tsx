import React, { useState, useRef, useEffect } from 'react';

import MergePanel from './components/MergePanel';
import SplitPanel from './components/SplitPanel';
import CompressPanel from './components/CompressPanel';
import DecompressPanel from './components/DecompressPanel';
import AddNumberingPanel from './components/AddNumberingPanel';
import RemoveNumberingPanel from './components/RemoveNumberingPanel';
import ConvertToPdfPanel from './components/ConvertToPdfPanel';
import ConvertFromPdfPanel from './components/ConvertFromPdfPanel';
import ReorderPanel from './components/ReorderPanel';
import RemovePagesPanel from './components/RemovePagesPanel';
import AddSignaturePanel from './components/AddSignaturePanel';
import AddWatermarkPanel from './components/AddWatermarkPanel';
import ImageToPdfPanel from './components/ImageToPdfPanel';
import PdfToImagePanel from './components/PdfToImagePanel';
import ProtectPanel from './components/ProtectPanel';
import UnlockPanel from './components/UnlockPanel';
import RepairPanel from './components/RepairPanel';
import DestructPanel from './components/DestructPanel';
import EditPdfPanel from './components/EditPdfPanel';
import DetectModificationPanel from './components/DetectModificationPanel';
import ResizePdfPanel from './components/ResizePdfPanel';
import RotatePdfPanel from './components/RotatePdfPanel';
import CreatePdfPanel from './components/CreatePdfPanel';
import ComparePdfPanel from './components/ComparePdfPanel';
import PaperToPdfPanel from './components/PaperToPdfPanel';
import ContentProtectionPanel from './components/ContentProtectionPanel';
import TranslatePanel from './components/TranslatePanel';
import { SavedFilesModal } from './components/SavedFilesModal';
import { SettingsFullscreen } from './components/SettingsFullscreen';
import OnboardingTour from './components/OnboardingTour';
import { IsolatedErrorBoundary } from "./components/ErrorBoundary";
import { PdfCutDeleteIcon } from "./components/PdfCutDeleteIcon";
import { CreatePdfIcon } from "./components/CreatePdfIcon";
import InfoPagesView from './components/InfoPagesView';
import GuidesView from './components/GuidesView';
import FaqAccordion from './components/FaqAccordion';
import { getAllVaultFiles, getVaultFilesCount } from "./utils/savedFilesVault";
import { getSessionState, clearSessionState } from './utils/fileStorage';
import { useApp, Language, LanguageSetting, Theme } from './context/AppContext';
import {
  FAQS_CATALOG,
  INFO_PAGES_SEO,
  InfoPageId,
  getRouteSeoMetadata,
  getToolSeoById,
  resolveSeoRoute,
} from './data/seoCatalog';
import { GUIDES_HUB_SEO, SITE_LAST_UPDATED } from './data/guidesCatalog';
import { LANG_SEO_PACKS, buildPathWithLang, normalizeLangCode } from './data/i18nSeoStrings';
import { ToolId, ToolCategoryId, ToolDefinition } from './types/tools';
import DesktopAppView from './components/desktop/DesktopAppView';
import DesktopHeader from './components/desktop/DesktopHeader';
import DesktopSidebar from './components/desktop/DesktopSidebar';
import DesktopDropzone from './components/desktop/DesktopDropzone';
import DesktopToolsGrid from './components/desktop/DesktopToolsGrid';
import DesktopCommandPalette from './components/desktop/DesktopCommandPalette';
import DesktopStatusBar from './components/desktop/DesktopStatusBar';
import DesktopToolWorkspaceHeader from './components/desktop/DesktopToolWorkspaceHeader';
import DesktopKeyboardShortcutsModal from './components/desktop/DesktopKeyboardShortcutsModal';
import { 
  APP_TRANSLATIONS, 
  AppTranslationStrings, 
  LANG_DISPLAY_NAMES, 
  SUPPORTED_LANGUAGES_LIST, 
  LANGUAGE_SEARCH_ALIASES,
  getLanguageCountLabel,
  isRTL
} from './utils/appTranslations';
import { 
  Shield, 
  ArrowDownUp, 
  Scissors, 
  Minimize2, 
  Maximize2, 
  Hash, 
  Eraser, 
  FileUp, 
  FileOutput, 
  Layers, 
  Settings, 
  Heart, 
  X, 
  ArrowRight,
  ArrowLeft,
  Sun, 
  Moon,
  PenTool,
  Image as ImageIcon,
  Grid,
  Lock,
  Unlock,
  Wrench,
  Flame,
  Search,
  Edit3,
  Clock,
  RotateCw,
  FileText,
  Sparkles,
  Scale,
  FolderArchive,
  HardDrive,
  ChevronDown,
  Globe,
  AlertTriangle,
  Settings2,
  CheckCircle2,
  Info,
  ScanText,
  ShieldAlert,
  Languages
} from 'lucide-react';

export type { ToolId, ToolCategoryId, ToolDefinition };

export const VALID_TOOLS: ToolId[] = [
  'create_pdf', 
  'merge', 
  'split', 
  'compress', 
  'decompress', 
  'numbering', 
  'remove_numbering', 
  'convert_to_pdf', 
  'convert_from_pdf', 
  'reorder', 
  'remove_pages', 
  'signature', 
  'watermark', 
  'image_to_pdf', 
  'pdf_to_image', 
  'protect', 
  'unlock', 
  'repair', 
  'destruct', 
  'edit_pdf', 
  'detect_modification', 
  'resize_pdf', 
  'rotate_pdf', 
  'compare_pdf',
  'protect_content',
  'paper_to_pdf',
  'translate_pdf'
];

const TOOLS_LIST: ToolDefinition[] = [
  {
    id: 'create_pdf',
    titleKey: 'createPdfTitle',
    descKey: 'createPdfDesc',
    icon: CreatePdfIcon,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-create-pdf',
    category: 'create_edit'
  },
  {
    id: 'merge',
    titleKey: 'mergeTitle',
    descKey: 'mergeDesc',
    icon: ArrowDownUp,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-merge',
    category: 'organize'
  },
  {
    id: 'split',
    titleKey: 'splitTitle',
    descKey: 'splitDesc',
    icon: Scissors,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-split',
    category: 'organize'
  },
  {
    id: 'compress',
    titleKey: 'compressTitle',
    descKey: 'compressDesc',
    icon: Minimize2,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-compress',
    category: 'utilities'
  },
  {
    id: 'decompress',
    titleKey: 'decompressTitle',
    descKey: 'decompressDesc',
    icon: Maximize2,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-decompress',
    category: 'utilities'
  },
  {
    id: 'numbering',
    titleKey: 'numberingTitle',
    descKey: 'numberingDesc',
    icon: Hash,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-numbering',
    category: 'utilities'
  },
  {
    id: 'remove_numbering',
    titleKey: 'removeNumberingTitle',
    descKey: 'removeNumberingDesc',
    icon: Eraser,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-remove-numbering',
    category: 'utilities'
  },
  {
    id: 'convert_to_pdf',
    titleKey: 'convertToPdfTitle',
    descKey: 'convertToPdfDesc',
    icon: FileUp,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-convert-to-pdf',
    category: 'convert'
  },
  {
    id: 'convert_from_pdf',
    titleKey: 'convertFromPdfTitle',
    descKey: 'convertFromPdfDesc',
    icon: FileOutput,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-convert-from-pdf',
    category: 'convert'
  },
  {
    id: 'reorder',
    titleKey: 'reorderTitle',
    descKey: 'reorderDesc',
    icon: Layers,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-reorder',
    category: 'organize'
  },
  {
    id: 'remove_pages',
    titleKey: 'removePagesTitle',
    descKey: 'removePagesDesc',
    icon: PdfCutDeleteIcon,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-remove-pages',
    category: 'organize'
  },
  {
    id: 'signature',
    titleKey: 'signatureTitle',
    descKey: 'signatureDesc',
    icon: PenTool,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-signature',
    category: 'utilities'
  },
  {
    id: 'watermark',
    titleKey: 'watermarkTitle',
    descKey: 'watermarkDesc',
    icon: Sparkles,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-watermark',
    category: 'utilities'
  },
  {
    id: 'image_to_pdf',
    titleKey: 'imageToPdfTitle',
    descKey: 'imageToPdfDesc',
    icon: ImageIcon,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-image-to-pdf',
    category: 'convert'
  },
  {
    id: 'pdf_to_image',
    titleKey: 'pdfToImageTitle',
    descKey: 'pdfToImageDesc',
    icon: Grid,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-pdf-to-image',
    category: 'convert'
  },
  {
    id: 'protect',
    titleKey: 'protectTitle',
    descKey: 'protectDesc',
    icon: Lock,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-protect',
    category: 'security'
  },
  {
    id: 'unlock',
    titleKey: 'unlockTitle',
    descKey: 'unlockDesc',
    icon: Unlock,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-unlock',
    category: 'security'
  },
  {
    id: 'repair',
    titleKey: 'repairTitle',
    descKey: 'repairDesc',
    icon: Wrench,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-repair',
    category: 'security'
  },
  {
    id: 'destruct',
    titleKey: 'destructTitle',
    descKey: 'destructDesc',
    icon: Flame,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-destruct',
    category: 'security'
  },
  {
    id: 'edit_pdf',
    titleKey: 'editPdfTitle',
    descKey: 'editPdfDesc',
    icon: Edit3,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-edit-pdf',
    category: 'create_edit'
  },
  {
    id: 'detect_modification',
    titleKey: 'detectModificationTitle',
    descKey: 'detectModificationDesc',
    icon: Clock,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-detect-modification',
    category: 'security'
  },
  {
    id: 'resize_pdf',
    titleKey: 'resizePdfTitle',
    descKey: 'resizePdfDesc',
    icon: FileText,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-resize-pdf',
    category: 'organize'
  },
  {
    id: 'rotate_pdf',
    titleKey: 'rotatePdfTitle',
    descKey: 'rotatePdfDesc',
    icon: RotateCw,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-rotate-pdf',
    category: 'organize'
  },
  {
    id: 'compare_pdf',
    titleKey: 'comparePdfTitle',
    descKey: 'comparePdfDesc',
    icon: Scale,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-compare-pdf',
    category: 'utilities'
  },
  {
    id: 'protect_content',
    titleKey: 'protectContentTitle',
    descKey: 'protectContentDesc',
    icon: ShieldAlert,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-protect-content',
    category: 'security'
  },
  {
    id: 'paper_to_pdf',
    titleKey: 'paperToPdfTitle',
    descKey: 'paperToPdfDesc',
    icon: ScanText,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-paper-to-pdf',
    category: 'create_edit'
  },
  {
    id: 'translate_pdf',
    titleKey: 'translatePdfTitle',
    descKey: 'translatePdfDesc',
    icon: Languages,
    colorClass: 'bg-brand-50 dark:bg-stone-800 text-brand-600 dark:text-brand-400',
    hoverClass: 'group-hover:bg-brand-100 dark:group-hover:bg-stone-700',
    cardId: 'tool-card-translate-pdf',
    category: 'convert',
    isBeta: true
  }
];

function normalizeText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '');
}

const getInitialRoute = (): {
  tool: ToolId;
  infoPage: InfoPageId | null;
  guideSlug: string | null | undefined;
} => {
  if (typeof window === 'undefined') return { tool: 'none', infoPage: null, guideSlug: undefined };
  try {
    const resolved = resolveSeoRoute(
      window.location.pathname,
      window.location.search,
      window.location.hash
    );
    if (resolved.kind === 'guides') {
      const slug = resolved.guideArticle?.slug || resolved.guideTool?.slug || null;
      return { tool: 'none', infoPage: null, guideSlug: slug };
    }
    if (resolved.kind === 'info' && resolved.infoPage) {
      return { tool: 'none', infoPage: resolved.infoPage.id, guideSlug: undefined };
    }
    if (resolved.kind === 'tool' && resolved.tool && VALID_TOOLS.includes(resolved.tool.id as ToolId)) {
      return { tool: resolved.tool.id as ToolId, infoPage: null, guideSlug: undefined };
    }
    if (resolved.kind === 'home' && !window.location.search && !window.location.hash) {
      const session = sessionStorage.getItem('sanad_active_tool') as ToolId;
      if (session && VALID_TOOLS.includes(session)) {
        return { tool: session, infoPage: null, guideSlug: undefined };
      }
    }
  } catch {}
  return { tool: 'none', infoPage: null, guideSlug: undefined };
};

export function App() {
  const {
    lang,
    langSetting,
    setLangSetting,
    previewLangSetting,
    setPreviewLangSetting,
    isSystemLangSupported,
    theme,
    themeSetting,
    setTheme,
    previewThemeSetting,
    setPreviewThemeSetting,
    autoSaveModified,
    setAutoSaveModified,
    favorites,
    toggleFavorite,
    isFavorite,
    isDesktopView,
    deviceMode,
    setDeviceMode
  } = useApp();

  const initialRoute = getInitialRoute();
  const [activeTool, setActiveTool] = useState<ToolId>(initialRoute.tool);
  const [activeInfoPage, setActiveInfoPage] = useState<InfoPageId | null>(initialRoute.infoPage);
  const [activeGuideSlug, setActiveGuideSlug] = useState<string | null | undefined>(initialRoute.guideSlug);
  const [pendingInfoTarget, setPendingInfoTarget] = useState<InfoPageId | null>(null);
  const [pendingGuideTarget, setPendingGuideTarget] = useState<string | null | undefined>(undefined);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [isSavedFilesOpen, setIsSavedFilesOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [vaultCount, setVaultCount] = useState(0);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isAppInstalled, setIsAppInstalled] = useState(false);
  const [activeCategory, setActiveCategory] = useState<ToolCategoryId>('all');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsHelpOpen, setIsShortcutsHelpOpen] = useState(false);

  const handleSelectToolWithFile = (targetTool: ToolId, file: File) => {
    setSharedFile(file);
    setCameFromFavorites(false);
    setActiveInfoPage(null);
    setActiveGuideSlug(undefined);
    setActiveTool(targetTool);
    setSearchOpen(false);
    setSearchQuery('');
  };

  const handleCreateNewPdf = () => {
    setCameFromFavorites(false);
    setActiveInfoPage(null);
    setActiveGuideSlug(undefined);
    setActiveTool('create_pdf');
    setSearchOpen(false);
    setSearchQuery('');
  };



  // Show educational onboarding only once on first visit ever
  useEffect(() => {
    // Dismiss boot splash immediately on mount
    if (typeof (window as any).__musnad_dismiss_splash === 'function') {
      (window as any).__musnad_dismiss_splash();
    }

    try {
      const tourCompleted = localStorage.getItem('musnad_onboarding_completed');
      if (!tourCompleted) {
        // Mark as completed immediately in localStorage so it will NEVER trigger again on future visits
        localStorage.setItem('musnad_onboarding_completed', 'true');
        const timer = setTimeout(() => {
          setIsOnboardingOpen(true);
        }, 500);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, []);

  const [cameFromFavorites, setCameFromFavorites] = useState(false);
  const [hasActiveToolFile, setHasActiveToolFile] = useState(false);
  const [showToolExitConfirmModal, setShowToolExitConfirmModal] = useState(false);
  const [pendingExitTarget, setPendingExitTarget] = useState<ToolId>('none');
  const [sharedFile, setSharedFile] = useState<File | null>(null);
  const [returnToTool, setReturnToTool] = useState<ToolId | null>(null);

  useEffect(() => {
    const handleToast = (e: any) => {
      if (e.detail && e.detail.message) {
        setToast({ message: e.detail.message, type: e.detail.type || 'success' });
        setTimeout(() => {
          setToast(null);
        }, 4000);
      }
    };
    window.addEventListener('hudhud_toast', handleToast);
    return () => window.removeEventListener('hudhud_toast', handleToast);
  }, []);

  const handleOpenSettings = () => {
    setIsSettingsOpen(true);
  };

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // 1. Command Palette: Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
      // 2. Toggle Desktop Mode: Alt+D
      else if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (isDesktopView) {
          setDeviceMode('mobile');
        } else {
          setDeviceMode('desktop');
        }
      }
      // 3. Question mark for shortcuts help
      else if (e.key === '?' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        setIsShortcutsHelpOpen((prev) => !prev);
      }
      // 4. Slash (/) to focus search if not in input
      else if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
      }
      // 5. Escape: Close open modals or exit active tool
      else if (e.key === 'Escape') {
        if (isCommandPaletteOpen) {
          setIsCommandPaletteOpen(false);
        } else if (isShortcutsHelpOpen) {
          setIsShortcutsHelpOpen(false);
        } else if (activeTool !== 'none' && !showToolExitConfirmModal) {
          handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none');
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isCommandPaletteOpen, isShortcutsHelpOpen, isDesktopView, activeTool, showToolExitConfirmModal, cameFromFavorites, setDeviceMode]);

  useEffect(() => {
    const handleWorkState = (e: any) => {
      if (e.detail && typeof e.detail.hasWork === 'boolean') {
        setHasActiveToolFile(e.detail.hasWork);
      }
    };
    window.addEventListener('hudhud_tool_work_state', handleWorkState);
    return () => window.removeEventListener('hudhud_tool_work_state', handleWorkState);
  }, []);

  const handleRequestExitTool = async (
    targetTool: ToolId = 'none',
    forceHasWork?: boolean,
    targetInfo: InfoPageId | null = null,
    targetGuide: string | null | undefined = undefined
  ) => {
    if (activeTool === 'none' || activeTool === 'favorites_page' || activeTool === 'create_pdf') {
      if (targetTool === 'favorites_page') setCameFromFavorites(true);
      setActiveInfoPage(targetInfo);
      setActiveGuideSlug(targetGuide);
      setActiveTool(targetInfo || targetGuide !== undefined ? 'none' : targetTool);
      return;
    }

    let hasWork = forceHasWork === true || hasActiveToolFile;

    if (!hasWork) {
      try {
        const session = await getSessionState();
        if (session && session.fileName && session.fileData && session.fileData.byteLength > 0 && session.toolId === activeTool) {
          hasWork = true;
        }
      } catch {}
    }

    if (!hasWork) {
      await clearSessionState().catch(() => {});
      sessionStorage.removeItem('sanad_active_tool');
      localStorage.removeItem('sanad_active_tool');
      if (targetTool === 'favorites_page') setCameFromFavorites(true);
      setActiveInfoPage(targetInfo);
      setActiveGuideSlug(targetGuide);
      setActiveTool(targetInfo || targetGuide !== undefined ? 'none' : targetTool);
      setHasActiveToolFile(false);
      return;
    }

    setPendingExitTarget(targetInfo || targetGuide !== undefined ? 'none' : targetTool);
    setPendingInfoTarget(targetInfo);
    setPendingGuideTarget(targetGuide);
    setShowToolExitConfirmModal(true);
  };

  const handleNavigateInfo = (pageId: InfoPageId) => {
    setSearchOpen(false);
    setSearchQuery('');
    handleRequestExitTool('none', false, pageId, undefined);
  };

  const handleNavigateGuides = (slug: string | null = null) => {
    setSearchOpen(false);
    setSearchQuery('');
    handleRequestExitTool('none', false, null, slug);
  };

  const handleNavigateHome = () => {
    setSearchOpen(false);
    setSearchQuery('');
    handleRequestExitTool('none', false, null, undefined);
  };

  const handleConfirmExitTool = async () => {
    try {
      await clearSessionState();
      sessionStorage.removeItem('sanad_active_tool');
      localStorage.removeItem('sanad_active_tool');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hudhud_tool_session_cleared'));
      }
    } catch (e) {
      console.warn('Error clearing session on exit:', e);
    }
    setHasActiveToolFile(false);
    setShowToolExitConfirmModal(false);
    if (pendingExitTarget === 'favorites_page') setCameFromFavorites(true);
    setActiveInfoPage(pendingInfoTarget);
    setActiveGuideSlug(pendingGuideTarget);
    setActiveTool(pendingInfoTarget || pendingGuideTarget !== undefined ? 'none' : pendingExitTarget);
    setPendingInfoTarget(null);
    setPendingGuideTarget(undefined);
  };

  const handleCancelExitTool = () => {
    setShowToolExitConfirmModal(false);
    setPendingInfoTarget(null);
    setPendingGuideTarget(undefined);
  };

  useEffect(() => {
    const refreshVaultCount = () => {
      getVaultFilesCount().then(count => setVaultCount(count)).catch(() => {});
    };
    refreshVaultCount();
    if (typeof window !== 'undefined') {
      window.addEventListener('hudhud_vault_updated', refreshVaultCount);
      return () => window.removeEventListener('hudhud_vault_updated', refreshVaultCount);
    }
  }, []);

  useEffect(() => {
    if (activeTool === 'none' && !activeInfoPage && activeGuideSlug === undefined && typeof window !== 'undefined') {
      const pathClean = window.location.pathname.replace(/\/+$/, '') || '/';
      if (pathClean === '/' && !window.location.search && !window.location.hash) {
        getSessionState().then((session) => {
          if (session && session.toolId && VALID_TOOLS.includes(session.toolId as ToolId)) {
            setActiveTool(session.toolId as ToolId);
          }
        }).catch(() => {});
      }
    }
  }, []);

  // Check initial deep links for system views (Settings or Vault)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const pageParam = params.get('page');
      const hash = window.location.hash.toLowerCase();
      if (pageParam === 'settings' || hash === '#settings') {
        setIsSettingsOpen(true);
      } else if (pageParam === 'vault' || hash === '#vault') {
        setIsSavedFilesOpen(true);
      }
    } catch {}
  }, []);

  // Sync clean URL paths (/merge-pdf, /about, etc.), canonical, hreflang, meta tags & JSON-LD
  useEffect(() => {
    window.scrollTo(0, 0);
    try {
      const origin = window.location.origin;
      const currentParams = new URLSearchParams(window.location.search);
      const urlLangParsed = normalizeLangCode(currentParams.get('lang'));

      // Preserve ?lang=<code> when explicitly opened or explicitly chosen in Settings (non-auto)
      const seoLang: Language =
        langSetting !== 'auto' ? langSetting : urlLangParsed || 'ar';

      let targetPath = '/';
      if (isSettingsOpen) {
        targetPath = buildPathWithLang('/?page=settings', seoLang);
      } else if (isSavedFilesOpen) {
        targetPath = buildPathWithLang('/?page=vault', seoLang);
      } else if (activeInfoPage) {
        targetPath = buildPathWithLang(`/${INFO_PAGES_SEO[activeInfoPage].slug}`, seoLang);
      } else if (activeGuideSlug !== undefined) {
        targetPath = activeGuideSlug
          ? buildPathWithLang(`/${GUIDES_HUB_SEO.slug}/${activeGuideSlug}`, seoLang)
          : buildPathWithLang(`/${GUIDES_HUB_SEO.slug}`, seoLang);
      } else if (activeTool !== 'none' && activeTool !== 'favorites_page') {
        sessionStorage.setItem('sanad_active_tool', activeTool);
        localStorage.setItem('sanad_active_tool', activeTool);
        const toolSeo = getToolSeoById(activeTool);
        if (toolSeo) {
          targetPath = buildPathWithLang(`/${toolSeo.slug}`, seoLang);
        } else {
          targetPath = buildPathWithLang(`/?tool=${activeTool}`, seoLang);
        }
      } else {
        sessionStorage.removeItem('sanad_active_tool');
        localStorage.removeItem('sanad_active_tool');
        targetPath = buildPathWithLang('/', seoLang);
      }

      const currentFullPath = window.location.pathname + window.location.search;
      if (currentFullPath !== targetPath && !window.location.search.includes('v=')) {
        window.history.pushState({ tool: activeTool, infoPage: activeInfoPage, guideSlug: activeGuideSlug }, '', targetPath);
      }

      const resolved = resolveSeoRoute(
        targetPath.split('?')[0],
        targetPath.includes('?') ? `?${targetPath.split('?')[1]}` : '',
        ''
      );
      const meta = getRouteSeoMetadata(resolved, origin, seoLang);

      document.title = meta.title;
      const setMetaContent = (selector: string, val: string) => {
        const el = document.querySelector(selector);
        if (el) el.setAttribute('content', val);
      };
      const setLinkHref = (selector: string, rel: string, href: string) => {
        let el = document.querySelector(selector) as HTMLLinkElement | null;
        if (!el) {
          el = document.createElement('link');
          el.rel = rel;
          document.head.appendChild(el);
        }
        el.setAttribute('href', href);
      };

      const isSystemView = isSettingsOpen || isSavedFilesOpen || activeTool === 'favorites_page';
      const effectiveRobots = isSystemView ? 'noindex, nofollow' : meta.robots;
      let robotsEl = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
      if (!robotsEl) {
        robotsEl = document.createElement('meta');
        robotsEl.name = 'robots';
        document.head.appendChild(robotsEl);
      }
      robotsEl.setAttribute('content', effectiveRobots);

      setMetaContent('meta[name="description"]', meta.description);
      setMetaContent('meta[name="keywords"]', meta.keywords);
      setMetaContent('meta[property="og:title"]', meta.ogTitle);
      setMetaContent('meta[property="og:description"]', meta.ogDescription);
      setMetaContent('meta[property="og:url"]', meta.ogUrl);
      setMetaContent('meta[property="og:locale"]', meta.ogLocale);
      setMetaContent('meta[property="og:locale:alternate"]', meta.ogLocaleAlt);
      setMetaContent('meta[name="twitter:title"]', meta.ogTitle);
      setMetaContent('meta[name="twitter:description"]', meta.ogDescription);

      document.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove());
      if (isSystemView) {
        document.querySelector('link[rel="canonical"]')?.remove();
      } else {
        setLinkHref('link[rel="canonical"]', 'canonical', meta.canonicalUrl);
        if (meta.alternates && meta.alternates.length > 0) {
          for (const alt of meta.alternates) {
            const el = document.createElement('link');
            el.rel = 'alternate';
            el.setAttribute('hreflang', alt.hreflang);
            el.setAttribute('href', alt.href);
            document.head.appendChild(el);
          }
          const xdef = document.createElement('link');
          xdef.rel = 'alternate';
          xdef.setAttribute('hreflang', 'x-default');
          xdef.setAttribute('href', meta.xDefaultUrl);
          document.head.appendChild(xdef);
        }
      }

      let dynamicSchemaScript = document.getElementById('musnad-dynamic-software-schema') as HTMLScriptElement | null;
      if (!dynamicSchemaScript) {
        dynamicSchemaScript = document.createElement('script');
        dynamicSchemaScript.id = 'musnad-dynamic-software-schema';
        dynamicSchemaScript.type = 'application/ld+json';
        document.head.appendChild(dynamicSchemaScript);
      }
      dynamicSchemaScript.textContent = JSON.stringify(meta.schemas);
    } catch {}
  }, [activeTool, activeInfoPage, activeGuideSlug, lang, langSetting, isSettingsOpen, isSavedFilesOpen]);

  // Listen to browser back/forward navigation & hash changes
  useEffect(() => {
    const handleUrlNavigation = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const pageParam = params.get('page');

        setIsSettingsOpen(pageParam === 'settings' || window.location.hash === '#settings');
        setIsSavedFilesOpen(pageParam === 'vault' || window.location.hash === '#vault');

        const resolved = resolveSeoRoute(
          window.location.pathname,
          window.location.search,
          window.location.hash
        );

        if (resolved.kind === 'guides') {
          const slug = resolved.guideArticle?.slug || resolved.guideTool?.slug || null;
          setActiveInfoPage(null);
          setActiveGuideSlug(slug);
          setActiveTool('none');
        } else if (resolved.kind === 'info' && resolved.infoPage) {
          setActiveInfoPage(resolved.infoPage.id);
          setActiveGuideSlug(undefined);
          setActiveTool('none');
        } else if (resolved.kind === 'tool' && resolved.tool && VALID_TOOLS.includes(resolved.tool.id as ToolId)) {
          setActiveInfoPage(null);
          setActiveGuideSlug(undefined);
          setActiveTool(resolved.tool.id as ToolId);
        } else {
          setActiveInfoPage(null);
          setActiveGuideSlug(undefined);
          setActiveTool('none');
        }
      } catch {}
    };

    window.addEventListener('popstate', handleUrlNavigation);
    window.addEventListener('hashchange', handleUrlNavigation);
    return () => {
      window.removeEventListener('popstate', handleUrlNavigation);
      window.removeEventListener('hashchange', handleUrlNavigation);
    };
  }, []);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsAppInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    if (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true
    ) {
      setIsAppInstalled(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);


  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setSearchOpen(false);
        setSearchQuery('');
      }
    }
    if (searchOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    } else {
      document.removeEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [searchOpen]);

  const t = APP_TRANSLATIONS[lang] || APP_TRANSLATIONS.ar;
  const isRtl = isRTL(lang);

  const renderToolWorkspacePanels = () => (
    <>
      {activeTool === 'create_pdf' && <CreatePdfPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} onSwitchToNumbering={(f) => { setSharedFile(f); setReturnToTool('create_pdf'); setActiveTool('numbering'); }} />}
      {activeTool === 'merge' && <MergePanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'split' && <SplitPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'compress' && <CompressPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'decompress' && <DecompressPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'numbering' && <AddNumberingPanel onBack={(hasWork) => { if (returnToTool) { setActiveTool(returnToTool as any); setReturnToTool(null); } else { handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork); } setSharedFile(null); }} sharedFile={sharedFile} />}
      {activeTool === 'remove_numbering' && <RemoveNumberingPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'convert_to_pdf' && <ConvertToPdfPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'convert_from_pdf' && <ConvertFromPdfPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'reorder' && <ReorderPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'remove_pages' && <RemovePagesPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'signature' && <AddSignaturePanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'watermark' && <AddWatermarkPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'image_to_pdf' && <ImageToPdfPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'pdf_to_image' && <PdfToImagePanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'protect' && <ProtectPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'unlock' && <UnlockPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'repair' && <RepairPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'destruct' && <DestructPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'edit_pdf' && <EditPdfPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'detect_modification' && <DetectModificationPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'resize_pdf' && <ResizePdfPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'rotate_pdf' && <RotatePdfPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'compare_pdf' && <ComparePdfPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'paper_to_pdf' && <PaperToPdfPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'protect_content' && <ContentProtectionPanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
      {activeTool === 'translate_pdf' && <TranslatePanel onBack={(hasWork) => handleRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none', hasWork)} />}
    </>
  );

  return (
    <>
      {/* Global Modals for both Desktop and Mobile */}
      {isOnboardingOpen && (
        <OnboardingTour 
          isOpen={isOnboardingOpen} 
          onClose={() => setIsOnboardingOpen(false)}
          onSelectCreatePdf={() => {
            setActiveInfoPage(null);
            setActiveGuideSlug(undefined);
            setActiveTool('create_pdf');
            setIsOnboardingOpen(false);
          }}
        />
      )}

      {isSavedFilesOpen && (
        <SavedFilesModal 
          isOpen={isSavedFilesOpen} 
          onClose={() => setIsSavedFilesOpen(false)} 
        />
      )}

      {isSettingsOpen && (
        <SettingsFullscreen 
          isOpen={isSettingsOpen} 
          onClose={() => setIsSettingsOpen(false)} 
        />
      )}

      {/* Global Command Palette */}
      <DesktopCommandPalette 
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        tools={TOOLS_LIST}
        translations={t}
        onSelectTool={(toolId) => {
          setIsCommandPaletteOpen(false);
          handleRequestExitTool(toolId);
        }}
      />

      {/* Global Keyboard Shortcuts Modal */}
      <DesktopKeyboardShortcutsModal 
        isOpen={isShortcutsHelpOpen}
        onClose={() => setIsShortcutsHelpOpen(false)}
      />

      {/* Global Tool Exit Confirmation Modal */}
      {showToolExitConfirmModal && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/60 backdrop-blur-xs p-4 animate-fade-in"
          id="exit-confirm-modal-overlay"
          onClick={handleCancelExitTool}
        >
          <div 
            className={`w-full max-w-sm rounded-2xl border p-5 shadow-xl relative space-y-4 ${
              theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-200 text-stone-800'
            }`}
            id="exit-confirm-modal-card"
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
          >
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100" id="exit-confirm-title">
                {t.exitConfirmModalTitle || 'هل تريد الخروج؟'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed" id="exit-confirm-desc">
                {t.exitConfirmModalDesc || 'ستفقد أي تعديلات غير محفوظة على هذا الملف بمجرد المغادرة.'}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800/80" id="exit-confirm-actions">
              <button
                type="button"
                onClick={handleCancelExitTool}
                className="px-3.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700/80 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-300 transition cursor-pointer"
                id="exit-confirm-cancel-btn"
              >
                {t.exitConfirmCancelBtn || 'إلغاء'}
              </button>
              <button
                type="button"
                onClick={handleConfirmExitTool}
                className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition cursor-pointer shadow-xs"
                id="exit-confirm-confirm-btn"
              >
                {t.exitConfirmConfirmBtn || 'خروج'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Toast Notification Banner */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999] transition-all duration-300">
          <div className={`px-5 py-3 rounded-2xl shadow-2xl border flex items-center gap-3 backdrop-blur-md max-w-md ${
            toast.type === 'success' 
              ? 'bg-emerald-950/95 border-emerald-800 text-emerald-100'
              : toast.type === 'error'
              ? 'bg-rose-950/95 border-rose-800 text-rose-100'
              : toast.type === 'warning'
              ? 'bg-amber-950/95 border-amber-800 text-amber-100'
              : 'bg-stone-900/95 border-stone-800 text-stone-100'
          }`}>
            {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
            {toast.type === 'error' && <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />}
            {toast.type === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />}
            {toast.type === 'info' && <Info className="w-5 h-5 text-sky-400 shrink-0" />}
            <span className="text-xs sm:text-sm font-medium">{toast.message}</span>
            <button 
              onClick={() => setToast(null)}
              className="p-1 hover:bg-white/10 rounded-lg transition mr-auto text-stone-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Primary Layout Selection: Desktop Suite vs Mobile Site */}
      {isDesktopView ? (
        <DesktopAppView 
          activeTool={activeTool}
          activeInfoPage={activeInfoPage}
          activeGuideSlug={activeGuideSlug}
          tools={TOOLS_LIST}
          translations={t}
          vaultCount={vaultCount}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
          onSelectTool={(toolId) => {
            setCameFromFavorites(activeTool === 'favorites_page');
            setActiveInfoPage(null);
            setActiveGuideSlug(undefined);
            setActiveTool(toolId);
          }}
          onSelectToolWithFile={handleSelectToolWithFile}
          onCreateNewPdf={handleCreateNewPdf}
          onRequestExitTool={(targetTool) => handleRequestExitTool(targetTool)}
          onNavigateInfo={handleNavigateInfo}
          onNavigateGuides={handleNavigateGuides}
          onNavigateHome={handleNavigateHome}
          onOpenVault={() => setIsSavedFilesOpen(true)}
          onOpenSettings={handleOpenSettings}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onOpenShortcutsHelp={() => setIsShortcutsHelpOpen(true)}
          renderToolWorkspacePanels={renderToolWorkspacePanels}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          cameFromFavorites={cameFromFavorites}
          setCameFromFavorites={setCameFromFavorites}
          setActiveTool={setActiveTool}
          setSharedFile={setSharedFile}
          setReturnToTool={setReturnToTool}
        />
      ) : (
        <div 
          className={`min-h-screen flex flex-col font-sans ${
            theme === 'dark' 
              ? 'bg-stone-900 text-stone-100 dark' 
              : 'bg-brand-100 bg-quiet-pattern text-[#2D2D2D]'
          }`} 
          id="app-root-container"
          dir={isRtl ? 'rtl' : 'ltr'}
        >
      {/* Top Header */}
      <header 
        className={`min-h-[4rem] sm:min-h-[4.5rem] py-2 flex items-center justify-between border-b px-2.5 sm:px-8 shadow-sm shrink-0 overflow-hidden transition-shadow ${
          (!activeInfoPage && activeGuideSlug === undefined && (activeTool === 'none' || activeTool === 'favorites_page')) ? 'sticky top-0 z-40 backdrop-blur-md ' : ''
        }${
          theme === 'dark'
            ? `${(!activeInfoPage && activeGuideSlug === undefined && (activeTool === 'none' || activeTool === 'favorites_page')) ? 'bg-stone-950/95' : 'bg-stone-950'} border-stone-800`
            : `${(!activeInfoPage && activeGuideSlug === undefined && (activeTool === 'none' || activeTool === 'favorites_page')) ? 'bg-white/95' : 'bg-white'} border-brand-300`
        }`} 
        id="app-header"
      >
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink">
          <a 
            href="/"
            className="cursor-pointer flex items-center gap-2 sm:gap-3 min-w-0 group" 
            onClick={(e) => { e.preventDefault(); handleNavigateHome(); }}
            title="MusnadPDF"
          >
            <img
              src="/logo.png"
              alt="MusnadPDF"
              className="w-9 h-9 sm:w-11 sm:h-11 object-contain shrink-0 transition-transform duration-200 group-hover:scale-105 dark:drop-shadow-[0_0_8px_rgba(255,255,255,0.25)]"
            />
            <div className="min-w-0">
              <h1 
                className="text-base xs:text-lg sm:text-2xl font-black tracking-tight text-stone-900 dark:text-stone-100 font-sans leading-tight truncate select-none inline-block"
                dir="ltr"
              >
                Musnad<span className="text-brand-600 dark:text-brand-400 font-black">PDF</span>
              </h1>
              <p className="text-[9px] sm:text-[10px] text-stone-500 font-medium hidden sm:block">{t.slogan}</p>
            </div>
          </a>
        </div>
        
        {/* Compact elegant features badge & Settings/Favorite controls */}
        <div className="flex items-center gap-1 sm:gap-4 shrink-0">
          <div className="hidden lg:flex items-center gap-6 text-xs text-stone-500 bg-brand-50 dark:bg-stone-800 border border-brand-200 dark:border-stone-700 px-4 py-2 rounded-lg" id="app-features-badge">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-500"></span>
              <span>{t.featureSecure}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-500"></span>
              <span>{t.featureNoCloud}</span>
            </div>
          </div>

          {/* Quick Settings & Tool Context Icons */}
          <div className="flex items-center gap-1 sm:gap-2 border-l border-stone-200 pl-1 sm:pl-2 rtl:border-l-0 rtl:border-r rtl:pl-0 rtl:pr-1 sm:rtl:pr-2">
            {/* Heart Icon displayed when inside an active tool */}
            {activeTool !== 'none' && activeTool !== 'favorites_page' && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  onClick={() => toggleFavorite(activeTool)}
                  className={`p-1.5 sm:p-2 border rounded-lg transition duration-200 cursor-pointer flex items-center justify-center ${
                    theme === 'dark' 
                      ? 'border-stone-700 bg-stone-800 hover:bg-stone-700' 
                      : 'border-brand-300 bg-brand-50 hover:bg-brand-100'
                  }`}
                  title={isFavorite(activeTool) ? (lang === 'ar' ? 'إزالة من المفضلة' : 'Remove from Favorites') : (lang === 'ar' ? 'إضافة إلى المفضلة' : 'Add to Favorites')}
                  id="header-favorite-toggle"
                >
                  <Heart 
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-all duration-300 ${
                      isFavorite(activeTool) 
                        ? 'fill-red-500 text-red-500 scale-110' 
                        : 'text-stone-400 dark:text-stone-500'
                    }`} 
                  />
                </button>
              </div>
            )}

            {/* Search Input Container - Only on main dashboard select */}
            {activeTool === 'none' && !activeInfoPage && activeGuideSlug === undefined && (
              <div ref={searchContainerRef} className="relative flex items-center gap-1" id="search-container">
                {searchOpen ? (
                  <div className="flex items-center gap-1 animate-fade-in">
                    <div className="relative flex items-center">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={lang === 'ar' ? 'ابحث...' : lang === 'id' ? 'Cari...' : lang === 'ru' ? 'Поиск...' : lang === 'fa' ? 'جستجو...' : lang === 'hi' ? 'खोजें...' : lang === 'ja' ? '検索...' : lang === 'fil' ? 'Maghanap...' : 'Search...'}
                        autoFocus
                        className={`py-1 pl-2 pr-7 rtl:pl-7 rtl:pr-2 rounded-lg border text-[11px] sm:text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30 w-24 xs:w-32 sm:w-48 transition-all ${
                          theme === 'dark'
                            ? 'bg-stone-900 border-stone-800 text-white placeholder-stone-600 focus:border-brand-500'
                            : 'bg-white border-brand-300 text-stone-800 placeholder-stone-400 focus:border-brand-500'
                        }`}
                      />
                      {searchQuery && (
                        <button
                          onClick={() => setSearchQuery('')}
                          className="absolute right-1.5 rtl:left-1.5 rtl:right-auto p-0.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
                          title={lang === 'ar' ? 'مسح البحث' : lang === 'ru' ? 'Очистить' : 'Clear search'}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                      }}
                      className={`p-1.5 border rounded-lg transition duration-200 cursor-pointer flex items-center justify-center ${
                        theme === 'dark' 
                          ? 'border-stone-700 bg-stone-800 text-stone-400 hover:bg-stone-700 hover:text-stone-200' 
                          : 'border-brand-300 bg-brand-50 text-stone-500 hover:bg-brand-100 hover:text-stone-700'
                      }`}
                      title={lang === 'ar' ? 'إغلاق البحث' : lang === 'ru' ? 'Закрыть поиск' : 'Close search'}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setSearchOpen(true)}
                    className={`p-1.5 sm:p-2 border rounded-lg transition duration-200 cursor-pointer flex items-center justify-center ${
                      theme === 'dark' 
                        ? 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700' 
                        : 'border-brand-300 bg-brand-50 text-brand-600 hover:bg-brand-100'
                    }`}
                    title={lang === 'ar' ? 'ابحث عن أداة' : lang === 'ru' ? 'Поиск инструментов' : 'Search tools'}
                    id="search-tools-button"
                  >
                    <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                )}
              </div>
            )}



            {/* Saved Files Vault Button */}
            <button
              onClick={() => setIsSavedFilesOpen(true)}
              className={`p-1.5 sm:p-2 border rounded-lg transition duration-200 cursor-pointer flex items-center justify-center gap-1.5 shrink-0 ${
                theme === 'dark' 
                  ? 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700' 
                  : 'border-brand-300 bg-brand-50 text-brand-600 hover:bg-brand-100'
              }`}
              title={lang === 'ar' ? 'الملفات المعدلة المحفوظة' : lang === 'tk_arab' ? 'ساقلانان اۆیتگه‌دیلن فایللار' : lang === 'ms_jawi' ? 'فاءيل دأوبه يڠ دسيمڤن' : lang === 'id' ? 'Berkas Tersimpan' : lang === 'ru' ? 'Сохраненные файлы' : 'Saved Modified Files'}
              id="saved-files-header-button"
            >
              <FolderArchive className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-500" />
              <span className="hidden md:inline text-xs font-bold">
                {lang === 'ar' ? 'الملفات المعدلة المحفوظة' : lang === 'tk_arab' ? 'ساقلانان اۆیتگه‌دیلن فایللار' : lang === 'ms_jawi' ? 'فاءيل دأوبه يڠ دسيمڤن' : lang === 'id' ? 'Berkas Tersimpan' : lang === 'ru' ? 'Сохраненные файлы' : 'Saved Modified Files'}
              </span>
              {vaultCount > 0 && (
                <span className="bg-brand-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                  {vaultCount}
                </span>
              )}
            </button>

            {/* Settings Gear Button */}
            <button
              onClick={handleOpenSettings}
              className={`p-1.5 sm:p-2 border rounded-lg transition duration-200 cursor-pointer flex items-center justify-center shrink-0 ${
                theme === 'dark' 
                  ? 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700' 
                  : 'border-brand-300 bg-brand-50 text-brand-600 hover:bg-brand-100'
              }`}
              title={t.settingsTitle}
              id="settings-gear-button"
            >
              <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 hover:rotate-45 transition-transform duration-300" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-8 w-full flex-1 flex flex-col gap-6 relative" id="app-main-content">
        {/* Dynamic Info Page, Guides Page, Tool Selector or Tool Workspace */}
        {activeInfoPage ? (
          <InfoPagesView
            pageId={activeInfoPage}
            onNavigateHome={handleNavigateHome}
            onNavigateTool={(id) => {
              setActiveInfoPage(null);
              setActiveGuideSlug(undefined);
              setActiveTool(id);
            }}
            onNavigateInfo={handleNavigateInfo}
            onNavigateGuides={handleNavigateGuides}
          />
        ) : activeGuideSlug !== undefined ? (
          <GuidesView
            guideSlug={activeGuideSlug ?? null}
            onNavigateHome={handleNavigateHome}
            onNavigateGuides={handleNavigateGuides}
            onNavigateTool={(id) => {
              setActiveInfoPage(null);
              setActiveGuideSlug(undefined);
              setActiveTool(id);
            }}
          />
        ) : activeTool === 'none' ? (
          <div className="flex flex-col gap-4 animate-fade-in py-2">
            {/* Favorite Tools Olive Button - Placed at top below header in natural flow */}
            {favorites.length > 0 && (
              <div className="flex justify-start rtl:justify-end w-full animate-fade-in" id="favorites-button-container">
                <button
                  onClick={() => {
                    setCameFromFavorites(true);
                    setActiveTool('favorites_page');
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#556B2F] hover:bg-[#485b28] text-white font-bold rounded-lg shadow-sm hover:shadow transition-all duration-300 cursor-pointer transform hover:-translate-y-0.5 active:translate-y-0"
                  id="favorites-navigation-button"
                >
                  <Heart className="w-3.5 h-3.5 fill-white" />
                  <span className="text-[10px] sm:text-xs">{t.favoritesButton}</span>
                  <span className="bg-white/25 text-white text-[9px] px-1.5 py-0.5 rounded-full font-mono font-bold">{favorites.length}</span>
                </button>
              </div>
            )}

            <div className="flex justify-center mb-2 mt-1">
              <h2 className="text-sm font-bold text-stone-500 uppercase tracking-wider text-center">{t.subtitle}</h2>
            </div>

            {/* Featured Create PDF Action Banner */}
            {(!searchQuery || normalizeText(t.createPdfTitle).includes(normalizeText(searchQuery))) && (
              <div 
                onClick={() => {
                  setCameFromFavorites(false);
                  setActiveTool('create_pdf');
                  setSearchOpen(false);
                  setSearchQuery('');
                }}
                className={`w-full max-w-5xl mx-auto rounded-2xl p-4 sm:p-6 border-2 flex flex-col sm:flex-row items-center justify-between gap-4 cursor-pointer transition-all duration-300 shadow-md hover:shadow-lg group relative overflow-hidden ${
                  theme === 'dark' 
                    ? 'bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 border-brand-500/80 hover:border-brand-400' 
                    : 'bg-gradient-to-r from-brand-50 via-white to-brand-50/60 border-brand-400 hover:border-brand-600'
                }`}
                id="featured-create-pdf-banner"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite('create_pdf');
                  }}
                  className={`absolute top-3 sm:top-4 ${isRtl ? 'left-3 sm:left-4' : 'right-3 sm:right-4'} p-2 rounded-full hover:bg-stone-500/15 transition z-20 cursor-pointer`}
                  title={favorites.includes('create_pdf') ? (lang === 'ar' ? 'إزالة من المفضلة' : lang === 'tk_arab' ? 'حالانانلاردان آییر' : lang === 'ms_jawi' ? 'ڤادم درڤد کݢمرن' : lang === 'mr' ? 'आवडत्यांमधून काढा' : lang === 'te' ? 'ఇష్టమైన వాటి నుండి తీసివేయండి' : lang === 'ta' ? 'விருப்பங்களிலிருந்து நீக்கு' : 'Remove from Favorites') : (lang === 'ar' ? 'إضافة للمفضلة' : lang === 'tk_arab' ? 'حالانانلارا قوش' : lang === 'ms_jawi' ? 'تمبه ک کݢمرن' : lang === 'mr' ? 'आवडत्यांमध्ये जोडा' : lang === 'te' ? 'ఇష్టమైన వాటికి జోడించండి' : lang === 'ta' ? 'விருப்பங்களில் சேர்' : 'Add to Favorites')}
                  aria-label="Toggle Favorite"
                >
                  <Heart className={`w-5 h-5 transition-transform group-hover:scale-105 ${favorites.includes('create_pdf') ? 'fill-red-500 text-red-500' : theme === 'dark' ? 'text-stone-400 hover:text-stone-200' : 'text-stone-400 hover:text-stone-600'}`} />
                </button>
                <div className={`flex items-center gap-3.5 sm:gap-5 w-full sm:w-auto ${isRtl ? 'text-right pl-12 sm:pl-0' : 'text-left pr-12 sm:pr-0'}`}>
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-brand-500 text-white flex items-center justify-center shadow-md shrink-0 group-hover:scale-105 transition-transform">
                    <CreatePdfIcon className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h3 className={`text-base sm:text-lg font-bold ${theme === 'dark' ? 'text-white' : 'text-stone-900'}`}>
                      {t.createPdfTitle}
                    </h3>
                    <p className={`text-xs max-w-xl mt-0.5 leading-relaxed ${theme === 'dark' ? 'text-stone-300' : 'text-stone-600'}`}>
                      {t.createPdfDesc}
                    </p>
                  </div>
                </div>
                <div className="w-full sm:w-auto flex justify-end shrink-0">
                  <div className="w-full sm:w-auto px-5 py-2.5 bg-brand-500 group-hover:bg-brand-600 text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2">
                    <span>{lang === 'ar' ? 'إنشاء ملف PDF الآن' : lang === 'tk_arab' ? 'حأضیر PDF دؤرت' : lang === 'ms_jawi' ? 'چيڤتا فاءيل PDF سکارڠ' : lang === 'id' ? 'Buat PDF Sekarang' : lang === 'hi' ? 'अब PDF बनाएँ' : lang === 'mr' ? 'आता PDF तयार करा' : lang === 'te' ? 'ఇప్పుడే PDFని సృష్టించండి' : lang === 'ta' ? 'இப்போது PDF-ஐ உருவாக்கவும்' : 'Create PDF Now'}</span>
                    <ArrowRight className={`w-4 h-4 shrink-0 transition-transform ${isRtl ? 'rotate-180' : ''}`} />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 max-w-5xl mx-auto w-full mt-2" id="tools-selector-grid">
              {TOOLS_LIST.filter((tool) => {
                if (tool.id === 'create_pdf') return false;
                if (!searchQuery) return true;
                const normalizedQuery = normalizeText(searchQuery);
                const title = t[tool.titleKey] || '';
                return normalizeText(title).includes(normalizedQuery);
              }).map((tool) => {
                const IconComponent = tool.icon;
                const toolSlug = getToolSeoById(tool.id)?.slug || tool.id;

                return (
                  <a
                    key={tool.id}
                    href={`/${toolSlug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setCameFromFavorites(false);
                      setActiveInfoPage(null);
                      setActiveTool(tool.id);
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className={`group border rounded-2xl p-4 sm:p-6 flex flex-col items-center text-center cursor-pointer focus:outline-none transition-[transform,box-shadow] duration-150 hover:shadow-md hover:-translate-y-0.5 ${
                      theme === 'dark' 
                        ? 'bg-stone-900 border-stone-800 hover:border-brand-400' 
                        : 'bg-white border-brand-300 hover:border-brand-500'
                    }`}
                    id={tool.cardId}
                  >
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 shadow-xs ${tool.colorClass} ${tool.hoverClass}`}>
                      <IconComponent className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <h3 className={`text-sm sm:text-base font-bold mb-1 flex items-center justify-center gap-1.5 flex-wrap ${
                      theme === 'dark' ? 'text-stone-100 group-hover:text-brand-400' : 'text-[#2D2D2D] group-hover:text-brand-500'
                    }`}>
                      <span>{t[tool.titleKey]}</span>
                      {tool.isBeta && (
                        <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 rounded tracking-wider">
                          Beta
                        </span>
                      )}
                    </h3>
                    <p className={`text-[10px] leading-relaxed max-w-xs h-12 overflow-hidden ${
                      theme === 'dark' ? 'text-stone-400' : 'text-stone-500'
                    }`}>{t[tool.descKey]}</p>
                    <div className={`mt-4 text-[10px] sm:text-xs font-semibold px-3 sm:px-5 py-1.5 rounded-lg border ${
                      theme === 'dark' 
                        ? 'text-brand-400 bg-stone-950 border-stone-800 group-hover:bg-brand-500 group-hover:border-brand-500 group-hover:text-white' 
                        : 'text-brand-500 bg-brand-50 border-brand-200 group-hover:bg-brand-500 group-hover:border-brand-500 group-hover:text-white'
                    }`}>
                      {t.openTool}
                    </div>
                  </a>
                );
              })}
            </div>

            <div className="max-w-5xl mx-auto w-full mt-2">
              <FaqAccordion
                id="mobile-home-faq-accordion"
                compact
                title={
                  lang === 'ar'
                    ? 'الأسئلة الشائعة حول MusnadPDF'
                    : lang === 'en'
                    ? 'Frequently Asked Questions'
                    : (LANG_SEO_PACKS[lang] || LANG_SEO_PACKS.en).faqsHeading
                }
                items={
                  lang === 'ar' || lang === 'en'
                    ? FAQS_CATALOG.map((f) => ({
                        q: lang === 'ar' ? f.questionAr : f.questionEn,
                        a: lang === 'ar' ? f.answerAr : f.answerEn,
                      }))
                    : (LANG_SEO_PACKS[lang] || LANG_SEO_PACKS.en).siteFaqs
                }
              />
            </div>
          </div>
        ) : activeTool === 'favorites_page' ? (
          <div className="flex flex-col gap-6 animate-fade-in py-4">
            {/* Header / Back button */}
            <div className="flex items-center justify-between border-b pb-4 mb-2">
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setActiveTool('none')}
                  className={`p-2 rounded-lg transition cursor-pointer flex items-center justify-center ${
                    theme === 'dark' ? 'hover:bg-stone-800 text-stone-400 hover:text-stone-200' : 'hover:bg-stone-100 text-stone-500'
                  }`}
                  title={t.returnHome}
                >
                  <ArrowRight className={`w-5 h-5 ${isRtl ? '' : 'rotate-180'}`} />
                </button>
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold">{t.favoritesPageTitle}</h2>
                  <p className="text-xs text-stone-400 mt-0.5">{t.favoritesPageSubtitle}</p>
                </div>
              </div>
              <div className="text-xs bg-[#556B2F]/10 dark:bg-[#556B2F]/20 text-[#556B2F] dark:text-stone-200 border border-[#556B2F]/30 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-bold">
                <Heart className="w-3.5 h-3.5 fill-[#556B2F] text-[#556B2F]" />
                <span>{favorites.length} {lang === 'ar' ? 'أدوات' : lang === 'tk_arab' ? 'آراج' : lang === 'ms_jawi' ? 'الت' : lang === 'id' ? 'alat' : lang === 'mr' ? 'साधने' : lang === 'te' ? 'సాధనాలు' : lang === 'ta' ? 'கருவிகள்' : 'tools'}</span>
              </div>
            </div>

            {/* Grid of Favorite Tools or Empty State */}
            {favorites.length === 0 ? (
              <div className="text-center py-12 flex flex-col items-center justify-center gap-4">
                <Heart className="w-16 h-16 text-stone-300 dark:text-stone-700" />
                <p className="text-stone-500 dark:text-stone-400 font-medium">{t.noFavorites}</p>
                <button
                  onClick={() => setActiveTool('none')}
                  className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl text-sm font-bold transition cursor-pointer"
                >
                  {t.returnHome}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 max-w-5xl mx-auto w-full mt-2" id="favorites-grid">
                {TOOLS_LIST.filter(tool => favorites.includes(tool.id)).map(tool => {
                  const IconComponent = tool.icon;
                  return (
                    <div key={tool.id} className="relative group">
                      {/* Heart Badge/Toggle directly on Card */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(tool.id);
                        }}
                        className={`absolute top-3 ${isRtl ? 'left-3' : 'right-3'} p-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 transition z-10 cursor-pointer`}
                        title={lang === 'ar' ? 'إزالة من المفضلة' : lang === 'tk_arab' ? 'حالانانلاردان آییر' : lang === 'ms_jawi' ? 'ڤادم درڤد کݢمرن' : lang === 'mr' ? 'आवडत्यांमधून काढा' : lang === 'te' ? 'ఇష్టమైన వాటి నుండి తీసివేయండి' : lang === 'ta' ? 'விருப்பங்களிலிருந்து நீக்கு' : 'Remove from Favorites'}
                      >
                        <Heart className="w-4 h-4 fill-red-500 text-red-500" />
                      </button>

                      <button 
                        onClick={() => { setCameFromFavorites(true); setActiveTool(tool.id); }}
                        className={`w-full text-center border rounded-2xl p-4 sm:p-6 flex flex-col items-center cursor-pointer focus:outline-none transition-[transform,box-shadow] duration-150 hover:shadow-md hover:-translate-y-0.5 ${
                          theme === 'dark' 
                            ? 'bg-stone-900 border-stone-800 hover:border-brand-400' 
                            : 'bg-white border-brand-300 hover:border-brand-500'
                        }`}
                        id={`fav-${tool.cardId}`}
                      >
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 shadow-xs ${tool.colorClass} ${tool.hoverClass}`}>
                          <IconComponent className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <h3 className={`text-sm sm:text-base font-bold mb-1 flex items-center justify-center gap-1.5 flex-wrap ${
                          theme === 'dark' ? 'text-stone-100 group-hover:text-brand-400' : 'text-[#2D2D2D] group-hover:text-brand-500'
                        }`}>
                          <span>{t[tool.titleKey]}</span>
                          {tool.isBeta && (
                            <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 rounded tracking-wider">
                              Beta
                            </span>
                          )}
                        </h3>
                        <p className={`text-[10px] leading-relaxed max-w-xs h-12 overflow-hidden ${
                          theme === 'dark' ? 'text-stone-400' : 'text-stone-500'
                        }`}>{t[tool.descKey]}</p>
                        <div className={`mt-4 text-[10px] sm:text-xs font-semibold px-3 sm:px-5 py-1.5 rounded-lg border ${
                          theme === 'dark' 
                            ? 'text-brand-400 bg-stone-950 border-stone-800 group-hover:bg-brand-500 group-hover:border-brand-500 group-hover:text-white' 
                            : 'text-brand-500 bg-brand-50 border-brand-200 group-hover:bg-brand-500 group-hover:border-brand-500 group-hover:text-white'
                        }`}>
                          {t.openTool}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <IsolatedErrorBoundary 
            fallbackTitle="تنبيه استعادة أداة العمل" 
            onReset={() => {
              setActiveTool('none');
              setSharedFile(null);
              setReturnToTool(null);
            }}
          >
            <div className="max-w-5xl mx-auto w-full flex-1 flex flex-col animate-fade-in" id="active-tool-workspace">
              {renderToolWorkspacePanels()}
            </div>
          </IsolatedErrorBoundary>
        )}
      </main>

      {/* Sleek Interface Footer */}
      <footer 
        className={`py-3 flex flex-wrap items-center justify-center gap-3 px-6 sm:px-8 mt-auto text-center border-t ${
          theme === 'dark' ? 'bg-stone-950 border-stone-800 text-stone-400' : 'bg-brand-200 border-brand-300 text-stone-700 font-bold'
        }`} 
        id="app-footer"
      >
        <div className="text-[11px] uppercase tracking-wider font-bold">MusnadPDF</div>
        <span className="opacity-40">·</span>
        <a
          href={buildPathWithLang(`/${GUIDES_HUB_SEO.slug}`, lang)}
          onClick={(e) => {
            e.preventDefault();
            handleNavigateGuides(null);
          }}
          className="text-[11px] font-semibold hover:underline"
          id="mobile-footer-guides-link"
        >
          {lang === 'ar'
            ? GUIDES_HUB_SEO.shortTitleAr
            : lang === 'en'
            ? GUIDES_HUB_SEO.shortTitleEn
            : (LANG_SEO_PACKS[lang] || LANG_SEO_PACKS.en).guidesLabel}
        </a>
        <span className="opacity-40">·</span>
        <time dateTime={SITE_LAST_UPDATED} className="text-[10px] opacity-75">
          {SITE_LAST_UPDATED}
        </time>
      </footer>
    </div>
  )}
</>
  );
}

export default App;
