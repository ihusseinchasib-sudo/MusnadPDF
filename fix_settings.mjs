import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Update language grid to 4 columns
let oldLangGrid = `<div className="grid grid-cols-3 gap-3">`;
let newLangGrid = `<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">`;
code = code.replace(oldLangGrid, newLangGrid);

// Add Kurdish button
let oldFaBtn = `                  <button
                    onClick={() => setLang('fa')}
                    className={\`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer \${
                      lang === 'fa'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs font-bold'
                        : theme === 'dark'
                          ? 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                          : 'border-brand-200 bg-brand-50 text-brand-600 hover:bg-brand-100'
                    }\`}
                  >
                    <span>فارسی</span>
                  </button>`;

let newFaBtn = oldFaBtn + `
                  <button
                    onClick={() => setLang('ku')}
                    className={\`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer \${
                      lang === 'ku'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs font-bold'
                        : theme === 'dark'
                          ? 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                          : 'border-brand-200 bg-brand-50 text-brand-600 hover:bg-brand-100'
                    }\`}
                  >
                    <span>کوردی</span>
                  </button>`;
code = code.replace(oldFaBtn, newFaBtn);

fs.writeFileSync('src/App.tsx', code);
console.log('Added Kurdish button');
