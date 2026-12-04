import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const target = `<button
              onClick={() => {
                window.open('https://docs.proton.me', '_blank', 'noopener,noreferrer');
              }}
              className="px-5 py-2.5 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 text-xs sm:text-sm font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إنشاء عبر Proton Docs' : 'Create via Proton Docs'}</span>
            </button>
            <button
              onClick={() => {
                setDocTitleInput('');
                setViewMode('picker');
              }}
              className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إنشاء مستند جديد داخلي' : 'New Internal Document'}</span>
            </button>`;

const replacement = `<>
            <button
              onClick={() => {
                window.open('https://docs.proton.me', '_blank', 'noopener,noreferrer');
              }}
              className="px-5 py-2.5 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 text-xs sm:text-sm font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إنشاء عبر Proton Docs' : 'Create via Proton Docs'}</span>
            </button>
            <button
              onClick={() => {
                setDocTitleInput('');
                setViewMode('picker');
              }}
              className="px-5 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition cursor-pointer flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إنشاء مستند جديد داخلي' : 'New Internal Document'}</span>
            </button>
            </>`;

code = code.replace(target, replacement);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
