import fs from 'fs';
let code = fs.readFileSync('src/components/AddNumberingPanel.tsx', 'utf8');

const oldBtns = `                  <button
                    onClick={() => setSuccessResult(null)}
                    className="text-[10px] px-3 py-1.5 bg-white dark:bg-stone-800 border border-green-200 dark:border-green-900 text-green-700 dark:text-green-400 rounded-lg hover:bg-green-50 dark:hover:bg-stone-700 transition cursor-pointer font-bold"
                  >
                    {lang === 'ar' ? 'تعديل إضافي' : 'Further edit'}
                  </button>`;

const newBtns = `                  <button
                    onClick={() => setSuccessResult(null)}
                    className="text-[10px] px-3 py-1.5 bg-white dark:bg-stone-800 border border-green-200 dark:border-green-900 text-green-700 dark:text-green-400 rounded-lg hover:bg-green-50 dark:hover:bg-stone-700 transition cursor-pointer font-bold"
                  >
                    {lang === 'ar' ? 'ترقيم مرة أخرى' : 'Number again'}
                  </button>
                  {sharedFile && onBack && (
                    <button
                      onClick={() => onBack()}
                      className="text-[10px] px-3 py-1.5 bg-white dark:bg-stone-800 border border-brand-200 dark:border-brand-900 text-brand-700 dark:text-brand-400 rounded-lg hover:bg-brand-50 dark:hover:bg-stone-700 transition cursor-pointer font-bold flex items-center gap-1"
                    >
                      {lang === 'ar' ? 'إكمال التعديل (العودة)' : 'Continue Editing'}
                      <ArrowRight className="w-3 h-3 rtl:rotate-180" />
                    </button>
                  )}`;

code = code.replace(oldBtns, newBtns);
fs.writeFileSync('src/components/AddNumberingPanel.tsx', code);
