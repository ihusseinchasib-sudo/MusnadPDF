import React from 'react';
import { ToolDefinition, ToolId, ToolCategoryId } from '../../types/tools';
import { useApp } from '../../context/AppContext';
import { AppTranslationStrings } from '../../utils/appTranslations';
import { IsolatedErrorBoundary } from '../ErrorBoundary';
import DesktopHeader from './DesktopHeader';
import DesktopSidebar from './DesktopSidebar';
import DesktopDropzone from './DesktopDropzone';
import DesktopToolsGrid from './DesktopToolsGrid';
import DesktopStatusBar from './DesktopStatusBar';
import DesktopToolWorkspaceHeader from './DesktopToolWorkspaceHeader';
import InfoPagesView from '../InfoPagesView';
import GuidesView from '../GuidesView';
import FaqAccordion from '../FaqAccordion';
import { FAQS_CATALOG, InfoPageId } from '../../data/seoCatalog';

interface DesktopAppViewProps {
  activeTool: ToolId;
  activeInfoPage: InfoPageId | null;
  activeGuideSlug?: string | null;
  tools: ToolDefinition[];
  translations: AppTranslationStrings;
  vaultCount: number;
  activeCategory: ToolCategoryId;
  onSelectCategory: (cat: ToolCategoryId) => void;
  onSelectTool: (toolId: ToolId) => void;
  onSelectToolWithFile: (toolId: ToolId, file: File) => void;
  onCreateNewPdf: () => void;
  onRequestExitTool: (targetTool?: ToolId) => void;
  onNavigateInfo: (page: InfoPageId) => void;
  onNavigateGuides: (slug?: string | null) => void;
  onNavigateHome: () => void;
  onOpenVault: () => void;
  onOpenSettings: () => void;
  onOpenCommandPalette: () => void;
  onOpenShortcutsHelp: () => void;
  renderToolWorkspacePanels: () => React.ReactNode;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cameFromFavorites: boolean;
  setCameFromFavorites: (val: boolean) => void;
  setActiveTool: (toolId: ToolId) => void;
  setSharedFile: (file: File | null) => void;
  setReturnToTool: (toolId: ToolId | null) => void;
}

