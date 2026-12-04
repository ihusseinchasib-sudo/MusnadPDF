import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

// Change: ALWAYS show the dropdown/input instead of the individual page buttons.
const targetPagesStr = `{activeDoc.pages.length <= 15 ? (
                activeDoc.pages.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePageIndex(idx)}
                    className={\`w-7 h-7 rounded-lg transition font-bold \${
                      activePageIndex === idx
                        ? 'bg-brand-500 text-white shadow-xs'
                        : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                    }\`}
                  >
                    {idx + 1}
                  </button>
                ))
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={activeDoc.pages.length}
                    value={activePageIndex + 1}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      if (val >= 1 && val <= activeDoc.pages.length) {
                        setActivePageIndex(val - 1);
                      }
                    }}
                    className="w-14 text-center py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-lg text-xs"
                  />
                  <span className="text-stone-500">/ {activeDoc.pages.length}</span>
                </div>
              )}`;

const newPagesStr = `<div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={activeDoc.pages.length}
                    value={activePageIndex + 1}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      if (val >= 1 && val <= activeDoc.pages.length) {
                        setActivePageIndex(val - 1);
                      }
                    }}
                    className="w-14 text-center py-1 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-lg text-xs"
                  />
                  <span className="text-stone-500">/ {activeDoc.pages.length}</span>
                </div>`;

if (code.includes(targetPagesStr)) {
  code = code.replace(targetPagesStr, newPagesStr);
  fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
  console.log('Fixed pagination');
} else {
  console.log('Target string not found');
}
