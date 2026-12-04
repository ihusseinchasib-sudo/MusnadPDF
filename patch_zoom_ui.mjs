import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const regex = /<\/button>\s*<\/div>\s*<div className="flex items-center gap-2">\s*\{activeDoc\.pages\.length > 1/m;

const replacement = `              </button>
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

            <div className="flex items-center gap-2">
              {activeDoc.pages.length > 1`;

code = code.replace(regex, replacement);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
