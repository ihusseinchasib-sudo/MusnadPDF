import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const regex = /\{\/\* Font Size Selector \*\/\}\s*<select[\s\S]*?<\/select>/;

const replacement = `{/* Font Size Selector */}
              <div className="flex items-center gap-2">
                <select
                  value={activeFontSize}
                  onChange={(e) => {
                    applyFontSize(e.target.value);
                  }}
                  className={\`py-1 px-2 rounded-lg border text-xs font-semibold focus:outline-none \${
                    theme === 'dark' ? 'bg-stone-950 border-stone-800 text-white' : 'bg-stone-50 border-stone-200 text-stone-800'
                  }\`}
                >
                  <option value="12">12 pt</option>
                  <option value="14">14 pt</option>
                  <option value="16">16 pt</option>
                  <option value="18">18 pt</option>
                  <option value="20">20 pt</option>
                  <option value="24">24 pt</option>
                  <option value="32">32 pt</option>
                  <option value="36">36 pt</option>
                  <option value="38">38 pt</option>
                  <option value="42">42 pt</option>
                  <option value="48">48 pt</option>
                  <option value="96">96 pt</option>
                  <option value="98">98 pt</option>
                </select>
                <div className="flex items-center gap-1.5 bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1">
                  <span className="text-[10px] text-stone-500 w-6 font-mono text-center">{activeFontSize}</span>
                  <input
                    type="range"
                    min="8"
                    max="100"
                    step="1"
                    value={activeFontSize}
                    onChange={(e) => applyFontSize(e.target.value)}
                    className="w-20 accent-brand-500 cursor-pointer"
                    title={lang === 'ar' ? 'حجم الخط' : 'Font Size'}
                  />
                </div>
              </div>`;

code = code.replace(regex, replacement);
fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
