import fs from 'fs';
let code = fs.readFileSync('src/App.tsx', 'utf8');

const targetStr = `              {/* Theme Section */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                  {t.themeLabel}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setTheme('light')}
                    className={\`py-2.5 px-4 rounded-xl border text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer \${
                      theme === 'light'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                        : theme === 'dark'
                          ? 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                          : 'border-brand-200 bg-brand-50 text-brand-600 hover:bg-brand-100'
                    }\`}
                  >
                    <Sun className="w-4 h-4" />
                    <span>{t.themeDay}</span>
                  </button>
                  <button
                    onClick={() => setTheme('dark')}
                    className={\`py-2.5 px-4 rounded-xl border text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer \${
                      theme === 'dark'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                        : theme === 'dark'
                          ? 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                          : 'border-brand-200 bg-brand-50 text-brand-600 hover:bg-brand-100'
                    }\`}
                  >
                    <Moon className="w-4 h-4" />
                    <span>{t.themeNight}</span>
                  </button>
                </div>
              </div>`;

const replaceStr = `              {/* Theme Section */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold text-stone-400 uppercase tracking-wider">
                  {t.themeLabel}
                </label>
                <div className="grid grid-cols-3 gap-3">
                  <button
                    onClick={() => setTheme('auto')}
                    className={\`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer \${
                      theme === 'auto'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                        : theme === 'dark'
                          ? 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                          : 'border-brand-200 bg-brand-50 text-brand-600 hover:bg-brand-100'
                    }\`}
                  >
                    <Settings className="w-4 h-4" />
                    <span>{t.themeAuto}</span>
                  </button>
                  <button
                    onClick={() => setTheme('light')}
                    className={\`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer \${
                      theme === 'light'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                        : theme === 'dark'
                          ? 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                          : 'border-brand-200 bg-brand-50 text-brand-600 hover:bg-brand-100'
                    }\`}
                  >
                    <Sun className="w-4 h-4" />
                    <span>{t.themeDay}</span>
                  </button>
                  <button
                    onClick={() => setTheme('dark')}
                    className={\`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition flex items-center justify-center gap-2 cursor-pointer \${
                      theme === 'dark'
                        ? 'border-brand-500 bg-brand-500 text-white shadow-xs'
                        : theme === 'dark'
                          ? 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                          : 'border-brand-200 bg-brand-50 text-brand-600 hover:bg-brand-100'
                    }\`}
                  >
                    <Moon className="w-4 h-4" />
                    <span>{t.themeNight}</span>
                  </button>
                </div>
              </div>`;

if (code.includes(targetStr)) {
  code = code.replace(targetStr, replaceStr);
  fs.writeFileSync('src/App.tsx', code);
  console.log('Fixed theme UI successfully');
} else {
  console.log('Target string not found');
}
