import fs from 'fs';
let code = fs.readFileSync('src/components/CreatePdfPanel.tsx', 'utf8');

const regexStart = /\{\/\* Top Primary Formatting Toolbar \*\/\}\s*<div className=\{`p-3 rounded-2xl border shadow-sm flex flex-wrap items-center justify-between gap-2 transition-colors duration-200 \$\{[\s\S]*?theme === 'dark' \? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-300'[\s\S]*?\}`\}>/;

const replacementStart = `{/* Collapse Toolbar Button */}
          <div className="flex justify-center -mb-2 z-10 relative">
            <button 
              onClick={() => setIsToolbarCollapsed(!isToolbarCollapsed)}
              className="bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-full p-1 shadow-sm hover:bg-stone-50 dark:hover:bg-stone-700 transition"
              title={isToolbarCollapsed ? 'Show Toolbar' : 'Hide Toolbar'}
            >
              {isToolbarCollapsed ? <ChevronDown className="w-4 h-4 text-stone-500" /> : <ChevronUp className="w-4 h-4 text-stone-500" />}
            </button>
          </div>

          {/* Top Primary Formatting Toolbar */}
          {!isToolbarCollapsed && (
          <div className={\`p-3 rounded-2xl border shadow-sm flex flex-wrap items-center justify-between gap-2 transition-all duration-300 \${
            theme === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-white border-brand-300'
          }\`}>`;

if (code.match(regexStart)) {
  code = code.replace(regexStart, replacementStart);
  
  const regexEnd = /(<label className="w-full p-2\.5 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center gap-2\.5 font-bold transition cursor-pointer border-t border-stone-100 dark:border-stone-800">[\s\S]*?<\/label>\s*<\/div>\s*<\/div>\s*<\/>\s*\)\}\s*<\/div>\s*<\/div>)/;
  
  if (code.match(regexEnd)) {
    code = code.replace(regexEnd, '$1\n          )}');
    fs.writeFileSync('src/components/CreatePdfPanel.tsx', code);
    console.log("Successfully patched");
  } else {
    console.error("End regex failed");
  }
} else {
  console.error("Start regex failed");
}
