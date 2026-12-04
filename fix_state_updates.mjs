import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

code = code.replace(
  'triggerAutoSave(updatedDoc);\n    setActivePageIndex(updatedDoc.pages.length - 1);',
  'triggerAutoSave(updatedDoc, true);\n    setActivePageIndex(updatedDoc.pages.length - 1);'
);

code = code.replace(
  'triggerAutoSave(updatedDoc);\n    setActivePageIndex(Math.max(0, pageIdx - 1));',
  'triggerAutoSave(updatedDoc, true);\n    setActivePageIndex(Math.max(0, pageIdx - 1));'
);

code = code.replace(
  'triggerAutoSave(updatedDoc);\n    setActivePageIndex(toIdx);',
  'triggerAutoSave(updatedDoc, true);\n    setActivePageIndex(toIdx);'
);

// Move the page badge outside
const pageBadgeOld = `
                    {/* Page Footer Badge */}
                    <div className="absolute bottom-2 left-4 text-[10px] text-stone-400 font-mono select-none pointer-events-none">
                      {pIdx + 1} / {activeDoc.pages.length}
                    </div>
                  </div>
                </div>`;

const pageBadgeNew = `
                  </div>
                  {/* Page Footer Badge Outside */}
                  <div className="absolute -bottom-7 left-2 text-sm text-stone-500 dark:text-stone-400 font-bold font-mono select-none pointer-events-none">
                    {pIdx + 1} / {activeDoc.pages.length}
                  </div>
                </div>`;

code = code.replace(pageBadgeOld, pageBadgeNew);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
