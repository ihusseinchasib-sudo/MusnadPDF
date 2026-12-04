import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const target = `{showMoreMenu && (
                <div className={\`fixed sm:absolute bottom-24 sm:bottom-auto sm:top-full left-4 right-4 sm:left-auto sm:rtl:left-0 sm:rtl:right-auto sm:right-0 sm:mt-2 sm:w-64 rounded-2xl border shadow-2xl p-2 z-50 animate-fade-in \${
                  theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
                }\`}>`;

const replacement = `{showMoreMenu && (
                <>
                <div className="fixed inset-0 z-40 sm:hidden" onClick={() => setShowMoreMenu(false)} />
                <div className={\`fixed sm:absolute bottom-24 sm:bottom-auto sm:top-full left-4 right-4 sm:left-auto sm:rtl:left-0 sm:rtl:right-auto sm:right-0 sm:mt-2 sm:w-64 rounded-2xl border shadow-2xl p-2 z-50 animate-fade-in \${
                  theme === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-brand-300 text-stone-800'
                }\`}>`;

code = code.replace(target, replacement);

const targetEnd = `</button>
                  </div>
                </div>
              )}`;

const replacementEnd = `</button>
                  </div>
                </div>
                </>
              )}`;
              
code = code.replace(targetEnd, replacementEnd);

fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
