import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const oldSymbols = `[
                'ﷺ', 'ﷻ', '﴿', '﴾', 'ﷲ', 'رضي الله عنه', 'رحمه الله', '﷽',
                '★', '✦', '✧', '❖', '◈', '◇', '◆', '◊', '☎', '✉', '✂', '✒', '✓', '✕', '§', '¶', '©', '®', '™', '€', '$', '£', '¥', '﷼'
              ].map((sym, idx) => (
                <button
                  key={idx}
                  onClick={() => handleInsertSymbol(sym)}
                  className="p-3 text-base border rounded-xl hover:bg-brand-500 hover:text-white transition font-bold"
                >
                  {sym}
                </button>
              ))`;

const newSymbols = `[
                'ﷺ', 'صلى الله عليه وآله', 'ﷻ', '﴿', '﴾', 'ﷲ', 'رضي الله عنه', 'رحمه الله', '﷽',
                '★', '✦', '✧', '❖', '◈', '◇', '◆', '◊', '☎', '✉', '✂', '✒', '✓', '✕', '§', '¶', '©', '®', '™', '€', '$', '£', '¥', '﷼'
              ].map((sym, idx) => (
                <button
                  key={idx}
                  onClick={() => handleInsertSymbol(sym)}
                  className={\`p-3 border rounded-xl hover:bg-brand-500 hover:text-white transition font-bold flex items-center justify-center text-center \${sym.length > 5 ? 'text-xs col-span-2' : 'text-base'}\`}
                >
                  {sym}
                </button>
              ))`;

code = code.replace(oldSymbols, newSymbols);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
