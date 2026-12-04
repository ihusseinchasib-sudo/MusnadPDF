import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// 1. Add zoom state
code = code.replace(
  'const [showSymbolModal, setShowSymbolModal] = useState<boolean>(false);',
  'const [showSymbolModal, setShowSymbolModal] = useState<boolean>(false);\n  const [zoom, setZoom] = useState<number>(1);'
);

// 2. Add fit-to-screen useEffect
const oldEffectTarget = `  useEffect(() => {
    // Sync ref
    activeDocRef.current = activeDoc;
  }, [activeDoc]);`;

const newEffectTarget = `  useEffect(() => {
    // Sync ref
    activeDocRef.current = activeDoc;
  }, [activeDoc]);

  // Auto-fit zoom on mount or page size change
  useEffect(() => {
    if (activeDoc) {
      const pageW = activeDoc.orientation === 'landscape' ? activeDoc.heightMm : activeDoc.widthMm;
      const baseWidthPx = pageW * 3.5;
      const maxAvailableW = window.innerWidth - 48; // padding and scrollbars
      if (maxAvailableW < baseWidthPx) {
        setZoom(Number((maxAvailableW / baseWidthPx).toFixed(2)));
      } else {
        setZoom(1);
      }
    }
  }, [activeDoc?.pageSizeId, activeDoc?.orientation]);`;

code = code.replace(oldEffectTarget, newEffectTarget);

// 3. Add Zoom Controls to UI
const oldControls = `              <button
                onClick={handleAddPage}
                className="px-2.5 py-1 bg-brand-500 hover:bg-brand-600 text-white rounded-lg transition flex items-center gap-1 font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'صفحة جديدة' : 'Add Page'}</span>
              </button>
            </div>
            <div className="flex items-center gap-2">`;

const newControls = `              <button
                onClick={handleAddPage}
                className="px-2.5 py-1 bg-brand-500 hover:bg-brand-600 text-white rounded-lg transition flex items-center gap-1 font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'صفحة جديدة' : 'Add Page'}</span>
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-1 bg-white dark:bg-stone-900 px-2 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 mx-auto">
              <button onClick={() => setZoom(Math.max(0.2, zoom - 0.1))} className="hover:bg-stone-100 dark:hover:bg-stone-800 p-0.5 rounded text-stone-600 dark:text-stone-300">
                 <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] w-8 text-center font-mono text-stone-700 dark:text-stone-300">{Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom(Math.min(3, zoom + 0.1))} className="hover:bg-stone-100 dark:hover:bg-stone-800 p-0.5 rounded text-stone-600 dark:text-stone-300">
                 <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">`;

code = code.replace(oldControls, newControls);

// 4. Update the Page renderer
const oldPageRender = `            {activeDoc.pages.map((page, pIdx) => {
              const isCurrent = activePageIndex === pIdx;
              const sizeDef = getPageSizeById(activeDoc.pageSizeId);
              
              // Aspect ratio calculation
              const pageW = activeDoc.orientation === 'landscape' ? activeDoc.heightMm : activeDoc.widthMm;
              const pageH = activeDoc.orientation === 'landscape' ? activeDoc.widthMm : activeDoc.heightMm;
              const aspectRatio = pageW / pageH;

              return (
                <div
                  ref={(el) => { pageWrapperRefs.current[pIdx] = el; }}
                  key={page.id}
                  onClick={() => setActivePageIndex(pIdx)}
                  style={{
                    width: \`\${pageW * 3.5}px\`,
                    height: \`\${pageH * 3.5}px\`,
                    minWidth: \`\${pageW * 3.5}px\`,
                    minHeight: \`\${pageH * 3.5}px\`,
                    fontFamily: activeDoc.fontFamily
                  }}
                  className={\`relative bg-white text-stone-900 shadow-2xl transition-all duration-300 border-2 rounded-sm \${
                    isCurrent ? 'ring-4 ring-brand-500/40 border-brand-500' : 'border-stone-300 dark:border-stone-700 opacity-90'
                  }\`}
                >
                  {/* Page Margin Padding Container */}
                  <div
                    ref={(el) => { editorRefs.current[pIdx] = el; }}
                    contentEditable
                    suppressContentEditableWarning`;

const newPageRender = `            {activeDoc.pages.map((page, pIdx) => {
              const isCurrent = activePageIndex === pIdx;
              
              const pageW = activeDoc.orientation === 'landscape' ? activeDoc.heightMm : activeDoc.widthMm;
              const pageH = activeDoc.orientation === 'landscape' ? activeDoc.widthMm : activeDoc.heightMm;
              
              const baseWidthPx = pageW * 3.5;
              const baseHeightPx = pageH * 3.5;

              return (
                <div 
                  key={page.id} 
                  style={{ 
                    width: baseWidthPx * zoom, 
                    height: baseHeightPx * zoom 
                  }} 
                  className="flex-shrink-0 relative overflow-visible"
                >
                  <div
                    ref={(el) => { pageWrapperRefs.current[pIdx] = el; }}
                    onClick={() => setActivePageIndex(pIdx)}
                    style={{
                      width: \`\${baseWidthPx}px\`,
                      height: \`\${baseHeightPx}px\`,
                      minWidth: \`\${baseWidthPx}px\`,
                      minHeight: \`\${baseHeightPx}px\`,
                      fontFamily: activeDoc.fontFamily,
                      transform: \`scale(\${zoom})\`,
                      transformOrigin: 'top left'
                    }}
                    className={\`absolute top-0 left-0 bg-white text-stone-900 shadow-2xl transition-all duration-300 border-2 rounded-sm \${
                      isCurrent ? 'ring-4 ring-brand-500/40 border-brand-500' : 'border-stone-300 dark:border-stone-700 opacity-90'
                    }\`}
                  >
                    {/* Page Margin Padding Container */}
                    <div
                      ref={(el) => { editorRefs.current[pIdx] = el; }}
                      contentEditable
                      suppressContentEditableWarning`;

code = code.replace(oldPageRender, newPageRender);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
