import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const regex = /\{activeDoc\.pages\.map\(\(page, pIdx\) => \{[\s\S]*?\}\)\}/;

const fixed = `{activeDoc.pages.map((page, pIdx) => {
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
                      suppressContentEditableWarning
                      dir={isRtl ? "rtl" : "ltr"}
                      lang={lang}
                      onInput={(e) => {
                        const el = e.currentTarget;
                        handlePageContentChange(pIdx, el.innerHTML);
                      }}
                      onBlur={(e) => {
                        handlePageContentChange(pIdx, e.currentTarget.innerHTML);
                        if (activeDocRef.current) {
                          saveCreatedDoc(activeDocRef.current);
                        }
                      }}
                      style={{
                        padding: \`\${activeDoc.marginsMm * 3.5}px\`,
                        fontFamily: activeDoc.fontFamily,
                        height: '100%',
                        overflowY: 'auto',
                        outline: 'none',
                        textAlign: isRtl ? 'right' : 'left',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word'
                      }}
                      className="w-full h-full text-stone-800 selection:bg-brand-500/20"
                    ></div>

                    {/* Drawing Layer Overlay Canvas */}
                    <canvas
                      width={pageW * 7}
                      height={pageH * 7}
                      ref={(el) => { canvasRefs.current[pIdx] = el; }}
                      onMouseDown={(e) => startDrawing(e, pIdx)}
                      onMouseMove={(e) => draw(e, pIdx)}
                      onMouseUp={() => stopDrawing(pIdx)}
                      onMouseLeave={() => stopDrawing(pIdx)}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        pointerEvents: drawingMode && isCurrent ? 'auto' : 'none',
                        cursor: drawingMode ? 'crosshair' : 'default'
                      }}
                      className="z-10"
                    ></canvas>

                    {/* Page Footer Badge */}
                    <div className="absolute bottom-2 left-4 text-[10px] text-stone-400 font-mono select-none pointer-events-none">
                      {pIdx + 1} / {activeDoc.pages.length}
                    </div>
                  </div>
                </div>
              );
            })}`;

code = code.replace(regex, fixed);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
