import fs from 'fs';

const file = 'src/components/CreatePdfPanel.tsx';
let code = fs.readFileSync(file, 'utf8');

const target1 = `              {/* Undo / Redo */}`;
const replace1 = `              <div className="h-4 w-px bg-stone-200 dark:bg-stone-800 mx-1" />
              {/* Toggle Page Numbers */}
              <button
                onMouseDown={preventFocusLoss}
                onTouchStart={preventFocusLoss}
                onClick={() => {
                  const currentDoc = activeDocRef.current || activeDoc;
                  if (!currentDoc) return;
                  const updatedDoc = {
                    ...currentDoc,
                    showPageNumbers: !currentDoc.showPageNumbers
                  };
                  setActiveDoc(updatedDoc);
                  activeDocRef.current = updatedDoc;
                  saveActiveDoc(updatedDoc);
                }}
                className={\`p-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 transition \${activeDoc.showPageNumbers ? 'bg-brand-500/20 text-brand-600 dark:text-brand-400' : 'text-stone-500 dark:text-stone-400'}\`}
                title={lang === 'ar' ? 'ترقيم الصفحات' : 'Page Numbers'}
              >
                <FileDigit className="w-3.5 h-3.5" />
              </button>
              <div className="h-4 w-px bg-stone-200 dark:bg-stone-800 mx-1" />
              {/* Undo / Redo */}`;

code = code.replace(target1, replace1);

const target2 = `                    {/* Page Margin Padding Container */}`;
const replace2 = `                    {/* Page Number Overlay */}
                    {activeDoc.showPageNumbers && (
                      <div
                        className="absolute bottom-6 left-0 right-0 text-center pointer-events-none text-stone-500"
                        style={{ fontSize: '14px', fontFamily: activeDoc.fontFamily }}
                        data-html2canvas-ignore="false"
                      >
                        {pIdx + 1}
                      </div>
                    )}
                    {/* Page Margin Padding Container */}`;

code = code.replace(target2, replace2);

fs.writeFileSync(file, code);
