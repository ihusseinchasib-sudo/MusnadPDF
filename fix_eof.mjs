import fs from 'fs';

let lines = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8').split('\n');
const cutoff = lines.findIndex(l => l.includes('{/* MODAL 2: ISLAMIC & OFFICIAL SYMBOLS */}'));

const replacement = `      {/* MODAL 2: ISLAMIC & OFFICIAL SYMBOLS */}
      {showSymbolModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 backdrop-blur-xs p-4" onClick={() => setShowSymbolModal(false)}>
          <div className={\`w-full max-w-md rounded-2xl border p-6 shadow-2xl relative animate-fade-in \${
            theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
          }\`} onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-500" />
              <span>{lang === 'ar' ? 'اختر رمزاً أو زخرفة رسمية' : 'Symbols & Stamps'}</span>
            </h3>

            <div className="grid grid-cols-4 gap-2 max-h-64 overflow-y-auto p-1">
              {[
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
              ))}
            </div>

            <div className="flex justify-end mt-4">
              <button onClick={() => setShowSymbolModal(false)} className="px-4 py-2 rounded-xl text-xs font-bold hover:bg-stone-100 dark:hover:bg-stone-800">{lang === 'ar' ? 'إغلاق' : 'Close'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}`;

lines.splice(cutoff, lines.length - cutoff);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', lines.join('\n') + '\n' + replacement);