export const DesktopAppView: React.FC<DesktopAppViewProps> = ({
  activeTool,
  activeInfoPage,
  activeGuideSlug,
  tools,
  translations,
  vaultCount,
  activeCategory,
  onSelectCategory,
  onSelectTool,
  onSelectToolWithFile,
  onCreateNewPdf,
  onRequestExitTool,
  onNavigateInfo,
  onNavigateGuides,
  onNavigateHome,
  onOpenVault,
  onOpenSettings,
  onOpenCommandPalette,
  onOpenShortcutsHelp,
  renderToolWorkspacePanels,
  searchQuery,
  onSearchChange,
  cameFromFavorites,
  setCameFromFavorites,
  setActiveTool,
  setSharedFile,
  setReturnToTool
}) => {
  const { lang, theme, isRtl, favorites, toggleFavorite } = useApp();
  const isAr = lang === 'ar';

  const isGuidesView = activeGuideSlug !== undefined;
  const isHomeView = !activeInfoPage && !isGuidesView && (activeTool === 'none' || activeTool === 'favorites_page');

  return (
    <div 
      className={`min-h-screen flex flex-col font-sans transition-colors duration-200 select-text ${
        theme === 'dark' 
          ? 'bg-stone-925 text-stone-100 dark' 
          : 'bg-[#F8F9FA] text-[#202124]'
      }`}
      id="desktop-app-view"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* 1. Global Desktop Top Bar */}
      <DesktopHeader 
        onOpenCommandPalette={onOpenCommandPalette}
        onOpenVault={onOpenVault}
        onOpenSettings={onOpenSettings}
        vaultCount={vaultCount}
        translations={translations}
        onReturnHome={onNavigateHome}
        activeTool={activeInfoPage || isGuidesView ? 'none' : activeTool}
      />

      {/* 2. Main Body Content */}
      {activeInfoPage ? (
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 w-full max-w-[1440px] mx-auto overflow-y-auto">
          <InfoPagesView
            pageId={activeInfoPage}
            onNavigateHome={onNavigateHome}
            onNavigateTool={(id) => onRequestExitTool(id)}
            onNavigateInfo={onNavigateInfo}
            onNavigateGuides={onNavigateGuides}
          />
        </main>
      ) : isGuidesView ? (
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 w-full max-w-[1440px] mx-auto overflow-y-auto">
          <GuidesView
            guideSlug={activeGuideSlug ?? null}
            onNavigateHome={onNavigateHome}
            onNavigateGuides={onNavigateGuides}
            onNavigateTool={(id) => onRequestExitTool(id)}
          />
        </main>
      ) : isHomeView ? (
        <main 
          className="flex-1 flex flex-col w-full max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 py-5 gap-5 min-h-0" 
          id="desktop-dashboard-main"
        >
          {/* Quick File Dropzone Banner */}
          <DesktopDropzone 
            onSelectToolWithFile={onSelectToolWithFile}
            onCreateNewPdf={onCreateNewPdf}
          />

          {/* Sidebar + Main Tools Grid Split */}
          <div className="flex-1 flex gap-5 min-h-[520px]">
            {/* Left/Right Sidebar Navigation */}
            <DesktopSidebar 
              activeCategory={activeTool === 'favorites_page' ? 'favorites' : activeCategory}
              onSelectCategory={(cat) => {
                if (cat === 'favorites') {
                  setCameFromFavorites(true);
                  setActiveTool('favorites_page');
                } else {
                  if (activeTool === 'favorites_page') setActiveTool('none');
                  onSelectCategory(cat);
                }
              }}
              favoritesCount={favorites.length}
              vaultCount={vaultCount}
              onOpenVault={onOpenVault}
              onOpenCommandPalette={onOpenCommandPalette}
              onOpenShortcutsHelp={onOpenShortcutsHelp}
            />

            {/* Expansive Tools Grid Area */}
            <div className="flex-1 min-w-0 flex flex-col">
              <DesktopToolsGrid 
                tools={tools}
                translations={translations}
                activeCategory={activeTool === 'favorites_page' ? 'favorites' : activeCategory}
                onSelectCategory={(cat) => {
                  if (cat === 'favorites') {
                    setCameFromFavorites(true);
                    setActiveTool('favorites_page');
                  } else {
                    if (activeTool === 'favorites_page') setActiveTool('none');
                    onSelectCategory(cat);
                  }
                }}
                onSelectTool={onSelectTool}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                searchQuery={searchQuery}
                onSearchChange={onSearchChange}
              />
            </div>
          </div>

          {activeTool === 'none' && (
            <div className="pt-2">
              <FaqAccordion
                id="desktop-home-faq-accordion"
                compact
                title={isAr ? 'الأسئلة الشائعة حول MusnadPDF' : 'Frequently Asked Questions'}
                items={FAQS_CATALOG.map((f) => ({
                  q: isAr ? f.questionAr : f.questionEn,
                  a: isAr ? f.answerAr : f.answerEn,
                }))}
              />
            </div>
          )}
        </main>
      ) : (
        /* Dedicated Tool Active Workspace */
        <div className="flex-1 flex flex-col min-h-0 w-full" id="desktop-active-tool-container">
          <DesktopToolWorkspaceHeader 
            activeTool={activeTool}
            tools={tools}
            translations={translations}
            onExitTool={() => onRequestExitTool(cameFromFavorites ? 'favorites_page' : 'none')}
            onSwitchTool={(id) => onRequestExitTool(id)}
          />
          <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 w-full max-w-[1440px] mx-auto overflow-y-auto">
            <IsolatedErrorBoundary 
              fallbackTitle="تنبيه استعادة أداة العمل" 
              onReset={() => {
                setActiveTool('none');
                setSharedFile(null);
                setReturnToTool(null);
              }}
            >
              <div className="w-full flex-1 flex flex-col animate-fade-in" id="active-tool-workspace-desktop">
                {renderToolWorkspacePanels()}
              </div>
            </IsolatedErrorBoundary>
          </main>
        </div>
      )}

      {/* 3. Global Desktop Status Bar */}
      <DesktopStatusBar 
        onOpenShortcuts={onOpenShortcutsHelp}
        toolsCount={tools.length}
        onNavigateGuides={onNavigateGuides}
      />
    </div>
  );
};

export default DesktopAppView;
